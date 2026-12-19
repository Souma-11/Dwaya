import { getToken } from '@react-native-firebase/messaging';
import { creerCanalRappels } from './channel';
import { enregistrerHandlersNotification } from './handlers';
import { messaging } from './messaging';
import { obtenirPermissionNotifications } from './permissions';
import { creerControleurToken, type ControleurTokenFcm } from './token';
import type { FcmConfig, HandlersNotification } from './types';

export interface OptionsFcm extends FcmConfig {
  handlers?: HandlersNotification;
}

/** Lecture directe du token apres verification de la permission. */
export async function lireToken(): Promise<string | null> {
  const accorde = await obtenirPermissionNotifications();
  if (!accorde) return null;
  try {
    return await getToken(messaging);
  } catch {
    return null;
  }
}

/** A appeler apres la connexion (userId + JWT de la session). */
export async function initialiserFcm(options: OptionsFcm): Promise<ControleurTokenFcm> {
  let controleur: ControleurTokenFcm | null = null;
  let desabonnerHandlers: (() => void) | null = null;

  try {
    try {
      await creerCanalRappels();
    } catch {
      console.warn('[FCM] Creation du canal Android impossible.');
    }

    controleur = creerControleurToken(options);

    if (options.handlers) {
      desabonnerHandlers = enregistrerHandlersNotification(options.handlers);
    }

    await controleur.demarrer();

    const arreterBase = controleur.arreter.bind(controleur);
    let arrete = false;

    return {
      ...controleur,
      arreter: () => {
        if (arrete) return;
        arrete = true;
        try {
          arreterBase();
        } finally {
          if (desabonnerHandlers) {
            try {
              desabonnerHandlers();
            } catch {
              // Deja desabonne.
            }
            desabonnerHandlers = null;
          }
        }
      },
    };
  } catch (erreur) {
    if (controleur) controleur.arreter();
    if (desabonnerHandlers) {
      try {
        desabonnerHandlers();
      } catch {
        // Deja desabonne.
      }
      desabonnerHandlers = null;
    }
    throw erreur;
  }
}

export { CANAL_RAPPELS } from './channel';
export { messaging } from './messaging';
export type { FcmConfig, FcmMessage, HandlersNotification } from './types';
export type { ControleurTokenFcm } from './token';
