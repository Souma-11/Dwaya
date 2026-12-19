/**
 * Utilitaires de conversion de temps pour le fuseau Africa/Tunis.
 *
 * La base stocke les prises en `TIMESTAMPTZ` (UTC) et l'application mobile
 * affiche toujours l'heure de Tunis. Les helpers ci-dessous evitent toute
 * dependance externe et s'appuient sur `Intl.DateTimeFormat`, qui applique
 * correctement l'offset historique et futur du fuseau.
 */

export const TUNIS_TIME_ZONE = 'Africa/Tunis';

export interface TunisDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TUNIS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const HEURE_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function readPart(parts: Intl.DateTimeFormatPart[], type: string): number {
  return Number(parts.find((part) => part.type === type)?.value ?? '0');
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Decoupe un instant en composants calendaires du fuseau Africa/Tunis. */
export function getTunisParts(value: Date | string): TunisDateTimeParts {
  const parts = partsFormatter.formatToParts(asDate(value));
  return {
    year: readPart(parts, 'year'),
    month: readPart(parts, 'month'),
    day: readPart(parts, 'day'),
    hour: readPart(parts, 'hour'),
    minute: readPart(parts, 'minute'),
    second: readPart(parts, 'second'),
  };
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

/** Date locale tunisienne au format `YYYY-MM-DD`. */
export function formatTunisDate(value: Date | string): string {
  const parts = getTunisParts(value);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** Heure locale tunisienne au format `HH:mm`. */
export function formatTunisTime(value: Date | string): string {
  const parts = getTunisParts(value);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

/** Valide une heure `HH:mm` sur 24 heures. */
export function parseHeureTunis(value: string): { hour: number; minute: number } | null {
  const match = HEURE_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

/** Decale une date calendaire tunisienne d'un nombre de jours. */
export function addDaysToTunisDate(
  parts: Pick<TunisDateTimeParts, 'year' | 'month' | 'day'>,
  days: number,
): { year: number; month: number; day: number } {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/**
 * Convertit une heure murale de Tunis (annee, mois, jour, heure, minute) en
 * instant UTC. L'algorithme converge en comparant la representation locale
 * obtenue a la cible, ce qui reste correct meme si le fuseau change d'offset.
 */
export function tunisWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  let guess = targetUtc;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = partsFormatter.formatToParts(new Date(guess));
    const representedUtc = Date.UTC(
      readPart(parts, 'year'),
      readPart(parts, 'month') - 1,
      readPart(parts, 'day'),
      readPart(parts, 'hour'),
      readPart(parts, 'minute'),
    );
    const delta = targetUtc - representedUtc;
    if (delta === 0) {
      break;
    }
    guess += delta;
  }

  return new Date(guess);
}

/** Vrai si la valeur est une heure `HH:mm` valide. */
export function isValidHeureTunis(value: string): boolean {
  return HEURE_PATTERN.test(value);
}
