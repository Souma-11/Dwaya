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
    throw new Error(`${methode} ${chemin} → HTTP ${reponse.status} : ${detail}`);
  }

  return (await reponse.json()) as T;
}

export function enregistrerFcmToken(config: FcmConfig, fcmToken: string) {
  return requete<{ message: string }>(config, '/api/fcm/token', 'POST', {
    fcmToken,
    plateforme: 'android',
  });
}

/** A appeler IMPERATIVEMENT a la deconnexion. */
export function dissocierFcmToken(config: FcmConfig, fcmToken: string) {
  return requete<{ message: string; dissocies: number }>(
    config,
    '/api/fcm/token',
    'DELETE',
    { fcmToken },
  );
}

/**
 * Envoie un push de test vers les appareils enregistrés pour le compte JWT.
 */
export function demanderPushTest(
  config: FcmConfig,
  titre?: string,
  corps?: string,
) {
  return requete<{ envoyes: number; simules?: number; mode?: string }>(
    config,
    '/api/fcm/test',
    'POST',
    {
      ...(titre ? { titre } : {}),
      ...(corps ? { corps } : {}),
    },
  );
}
