import type { FcmConfig } from './types';

async function bearer(config: FcmConfig): Promise<string | null> {
  return config.getAuthToken ? await config.getAuthToken() : null;
}

async function requete<T>(
  config: FcmConfig,
  chemin: string,
  methode: 'POST' | 'DELETE' | 'GET',
  corps?: Record<string, unknown>
): Promise<T> {
  const jeton = await bearer(config);
  const enTetes: Record<string, string> = {
    'Content-Type': 'application/json',
    // Tolere en Phase 0 ; a remplacer par le seul JWT en Phase 1.
    'x-user-id': config.userId,
  };
  if (jeton) enTetes.Authorization = `Bearer ${jeton}`;

  const base = config.apiBaseUrl.replace(/\/$/, '');
  const reponse = await fetch(`${base}${chemin}`, {
    method: methode,
    headers: enTetes,
    body: corps ? JSON.stringify(corps) : undefined,
  });

  if (!reponse.ok) {
    const detail = await reponse.text();
    throw new Error(`${methode} ${chemin} ΓåÆ HTTP ${reponse.status} : ${detail}`);
  }

  return (await reponse.json()) as T;
}

export function enregistrerFcmToken(config: FcmConfig, fcmToken: string) {
  return requete<{ message: string }>(config, '/api/fcm/token', 'POST', {
    fcmToken,
    userId: config.userId,
    plateforme: 'android',
  });
}

/** A appeler IMPERATIVEMENT a la deconnexion. */
export function dissocierFcmToken(config: FcmConfig, fcmToken: string) {
  return requete<{ message: string; dissocies: number }>(
    config,
    '/api/fcm/token',
    'DELETE',
    { fcmToken, userId: config.userId }
  );
}

/**
 * Sans `fcmToken`, le backend resout les tokens enregistres pour userId :
 * c'est le seul moyen de verifier que la dissociation a bien eu lieu.
 */
export function demanderPushTest(
  config: FcmConfig,
  fcmToken?: string,
  titre?: string,
  corps?: string
) {
  return requete<{ envoyes: number }>(config, '/api/fcm/test', 'POST', {
    ...(fcmToken ? { fcmToken } : {}),
    userId: config.userId,
    ...(titre ? { titre } : {}),
    ...(corps ? { corps } : {}),
  });
}
