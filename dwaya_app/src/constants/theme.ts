// ============================================================
// DWAYA – Charte graphique & Design System v2
// Source : dev1.md §4 (valeurs figées vérifiées par __tests__/theme.test.ts)
// ============================================================
import {Platform} from 'react-native';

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

  // Dérivées d'interface (contrastes vérifiés WCAG AA ≥ 4,5:1)
  texte: '#18304D', // bleu nuit sur fond : 12,8:1
  turquoiseTexte: '#066F7A', // variante foncée pour TEXTE sur fond clair
  texteSecondaire: '#52627A',
  texteMutedDark: '#C8D8EA',
  bordure: '#CBD5E1',
  bordureClaire: '#E2E8F0',
  surfaceSubtle: '#F1F5F9',

  // Surfaces étendues pour profondeur & hiérarchie visuelle
  bleuNuitClair: '#214166',
  bleuNuitFonce: '#0F2035',
  turquoiseClair: '#E6F5F6',
  mentheClair: '#E8FAF5',
  disponibleFond: '#EAF7F1',
  aConfirmerFond: '#FDF5E6',
  ruptureFond: '#FDECEC',
  warningTexte: '#8A5300',
  ombre: '#0F2035',

  erreur: '#B42323', // texte d'erreur lisible sur fond clair
  erreurFond: '#FDECEC',
} as const;

// Polices embarquées dans android/app/src/main/assets/fonts
export const FONTS = {
  titre: 'Montserrat_700Bold',
  sousTitre: 'Montserrat_600SemiBold',
  texte: 'DMSans_400Regular',
  texteMedium: 'DMSans_500Medium',
  texteBold: 'DMSans_700Bold',
} as const;

export const SIZES = {
  base: 16,
  petit: 14,
  micro: 12,
  h1: 28,
  h2: 20,
  boutonMin: 48,
  champ: 52,
  rayon: 12,
  rayonLg: 18,
  rayonXl: 24,
  rayonPill: 999,
  espace: 16,
  espaceLg: 20,
} as const;

export const SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: COLORS.ombre,
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {elevation: 2},
    default: {},
  }),
  cardStrong: Platform.select({
    ios: {
      shadowColor: COLORS.ombre,
      shadowOffset: {width: 0, height: 8},
      shadowOpacity: 0.12,
      shadowRadius: 20,
    },
    android: {elevation: 6},
    default: {},
  }),
  button: Platform.select({
    ios: {
      shadowColor: COLORS.turquoise,
      shadowOffset: {width: 0, height: 6},
      shadowOpacity: 0.24,
      shadowRadius: 10,
    },
    android: {elevation: 3},
    default: {},
  }),
  floatingBar: Platform.select({
    ios: {
      shadowColor: COLORS.ombre,
      shadowOffset: {width: 0, height: -4},
      shadowOpacity: 0.08,
      shadowRadius: 14,
    },
    android: {elevation: 10},
    default: {},
  }),
} as const;

export type Statut = 'DISPONIBLE' | 'RUPTURE' | 'A_CONFIRMER';

export const STATUT_UI: Record<Statut, {label: string; color: string; bg: string; textColor: string}> = {
  DISPONIBLE: {label: 'Disponible', color: COLORS.disponible, bg: COLORS.disponibleFond, textColor: COLORS.texte},
  RUPTURE: {label: 'Rupture', color: COLORS.rupture, bg: COLORS.ruptureFond, textColor: COLORS.texte},
  A_CONFIRMER: {label: 'À confirmer', color: COLORS.aConfirmer, bg: COLORS.aConfirmerFond, textColor: COLORS.texte},
};

export type PriseStatut = 'PREVU' | 'A_PRENDRE' | 'PRIS';

export const PRISE_STATUT_UI: Record<PriseStatut, {label: string; color: string; bg: string}> = {
  PREVU: {label: 'Prévu', color: COLORS.turquoise, bg: COLORS.turquoiseClair},
  A_PRENDRE: {label: 'À prendre', color: COLORS.aConfirmer, bg: COLORS.aConfirmerFond},
  PRIS: {label: 'Pris', color: COLORS.disponible, bg: COLORS.disponibleFond},
};

/** Couleur du statut à ~15 % d'opacité pour les fonds de badge. */
export const tint = (hex: string, alphaHex = '26') => `${hex}${alphaHex}`;
