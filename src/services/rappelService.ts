/**
 * Service de rappels de prise (F4).
 *
 * Le traitement est concu pour etre declenche par plusieurs sources (minuteur
 * interne et route cron protegee) sans jamais produire deux envois concurrents :
 * - une reservation atomique SQL (`FOR UPDATE SKIP LOCKED`) verrouille les
 *   prises dues, y compris entre plusieurs processus ;
 * - `rappel_verrouille_le` expire automatiquement pour liberer un verrou
 *   orphelin apres un arret brutal ;
 * - `rappel_tentatives` est plafonne a 3 ;
 * - `rappel_envoye_le` empeche tout second envoi ;
 * - les prises `PRIS`, sans rappel actif ou trop en retard sont exclues.
 */
import { pool } from '../config/db';
import { formatTunisDate, formatTunisTime } from '../utils/tunisTime';
import {
  getFcmDisabledReason,
  isFcmEnabled,
  sendRappelPush,
  type RappelPushPayload,
} from './firebaseAdmin';

/** Nombre maximal de tentatives d'envoi par prise. */
export const RAPPEL_MAX_TENTATIVES = 3;
/** Aucun rappel obsolete n'est emis au-dela de ce retard. */
export const RAPPEL_RETARD_MAX_MINUTES = 30;
/** Duree de vie d'un verrou avant qu'il soit considere comme orphelin. */
export const RAPPEL_VERROU_EXPIRE_MINUTES = 5;
/** Taille d'un lot de rappels traites par cycle. */
export const RAPPEL_LOT_MAX = 50;

export interface RappelRunResult {
  /** `true` si un traitement etait deja en cours et que celui-ci a ete ignore. */
  dejaEnCours: boolean;
  /** Prises passees de `PREVU` a `A_PRENDRE` pendant ce cycle. */
  marqueesAPrendre: number;
  /** Prises reservees (verrouillees) pour envoi. */
  candidats: number;
  envoyes: number;
  echecs: number;
  tokensInvalides: number;
  /** `true` si Firebase n'est pas configure : aucun envoi n'a eu lieu. */
  notificationsDesactivees: boolean;
  raisonDesactivation: string | null;
  dureeMs: number;
}

