// ============================================================
// DWAYA – Service API (Axios + intercepteurs JWT + URL dynamique dev)
// ============================================================
import axios, {AxiosInstance, InternalAxiosRequestConfig} from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {API_BASE_URL, STORAGE_KEYS} from '../constants';

let activeBaseUrl = API_BASE_URL;

export const getActiveApiBaseUrl = (): string => activeBaseUrl;

export const setActiveApiBaseUrl = async (url: string): Promise<string> => {
  const cleaned = url.trim().replace(/\/+$/, '');
  const normalized = cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
  activeBaseUrl = normalized;
  api.defaults.baseURL = normalized;
  await AsyncStorage.setItem(STORAGE_KEYS.API_BASE_URL_OVERRIDE, normalized);
  return normalized;
};

export const resetActiveApiBaseUrl = async (): Promise<string> => {
  activeBaseUrl = API_BASE_URL;
  api.defaults.baseURL = API_BASE_URL;
  await AsyncStorage.removeItem(STORAGE_KEYS.API_BASE_URL_OVERRIDE);
  return API_BASE_URL;
};

export const loadApiBaseUrlOverride = async (): Promise<string> => {
  if (!__DEV__) {
    return activeBaseUrl;
  }
  const saved = await AsyncStorage.getItem(STORAGE_KEYS.API_BASE_URL_OVERRIDE);
  if (saved && /^https?:\/\//i.test(saved)) {
    activeBaseUrl = saved;
    api.defaults.baseURL = saved;
  }
  return activeBaseUrl;
};

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {'Content-Type': 'application/json'},
});

// Appelé quand le serveur répond 401 : permet de réinitialiser l'état Redux
// (sinon l'utilisateur resterait sur un écran protégé avec un token mort).
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

export const notifyUnauthorized = async (): Promise<void> => {
  await AsyncStorage.removeMany([
    STORAGE_KEYS.AUTH_TOKEN,
    STORAGE_KEYS.USER,
    STORAGE_KEYS.FCM_TOKEN,
  ]);
  onUnauthorized?.();
};

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    config.baseURL = activeBaseUrl;
    const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => Promise.reject(error),
);

api.interceptors.response.use(
  response => response,
  async error => {
    const url: string = error.config?.url ?? '';
    // Un 401 sur /auth/login = mauvais identifiants, pas une session expirée.
    const isLoginCall = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isLoginCall) {
      await notifyUnauthorized();
    }
    return Promise.reject(error);
  },
);

export default api;
