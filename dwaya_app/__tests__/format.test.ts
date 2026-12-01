import {formatRelative, isStale} from '../src/utils/format';

const NOW = new Date('2026-11-28T12:00:00Z').getTime();
const ago = (min: number) => new Date(NOW - min * 60000).toISOString();

describe('formatRelative', () => {
  it.each([
    [0, "à l'instant"],
    [12, 'il y a 12 min'],
    [180, 'il y a 3 h'],
    [60 * 24 * 2, 'il y a 2 j'],
  ])('%i min', (min, attendu) => {
    expect(formatRelative(ago(min), NOW)).toBe(attendu);
  });
});

describe('isStale (fraîcheur 4 h)', () => {
  it('3 h 59 : à jour', () => expect(isStale(ago(239), 4, NOW)).toBe(false));
  it('4 h 01 : périmé', () => expect(isStale(ago(241), 4, NOW)).toBe(true));
});
