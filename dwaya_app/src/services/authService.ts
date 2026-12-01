// ============================================================
// DWAYA – Service Auth (F1 : inscription, connexion, déconnexion)
// Contrat attendu de l'API de Dev 1 : voir docs/CONTRAT_API_F1.md
// ============================================================
import api from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getMessaging, getToken, deleteToken} from '@react-native-firebase/messaging';
import {ApiResponse, LoginPayload, RegisterPayload, Session} from '../types';
import {STORAGE_KEYS, USE_MOCK_AUTH} from '../constants';
import {mockLogin, mockRegister} from './mockAuth';

/**
 * Jeton FCM facultatif : tant que Firebase n'est pas configuré (tâche de Dev 4,
 * google-services.json), la connexion doit fonctionner sans jeton.
 */
export const getFcmTokenSafe = async (): Promise<string | null> => {
  try {
    return await getToken(getMessaging());
  } catch {
    return null;
  }
};

const persist = async (session: Session, fcmToken: string | null) => {
  await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, session.token);
  await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(session.user));
  if (fcmToken) {
    await AsyncStorage.setItem(STORAGE_KEYS.FCM_TOKEN, fcmToken);
  }
};

export const authService = {
  async login(payload: LoginPayload): Promise<Session> {
    const fcmToken = await getFcmTokenSafe();
    const session = USE_MOCK_AUTH
      ? await mockLogin(payload)
      : (await api.post<ApiResponse<Session>>('/auth/login', {...payload, fcmToken})).data.data;
    await persist(session, fcmToken);
    return session;
  },

  async register(payload: RegisterPayload): Promise<Session> {
    const fcmToken = await getFcmTokenSafe();
    const session = USE_MOCK_AUTH
      ? await mockRegister(payload)
      : (
          await api.post<ApiResponse<Session>>('/auth/register', {
            ...payload,
            consentementLe: new Date().toISOString(),
            fcmToken,
          })
        ).data.data;
    await persist(session, fcmToken);
    return session;
  },

  /**
   * Déconnexion : le serveur dissocie le fcmToken (route protégée par JWT) AVANT
   * l'effacement du token local, puis le stockage est nettoyé quoi qu'il arrive.
   */
  async logout(): Promise<void> {
    try {
      if (!USE_MOCK_AUTH) {
        await api.post('/auth/logout');
      }
      await deleteToken(getMessaging());
    } catch {
      // Déconnexion locale même en cas d'erreur réseau / Firebase absent
    } finally {
      await AsyncStorage.removeMany([
        STORAGE_KEYS.AUTH_TOKEN,
        STORAGE_KEYS.USER,
        STORAGE_KEYS.FCM_TOKEN,
      ]);
    }
  },

  async loadFromStorage(): Promise<Session | null> {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER);
    if (!token || !raw) {
      return null;
    }
    try {
      return {token, user: JSON.parse(raw)};
    } catch {
      return null;
    }
  },
};
