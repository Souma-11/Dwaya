import crypto from 'node:crypto';
import fs from 'node:fs/promises';

export const FCM_CHANNEL_ID = 'dwaya_rappels';

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cachedServiceAccount: ServiceAccount | null | undefined;
let cachedAccessToken: { token: string; expiresAt: number } | null = null;

async function loadServiceAccount(): Promise<ServiceAccount | null> {
  if (cachedServiceAccount !== undefined) return cachedServiceAccount;

  const keyPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!keyPath) {
    cachedServiceAccount = null;
    return null;
  }

  try {
    const raw = await fs.readFile(keyPath, 'utf8');
    const parsed = JSON.parse(raw) as ServiceAccount;
    if (parsed.project_id && parsed.client_email && parsed.private_key) {
      cachedServiceAccount = parsed;
      return parsed;
    }
  } catch (err) {
    console.warn('[FCM] Impossible de lire la clé Firebase :', err);
  }

  cachedServiceAccount = null;
  return null;
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAt > now + 60) {
    return cachedAccessToken.token;
  }

  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );

  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = base64Url(signer.sign(sa.private_key));
  const assertion = `${unsigned}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    throw new Error(`OAuth2 Firebase HTTP ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedAccessToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in || 3600),
  };
  return data.access_token;
}

export interface PushPayload {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushResult {
  envoyes: number;
  invalides: string[];
  mode: 'fcm_v1' | 'simulation';
}

export async function envoyerNotificationPush(payload: PushPayload): Promise<PushResult> {
  if (payload.tokens.length === 0) {
    return { envoyes: 0, invalides: [], mode: 'simulation' };
  }

  const sa = await loadServiceAccount();
  if (!sa) {
    console.log(
      `[FCM-SIMULATION] "${payload.title}" -> "${payload.body}" (${payload.tokens.length} appareil(s))`,
    );
    return { envoyes: payload.tokens.length, invalides: [], mode: 'simulation' };
  }

  const accessToken = await getGoogleAccessToken(sa);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

  let envoyes = 0;
  const invalides: string[] = [];

  for (const token of payload.tokens) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token,
          notification: {
            title: payload.title,
            body: payload.body,
          },
          data: payload.data ?? {},
          android: {
            priority: 'HIGH',
            notification: {
              channel_id: FCM_CHANNEL_ID,
              sound: 'default',
            },
          },
        },
      }),
    });

    if (res.ok) {
      envoyes += 1;
    } else {
      const errText = await res.text();
      if (res.status === 404 || errText.includes('UNREGISTERED')) {
        invalides.push(token);
      } else {
        console.warn(`[FCM] Échec envoi HTTP ${res.status} : ${errText}`);
      }
    }
  }

  return { envoyes, invalides, mode: 'fcm_v1' };
}