import { Router } from 'express';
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
  dosage: string;
  forme: string;
  statutDeclare: StatutStock;
  statutEffectif: StatutStock;
  estPerime4h: boolean;
  verifieLe: Date | string;
}

const STATUT_PRIORITY: Record<StatutStock, number> = {
  DISPONIBLE: 0,
  A_CONFIRMER: 1,
  RUPTURE: 2,
};

function parseCoordinate(raw: unknown, min: number, max: number): number | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return null;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    return null;
  }
  return value;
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
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (rawQuery.length < 2) {
      res.status(400).json({ error: 'Le paramètre q doit contenir au moins 2 caractères.' });
      return;
    }

    const userLat = parseCoordinate(req.query.lat, -90, 90);
    const userLng = parseCoordinate(req.query.lng, -180, 180);
    const hasUserLocation = userLat !== null && userLng !== null;

    const pattern = `%${rawQuery}%`;
    const result = await pool.query<SearchRow>(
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
       WHERE m.nom ILIKE $1 OR m.dosage ILIKE $1`,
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

        return {
          id: row.id,
          nom: row.nom,
          adresse: row.adresse,
          horaires: row.horaires,
          latitude: lat,
          longitude: lng,
          medicament: row.medicament,
          dosage: row.dosage,
          forme: row.forme,
          statutDeclare: row.statutDeclare,
          statutEffectif: row.statutEffectif,
          estPerime4h: Boolean(row.estPerime4h),
          verifieLe: new Date(row.verifieLe).toISOString(),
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

        const timeDiff = Date.parse(b.verifieLe) - Date.parse(a.verifieLe);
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