// Web stub for FCM index (no @react-native-firebase/messaging import)
import { creerControleurToken, type ControleurTokenFcm } from './token';
import { obtenirPermissionNotifications } from './permissions';
import { enregistrerHandlersNotification } from './handlers';
import { creerCanalRappels } from './channel';
import type { FcmConfig, HandlersNotification } from './types';

export async function initialiserFcm(options: {
  apiBaseUrl: string;
  userId: string;
  getAuthToken?: () => Promise<string | null> | string | null;
  handlers?: HandlersNotification;
}): Promise<ControleurTokenFcm> {
  try {
    await creerCanalRappels().catch(() => undefined);
    const controleur = creerControleurToken(options as any);
    if (options.handlers) {
      enregistrerHandlersNotification(options.handlers);
    }
    await controleur.demarrer().catch(() => undefined);
    return {
      ...controleur,
      arreter: () => {
        controleur.arreter();
      },
    };
  } catch {
    return {
      demarrer: async () => undefined,
      changerUtilisateur: async () => undefined,
      deconnecter: async () => undefined,
      arreter: () => undefined,
      getTokenActuel: () => null,
    };
  }
}

export async function lireToken(): Promise<string | null> {
  return null;
}

export const messaging = null;
export const CANAL_RAPPELS = 'dwaya_rappels';

export type { FcmConfig, HandlersNotification } from './types';
export type { ControleurTokenFcm } from './token';
