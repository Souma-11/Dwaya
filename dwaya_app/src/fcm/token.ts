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
  const etat: { utilisateurId: string; token: string | null; arrete: boolean } = {
    utilisateurId: config.userId,
    token: null,
    arrete: false,
  };
  let desabonnerRefresh: (() => void) | null = null;

  function arreter(): void {
    etat.arrete = true;
    if (desabonnerRefresh) {
      try {
        desabonnerRefresh();
      } catch {
        // Desabonnement deja effectue ou indisponible.
      }
      desabonnerRefresh = null;
    }
  }

  async function enregistrer(token: string): Promise<void> {
    if (etat.arrete || !etat.utilisateurId || !token) return;
    // Suivi local immediat : le token reste affichable meme si l'API est injoignable.
    etat.token = token;
    try {
      await enregistrerFcmToken(config, token);
    } catch {
      // Erreur reseau/serveur : ne jamais journaliser le token ni bloquer l'app.
      console.warn('[FCM] Enregistrement du token aupres du backend impossible.');
    }
  }

  async function dissocier(): Promise<void> {
    if (!etat.utilisateurId) {
      etat.token = null;
      return;
    }
    try {
      await dissocierFcmToken(config, etat.token);
    } catch {
      // Le serveur nettoie aussi via POST /api/auth/logout ; ne pas bloquer.
      console.warn('[FCM] Dissociation serveur du token impossible.');
    }
    etat.token = null;
  }

  async function demarrer(): Promise<void> {
    if (etat.arrete || !etat.utilisateurId) return;

    const accorde = await obtenirPermissionNotifications();
    if (!accorde) {
      console.warn('[FCM] Permissions refusees : aucun token enregistre.');
      return;
    }

    // Un seul abonnement onTokenRefresh par session active.
    if (!desabonnerRefresh) {
      try {
        desabonnerRefresh = onTokenRefresh(messaging, (nouveauToken) => {
          if (typeof nouveauToken === 'string' && nouveauToken.length > 0) {
            enregistrer(nouveauToken).catch(() => undefined);
          }
        });
      } catch {
        desabonnerRefresh = null;
      }
    }

    try {
      const token = await getToken(messaging);
      if (token) await enregistrer(token);
    } catch {
      // Echec Firebase/reseau : la connexion reste valide.
      console.warn('[FCM] Recuperation du token impossible.');
    }
  }

  return {
    demarrer,

    async changerUtilisateur(userId) {
      if (etat.arrete || !userId) return;
      if (etat.utilisateurId === userId) return;
      await dissocier();
      etat.utilisateurId = userId;
      await demarrer();
    },

    async deconnecter() {
      if (etat.utilisateurId) {
        await dissocier();
      }
      try {
        await deleteToken(messaging);
      } catch {
        console.warn('[FCM] Suppression locale du token impossible.');
      }
      etat.utilisateurId = '';
      etat.token = null;
      arreter();
    },

    arreter,

    getTokenActuel() {
      return etat.token;
    },
  };
}
