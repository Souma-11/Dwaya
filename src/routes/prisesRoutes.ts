import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';
import { authenticateJWT, requireRole } from '../middlewares/auth';

const router = Router();
const uuidSchema = z.string().uuid();

router.use(authenticateJWT, requireRole('PATIENT'));

const createSerieSchema = z.object({
  medicamentNom: z.string().trim().min(2).max(120),
  dosage: z.string().trim().min(1).max(80),
  heure: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:mm attendu'),
  dateDebut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rappelActif: z.boolean().optional().default(true),
});

const patchPriseSchema = z.object({
  statut: z.enum(['PREVU', 'A_PRENDRE', 'PRIS']).optional(),
  rappelActif: z.boolean().optional(),
});

interface PriseRow {
  id: string;
  serie_id: string;
  medicament_nom: string;
  dosage: string;
  heure_prevue: Date | string;
  statut: 'PREVU' | 'A_PRENDRE' | 'PRIS';
  rappel_actif: boolean;
  rappel_envoye_le: Date | string | null;
}

function getTodayTunisDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function formatPrise(row: PriseRow) {
  const dateObj = new Date(row.heure_prevue);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dateObj);
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return {
    id: row.id,
    serieId: row.serie_id,
    medicamentNom: row.medicament_nom,
    dosage: row.dosage,
    heurePrevue: dateObj.toISOString(),
    dateTunis: `${pick('year')}-${pick('month')}-${pick('day')}`,
    heureTunis: `${pick('hour')}:${pick('minute')}`,
    statut: row.statut,
    rappelActif: row.rappel_actif,
    rappelEnvoyeLe: row.rappel_envoye_le
      ? new Date(row.rappel_envoye_le).toISOString()
      : null,
  };
}

// GET /api/prises : planning des prises et résumé par série
router.get('/', async (req: Request, res: Response) => {
  const result = await pool.query<PriseRow>(
    `SELECT id, serie_id, medicament_nom, dosage, heure_prevue, statut, rappel_actif, rappel_envoye_le
     FROM prises
     WHERE patient_id = $1
     ORDER BY heure_prevue ASC`,
    [req.user!.id],
  );

  const prises = result.rows.map(formatPrise);

  const seriesMap = new Map<
    string,
    {
      serieId: string;
      medicamentNom: string;
      dosage: string;
      heureTunis: string;
      dateDebut: string;
      dateFin: string;
      totalPrises: number;
      prisesEffectuees: number;
    }
  >();

  for (const p of prises) {
    const existing = seriesMap.get(p.serieId);
    if (!existing) {
      seriesMap.set(p.serieId, {
        serieId: p.serieId,
        medicamentNom: p.medicamentNom,
        dosage: p.dosage,
        heureTunis: p.heureTunis,
        dateDebut: p.dateTunis,
        dateFin: p.dateTunis,
        totalPrises: 1,
        prisesEffectuees: p.statut === 'PRIS' ? 1 : 0,
      });
    } else {
      if (p.dateTunis < existing.dateDebut) existing.dateDebut = p.dateTunis;
      if (p.dateTunis > existing.dateFin) existing.dateFin = p.dateTunis;
      existing.totalPrises += 1;
      if (p.statut === 'PRIS') existing.prisesEffectuees += 1;
    }
  }

  const todayTunis = getTodayTunisDate();
  const series = Array.from(seriesMap.values()).map((s) => ({
    ...s,
    estTerminee: s.dateFin < todayTunis || s.prisesEffectuees === s.totalPrises,
  }));

  res.status(200).json({ prises, series });
});

