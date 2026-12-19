
import type { FcmConfig } from './types';

async function bearer(config: FcmConfig): Promise<string> {
  const jeton = config.getAuthToken
    ? await config.getAuthToken()
    : null;

  if (!jeton) {
    throw new Error('Session absente : jeton JWT requis pour les operations FCM.');
  }

  return jeton;
}

async function requete<T>(
  config: FcmConfig,
  chemin: string,
  methode: 'POST' | 'DELETE',
  corps?: Record<string, unknown>,
): Promise<T> {
  const jeton = await bearer(config);
  const base = config.apiBaseUrl.replace(/\/$/, '');

  const reponse = await fetch(`${base}${chemin}`, {
    method: methode,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jeton}`,
    },
    body: corps ? JSON.stringify(corps) : undefined,
  });

  if (!reponse.ok) {
    const detail = await reponse.text();
    throw new Error(`${methode} ${chemin} a echoue (HTTP ${reponse.status}) : ${detail}`);
  }

  const texte = await reponse.text();
  return (texte ? JSON.parse(texte) : undefined) as T;
}

export function enregistrerFcmToken(config: FcmConfig, fcmToken: string) {
  return requete<{ message: string }>(config, '/api/fcm/token', 'POST', {
    fcmToken,
    plateforme: 'android',
  });
}

export function dissocierFcmToken(config: FcmConfig, fcmToken?: string | null) {
  return requete<{ message: string; dissocies: number }>(
    config,
    '/api/fcm/token',
    'DELETE',
    fcmToken ? { fcmToken } : {},
  );
}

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
