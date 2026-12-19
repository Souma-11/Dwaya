import {Alert} from 'react-native';
import {getActiveApiBaseUrl} from '../services/api';
import {initialiserFcm, type ControleurTokenFcm} from './index';

let controleurActif: ControleurTokenFcm | null = null;
let utilisateurActifId: string | null = null;

export async function demarrerSessionFcm(userId: string, jwtToken: string): Promise<void> {
  if (controleurActif && utilisateurActifId === userId) {
    return;
  }

  if (controleurActif) {
    await arreterSessionFcm();
  }

  console.log('[FCM] Démarrage session pour', userId);
  utilisateurActifId = userId;
  const baseHost = getActiveApiBaseUrl().replace(/\/api\/?$/, '');

  controleurActif = await initialiserFcm({
    apiBaseUrl: baseHost,
    userId,
    getAuthToken: () => jwtToken,
    handlers: {
      onForeground: message => {
        const titre = message.notification?.title ?? 'Rappel Dwaya';
        const corps = message.notification?.body ?? 'Vous avez une notification médicale.';
        Alert.alert(titre, corps);
      },
    },
  });

  console.log('[FCM] Token actif :', controleurActif.getTokenActuel()?.slice(0, 20));
}

export async function arreterSessionFcm(): Promise<void> {
  const courant = controleurActif;
  controleurActif = null;
  utilisateurActifId = null;

  if (!courant) return;

  try {
    await courant.deconnecter();
  } finally {
    courant.arreter();
  }
}