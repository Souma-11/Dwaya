import {
  deleteToken,
  getToken,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { dissocierFcmToken, enregistrerFcmToken } from './api';
import { messaging } from './messaging';
import { obtenirPermissionNotifications } from './permissions';
import type { FcmConfig } from './types';

export interface ControleurTokenFcm {
  demarrer: () => Promise<void>;
  changerUtilisateur: (userId: string) => Promise<void>;
  deconnecter: () => Promise<void>;
  arreter: () => void;
  getTokenActuel: () => string | null;
}

export function creerControleurToken(config: FcmConfig): ControleurTokenFcm {
  const etat: { utilisateurId: string; token: string | null } = {
    utilisateurId: config.userId,
    token: null,
  };

  async function enregistrer(token: string): Promise<void> {
    // Suivi local immediat : le token reste affichable meme si l'API est injoignable.
    etat.token = token;
    if (!etat.utilisateurId) return;
    try {
      await enregistrerFcmToken({ ...config, userId: etat.utilisateurId }, token);
    } catch (erreur) {
      console.warn('[FCM] Echec enregistrement du token :', erreur);
    }
  }

  async function dissocier(): Promise<void> {
    if (!etat.token || !etat.utilisateurId) return;
    try {
      await dissocierFcmToken({ ...config, userId: etat.utilisateurId }, etat.token);
    } catch (erreur) {
      console.warn('[FCM] Echec dissociation du token :', erreur);
    }
    etat.token = null;
  }

  // Rotation automatique (reinstallation, restauration, changement de compte...).
  const desabonnerRefresh = onTokenRefresh(messaging, (nouveauToken) => {
    enregistrer(nouveauToken);
  });

  return {
    async demarrer() {
      const accorde = await obtenirPermissionNotifications();
      if (!accorde) {
        console.warn('[FCM] Permissions refusees : aucun token enregistre.');
        return;
      }
      await enregistrer(await getToken(messaging));
    },

    async changerUtilisateur(userId) {
      await dissocier();
      etat.utilisateurId = userId;
      await enregistrer(await getToken(messaging));
    },

    async deconnecter() {
      await dissocier();
      try {
        await deleteToken(messaging);
      } catch (erreur) {
        console.warn('[FCM] Echec suppression locale du token :', erreur);
      }
      etat.utilisateurId = '';
    },

    arreter() {
      desabonnerRefresh();
    },

    getTokenActuel() {
      return etat.token;
    },
  };
}
