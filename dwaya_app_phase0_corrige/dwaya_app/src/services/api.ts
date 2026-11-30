// ============================================================
// DWAYA – Service API (Axios + intercepteurs JWT)
// ============================================================
import axios, {AxiosInstance, InternalAxiosRequestConfig} from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {API_BASE_URL, STORAGE_KEYS} from '../constants';

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {'Content-Type': 'application/json'},
});

// Appelé quand le serveur répond 401 : permet de réinitialiser l'état Redux
// (sinon l'utilisateur resterait sur un écran protégé avec un token mort).
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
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
      await AsyncStorage.removeMany([
        STORAGE_KEYS.AUTH_TOKEN,
        STORAGE_KEYS.USER,
        STORAGE_KEYS.FCM_TOKEN,
      ]);
      onUnauthorized?.();
    }
    return Promise.reject(error);
  },
);

export default api;
