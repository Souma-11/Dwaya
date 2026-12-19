import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';
import { authenticateJWT, requireRole } from '../middlewares/auth';
import { envoyerNotificationPush } from '../services/fcmService';

const router = Router();
const uuidSchema = z.string().uuid();

router.use(authenticateJWT, requireRole('AIDANT'));

const createLienSchema = z.object({
  patientEmail: z.string().trim().email(),
});

const rappelPushSchema = z.object({
  medicamentNom: z.string().trim().min(1).max(120),
  dosage: z.string().trim().max(80).optional(),
  heurePrevue: z.string().trim().max(40).optional(),
});

interface LienRow {
  id: string;
  patient_id: string;
  aidant_id: string;
  statut: 'EN_ATTENTE' | 'ACCEPTE';
  invite_par: string | null;
  cree_le: string;
  patient_nom: string;
  patient_email: string;
}

async function getLienPourAidant(aidantId: string): Promise<LienRow | null> {
  const result = await pool.query<LienRow>(
    `SELECT l.id,
            l.patient_id,
            l.aidant_id,
            l.statut,
            l.invite_par,
            l.cree_le,
            u.nom AS patient_nom,
            u.email AS patient_email
     FROM liens_aidant l
     JOIN utilisateurs u ON u.id = l.patient_id
     WHERE l.aidant_id = $1
     LIMIT 1`,
    [aidantId],
  );
  return result.rows[0] ?? null;
}

function formatLien(lien: LienRow) {
  return {
    id: lien.id,
    statut: lien.statut,
    invitePar: lien.invite_par,
    cree_le: lien.cree_le,
    patient: {
      id: lien.patient_id,
      nom: lien.patient_nom,
      email: lien.patient_email,
    },
  };
}

// 1. Récupérer le lien actif ou en attente de l'aidant connecté
router.get('/lien', async (req: Request, res: Response) => {
  const lien = await getLienPourAidant(req.user!.id);
  if (!lien) {
    res.status(200).json({ lien: null });
    return;
  }

  res.status(200).json({ lien: formatLien(lien) });
});

// 2. Créer une demande de lien avec un patient via son adresse e-mail
// (reste EN_ATTENTE jusqu'à acceptation par le PATIENT via POST /api/partage/:lienId/accepter)
router.post('/lien', async (req: Request, res: Response) => {
  const parsed = createLienSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Adresse e-mail patient invalide',
      details: parsed.error.issues,
    });
    return;
  }

  const aidantId = req.user!.id;
  const existant = await getLienPourAidant(aidantId);
  if (existant) {
    res.status(409).json({ error: 'Un lien patient est déjà associé à ce compte aidant' });
    return;
  }

  const patientRes = await pool.query<{ id: string; nom: string; email: string }>(
    `SELECT id, nom, email
     FROM utilisateurs
     WHERE LOWER(email) = LOWER($1) AND role = 'PATIENT'
     LIMIT 1`,
    [parsed.data.patientEmail],
  );

  const patient = patientRes.rows[0];
  if (!patient) {
    res.status(404).json({ error: 'Aucun compte patient trouvé avec cet e-mail' });
    return;
  }

  const lienId = randomUUID();
  try {
    const inserted = await pool.query<{ cree_le: string }>(
      `INSERT INTO liens_aidant (id, patient_id, aidant_id, statut, invite_par)
       VALUES ($1, $2, $3, 'EN_ATTENTE', $3)
       RETURNING cree_le`,
      [lienId, patient.id, aidantId],
    );

    res.status(201).json({
      lien: {
        id: lienId,
        statut: 'EN_ATTENTE',
        invitePar: aidantId,
        cree_le: inserted.rows[0].cree_le,
        patient,
      },
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({ error: 'Un lien patient est déjà associé à ce compte aidant' });
      return;
    }
    throw error;
  }
});

// 3. Accepter uniquement une invitation envoyée par le patient (invite_par === patient_id)
router.post('/lien/:lienId/accepter', async (req: Request, res: Response) => {
  const idParsed = uuidSchema.safeParse(req.params.lienId);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Identifiant de lien invalide', details: idParsed.error.issues });
    return;
  }

  const courant = await pool.query<{
    statut: 'EN_ATTENTE' | 'ACCEPTE';
    invite_par: string | null;
    patient_id: string;
  }>(
    'SELECT statut, invite_par, patient_id FROM liens_aidant WHERE id = $1 AND aidant_id = $2',
    [idParsed.data, req.user!.id],
  );
  const lienCourant = courant.rows[0];

  if (!lienCourant) {
    res.status(404).json({ error: 'Lien aidant introuvable' });
    return;
  }

  // Seule une invitation initiée par le PATIENT (invite_par === patient_id) peut être acceptée par l'aidant.
  if (
    lienCourant.statut !== 'ACCEPTE' &&
    (!lienCourant.invite_par || lienCourant.invite_par !== lienCourant.patient_id)
  ) {
    res.status(403).json({
      error: 'Seule une invitation envoyée par le patient peut être acceptée ici',
    });
    return;
  }

  if (lienCourant.statut === 'EN_ATTENTE') {
    await pool.query(
      `UPDATE liens_aidant
       SET statut = 'ACCEPTE'
       WHERE id = $1 AND aidant_id = $2 AND invite_par = patient_id`,
      [idParsed.data, req.user!.id],
    );
  }

  const lien = await getLienPourAidant(req.user!.id);
  res.status(200).json({
    message: 'Lien aidant accepté',
    lien: lien ? formatLien(lien) : null,
  });
});

