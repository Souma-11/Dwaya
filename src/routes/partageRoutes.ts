import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';
import { authenticateJWT, requireRole } from '../middlewares/auth';

const router = Router();

router.use(authenticateJWT, requireRole('PATIENT'));

const inviterAidantSchema = z.object({
  aidantEmail: z.string().trim().email(),
});

// GET /api/partage : consulter les aidants liés ou en attente du patient connecté
router.get('/', async (req: Request, res: Response) => {
  const result = await pool.query<{
    id: string;
    statut: 'EN_ATTENTE' | 'ACCEPTE';
    cree_le: string;
    aidant_id: string;
    aidant_nom: string;
    aidant_email: string;
  }>(
    `SELECT l.id,
            l.statut,
            l.cree_le,
            u.id AS aidant_id,
            u.nom AS aidant_nom,
            u.email AS aidant_email
     FROM liens_aidant l
     JOIN utilisateurs u ON u.id = l.aidant_id
     WHERE l.patient_id = $1
     ORDER BY l.cree_le DESC`,
    [req.user!.id],
  );

  res.status(200).json({
    liens: result.rows.map((r) => ({
      id: r.id,
      statut: r.statut,
      creeLe: new Date(r.cree_le).toISOString(),
      aidant: {
        id: r.aidant_id,
        nom: r.aidant_nom,
        email: r.aidant_email,
      },
    })),
  });
});

// POST /api/partage/inviter : inviter un aidant déjà inscrit par e-mail
router.post('/inviter', async (req: Request, res: Response) => {
  const parsed = inviterAidantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Adresse e-mail de l’aidant invalide' });
    return;
  }

  const aidantRes = await pool.query<{ id: string; nom: string; email: string }>(
    `SELECT id, nom, email
     FROM utilisateurs
     WHERE LOWER(email) = LOWER($1) AND role = 'AIDANT'
     LIMIT 1`,
    [parsed.data.aidantEmail],
  );

  const aidant = aidantRes.rows[0];
  if (!aidant) {
    res.status(404).json({ error: 'Aucun compte aidant inscrit avec cet e-mail' });
    return;
  }

  const existingLien = await pool.query<{ patient_id: string }>(
    'SELECT patient_id FROM liens_aidant WHERE aidant_id = $1 LIMIT 1',
    [aidant.id],
  );

  if (existingLien.rows[0]) {
    const isSamePatient = existingLien.rows[0].patient_id === req.user!.id;
    res.status(409).json({
      error: isSamePatient
        ? 'Cet aidant est déjà lié ou invité sur votre compte'
        : 'Cet aidant accompagne déjà un autre patient',
    });
    return;
  }

  const lienId = randomUUID();
  try {
    const inserted = await pool.query<{ cree_le: string }>(
      `INSERT INTO liens_aidant (id, patient_id, aidant_id, statut, invite_par)
       VALUES ($1, $2, $3, 'EN_ATTENTE', $2)
       RETURNING cree_le`,
      [lienId, req.user!.id, aidant.id],
    );

    res.status(201).json({
      lien: {
        id: lienId,
        statut: 'EN_ATTENTE',
        creeLe: new Date(inserted.rows[0].cree_le).toISOString(),
        aidant,
      },
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({ error: 'Cet aidant accompagne déjà un patient' });
      return;
    }
    throw error;
  }
});

router.post('/:lienId/accepter', async (req: Request, res: Response) => {
  const lienId = String(req.params.lienId ?? '');
  const updated = await pool.query<{ aidant_nom: string }>(
    `UPDATE liens_aidant l
     SET statut = 'ACCEPTE'
     FROM utilisateurs u
     WHERE l.id = $1
       AND l.patient_id = $2
       AND l.statut = 'EN_ATTENTE'
       AND u.id = l.aidant_id
     RETURNING u.nom AS aidant_nom`,
    [lienId, req.user!.id],
  );

  if (updated.rowCount === 0) {
    res.status(404).json({ error: 'Invitation aidant introuvable ou déjà traitée' });
    return;
  }

  res.status(200).json({
    message: 'Invitation acceptée',
    aidantNom: updated.rows[0].aidant_nom,
  });
});

// DELETE /api/partage/:lienId : révocation immédiate par suppression de la ligne en base
router.delete('/:lienId', async (req: Request, res: Response) => {
  const lienId = String(req.params.lienId ?? '');
  const deleted = await pool.query(
    'DELETE FROM liens_aidant WHERE id = $1 AND patient_id = $2',
    [lienId, req.user!.id],
  );

  if (deleted.rowCount === 0) {
    res.status(404).json({ error: 'Lien aidant introuvable' });
    return;
  }

  res.status(200).json({ message: 'Accès aidant révoqué immédiatement' });
});

export default router;