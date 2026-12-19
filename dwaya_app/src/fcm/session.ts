
import { Alert } from 'react-native';
import { getActiveApiBaseUrl } from '../services/api';
import { initialiserFcm, type ControleurTokenFcm } from './index';

let controleurActif: ControleurTokenFcm | null = null;
let utilisateurActifId: string | null = null;
let jetonActif: string | null = null;
let operationEnCours: Promise<void> = Promise.resolve();

function enSerie(tache: () => Promise<void>): Promise<void> {
  const suivante = operationEnCours.catch(() => undefined).then(tache);
  operationEnCours = suivante.catch(() => undefined);
  return suivante;
}

async function arreterInterne(): Promise<void> {
  const courant = controleurActif;
  controleurActif = null;
  utilisateurActifId = null;

  if (!courant) {
    jetonActif = null;
    return;
  }

  try {
    await courant.deconnecter();
  } catch {
    console.warn('[FCM] Arret de session incomplet.');
  } finally {
    jetonActif = null;
    try {
      courant.arreter();
    } catch {
      // Deja desabonne.
    }
  }
}

export async function demarrerSessionFcm(
  userId: string,
  jwtToken: string,
): Promise<void> {
  if (!userId?.trim() || !jwtToken?.trim()) return;

  return enSerie(async () => {
    if (!userId.trim() || !jwtToken.trim()) return;

    if (controleurActif && utilisateurActifId === userId) {
      jetonActif = jwtToken;
      return;
    }

    if (controleurActif) {
      await arreterInterne();
    }

    jetonActif = jwtToken;
    const baseHost = getActiveApiBaseUrl().replace(/\/api\/?$/, '');

    try {
      controleurActif = await initialiserFcm({
        apiBaseUrl: baseHost,
        userId,
        getAuthToken: () => jetonActif,
        handlers: {
          onForeground: message => {
            const titre = message.notification?.title ?? 'Rappel Dwaya';
            const corps =
              message.notification?.body ??
              'Vous avez une notification medicale.';
            Alert.alert(titre, corps);
          },
        },
      });

      utilisateurActifId = userId;
    } catch {
      controleurActif = null;
      utilisateurActifId = null;
      jetonActif = null;
      console.warn('[FCM] Initialisation impossible pour cette session.');
    }
  });
}

export async function arreterSessionFcm(): Promise<void> {
  return enSerie(async () => {
    await arreterInterne();
  });
}
