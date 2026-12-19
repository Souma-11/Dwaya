/**
 * Initialisation securisee de Firebase Admin et envoi des rappels FCM.
 *
 * Regles de securite :
 * - le contenu du fichier de service account n'est jamais journalise ;
 * - l'absence de configuration desactive uniquement les notifications : le
 *   backend demarre normalement et signale explicitement l'etat ;
 * - un transport injectable permet de tester le flux sans envoyer de vraie
 *   notification.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging, type Message, type Messaging } from 'firebase-admin/messaging';

/** Canal Android haute importance cree par le module natif mobile. */
export const FCM_CHANNEL_ID = 'dwaya_rappels';
export const FCM_RAPPEL_TYPE = 'RAPPEL_PRISE';

export interface RappelPushPayload {
  priseId: string;
  serieId: string;
  medicamentNom: string;
  dosage: string;
  heurePrevue: string;
  heureTunis: string;
  dateTunis: string;
}

export type FcmSendStatus = 'sent' | 'invalid-token' | 'not-configured' | 'error';

export interface FcmSendResult {
  status: FcmSendStatus;
  messageId?: string;
  /** Code technique Firebase, jamais le contenu du service account. */
  errorCode?: string;
}

/** Transport minimal : permet de remplacer l'envoi reel dans les tests. */
export type FcmTransport = (message: Message) => Promise<string>;

let initializationAttempted = false;
let messaging: Messaging | null = null;
let disabledReason: string | null = null;
let transportOverride: FcmTransport | null = null;

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'registration-token-not-registered',
  'invalid-registration-token',
]);

function resolveServiceAccountPath(): string | null {
  const explicit = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  if (explicit) {
    return explicit;
  }
  const google = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  return google || null;
}

function disable(reason: string): void {
  messaging = null;
  disabledReason = reason;
  console.warn(`[FCM] Notifications desactivees : ${reason}`);
}

/**
 * Initialise Firebase Admin une seule fois, de facon paresseuse et tolerante
 * aux erreurs. Retourne `true` si l'envoi de notifications est disponible.
 */
export function initFirebaseAdmin(): boolean {
  if (initializationAttempted) {
    return messaging !== null;
  }
  initializationAttempted = true;

  const accountPath = resolveServiceAccountPath();
  if (!accountPath) {
    disable('FIREBASE_SERVICE_ACCOUNT_PATH / GOOGLE_APPLICATION_CREDENTIALS absent.');
    return false;
  }

  const absolutePath = path.resolve(accountPath);
  if (!existsSync(absolutePath)) {
    disable(`fichier de service account introuvable (${absolutePath}).`);
    return false;
  }

  let credentials: {
    project_id?: string;
    client_email?: string;
    private_key?: string;
  };
  try {
    // Lecture unique, contenu jamais affiche ni journalise.
    credentials = JSON.parse(readFileSync(absolutePath, 'utf8')) as typeof credentials;
  } catch {
    disable('fichier de service account illisible ou JSON invalide.');
    return false;
  }

  if (!credentials.client_email || !credentials.private_key) {
    disable('fichier de service account incomplet (client_email / private_key).');
    return false;
  }

  try {
    const app = getApps()[0] ?? initializeApp({
      credential: cert({
        projectId: credentials.project_id,
        clientEmail: credentials.client_email,
        privateKey: credentials.private_key,
      }),
      projectId: credentials.project_id,
    });
    messaging = getMessaging(app);
    disabledReason = null;
    console.log('[FCM] Firebase Admin initialise : rappels actifs.');
    return true;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : 'unknown';
    disable(`initialisation Firebase Admin impossible (code ${code}).`);
    return false;
  }
}

/** Vrai si un envoi de notification est possible (reel ou injecte). */
export function isFcmEnabled(): boolean {
  if (transportOverride) {
    return true;
  }
  return initFirebaseAdmin();
}

/** Raison de la desactivation, `null` si les notifications sont actives. */
export function getFcmDisabledReason(): string | null {
  if (transportOverride) {
    return null;
  }
  initFirebaseAdmin();
  return disabledReason;
}

/**
 * Remplace l'envoi FCM reel. Reserve aux tests automatises afin de ne jamais
 * notifier un vrai patient. Passer `null` restaure le transport Firebase.
 */
export function setFcmTransportForTests(transport: FcmTransport | null): void {
  transportOverride = transport;
}

function isInvalidTokenCode(code: string): boolean {
  return INVALID_TOKEN_CODES.has(code);
}

function buildRappelMessage(token: string, payload: RappelPushPayload): Message {
  return {
    token,
    notification: {
      title: 'Rappel de prise',
      body: `${payload.medicamentNom} (${payload.dosage}) a ${payload.heureTunis}`,
    },
    data: {
      type: FCM_RAPPEL_TYPE,
      priseId: payload.priseId,
      serieId: payload.serieId,
      medicamentNom: payload.medicamentNom,
      dosage: payload.dosage,
      heurePrevue: payload.heurePrevue,
      heureTunis: payload.heureTunis,
      dateTunis: payload.dateTunis,
    },
    android: {
      priority: 'high',
      ttl: 30 * 60 * 1000,
      notification: {
        channelId: FCM_CHANNEL_ID,
        priority: 'high',
        sound: 'default',
        defaultVibrateTimings: true,
      },
    },
  };
}

/**
 * Envoie un rappel a un seul token. Ne leve jamais : le resultat indique
 * precisement si le token doit etre nettoye ou si l'erreur est transitoire.
 */
export async function sendRappelPush(
  token: string,
  payload: RappelPushPayload,
): Promise<FcmSendResult> {
  const trimmedToken = token.trim();
  if (!trimmedToken) {
    return { status: 'invalid-token' };
  }

  if (!isFcmEnabled()) {
    return { status: 'not-configured' };
  }

  const message = buildRappelMessage(trimmedToken, payload);

  try {
    const messageId = transportOverride
      ? await transportOverride(message)
      : await (messaging as Messaging).send(message);
    return { status: 'sent', messageId };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (isInvalidTokenCode(code)) {
      return { status: 'invalid-token', errorCode: code };
    }
    return { status: 'error', errorCode: code || 'unknown' };
  }
}

/** Reinitialise l'etat interne : reserve aux tests. */
export function resetFirebaseAdminForTests(): void {
  initializationAttempted = false;
  messaging = null;
  disabledReason = null;
  transportOverride = null;
}
