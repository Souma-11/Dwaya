// ============================================================
// DWAYA – Constantes globales
// ============================================================
import {STATUT_UI} from './theme';

export const APP_ID = 'com.dwaya.app';

export const STATUT_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(STATUT_UI).map(([k, v]) => [k, v.label]),
);
export const STATUT_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(STATUT_UI).map(([k, v]) => [k, v.color]),
);

/**
 * URL HTTPS déployée pour les builds release (le trafic HTTP clair est bloqué en release).
 * À remplacer par votre domaine de production avant publication.
 */
export const PRODUCTION_API_URL = 'https://api.dwaya.tn/api';

/**
 * URL de l'API par défaut.
 * En développement : `adb reverse tcp:3000 tcp:3000` fait fonctionner
 * `http://localhost:3000/api` sur émulateur ET smartphone USB.
 * Sur Wi-Fi, l'URL peut aussi être configurée en direct depuis l'écran de connexion (mode dev).
 */
export const API_BASE_URL = __DEV__
  ? 'http://localhost:3000/api'
  : PRODUCTION_API_URL;

export const USE_MOCK_AUTH = false;
export const USE_MOCK_STOCK = false;
export const USE_MOCK_PARTAGE = false;

/** Seuil de fraîcheur appliqué côté serveur : au-delà, DISPONIBLE et RUPTURE deviennent A_CONFIRMER pour les patients. */
export const STALE_AFTER_HOURS = 4;

export const FCM_TOPIC_PHARMACIEN = 'pharmacien_notifications';

export const STORAGE_KEYS = {
  AUTH_TOKEN: '@dwaya/auth_token',
  USER: '@dwaya/user',
  FCM_TOKEN: '@dwaya/fcm_token',
  API_BASE_URL_OVERRIDE: '@dwaya/api_base_url',
};

/** Fuseau d'affichage de toutes les heures (stockage serveur en TIMESTAMPTZ). */
export const TIMEZONE = 'Africa/Tunis';
