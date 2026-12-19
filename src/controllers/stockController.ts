import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';

const uuidSchema = z.string().uuid();
const updateStatutSchema = z
  .object({
    statut: z.enum(['DISPONIBLE', 'RUPTURE', 'A_CONFIRMER']),
  })
  .strict();

export async function getPharmacyStock(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const pharmParsed = uuidSchema.safeParse(req.params.pharmId);
    if (!pharmParsed.success) {
      res.status(400).json({
        error: 'Invalid pharmacy ID',
        message: 'Identifiant de pharmacie invalide.',
        details: pharmParsed.error.issues,
      });
      return;
    }

    const result = await pool.query(
      `SELECT
         m.id,
         m.nom,
         COALESCE(m.dci, '') AS dci,
         m.dosage,
         m.forme,
         s.statut,
         s.verifie_le AS "verifieLe",
         s.pharmacie_id AS "pharmacieId"
       FROM stocks s
       JOIN medicaments m ON m.id = s.medicament_id
       WHERE s.pharmacie_id = $1
       ORDER BY m.nom ASC`,
      [pharmParsed.data],
    );

    res.status(200).json({ data: result.rows });
  } catch (error) {
    next(error);
  }
}

export async function updateStockStatut(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const pharmParsed = uuidSchema.safeParse(req.params.pharmId);
    const medParsed = uuidSchema.safeParse(req.params.medId);
    if (!pharmParsed.success || !medParsed.success) {
      res.status(400).json({
        error: 'Invalid ID parameter',
        message: 'Identifiant invalide.',
      });
      return;
    }

    const bodyParsed = updateStatutSchema.safeParse(req.body);
    if (!bodyParsed.success) {
      res.status(400).json({
        error: 'Invalid stock status',
        message: 'Statut invalide (DISPONIBLE, RUPTURE ou A_CONFIRMER attendu).',
        details: bodyParsed.error.issues,
      });
      return;
    }

    const result = await pool.query(
      `WITH updated AS (
         UPDATE stocks
         SET statut = $1, verifie_le = NOW()
         WHERE pharmacie_id = $2 AND medicament_id = $3
         RETURNING pharmacie_id, medicament_id, statut, verifie_le
       )
       SELECT
         m.id,
         m.nom,
         COALESCE(m.dci, '') AS dci,
         m.dosage,
         m.forme,
         u.statut,
         u.verifie_le AS "verifieLe",
         u.pharmacie_id AS "pharmacieId"
       FROM updated u
       JOIN medicaments m ON m.id = u.medicament_id`,
      [bodyParsed.data.statut, pharmParsed.data, medParsed.data],
    );

    if (result.rowCount === 0) {
      res.status(404).json({
        error: 'Medication not found in pharmacy stock',
        message: 'Médicament introuvable.',
      });
      return;
    }

    res.status(200).json({ data: result.rows[0] });
  } catch (error) {
    next(error);
  }
}
