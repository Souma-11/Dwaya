// Web stub for FCM token controller (no-op on web)
import type { FcmConfig } from './types';

export interface ControleurTokenFcm {
  demarrer: () => Promise<void>;
  changerUtilisateur: (userId: string) => Promise<void>;
  deconnecter: () => Promise<void>;
  arreter: () => void;
  getTokenActuel: () => string | null;
}

export function creerControleurToken(config: FcmConfig): ControleurTokenFcm {
  return {
    demarrer: async () => {
      console.warn('[FCM-WEB] demarrer: no-op on web.');
    },
    changerUtilisateur: async () => {
      console.warn('[FCM-WEB] changerUtilisateur: no-op on web.');
    },
    deconnecter: async () => {
      console.warn('[FCM-WEB] deconnecter: no-op on web.');
    },
    arreter: () => {
      console.warn('[FCM-WEB] arreter: no-op on web.');
    },
    getTokenActuel: () => null,
  };
}
