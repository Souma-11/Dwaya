// ============================================================
// DWAYA – Jeton JWT en mémoire (miroir du token stocké)
// authService pose le jeton ici dès la connexion et le retire à la
// déconnexion / à la perte de session. L'instance Axios (api.ts) lit
// elle-même AsyncStorage à chaque requête : ce module garantit qu'un
// appel lancé immédiatement après le login porte déjà l'en-tête,
// sans attendre la lecture du stockage.
// ============================================================
import api from './api';

let tokenEnMemoire: string | null = null;

export const setDwayaAuthToken = (token: string | null): void => {
  tokenEnMemoire = token;
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

/** Jeton courant (tests et débogage). */
export const getDwayaAuthToken = (): string | null => tokenEnMemoire;
