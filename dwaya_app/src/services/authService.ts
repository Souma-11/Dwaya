// ============================================================
// DWAYA – Service Auth (F1 : inscription, connexion, déconnexion)
// ============================================================
import api from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getMessaging, deleteToken} from '@react-native-firebase/messaging';
import {LoginPayload, RegisterPayload, Session, User} from '../types';
import {STORAGE_KEYS, USE_MOCK_AUTH} from '../constants';
import {mockLogin, mockRegister} from './mockAuth';
import {setDwayaAuthToken} from './dwayaApi';

const mapBackendUser = (raw: any): User => {
  const fullName = String(raw?.nom ?? '').trim();
  const parts = fullName.split(/\s+/).filter(Boolean);
  const prenom = raw?.prenom ? String(raw.prenom) : parts[0] ?? '';
  const nom = raw?.prenom
    ? fullName
    : parts.length > 1
    ? parts.slice(1).join(' ')
    : fullName;

  return {
    id: String(raw.id),
    nom,
    prenom,
    email: String(raw.email),
    role: raw.role,
    ...(raw.pharmacie_id || raw.pharmacieId
      ? {pharmacieId: raw.pharmacie_id ?? raw.pharmacieId}
      : {}),
  };
};

const persist = async (session: Session) => {
  setDwayaAuthToken(session.token);
  await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, session.token);
  await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(session.user));
};

export const authService = {
  async login(payload: LoginPayload): Promise<Session> {
    let session: Session;

    if (USE_MOCK_AUTH) {
      session = await mockLogin(payload);
    } else {
      const res = await api.post<{token: string; user: any}>('/auth/login', {
        email: payload.email.trim(),
        password: payload.password,
      });
      session = {
        token: res.data.token,
        user: mapBackendUser(res.data.user),
      };
    }

    await persist(session);
    return session;
  },

  async register(payload: RegisterPayload): Promise<Session> {
    let session: Session;

    if (USE_MOCK_AUTH) {
      session = await mockRegister(payload);
    } else {
      if (payload.role === 'PHARMACIEN') {
        throw new Error(
          "L'inscription pharmacien nécessite un rattachement administrateur. Choisissez Patient ou Aidant.",
        );
      }
      const fullName = `${payload.prenom ?? ''} ${payload.nom ?? ''}`.trim();
      const res = await api.post<{token: string; user: any}>('/auth/register', {
        nom: fullName,
        email: payload.email.trim(),
        password: payload.password,
        role: payload.role,
        consentement_rgpd: true,
      });
      session = {
        token: res.data.token,
        user: mapBackendUser(res.data.user),
      };
    }

    await persist(session);
    return session;
  },

  async logout(): Promise<void> {
    if (!USE_MOCK_AUTH) {
      try {
        // POST /api/auth/logout met aussi utilisateurs.fcm_token a NULL cote serveur.
        await api.post('/auth/logout');
      } catch {
        // Deconnexion locale meme si le serveur est indisponible.
      }
    }
    try {
      await deleteToken(getMessaging());
    } catch {
      // Firebase indisponible : on poursuit le nettoyage local.
    }
    setDwayaAuthToken(null);
    await AsyncStorage.removeMany([
      STORAGE_KEYS.AUTH_TOKEN,
      STORAGE_KEYS.USER,
      STORAGE_KEYS.FCM_TOKEN,
    ]);
  },

  async loadFromStorage(): Promise<Session | null> {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER);
    if (!token || !raw) {
      return null;
    }
    try {
      setDwayaAuthToken(token);
      return {token, user: JSON.parse(raw)};
    } catch {
      return null;
    }
  },
};
