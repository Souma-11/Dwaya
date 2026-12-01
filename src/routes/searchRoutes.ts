import { Router } from 'express';
import { pool } from '../config/db';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (rawQuery.length < 2) {
      res.status(400).json({ error: 'Le paramètre q doit contenir au moins 2 caractères.' });
      return;
    }

    const pattern = `%${rawQuery}%`;
    const result = await pool.query(
      `SELECT
         p.id::text || ':' || m.id::text AS id,
         p.nom,
         p.adresse,
         p.horaires,
         p.latitude,
         p.longitude,
         m.nom AS medicament,
         m.dosage,
         m.forme,
         s.statut AS "statutDeclare",
         s.verifie_le AS "verifieLe"
       FROM stocks s
       JOIN pharmacies p ON p.id = s.pharmacie_id
       JOIN medicaments m ON m.id = s.medicament_id
       WHERE m.nom ILIKE $1 OR m.dosage ILIKE $1
       ORDER BY p.nom ASC, m.nom ASC`,
      [pattern],
    );

    res.status(200).json({
      resultats: result.rows.map((row) => ({
        ...row,
        verifieLe: new Date(row.verifieLe).toISOString(),
      })),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
