// ============================================================
// DWAYA – Formatage des dates (toujours à l'heure de Tunis)
// ============================================================
import {TIMEZONE} from '../constants';
import {Prise} from '../types';

export interface GroupeJour {
  cle: string;
  jour: string;
  prises: Prise[];
}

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

export const formatTime = (iso: string | null | undefined): string => {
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

export const getTodayTunisIso = (now: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find(p => p.type === 'year')?.value ?? '2026';
    const m = parts.find(p => p.type === 'month')?.value ?? '01';
    const d = parts.find(p => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date(now.getTime() + 3600 * 1000).toISOString().slice(0, 10);
  }
};

export const cleJourTunis = (date: Date): string => getTodayTunisIso(date);

export const formatJourCourtTunis = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: TIMEZONE,
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
};

export const isValidIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

export const groupPrisesParJour = (prises: Prise[]): GroupeJour[] => {
  const groupes = new Map<string, Prise[]>();

  prises.forEach(prise => {
    const date = prise.heurePrevue
      ? new Date(prise.heurePrevue)
      : new Date();
    let jour: string;
    try {
      jour = new Intl.DateTimeFormat('fr-FR', {
        timeZone: TIMEZONE,
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch {
      jour = prise.heurePrevue ?? '';
    }
    const list = groupes.get(jour) ?? [];
    list.push(prise);
    groupes.set(jour, list);
  });

  return Array.from(groupes.entries()).map(([jour, items]) => ({
    cle: jour,
    jour,
    prises: items,
  }));
};
