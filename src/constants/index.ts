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
 * URL de l'API.
 * En développement, `adb reverse tcp:3000 tcp:3000` fait fonctionner
 * http://localhost:3000 sur l'émulateur ET sur un téléphone réel (USB).
 * En release, le cleartext HTTP est désactivé : utiliser l'URL HTTPS déployée par Dev 1.
 */
export const API_BASE_URL = __DEV__
  ? 'http://localhost:3000/api'
  : 'https://CHANGE_ME.example.com/api';

/**
 * Authentification simulée en local (3 comptes de démonstration) tant que
 * l'API F1 de Dev 1 (POST /auth/register, POST /auth/login) n'est pas déployée.
 * Passer à `false` dès que Dev 1 livre l'API.
 */
export const USE_MOCK_AUTH = false;

/**
 * Stock simulé en local (8 médicaments, pharmacie de Dr Sami) tant que l'API F6 de Dev 1
 * (GET /stock/:pharmId, PUT /stock/:pharmId/:medId) n'est pas déployée.
 * Passer à `false` en même temps que USE_MOCK_AUTH.
 */
export const USE_MOCK_STOCK = false;

/**
 * Partage aidant simulé en local (liens Salma ↔ Karim, planning de démonstration)
 * tant que l'API F7 de Dev 1 (POST /liens-aidant, GET /partage/planning…) n'est pas
 * déployée. Passer à `false` dès que Dev 1 livre l'API F7 (voir docs/CONTRAT_API_F7.md).
 */
export const USE_MOCK_PARTAGE = true;

/** Seuil de fraîcheur appliqué côté serveur : au-delà, DISPONIBLE et RUPTURE deviennent A_CONFIRMER pour les patients. */
export const STALE_AFTER_HOURS = 4;

export const FCM_TOPIC_PHARMACIEN = 'pharmacien_notifications';

export const STORAGE_KEYS = {
  AUTH_TOKEN: '@dwaya/auth_token',
  USER: '@dwaya/user',
  FCM_TOKEN: '@dwaya/fcm_token',
};

/** Fuseau d'affichage de toutes les heures (stockage serveur en TIMESTAMPTZ). */
export const TIMEZONE = 'Africa/Tunis';