// 4. Refuser ou dissocier un lien aidant (suppression immédiate)
router.delete('/lien/:lienId', async (req: Request, res: Response) => {
  const idParsed = uuidSchema.safeParse(req.params.lienId);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Identifiant de lien invalide', details: idParsed.error.issues });
    return;
  }

  const deleted = await pool.query(
    'DELETE FROM liens_aidant WHERE id = $1 AND aidant_id = $2',
    [idParsed.data, req.user!.id],
  );

  if (deleted.rowCount === 0) {
    res.status(404).json({ error: 'Lien aidant introuvable' });
    return;
  }

  res.status(200).json({ message: 'Lien aidant supprimé' });
});

// 5. Consulter le planning des prises du patient en lecture seule stricte (sans ordonnances privées)
router.get('/planning', async (req: Request, res: Response) => {
  const lien = await getLienPourAidant(req.user!.id);
  if (!lien) {
    res.status(404).json({ error: 'Aucun patient lié à ce compte aidant' });
    return;
  }

  if (lien.statut !== 'ACCEPTE') {
    res.status(403).json({ error: 'Veuillez accepter le lien avant de consulter le planning' });
    return;
  }

  const prisesRes = await pool.query(
    `SELECT id,
            serie_id,
            medicament_nom,
            dosage,
            heure_prevue,
            statut,
            rappel_actif
     FROM prises
     WHERE patient_id = $1
     ORDER BY heure_prevue ASC
     LIMIT 100`,
    [lien.patient_id],
  );

  res.status(200).json({
    patient: {
      id: lien.patient_id,
      nom: lien.patient_nom,
      email: lien.patient_email,
    },
    prises: prisesRes.rows,
    ordonnances: [],
  });
});

// 6. Envoyer une notification push FCM de rappel doux au patient lié (ne modifie aucune prise)
router.post('/rappel', async (req: Request, res: Response) => {
  const parsed = rappelPushSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de rappel invalides', details: parsed.error.issues });
    return;
  }

  const lien = await getLienPourAidant(req.user!.id);
  if (!lien || lien.statut !== 'ACCEPTE') {
    res.status(403).json({ error: 'Lien patient non actif' });
    return;
  }

  const aidantRes = await pool.query<{ nom: string }>(
    'SELECT nom FROM utilisateurs WHERE id = $1',
    [req.user!.id],
  );
  const aidantNom = aidantRes.rows[0]?.nom ?? 'Votre aidant';

  const tokensRes = await pool.query<{ fcm_token: string }>(
    'SELECT fcm_token FROM fcm_tokens WHERE user_id = $1',
    [lien.patient_id],
  );
  const tokens = tokensRes.rows.map((r) => r.fcm_token);

  const { medicamentNom, dosage, heurePrevue } = parsed.data;
  const detailMed = dosage ? `${medicamentNom} (${dosage})` : medicamentNom;
  const suffixeHeure = heurePrevue ? ` prévu à ${heurePrevue}` : '';

  const resultat = await envoyerNotificationPush({
    tokens,
    title: `Rappel de ${aidantNom}`,
    body: `N'oubliez pas votre prise : ${detailMed}${suffixeHeure}.`,
    data: {
      type: 'RAPPEL_AIDANT',
      patientId: lien.patient_id,
      medicamentNom,
    },
  });

  if (resultat.invalides.length > 0) {
    await pool.query('DELETE FROM fcm_tokens WHERE fcm_token = ANY($1::text[])', [
      resultat.invalides,
    ]);
  }

  res.status(200).json({
    envoyes: resultat.mode === 'fcm_v1' ? resultat.envoyes : 0,
    mode: resultat.mode,
    message:
      resultat.envoyes > 0
        ? resultat.mode === 'simulation'
          ? `Rappel simulé pour ${lien.patient_nom} (mode dev sans clé Firebase)`
          : `Rappel envoyé à ${lien.patient_nom}`
        : `${lien.patient_nom} n'a pas encore d'appareil actif pour les notifications`,
  });
});

export default router;
