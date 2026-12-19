import { pool } from '../config/db';
import { envoyerNotificationPush } from './fcmService';

interface PriseClaimedRow {
  id: string;
  patient_id: string;
  medicament_nom: string;
  dosage: string;
  heure_prevue: string;
  rappel_tentatives: number;
}

function formatHeureTunis(isoDate: string): string {
  return new Intl.DateTimeFormat('fr-TN', {
    timeZone: 'Africa/Tunis',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoDate));
}

export async function executerCycleRappels(): Promise<{
  transitionsAPrendre: number;
  rappelsTraites: number;
  rappelsEnvoyes: number;
  mode: 'fcm_v1' | 'simulation';
}> {
  // 1. Transition systématique PREVU -> A_PRENDRE dès que l'heure prévue est atteinte
  const transitionRes = await pool.query(
    `UPDATE prises
     SET statut = 'A_PRENDRE'
     WHERE statut = 'PREVU'
       AND heure_prevue <= NOW()`,
  );

  // 2. Réservation atomique SQL avec verrou temporaire (expiration 2 min), max 3 tentatives, retard max 30 min
  const claimedRes = await pool.query<PriseClaimedRow>(
    `WITH candidats AS (
       SELECT id
       FROM prises
       WHERE statut IN ('PREVU', 'A_PRENDRE')
         AND rappel_actif = true
         AND rappel_envoye_le IS NULL
         AND rappel_tentatives < 3
         AND heure_prevue <= NOW()
         AND heure_prevue >= NOW() - INTERVAL '30 minutes'
         AND (rappel_verrouille_le IS NULL OR rappel_verrouille_le < NOW() - INTERVAL '2 minutes')
       ORDER BY heure_prevue ASC
       LIMIT 25
       FOR UPDATE SKIP LOCKED
     )
     UPDATE prises p
     SET rappel_verrouille_le = NOW(),
         rappel_tentatives = p.rappel_tentatives + 1
     FROM candidats c
     WHERE p.id = c.id
     RETURNING p.id, p.patient_id, p.medicament_nom, p.dosage, p.heure_prevue, p.rappel_tentatives`,
  );

  let rappelsEnvoyes = 0;
  let lastMode: 'fcm_v1' | 'simulation' = 'simulation';

  for (const prise of claimedRes.rows) {
    try {
      const tokensRes = await pool.query<{ fcm_token: string }>(
        'SELECT fcm_token FROM fcm_tokens WHERE user_id = $1',
        [prise.patient_id],
      );
      const tokens = tokensRes.rows.map((r) => r.fcm_token);
      const heureTunis = formatHeureTunis(prise.heure_prevue);

      const resultat = await envoyerNotificationPush({
        tokens,
        title: 'Rappel de prise Dwaya',
        body: `Il est ${heureTunis} : prenez ${prise.medicament_nom} (${prise.dosage}).`,
        data: {
          type: 'RAPPEL_PRISE',
          priseId: prise.id,
          medicamentNom: prise.medicament_nom,
        },
      });
      lastMode = resultat.mode;

      if (resultat.invalides.length > 0) {
        await pool.query('DELETE FROM fcm_tokens WHERE fcm_token = ANY($1::text[])', [
          resultat.invalides,
        ]);
      }

      if (resultat.envoyes > 0) {
        if (resultat.mode === 'fcm_v1') {
          rappelsEnvoyes += 1;
        }
        await pool.query(
          `UPDATE prises
           SET rappel_envoye_le = NOW(),
               rappel_verrouille_le = NULL
           WHERE id = $1`,
          [prise.id],
        );
      } else {
        await pool.query(
          'UPDATE prises SET rappel_verrouille_le = NULL WHERE id = $1',
          [prise.id],
        );
      }
    } catch {
      await pool.query(
        'UPDATE prises SET rappel_verrouille_le = NULL WHERE id = $1',
        [prise.id],
      );
    }
  }

  return {
    transitionsAPrendre: transitionRes.rowCount ?? 0,
    rappelsTraites: claimedRes.rowCount ?? 0,
    rappelsEnvoyes,
    mode: lastMode,
  };
}

export function demarrerCronRappels(intervalleMs = 30_000): NodeJS.Timeout {
  void executerCycleRappels().catch((err) => {
    console.error('[Cron F4] Erreur cycle initial:', err);
  });

  return setInterval(() => {
    void executerCycleRappels().catch((err) => {
      console.error('[Cron F4] Erreur cycle:', err);
    });
  }, intervalleMs);
}
