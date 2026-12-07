import {COLORS} from '../src/constants/theme';

const lum = (hex: string) => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (u: number) => (u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4));
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('Charte graphique : contrastes (WCAG AA ≥ 4,5:1)', () => {
  it.each([
    ['texte bleu nuit sur fond', COLORS.bleuNuit, COLORS.fond],
    ['texte bleu nuit sur blanc', COLORS.texte, COLORS.blanc],
    ['bouton principal : blanc sur turquoise', COLORS.blanc, COLORS.turquoise],
    ['texte turquoise foncé sur fond', COLORS.turquoiseTexte, COLORS.fond],
    ['texte secondaire sur fond', COLORS.texteSecondaire, COLORS.fond],
    ['texte secondaire sur blanc', COLORS.texteSecondaire, COLORS.blanc],
    ['message d\'erreur sur fond', COLORS.erreur, COLORS.fond],
    ['message d\'erreur sur fond d\'erreur', COLORS.erreur, COLORS.erreurFond],
    ['menthe sur bleu nuit (en-tête)', COLORS.menthe, COLORS.bleuNuit],
    ['blanc sur bleu nuit (en-tête)', COLORS.blanc, COLORS.bleuNuit],
  ])('%s', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('contraste non-texte ≥ 3:1 pour la bordure du bouton d\u2019action dangereux (rupture)', () => {
    // WCAG 1.4.11 : les composants d'interface exigent 3:1, pas 4,5:1.
    // Le TEXTE du bouton outlineDanger utilise COLORS.erreur (testé ≥ 4,5 ci-dessus).
    expect(ratio(COLORS.rupture, COLORS.fond)).toBeGreaterThanOrEqual(3);
    expect(ratio(COLORS.rupture, COLORS.blanc)).toBeGreaterThanOrEqual(3);
  });

  it('les valeurs de la charte figée sont respectées', () => {
    expect(COLORS.bleuNuit).toBe('#18304D');
    expect(COLORS.turquoise).toBe('#07808C');
    expect(COLORS.menthe).toBe('#43C6AC');
    expect(COLORS.fond).toBe('#F8FAFC');
    expect([COLORS.disponible, COLORS.aConfirmer, COLORS.rupture]).toEqual(['#2E9E6B', '#E8A23A', '#D64545']);
  });
});
