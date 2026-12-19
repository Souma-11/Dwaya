import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool } from '../config/db';
import {
  addDaysToTunisDate,
  formatTunisDate,
  formatTunisTime,
  getTunisParts,
  parseHeureTunis,
  tunisWallClockToUtc,
} from '../utils/tunisTime';

const STATUTS = ['PREVU', 'A_PRENDRE', 'PRIS'] as const;
export type StatutPrise = (typeof STATUTS)[number];

/** Nombre de jours couverts par une serie de traitement (F4). */
const JOURS_SERIE = 7;

const uuidSchema = z.string().uuid();

const createSerieSchema = z
  .object({
    medicamentNom: z.string().trim().min(2).max(150),
    dosage: z.string().trim().min(1).max(100),
    heure: z
      .string()
      .trim()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Heure attendue au format HH:mm'),
    rappelActif: z.boolean().optional(),
  })
  .strict();

const updatePriseSchema = z
  .object({
    statut: z.enum(STATUTS).optional(),
    rappelActif: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.statut !== undefined || value.rappelActif !== undefined, {
    message: 'Au moins un champ statut ou rappelActif est requis',
  });

interface PriseRow {
  id: string;
  serie_id: string;
  medicament_nom: string;
  dosage: string;
  heure_prevue: Date | string;
  statut: StatutPrise;
  rappel_actif: boolean;
  rappel_envoye_le: Date | string | null;
}

interface SerieRow {
  serie_id: string;
  medicament_nom: string;
  dosage: string;
  premiere_prise: Date | string;
  derniere_prise: Date | string;
  total_prises: number | string;
  prises_effectuees: number | string;
}

interface PrisePatient {
  id: string;
  serieId: string;
  medicamentNom: string;
  dosage: string;
  heurePrevue: string;
  dateTunis: string;
  heureTunis: string;
  statut: StatutPrise;
  rappelActif: boolean;
  rappelEnvoyeLe: string | null;
}

interface SerieTraitement {
  serieId: string;
  medicamentNom: string;
  dosage: string;
  heureTunis: string;
  dateDebut: string;
  dateFin: string;
  totalPrises: number;
  prisesEffectuees: number;
  estTerminee: boolean;
}

const PRISE_COLUMNS = `id, serie_id, medicament_nom, dosage, heure_prevue,
                       statut, rappel_actif, rappel_envoye_le`;

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function toNumber(value: number | string): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatPrise(row: PriseRow): PrisePatient {
  const heurePrevue = asDate(row.heure_prevue);
  return {
    id: row.id,
    serieId: row.serie_id,
    medicamentNom: row.medicament_nom,
    dosage: row.dosage,
    heurePrevue: heurePrevue.toISOString(),
    dateTunis: formatTunisDate(heurePrevue),
    heureTunis: formatTunisTime(heurePrevue),
    statut: row.statut,
    rappelActif: row.rappel_actif,
    rappelEnvoyeLe: row.rappel_envoye_le
      ? asDate(row.rappel_envoye_le).toISOString()
      : null,
  };
}

function formatSerie(row: SerieRow): SerieTraitement {
  const premiere = asDate(row.premiere_prise);
  const derniere = asDate(row.derniere_prise);
  const totalPrises = toNumber(row.total_prises);
  const prisesEffectuees = toNumber(row.prises_effectuees);

  return {
    serieId: row.serie_id,
    medicamentNom: row.medicament_nom,
    dosage: row.dosage,
    heureTunis: formatTunisTime(premiere),
    dateDebut: formatTunisDate(premiere),
    dateFin: formatTunisDate(derniere),
    totalPrises,
    prisesEffectuees,
    estTerminee:
      derniere.getTime() < Date.now() ||
      (totalPrises > 0 && prisesEffectuees >= totalPrises),
  };
}

function readParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? String(raw[0]) : String(raw);
}

/**
 * Traduit les erreurs PostgreSQL connues en reponses HTTP explicites sans
 * jamais exposer de details SQL. Les autres erreurs partent vers le handler
 * global.
 */
function respondSqlError(error: unknown, res: Response, next: NextFunction): void {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (code === '22P02') {
    res.status(400).json({ error: 'Identifiant ou valeur invalide.' });
    return;
  }
  if (code === '23503') {
    res.status(409).json({ error: 'Reference invalide pour cette operation.' });
    return;
  }
  if (code === '23505') {
    res.status(409).json({ error: 'Cette prise existe deja.' });
    return;
  }
  if (code === '23514' || code === '22007' || code === '22008') {
    res.status(400).json({ error: 'Valeur de date ou de statut invalide.' });
    return;
  }
  next(error);
}

function invalidBody(res: Response, details: unknown): void {
  res.status(400).json({ error: 'Donnees invalides.', details });
}

/** GET /api/prises — planning complet du patient connecte. */
export async function getPrises(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const patientId = req.user!.id;

    const prisesResult = await pool.query<PriseRow>(
      `SELECT ${PRISE_COLUMNS}
       FROM prises
       WHERE patient_id = $1
       ORDER BY heure_prevue ASC, medicament_nom ASC`,
      [patientId],
    );

    const seriesResult = await pool.query<SerieRow>(
      `SELECT serie_id,
              MIN(medicament_nom) AS medicament_nom,
              MIN(dosage) AS dosage,
              MIN(heure_prevue) AS premiere_prise,
              MAX(heure_prevue) AS derniere_prise,
              COUNT(*)::int AS total_prises,
              COUNT(*) FILTER (WHERE statut = 'PRIS')::int AS prises_effectuees
       FROM prises
       WHERE patient_id = $1
       GROUP BY serie_id
       ORDER BY MAX(heure_prevue) DESC`,
      [patientId],
    );

    res.status(200).json({
      prises: prisesResult.rows.map(formatPrise),
      series: seriesResult.rows.map(formatSerie),
    });
  } catch (error) {
    respondSqlError(error, res, next);
  }
}

