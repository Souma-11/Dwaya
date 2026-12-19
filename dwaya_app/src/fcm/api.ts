import type { FcmConfig } from './types';

async function bearer(config: FcmConfig): Promise<string | null> {
  return config.getAuthToken ? await config.getAuthToken() : null;
}

async function requete<T>(
  config: FcmConfig,
  chemin: string,
  methode: 'PUT' | 'POST' | 'DELETE' | 'GET',
  corps?: Record<string, unknown>,
): Promise<T> {
  const jeton = await bearer(config);
  if (!jeton) {
    throw new Error('Session absente : jeton JWT requis pour enregistrer le token FCM.');
  }

  const enTetes: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${jeton}`,
  };

  const base = config.apiBaseUrl.replace(/\/$/, '');
  const reponse = await fetch(`${base}${chemin}`, {
    method: methode,
    headers: enTetes,
    body: corps ? JSON.stringify(corps) : undefined,
  });

  if (!reponse.ok) {
    throw new Error(`${methode} ${chemin} a echoue (HTTP ${reponse.status})`);
  }

  if (reponse.status === 204) {
    return undefined as T;
  }

  const texte = await reponse.text();
  return (texte ? JSON.parse(texte) : undefined) as T;
}

/**
 * Le backend expose PUT /api/auth/fcm-token avec { fcm_token } et determine
 * le proprietaire uniquement via req.user.id (JWT). Aucun userId n'est envoye.
 */
export function enregistrerFcmToken(config: FcmConfig, fcmToken: string) {
  return requete<void>(config, '/api/auth/fcm-token', 'PUT', {
    fcm_token: fcmToken,
  });
}

/**
 * Dissociation cote backend : PUT /api/auth/fcm-token avec { fcm_token: null }.
 * Il n'existe pas de route DELETE dediee ; POST /api/auth/logout effectue
 * egalement ce nettoyage lors de la deconnexion complete.
 */
export function dissocierFcmToken(config: FcmConfig, _fcmToken?: string | null) {
  return requete<void>(config, '/api/auth/fcm-token', 'PUT', {
    fcm_token: null,
  });
}
