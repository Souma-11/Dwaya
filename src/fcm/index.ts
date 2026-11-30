import { getToken } from '@react-native-firebase/messaging';
import { creerCanalRappels } from './channel';
import { enregistrerHandlersNotification } from './handlers';
import { messaging } from './messaging';
import { creerControleurToken, type ControleurTokenFcm } from './token';
import type { FcmConfig, HandlersNotification } from './types';

export interface OptionsFcm extends FcmConfig {
  handlers?: HandlersNotification;
}

/** Lecture directe du token (utile pour l'ecran de test). */
export function lireToken(): Promise<string> {
  return getToken(messaging);
}

/** A appeler apres la connexion (userId connu). */
export async function initialiserFcm(options: OptionsFcm): Promise<ControleurTokenFcm> {
  await creerCanalRappels();

  const controleur = creerControleurToken(options);
  await controleur.demarrer();

  if (options.handlers) enregistrerHandlersNotification(options.handlers);

  return controleur;
}

export { CANAL_RAPPELS } from './channel';
export { demanderPushTest } from './api';
export { messaging } from './messaging';
export type { FcmConfig, FcmMessage, HandlersNotification } from './types';
export type { ControleurTokenFcm } from './token';
