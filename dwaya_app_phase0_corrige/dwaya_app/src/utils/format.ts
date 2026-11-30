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
