import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';

const router = Router();

type StatutStock = 'DISPONIBLE' | 'RUPTURE' | 'A_CONFIRMER';

interface SearchRow {
  id: string;
  nom: string;
  adresse: string;
  horaires: string | null;
  latitude: number | string;
  longitude: number | string;
  medicament: string;
  dci: string;
  dosage: string;
  forme: string;
  statutDeclare: StatutStock;
  statutEffectif: StatutStock;
  estPerime4h: boolean;
  verifieLe: Date | string;
}

const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, 'Le paramètre q doit contenir au moins 2 caractères.')
    .max(120, 'Le paramètre q ne doit pas dépasser 120 caractères.'),
});

const STATUT_PRIORITY: Record<StatutStock, number> = {
  DISPONIBLE: 0,
  A_CONFIRMER: 1,
  RUPTURE: 2,
};

function parseOptionalCoordinate(
  raw: unknown,
  min: number,
  max: number,
): { ok: true; value: number | null } | { ok: false } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < min || value > max) {
    return { ok: false };
  }
  return { ok: true, value };
}

function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadiusKm = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const a = Math.min(
    1,
    sinDLat * sinDLat +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinDLon * sinDLon,
  );
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((earthRadiusKm * c).toFixed(1));
}

router.get('/', async (req, res, next) => {
  try {
    const parsedQ = searchQuerySchema.safeParse({
      q: typeof req.query.q === 'string' ? req.query.q : '',
    });
    if (!parsedQ.success) {
      res.status(400).json({
        error: parsedQ.error.issues[0]?.message ?? 'Paramètre q invalide.',
        details: parsedQ.error.issues,
      });
      return;
    }

    const latParsed = parseOptionalCoordinate(req.query.lat, -90, 90);
    const lngParsed = parseOptionalCoordinate(req.query.lng, -180, 180);
    if (!latParsed.ok || !lngParsed.ok) {
      res.status(400).json({
        error: 'Paramètres GPS invalides (lat entre -90 et 90, lng entre -180 et 180).',
      });
      return;
    }

    const userLat = latParsed.value;
    const userLng = lngParsed.value;
    const hasUserLocation = userLat !== null && userLng !== null;

    const pattern = `%${parsedQ.data.q}%`;
    const result = await pool.query<SearchRow>(
      `SELECT
         p.id::text || ':' || m.id::text AS id,
         p.nom,
         p.adresse,
         p.horaires,
         p.latitude,
         p.longitude,
         m.nom AS medicament,
         COALESCE(m.dci, '') AS dci,
         m.dosage,
         m.forme,
         s.statut AS "statutDeclare",
         s.verifie_le AS "verifieLe",
         (s.verifie_le < NOW() - INTERVAL '4 hours') AS "estPerime4h",
         CASE
           WHEN s.statut IN ('DISPONIBLE', 'RUPTURE')
                AND s.verifie_le < NOW() - INTERVAL '4 hours'
             THEN 'A_CONFIRMER'
           ELSE s.statut::text
         END AS "statutEffectif"
       FROM stocks s
       JOIN pharmacies p ON p.id = s.pharmacie_id
       JOIN medicaments m ON m.id = s.medicament_id
       WHERE m.nom ILIKE $1 OR COALESCE(m.dci, '') ILIKE $1 OR m.dosage ILIKE $1`,
      [pattern],
    );

    const resultats = result.rows
      .map((row) => {
        const lat = Number(row.latitude);
        const lng = Number(row.longitude);
        const distanceKm =
          hasUserLocation && Number.isFinite(lat) && Number.isFinite(lng)
            ? haversineDistanceKm(userLat, userLng, lat, lng)
            : null;
        const verifieDate = new Date(row.verifieLe);
        const verifieLe = Number.isNaN(verifieDate.getTime())
          ? String(row.verifieLe)
          : verifieDate.toISOString();

        return {
          id: row.id,
          nom: row.nom,
          adresse: row.adresse,
          horaires: row.horaires,
          latitude: lat,
          longitude: lng,
          medicament: row.medicament,
          dci: row.dci,
          dosage: row.dosage,
          forme: row.forme,
          statutDeclare: row.statutDeclare,
          statutEffectif: row.statutEffectif,
          estPerime4h: Boolean(row.estPerime4h),
          verifieLe,
          distanceKm,
        };
      })
      .sort((a, b) => {
        const priorityDiff =
          (STATUT_PRIORITY[a.statutEffectif] ?? 2) -
          (STATUT_PRIORITY[b.statutEffectif] ?? 2);
        if (priorityDiff !== 0) {
          return priorityDiff;
        }

        if (a.distanceKm !== null && b.distanceKm !== null) {
          const distDiff = a.distanceKm - b.distanceKm;
          if (distDiff !== 0) {
            return distDiff;
          }
        }

        const bMs = Date.parse(b.verifieLe);
        const aMs = Date.parse(a.verifieLe);
        const timeDiff =
          (Number.isNaN(bMs) ? 0 : bMs) - (Number.isNaN(aMs) ? 0 : aMs);
        if (timeDiff !== 0) {
          return timeDiff;
        }

        return (
          a.nom.localeCompare(b.nom, 'fr') ||
          a.medicament.localeCompare(b.medicament, 'fr')
        );
      });

    res.status(200).json({ resultats });
  } catch (error) {
    next(error);
  }
});

export default router;
