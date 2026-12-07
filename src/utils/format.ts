// ============================================================
// DWAYA – Formatage des dates (toujours à l'heure de Tunis)
// ============================================================
import {TIMEZONE} from '../constants';
import {Prise} from '../types';

export const formatDateTime = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: TIMEZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

export const formatTime = (iso: string | null): string => {
  if (!iso) {
    return '—';
  }
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

/** « à l'instant », « il y a 12 min », « il y a 3 h », « il y a 2 j ». */
export const formatRelative = (iso: string, now: number = Date.now()): string => {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) {
    return "à l'instant";
  }
  if (min < 60) {
    return `il y a ${min} min`;
  }
  const h = Math.floor(min / 60);
  if (h < 24) {
    return `il y a ${h} h`;
  }
  return `il y a ${Math.floor(h / 24)} j`;
};

/** Vrai si la dernière vérification dépasse le seuil de fraîcheur (4 h par défaut). */
export const isStale = (iso: string, hours: number, now: number = Date.now()): boolean =>
  now - new Date(iso).getTime() > hours * 3600 * 1000;

/** « lundi 8 décembre » (date d'une prise, à l'heure de Tunis). */
export const formatJour = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

/** Clé de jour calendaire (AAAA-MM-JJ) calculée à l'heure de Tunis. */
export const cleJourTunis = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('fr-CA', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

export interface GroupeJour {
  /** Clé AAAA-MM-JJ (heure de Tunis). */
  cle: string;
  /** Libellé affiché : « lundi 8 décembre ». */
  jour: string;
  prises: Prise[];
}

/** Prises triées par heure puis regroupées par jour calendaire (heure de Tunis). */
export const groupPrisesParJour = (prises: Prise[]): GroupeJour[] => {
  const tri = [...prises].sort(
    (a, b) => new Date(a.heurePrevue).getTime() - new Date(b.heurePrevue).getTime(),
  );
  const groupes: GroupeJour[] = [];
  const index = new Map<string, GroupeJour>();
  for (const p of tri) {
    const cle = cleJourTunis(p.heurePrevue);
    let g = index.get(cle);
    if (!g) {
      g = {cle, jour: formatJour(p.heurePrevue), prises: []};
      index.set(cle, g);
      groupes.push(g);
    }
    g.prises.push(p);
  }
  return groupes;
};