/**
 * POST /api/prises — cree une serie de 7 prises quotidiennes pour le patient
 * connecte, a l'heure de Tunis demandee.
 */
export async function createPriseSerie(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = createSerieSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    invalidBody(res, parsed.error.issues);
    return;
  }

  const { medicamentNom, dosage, heure } = parsed.data;
  const rappelActif = parsed.data.rappelActif ?? true;
  const time = parseHeureTunis(heure);
  if (!time) {
    res.status(400).json({ error: 'Heure invalide : format HH:mm attendu.' });
    return;
  }

  const patientId = req.user!.id;
  const serieId = randomUUID();
  const today = getTunisParts(new Date());
  const occurrences: Date[] = [];

  for (let dayOffset = 0; dayOffset < JOURS_SERIE; dayOffset += 1) {
    const day = addDaysToTunisDate(today, dayOffset);
    occurrences.push(
      tunisWallClockToUtc(day.year, day.month, day.day, time.hour, time.minute),
    );
  }

  let client: PoolClient | null = null;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const prises: PrisePatient[] = [];
    for (const heurePrevue of occurrences) {
      const id = randomUUID();
      const inserted = await client.query<PriseRow>(
        `INSERT INTO prises
           (id, patient_id, serie_id, medicament_nom, dosage, heure_prevue,
            statut, rappel_actif)
         VALUES ($1, $2, $3, $4, $5, $6, 'PREVU', $7)
         RETURNING ${PRISE_COLUMNS}`,
        [id, patientId, serieId, medicamentNom, dosage, heurePrevue, rappelActif],
      );
      const row = inserted.rows[0] ?? {
        id,
        serie_id: serieId,
        medicament_nom: medicamentNom,
        dosage,
        heure_prevue: heurePrevue,
        statut: 'PREVU' as StatutPrise,
        rappel_actif: rappelActif,
        rappel_envoye_le: null,
      };
      prises.push(formatPrise(row));
    }

    await client.query('COMMIT');

    res.status(201).json({
      serie: {
        serieId,
        medicamentNom,
        dosage,
        heureTunis: formatTunisTime(occurrences[0]),
        dateDebut: formatTunisDate(occurrences[0]),
        dateFin: formatTunisDate(occurrences[occurrences.length - 1]),
        totalPrises: prises.length,
        prisesEffectuees: 0,
        estTerminee: false,
      } satisfies SerieTraitement,
      prises,
    });
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    respondSqlError(error, res, next);
  } finally {
    client?.release();
  }
}

/** PATCH /api/prises/:id — met a jour le statut et/ou le rappel d'une prise. */
export async function updatePrise(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const idParsed = uuidSchema.safeParse(readParam(req, 'id'));
  if (!idParsed.success) {
    res.status(400).json({ error: 'Identifiant de prise invalide.' });
    return;
  }

  const parsed = updatePriseSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    invalidBody(res, parsed.error.issues);
    return;
  }

  const statut = parsed.data.statut ?? null;
  const rappelActif = parsed.data.rappelActif;

  try {
    const result = await pool.query<PriseRow>(
      `UPDATE prises
       SET statut = COALESCE($1::prise_statut, statut),
           rappel_actif = COALESCE($2::boolean, rappel_actif),
           rappel_verrouille_le = CASE
             WHEN $1::prise_statut = 'PRIS' THEN NULL
             ELSE rappel_verrouille_le
           END
       WHERE id = $3 AND patient_id = $4
       RETURNING ${PRISE_COLUMNS}`,
      [statut, rappelActif ?? null, idParsed.data, req.user!.id],
    );

    const row = result.rows[0];
    if (!row) {
      res.status(404).json({ error: 'Prise introuvable.' });
      return;
    }

    res.status(200).json(formatPrise(row));
  } catch (error) {
    respondSqlError(error, res, next);
  }
}

/** DELETE /api/prises/serie/:serieId — supprime toute une serie du patient. */
export async function deletePriseSerie(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = uuidSchema.safeParse(readParam(req, 'serieId'));
  if (!parsed.success) {
    res.status(400).json({ error: 'Identifiant de serie invalide.' });
    return;
  }

  try {
    const result = await pool.query(
      'DELETE FROM prises WHERE serie_id = $1 AND patient_id = $2 RETURNING id',
      [parsed.data, req.user!.id],
    );
    if ((result.rowCount ?? result.rows.length) === 0) {
      res.status(404).json({ error: 'Serie de traitement introuvable.' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    respondSqlError(error, res, next);
  }
}

/** DELETE /api/prises/:id — supprime une prise isolee du patient. */
export async function deletePrise(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = uuidSchema.safeParse(readParam(req, 'id'));
  if (!parsed.success) {
    res.status(400).json({ error: 'Identifiant de prise invalide.' });
    return;
  }

  try {
    const result = await pool.query(
      'DELETE FROM prises WHERE id = $1 AND patient_id = $2 RETURNING id',
      [parsed.data, req.user!.id],
    );
    if ((result.rowCount ?? result.rows.length) === 0) {
      res.status(404).json({ error: 'Prise introuvable.' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    respondSqlError(error, res, next);
  }
}
