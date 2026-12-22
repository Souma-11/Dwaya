const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 2026-11-29 » devient « 29 nov. 2026 ». */
export function dateFr(iso: string): string {
  const [a, m, j] = iso.slice(0, 10).split('-').map(Number);
  return MOIS[m - 1] ? `${j} ${MOIS[m - 1]} ${a}` : iso;
}