// POST /api/prises : génère les occurrences sur 7 jours avec un serie_id commun
router.post('/', async (req: Request, res: Response) => {
  const parsed = createSerieSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Données de traitement invalides',
      details: parsed.error.issues,
    });
    return;
  }

  const { medicamentNom, dosage, heure, rappelActif } = parsed.data;
  const dateDebut = parsed.data.dateDebut ?? getTodayTunisDate();
  const serieId = randomUUID();
  const createdRows: PriseRow[] = [];

  for (let jour = 0; jour < 7; jour += 1) {
    const dateJour = addDaysToIsoDate(dateDebut, jour);
    // Tunisie = UTC+1 toute l'année (Africa/Tunis)
    const heurePrevueIso = `${dateJour}T${heure}:00+01:00`;
    const priseId = randomUUID();

    const inserted = await pool.query<PriseRow>(
      `INSERT INTO prises
         (id, patient_id, serie_id, medicament_nom, dosage, heure_prevue, statut, rappel_actif, rappel_tentatives)
       VALUES ($1, $2, $3, $4, $5, $6, 'PREVU', $7, 0)
       RETURNING id, serie_id, medicament_nom, dosage, heure_prevue, statut, rappel_actif, rappel_envoye_le`,
      [priseId, req.user!.id, serieId, medicamentNom, dosage, heurePrevueIso, rappelActif],
    );
    createdRows.push(inserted.rows[0]);
  }

  const dateFinSerie = addDaysToIsoDate(dateDebut, 6);
  res.status(201).json({
    serieId,
    dateDebut,
    dateFinSerie,
    prises: createdRows.map(formatPrise),
  });
});

// PATCH /api/prises/:id : Marquer Pris ou activer/désactiver le rappel
router.patch('/:id', async (req: Request, res: Response) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Identifiant de prise invalide', details: idParsed.error.issues });
    return;
  }

  const parsed = patchPriseSchema.safeParse(req.body ?? { statut: 'PRIS' });
  if (!parsed.success) {
    res.status(400).json({
      error: 'Paramètres de mise à jour invalides',
      details: parsed.error.issues,
    });
    return;
  }

  const statut = parsed.data.statut ?? (parsed.data.rappelActif === undefined ? 'PRIS' : undefined);
  const rappelActif = parsed.data.rappelActif;

  const updated = await pool.query<PriseRow>(
    `UPDATE prises
     SET statut = COALESCE($1, statut),
         rappel_actif = COALESCE($2, rappel_actif)
     WHERE id = $3 AND patient_id = $4
     RETURNING id, serie_id, medicament_nom, dosage, heure_prevue, statut, rappel_actif, rappel_envoye_le`,
    [statut ?? null, rappelActif ?? null, idParsed.data, req.user!.id],
  );

  if (updated.rowCount === 0) {
    res.status(404).json({ error: 'Prise introuvable' });
    return;
  }

  res.status(200).json({ prise: formatPrise(updated.rows[0]) });
});

// DELETE /api/prises/serie/:serieId : suppression de toute la série (7 jours)
router.delete('/serie/:serieId', async (req: Request, res: Response) => {
  const serieParsed = uuidSchema.safeParse(req.params.serieId);
  if (!serieParsed.success) {
    res.status(400).json({ error: 'Identifiant de série invalide', details: serieParsed.error.issues });
    return;
  }

  const deleted = await pool.query(
    'DELETE FROM prises WHERE serie_id = $1 AND patient_id = $2',
    [serieParsed.data, req.user!.id],
  );

  if (deleted.rowCount === 0) {
    res.status(404).json({ error: 'Série introuvable' });
    return;
  }

  res.status(200).json({ message: 'Série supprimée', supprimes: deleted.rowCount });
});

// DELETE /api/prises/:id : suppression d'une prise unitaire
router.delete('/:id', async (req: Request, res: Response) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Identifiant de prise invalide', details: idParsed.error.issues });
    return;
  }

  const deleted = await pool.query(
    'DELETE FROM prises WHERE id = $1 AND patient_id = $2',
    [idParsed.data, req.user!.id],
  );

  if (deleted.rowCount === 0) {
    res.status(404).json({ error: 'Prise introuvable' });
    return;
  }

  res.status(200).json({ message: 'Prise supprimée' });
});

export default router;
