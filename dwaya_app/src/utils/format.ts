// ============================================================
// DWAYA – Formatage des dates (toujours à l'heure de Tunis)
// ============================================================
import {TIMEZONE} from '../constants';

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
