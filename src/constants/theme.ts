// ============================================================
// DWAYA – Charte graphique (figée en Phase 0 – Dev 2)
// Source : Plan.pdf §4 « Cohérence de la démonstration et charte graphique »
// ============================================================

export const COLORS = {
  // Couleurs de marque (charte figée)
  bleuNuit: '#18304D',
  turquoise: '#07808C',
  menthe: '#43C6AC',
  fond: '#F8FAFC',
  blanc: '#FFFFFF',

  // Statuts de stock (toujours doublés d'un libellé texte)
  disponible: '#2E9E6B',
  aConfirmer: '#E8A23A',
  rupture: '#D64545',

  // Dérivées d'interface (contrastes vérifiés dans __tests__/theme.test.ts)
  texte: '#18304D', // bleu nuit sur fond : 12,8:1
  // Turquoise #07808C = 4,48:1 sur le fond #F8FAFC (légèrement sous 4,5) : variante plus foncée pour le TEXTE sur fond clair
  turquoiseTexte: '#066F7A',
  texteSecondaire: '#52627A',
  bordure: '#CBD5E1',
  erreur: '#B42323', // texte d'erreur lisible sur fond clair
  erreurFond: '#FDECEC',
} as const;

// Polices embarquées dans android/app/src/main/assets/fonts
export const FONTS = {
  titre: 'Montserrat_700Bold', // Montserrat Bold
  sousTitre: 'Montserrat_600SemiBold',
  texte: 'DMSans_400Regular', // DM Sans
  texteMedium: 'DMSans_500Medium',
  texteBold: 'DMSans_700Bold',
} as const;

export const SIZES = {
  base: 16, // taille de texte de base ≥ 16 px
  petit: 14, // libellés secondaires (jamais en dessous)
  h1: 28,
  h2: 20,
  boutonMin: 48, // hauteur minimale des zones tactiles
  champ: 52,
  rayon: 12,
  espace: 16,
} as const;

export type Statut = 'DISPONIBLE' | 'RUPTURE' | 'A_CONFIRMER';

export const STATUT_UI: Record<Statut, {label: string; color: string}> = {
  DISPONIBLE: {label: 'Disponible', color: COLORS.disponible},
  RUPTURE: {label: 'Rupture', color: COLORS.rupture},
  A_CONFIRMER: {label: 'À confirmer', color: COLORS.aConfirmer},
};

// Statuts d'une prise de médicament (F4/F7) : même palette que le stock,
// toujours doublés d'un libellé texte (accessibilité).
export type PriseStatut = 'PREVU' | 'A_PRENDRE' | 'PRIS';

export const PRISE_STATUT_UI: Record<PriseStatut, {label: string; color: string}> = {
  PREVU: {label: 'Prévu', color: COLORS.turquoise},
  A_PRENDRE: {label: 'À prendre', color: COLORS.aConfirmer},
  PRIS: {label: 'Pris', color: COLORS.disponible},
};

/** Couleur du statut à ~15 % d'opacité pour les fonds de badge. */
export const tint = (hex: string, alphaHex = '26') => `${hex}${alphaHex}`;