interface RappelRow {
  id: string;
  patient_id: string;
  serie_id: string;
  medicament_nom: string;
  dosage: string;
  heure_prevue: Date | string;
  rappel_tentatives: number | string;
  /** Token historique du patient, conserve comme fallback multi-appareils. */
  fcm_token: string | null;
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function emptyResult(): RappelRunResult {
  return {
    dejaEnCours: false,
    marqueesAPrendre: 0,
    candidats: 0,
    envoyes: 0,
    echecs: 0,
    tokensInvalides: 0,
    notificationsDesactivees: false,
    raisonDesactivation: null,
    dureeMs: 0,
  };
}

/**
 * Fait passer a `A_PRENDRE` toutes les prises dues encore `PREVU`, meme si le
 * rappel est desactive ou si l'envoi echoue (regle du cahier des charges).
 */
async function marquerPrisesAPrendre(): Promise<number> {
  const result = await pool.query(
    `UPDATE prises
     SET statut = 'A_PRENDRE'
     WHERE statut = 'PREVU'
       AND heure_prevue <= NOW()
     RETURNING id`,
  );
  return result.rowCount ?? result.rows.length;
}

/**
 * Reserve atomiquement un lot de rappels dus. Le jeton FCM provient toujours
 * du patient proprietaire de la prise : aucune prise ne peut etre notifiee au
 * compte d'un autre patient.
 */
async function reserverRappelsDus(): Promise<RappelRow[]> {
  const result = await pool.query<RappelRow>(
    `WITH candidats AS (
       SELECT p.id
       FROM prises p
       JOIN utilisateurs u ON u.id = p.patient_id
       WHERE p.rappel_actif = TRUE
         AND p.rappel_envoye_le IS NULL
         AND p.statut <> 'PRIS'
         AND p.rappel_tentatives < $1
         AND p.heure_prevue <= NOW()
         AND p.heure_prevue >= NOW() - ($2::int * INTERVAL '1 minute')
         AND (
           p.rappel_verrouille_le IS NULL
           OR p.rappel_verrouille_le < NOW() - ($3::int * INTERVAL '1 minute')
         )
         AND (
           (u.fcm_token IS NOT NULL AND btrim(u.fcm_token) <> '')
           OR EXISTS (
             SELECT 1
             FROM fcm_tokens ft
             WHERE ft.user_id = p.patient_id
               AND ft.fcm_token IS NOT NULL
               AND btrim(ft.fcm_token) <> ''
           )
         )
       ORDER BY p.heure_prevue ASC
       LIMIT $4
       FOR UPDATE OF p SKIP LOCKED
     )
     UPDATE prises p
     SET rappel_verrouille_le = NOW(),
         rappel_tentatives = p.rappel_tentatives + 1
     FROM candidats c, utilisateurs u
     WHERE p.id = c.id
       AND u.id = p.patient_id
     RETURNING p.id,
               p.patient_id,
               p.serie_id,
               p.medicament_nom,
               p.dosage,
               p.heure_prevue,
               p.rappel_tentatives,
               u.fcm_token AS fcm_token`,
    [
      RAPPEL_MAX_TENTATIVES,
      RAPPEL_RETARD_MAX_MINUTES,
      RAPPEL_VERROU_EXPIRE_MINUTES,
      RAPPEL_LOT_MAX,
    ],
  );
  return result.rows;
}

function buildPayload(row: RappelRow): RappelPushPayload {
  const heurePrevue = asDate(row.heure_prevue);
  return {
    priseId: row.id,
    serieId: row.serie_id,
    medicamentNom: row.medicament_nom,
    dosage: row.dosage,
    heurePrevue: heurePrevue.toISOString(),
    heureTunis: formatTunisTime(heurePrevue),
    dateTunis: formatTunisDate(heurePrevue),
  };
}

async function marquerRappelEnvoye(priseId: string): Promise<void> {
  await pool.query(
    `UPDATE prises
     SET rappel_envoye_le = NOW(),
         rappel_verrouille_le = NULL
     WHERE id = $1
       AND rappel_envoye_le IS NULL`,
    [priseId],
  );
}

async function libererVerrou(priseId: string): Promise<void> {
  await pool.query(
    'UPDATE prises SET rappel_verrouille_le = NULL WHERE id = $1',
    [priseId],
  );
}

function ajouterToken(tokens: Set<string>, value: unknown): void {
  if (typeof value !== 'string') return;
  const token = value.trim();
  if (token) tokens.add(token);
}

/**
 * Tous les appareils du patient proprietaire de la prise, avec deduplication
 * entre la table multi-appareils et l'ancien token unique de `utilisateurs`.
 */
async function recupererTokensPatient(row: RappelRow): Promise<string[]> {
  const tokens = new Set<string>();
  const result = await pool.query<{ fcm_token: string }>(
    'SELECT fcm_token FROM fcm_tokens WHERE user_id = $1',
    [row.patient_id],
  );

  for (const appareil of result.rows) {
    ajouterToken(tokens, appareil.fcm_token);
  }
  // Fallback pour les comptes crees avant la table fcm_tokens.
  ajouterToken(tokens, row.fcm_token);

  return [...tokens];
}

/**
 * Nettoie uniquement le token invalide : sa ligne multi-appareils est supprimee
 * et l'ancien champ `utilisateurs.fcm_token` n'est vide que s'il correspond
 * exactement a ce token.
 */
async function nettoyerTokenInvalide(
  patientId: string,
  token: string,
  fallbackToken: string | null,
): Promise<void> {
  await pool.query(
    'DELETE FROM fcm_tokens WHERE user_id = $1 AND fcm_token = $2',
    [patientId, token],
  );

  if (typeof fallbackToken === 'string' && fallbackToken.trim() === token) {
    await pool.query(
      'UPDATE utilisateurs SET fcm_token = NULL WHERE id = $1 AND fcm_token = $2',
      [patientId, token],
    );
  }
}

let running = false;

async function executeRappels(): Promise<RappelRunResult> {
  const startedAt = Date.now();
  const result = emptyResult();

  result.marqueesAPrendre = await marquerPrisesAPrendre();

  if (!isFcmEnabled()) {
    result.notificationsDesactivees = true;
    result.raisonDesactivation = getFcmDisabledReason();
    result.dureeMs = Date.now() - startedAt;
    return result;
  }

  const rows = await reserverRappelsDus();
  result.candidats = rows.length;

  for (const row of rows) {
    try {
      const tokens = await recupererTokensPatient(row);
      const payload = buildPayload(row);
      let auMoinsUnSucces = false;
      let auMoinsUneErreur = false;
      let firebaseDesactive = false;

      // Envoi a chaque appareil valide du patient proprietaire de la prise.
      for (const token of tokens) {
        const outcome = await sendRappelPush(token, payload);

        if (outcome.status === 'sent') {
          auMoinsUnSucces = true;
        } else if (outcome.status === 'invalid-token') {
          try {
            await nettoyerTokenInvalide(row.patient_id, token, row.fcm_token);
          } catch (error) {
            console.error(
              `[Rappels] Nettoyage du token invalide impossible pour la prise ${row.id} :`,
              error instanceof Error ? error.message : 'erreur inconnue',
            );
          }
          result.tokensInvalides += 1;
        } else if (outcome.status === 'not-configured') {
          // Firebase desactive entre la reservation et l'envoi : on relache le
          // verrou sans consommer de tentative utile.
          firebaseDesactive = true;
        } else {
          auMoinsUneErreur = true;
        }
      }

      if (auMoinsUnSucces) {
        // Une seule transition, meme si plusieurs appareils ont ete notifies.
        await marquerRappelEnvoye(row.id);
        result.envoyes += 1;
      } else {
        await libererVerrou(row.id);
        if (firebaseDesactive) {
          result.notificationsDesactivees = true;
          result.raisonDesactivation = getFcmDisabledReason();
        } else if (auMoinsUneErreur || tokens.length === 0) {
          // Tous les envois ont echoue (ou plus aucun token n'est disponible).
          result.echecs += 1;
        }
      }
    } catch (error) {
      // Une erreur inattendue ne doit jamais interrompre les autres rappels.
      await libererVerrou(row.id).catch(() => undefined);
      result.echecs += 1;
      console.error(
        `[Rappels] Echec inattendu pour la prise ${row.id} :`,
        error instanceof Error ? error.message : 'erreur inconnue',
      );
    }
  }

  result.dureeMs = Date.now() - startedAt;
  return result;
}

/**
 * Traite les rappels dus. Un seul traitement peut s'executer a la fois dans
 * le processus courant ; les autres processus sont proteges par le verrou SQL.
 */
export async function runRappelsDues(): Promise<RappelRunResult> {
  if (running) {
    return { ...emptyResult(), dejaEnCours: true };
  }

  running = true;
  try {
    return await executeRappels();
  } finally {
    running = false;
  }
}
