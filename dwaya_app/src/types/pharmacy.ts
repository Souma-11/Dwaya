import {COLORS, STATUT_UI, Statut} from '../constants/theme';

export type StatutStock = Statut;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface PharmacieStockBrut {
  id: string;
  nom: string;
  adresse: string;
  horaires: string | null;
  latitude: number;
  longitude: number;
  medicament: string;
  dci?: string;
  dosage: string;
  forme: string;
  statutDeclare: StatutStock;
  verifieLe: string; // ISO 8601
}

export interface PharmacieResultat extends PharmacieStockBrut {
  statutEffectif: StatutStock;
  estPerime4h: boolean;
  distanceKm: number | null;
}

/** Alias aligné sur la charte figée (`constants/theme.ts`). */
export const DWAYA_COLORS = {
  navy: COLORS.bleuNuit,
  teal: COLORS.turquoise,
  tealText: COLORS.turquoiseTexte,
  mint: COLORS.menthe,
  background: COLORS.fond,
  white: COLORS.blanc,
  textPrimary: COLORS.texte,
  textMuted: COLORS.texteSecondaire,
  border: COLORS.bordure,
  statusDisponible: COLORS.disponible,
  statusDisponibleBg: COLORS.disponibleFond,
  statusConfirmer: COLORS.aConfirmer,
  statusConfirmerBg: COLORS.aConfirmerFond,
  statusRupture: COLORS.rupture,
  statusRuptureBg: COLORS.ruptureFond,
} as const;

export const FRESHNESS_LIMIT_MS = 4 * 60 * 60 * 1000; // 4 heures

export function computeEffectiveStatus(
  statutDeclare: StatutStock,
  verifieLeIso: string,
  nowMs: number = Date.now(),
): {statutEffectif: StatutStock; estPerime4h: boolean} {
  const verifiedMs = new Date(verifieLeIso).getTime();
  const estPerime4h = Number.isNaN(verifiedMs) || nowMs - verifiedMs > FRESHNESS_LIMIT_MS;

  if (estPerime4h) {
    return {statutEffectif: 'A_CONFIRMER', estPerime4h: true};
  }
  return {statutEffectif: statutDeclare, estPerime4h: false};
}

export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(to.latitude - from.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.latitude)) *
      Math.cos(toRad(to.latitude)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const STATUS_PRIORITY: Record<StatutStock, number> = {
  DISPONIBLE: 1,
  A_CONFIRMER: 2,
  RUPTURE: 3,
};

export function sortPharmacyResults(
  items: PharmacieResultat[],
  gpsActif: boolean,
): PharmacieResultat[] {
  return [...items].sort((a, b) => {
    const prioDiff = STATUS_PRIORITY[a.statutEffectif] - STATUS_PRIORITY[b.statutEffectif];
    if (prioDiff !== 0) {
      return prioDiff;
    }
    if (gpsActif && a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    return new Date(b.verifieLe).getTime() - new Date(a.verifieLe).getTime();
  });
}

export function formatFreshnessLabel(verifieLeIso: string, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - new Date(verifieLeIso).getTime());
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) {
    return "Vérifié à l'instant";
  }
  if (diffMin < 60) {
    return `Vérifié il y a ${diffMin} min`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours <= 4) {
    return `Vérifié il y a ${diffHours} h`;
  }
  if (diffHours < 48) {
    return `Vérifié il y a ${diffHours} h`;
  }
  return `Vérifié il y a ${Math.floor(diffHours / 24)} jours`;
}

export function getStatusMeta(statut: StatutStock): {
  label: string;
  color: string;
  bgColor: string;
  markerHex: string;
} {
  const meta = STATUT_UI[statut];
  return {
    label: meta.label,
    color: meta.color,
    bgColor: meta.bg,
    markerHex: meta.color,
  };
}
