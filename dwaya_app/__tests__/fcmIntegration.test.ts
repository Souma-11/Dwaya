import {Platform, PermissionsAndroid} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getToken,
  deleteToken,
  onTokenRefresh,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
  hasPermission,
  requestPermission,
} from '@react-native-firebase/messaging';
import {configureStore} from '@reduxjs/toolkit';

import authReducer, {
  login,
  register,
  logout,
  loadAuthFromStorage,
  sessionExpired,
} from '../src/store/slices/authSlice';
import {store as appStore} from '../src/store';
import {authService} from '../src/services/authService';
import api from '../src/services/api';
import {enregistrerFcmToken, dissocierFcmToken} from '../src/fcm/api';
import {demarrerSessionFcm, arreterSessionFcm} from '../src/fcm/session';
import {STORAGE_KEYS} from '../src/constants';
import type {Session} from '../src/types';

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(),
  deleteToken: jest.fn(),
  onTokenRefresh: jest.fn(),
  onMessage: jest.fn(),
  onNotificationOpenedApp: jest.fn(),
  getInitialNotification: jest.fn(),
  hasPermission: jest.fn(),
  requestPermission: jest.fn(),
  AuthorizationStatus: {AUTHORIZED: 1, DENIED: 0, NOT_DETERMINED: -1, PROVISIONAL: 2},
}));

const mGetToken = getToken as unknown as jest.Mock;
const mDeleteToken = deleteToken as unknown as jest.Mock;
const mOnTokenRefresh = onTokenRefresh as unknown as jest.Mock;
const mOnMessage = onMessage as unknown as jest.Mock;
const mOnOpened = onNotificationOpenedApp as unknown as jest.Mock;
const mGetInitial = getInitialNotification as unknown as jest.Mock;
const mHasPermission = hasPermission as unknown as jest.Mock;
const mRequestPermission = requestPermission as unknown as jest.Mock;

const FCM_TOKEN = 'fcm-token-secret-1234567890-abcdef';
const originalFetch = globalThis.fetch;
const platformOSDescriptor = Object.getOwnPropertyDescriptor(Platform, 'OS');
const platformVersionDescriptor = Object.getOwnPropertyDescriptor(Platform, 'Version');

let fetchMock: jest.Mock;
let refreshCallbacks: Array<(token: string) => void>;
let unsubscribeSpies: jest.Mock[];

const ok204 = () => ({
  ok: true,
  status: 204,
  text: jest.fn(async () => ''),
  json: jest.fn(async () => ({})),
});

function setAndroid(version = 33): void {
  Object.defineProperty(Platform, 'OS', {
    value: 'android',
    configurable: true,
    writable: true,
  });
  Object.defineProperty(Platform, 'Version', {
    value: version,
    configurable: true,
  });
}

function restaurerPlatform(): void {
  if (platformOSDescriptor) Object.defineProperty(Platform, 'OS', platformOSDescriptor);
  if (platformVersionDescriptor) {
    Object.defineProperty(Platform, 'Version', platformVersionDescriptor);
  }
}

function session(userId: string, token: string): Session {
  return {
    token,
    user: {
      id: userId,
      nom: 'Ben Salah',
      prenom: 'Salma',
      email: 'salma@dwaya.tn',
      role: 'PATIENT',
    },
  };
}

function makeStore() {
  return configureStore({reducer: {auth: authReducer}});
}

function accorderPermissionAndroid(): jest.SpyInstance {
  return jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED as any);
}

function corpsAppel(index = 0): Record<string, any> {
  const init = fetchMock.mock.calls[index][1] as RequestInit;
  return JSON.parse(String(init.body));
}

function enTeteAppel(index = 0): Record<string, string> {
  const init = fetchMock.mock.calls[index][1] as RequestInit;
  return init.headers as Record<string, string>;
}

const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));

beforeEach(async () => {
  setAndroid(33);
  fetchMock = jest.fn().mockResolvedValue(ok204());
  (globalThis as any).fetch = fetchMock;
  refreshCallbacks = [];
  unsubscribeSpies = [];

  mGetToken.mockReset().mockResolvedValue(FCM_TOKEN);
  mDeleteToken.mockReset().mockResolvedValue(undefined);
  mOnTokenRefresh.mockReset().mockImplementation((_messaging: any, cb: (t: string) => void) => {
    refreshCallbacks.push(cb);
    const desabonner = jest.fn();
    unsubscribeSpies.push(desabonner);
    return desabonner;
  });
  mOnMessage.mockReset().mockImplementation(() => jest.fn());
  mOnOpened.mockReset().mockImplementation(() => jest.fn());
  mGetInitial.mockReset().mockResolvedValue(null);
  mHasPermission.mockReset().mockResolvedValue(1);
  mRequestPermission.mockReset().mockResolvedValue(1);

  await arreterSessionFcm();
  await AsyncStorage.clear();
});

afterEach(async () => {
  await arreterSessionFcm();
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

afterAll(() => {
  (globalThis as any).fetch = originalFetch;
  restaurerPlatform();
});

describe('API FCM – contrat exact avec le backend', () => {
  it('enregistre le token via POST /api/fcm/token avec {fcmToken, plateforme} et le JWT', async () => {
    await enregistrerFcmToken(
      {
        apiBaseUrl: 'http://localhost:3000',
        userId: 'user-1',
        getAuthToken: async () => 'jwt-abc',
      },
      'token-xyz',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:3000/api/fcm/token');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-abc');
    expect(corpsAppel()).toEqual({fcmToken: 'token-xyz', plateforme: 'android'});
    expect(corpsAppel()).not.toHaveProperty('userId');
    expect(init.headers).not.toHaveProperty('x-user-id');
  });

  it('dissocie via DELETE /api/fcm/token avec {fcmToken} et le JWT', async () => {
    await dissocierFcmToken(
      {
        apiBaseUrl: 'http://localhost:3000',
        userId: 'user-1',
        getAuthToken: () => 'jwt-abc',
      },
      'token-xyz',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:3000/api/fcm/token');
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer jwt-abc');
    expect(corpsAppel()).toEqual({fcmToken: 'token-xyz'});
    expect(init.headers).not.toHaveProperty('x-user-id');
  });

  it('refuse un enregistrement sans JWT', async () => {
    await expect(
      enregistrerFcmToken(
        {apiBaseUrl: 'http://localhost:3000', userId: 'user-1', getAuthToken: () => null},
        'token-xyz',
      ),
    ).rejects.toThrow(/JWT/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Parcours authentification et session FCM', () => {
  it('login reussi : permission Android 13 demandee avant getToken puis POST token', async () => {
    const requetePermission = accorderPermissionAndroid();
    jest.spyOn(authService, 'login').mockResolvedValue(session('user-1', 'jwt-login'));

    const store = makeStore();
    await store.dispatch(login({email: 'salma@dwaya.tn', password: 'Password123!'}));

    expect(requetePermission).toHaveBeenCalledWith('android.permission.POST_NOTIFICATIONS');
    expect(mGetToken).toHaveBeenCalledTimes(1);
    expect(requetePermission.mock.invocationCallOrder[0]).toBeLessThan(
      mGetToken.mock.invocationCallOrder[0],
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/api/fcm/token');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(enTeteAppel().Authorization).toBe('Bearer jwt-login');
    expect(corpsAppel()).toEqual({fcmToken: FCM_TOKEN, plateforme: 'android'});
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('register reussi demarre aussi la session FCM', async () => {
    accorderPermissionAndroid();
    jest.spyOn(authService, 'register').mockResolvedValue(session('user-new', 'jwt-register'));

    const store = makeStore();
    await store.dispatch(
      register({
        nom: 'Ben Salah',
        prenom: 'Salma',
        email: 'salma@dwaya.tn',
        password: 'Password123!',
        role: 'PATIENT',
        consentement: true,
      }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(enTeteAppel().Authorization).toBe('Bearer jwt-register');
    expect(corpsAppel()).toEqual({fcmToken: FCM_TOKEN, plateforme: 'android'});
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('restauration de session valide depuis AsyncStorage demarre FCM', async () => {
    accorderPermissionAndroid();
    jest
      .spyOn(authService, 'loadFromStorage')
      .mockResolvedValue(session('user-restored', 'jwt-restored'));

    const store = makeStore();
    await store.dispatch(loadAuthFromStorage());

    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(mGetToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(enTeteAppel().Authorization).toBe('Bearer jwt-restored');
    expect(corpsAppel()).toEqual({fcmToken: FCM_TOKEN, plateforme: 'android'});
  });

  it('ne demarre jamais FCM sans session authentifiee valide', async () => {
    accorderPermissionAndroid();
    jest.spyOn(authService, 'loadFromStorage').mockResolvedValue(null);

    const store = makeStore();
    await store.dispatch(loadAuthFromStorage());
    await demarrerSessionFcm('', 'jwt-sans-user');
    await demarrerSessionFcm('user-1', '');
    await demarrerSessionFcm('user-1', '   ');

    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(mGetToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('authService.login ne recupere pas de token FCM avant la session et n envoie pas userId', async () => {
    const postSpy = jest.spyOn(api, 'post').mockResolvedValue({
      data: {
        token: 'jwt-backend',
        user: {id: 'user-1', nom: 'Salma Ben Salah', email: 'salma@dwaya.tn', role: 'PATIENT'},
      },
    } as any);

    const s = await authService.login({email: 'salma@dwaya.tn', password: 'Password123!'});

    expect(s.token).toBe('jwt-backend');
    expect(mGetToken).not.toHaveBeenCalled();
    expect(postSpy).toHaveBeenCalledWith('/auth/login', {
      email: 'salma@dwaya.tn',
      password: 'Password123!',
    });
  });

  it('permission refusee : aucun getToken ni enregistrement, la connexion reste valide', async () => {
    const requetePermission = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED as any);
    jest.spyOn(authService, 'login').mockResolvedValue(session('user-1', 'jwt-login'));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const store = makeStore();
    await store.dispatch(login({email: 'salma@dwaya.tn', password: 'Password123!'}));

    expect(requetePermission).toHaveBeenCalledWith('android.permission.POST_NOTIFICATIONS');
    expect(mGetToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(warnSpy.mock.calls.flat().map(String).join(' ')).not.toContain(FCM_TOKEN);
  });

  it('echec reseau lors de l enregistrement : la connexion n echoue pas et aucun token n est logue', async () => {
    accorderPermissionAndroid();
    jest.spyOn(authService, 'login').mockResolvedValue(session('user-1', 'jwt-login'));
    fetchMock.mockRejectedValue(new Error('Network request failed'));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);

    const store = makeStore();
    await store.dispatch(login({email: 'salma@dwaya.tn', password: 'Password123!'}));
    await flush();

    expect(mGetToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.isAuthenticated).toBe(true);
    const logs = [...warnSpy.mock.calls, ...logSpy.mock.calls].flat().map(String).join(' ');
    expect(logs).not.toContain(FCM_TOKEN);
  });

  it('echec de getToken : la connexion reste valide', async () => {
    accorderPermissionAndroid();
    mGetToken.mockRejectedValue(new Error('SERVICE_NOT_AVAILABLE'));
    jest.spyOn(authService, 'login').mockResolvedValue(session('user-1', 'jwt-login'));
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const store = makeStore();
    await store.dispatch(login({email: 'salma@dwaya.tn', password: 'Password123!'}));

    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('evite les sessions FCM dupliquees et les abonnements onTokenRefresh multiples', async () => {
    accorderPermissionAndroid();

    await Promise.all([
      demarrerSessionFcm('user-1', 'jwt-1'),
      demarrerSessionFcm('user-1', 'jwt-1'),
      demarrerSessionFcm('user-1', 'jwt-1'),
    ]);

    expect(mGetToken).toHaveBeenCalledTimes(1);
    expect(mOnTokenRefresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Mise a jour du JWT pour le meme compte : pas nouveau getToken ni nouvel abonnement.
    await demarrerSessionFcm('user-1', 'jwt-1-renouvele');
    expect(mGetToken).toHaveBeenCalledTimes(1);
    expect(mOnTokenRefresh).toHaveBeenCalledTimes(1);

    // Le refresh utilise le JWT le plus recent et n'envoie qu'un enregistrement.
    fetchMock.mockClear();
    refreshCallbacks[0]('token-rafraichi');
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(enTeteAppel().Authorization).toBe('Bearer jwt-1-renouvele');
    expect(corpsAppel()).toEqual({fcmToken: 'token-rafraichi', plateforme: 'android'});
  });

  it('logout dissocie via DELETE fcmToken, supprime le token local et desabonne', async () => {
    accorderPermissionAndroid();
    const logoutSpy = jest.spyOn(authService, 'logout').mockResolvedValue(undefined);
    await demarrerSessionFcm('user-1', 'jwt-1');
    fetchMock.mockClear();

    const store = makeStore();
    await store.dispatch(logout());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/api/fcm/token');
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
    expect(enTeteAppel().Authorization).toBe('Bearer jwt-1');
    expect(corpsAppel()).toEqual({fcmToken: FCM_TOKEN});
    expect(mDeleteToken).toHaveBeenCalledTimes(1);
    expect(unsubscribeSpies[0]).toHaveBeenCalledTimes(1);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('changement de compte : arrete l ancien abonnement puis enregistre avec le nouveau JWT', async () => {
    accorderPermissionAndroid();
    await demarrerSessionFcm('user-1', 'jwt-1');
    fetchMock.mockClear();
    mDeleteToken.mockClear();

    await demarrerSessionFcm('user-2', 'jwt-2');

    expect(unsubscribeSpies[0]).toHaveBeenCalledTimes(1);
    expect(mDeleteToken).toHaveBeenCalledTimes(1);
    expect(mOnTokenRefresh).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(enTeteAppel(0).Authorization).toBe('Bearer jwt-1');
    expect(corpsAppel(0)).toEqual({fcmToken: FCM_TOKEN});
    expect(enTeteAppel(1).Authorization).toBe('Bearer jwt-2');
    expect(corpsAppel(1)).toEqual({fcmToken: FCM_TOKEN, plateforme: 'android'});
  });

  it('reconnexion apres logout : nouvel abonnement unique et nouveau JWT utilise', async () => {
    accorderPermissionAndroid();
    jest.spyOn(authService, 'logout').mockResolvedValue(undefined);
    await demarrerSessionFcm('user-1', 'jwt-1');
    await arreterSessionFcm();
    expect(unsubscribeSpies[0]).toHaveBeenCalledTimes(1);
    fetchMock.mockClear();
    mOnTokenRefresh.mockClear();

    await demarrerSessionFcm('user-2', 'jwt-2-after-logout');

    expect(mOnTokenRefresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(enTeteAppel(0).Authorization).toBe('Bearer jwt-2-after-logout');
    expect(corpsAppel(0)).toEqual({fcmToken: FCM_TOKEN, plateforme: 'android'});
  });

  it('session expiree (401) arrete FCM et desabonne aussi la session', async () => {
    accorderPermissionAndroid();
    await demarrerSessionFcm('user-1', 'jwt-1');
    fetchMock.mockClear();
    mDeleteToken.mockClear();

    appStore.dispatch(sessionExpired());
    await new Promise<void>(resolve => setTimeout(resolve, 20));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(corpsAppel(0)).toEqual({fcmToken: FCM_TOKEN});
    expect(mDeleteToken).toHaveBeenCalledTimes(1);
    expect(unsubscribeSpies[0]).toHaveBeenCalledTimes(1);
    expect(appStore.getState().auth.isAuthenticated).toBe(false);
  });

  it('authService.logout nettoie localement meme si POST /auth/logout echoue', async () => {
    const postSpy = jest.spyOn(api, 'post').mockRejectedValue(new Error('Reseau indisponible'));
    await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, 'jwt-1');
    await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(session('user-1', 'jwt-1').user));

    await authService.logout();

    expect(postSpy).toHaveBeenCalledWith('/auth/logout');
    expect(mDeleteToken).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBeNull();
    expect(await AsyncStorage.getItem(STORAGE_KEYS.USER)).toBeNull();
  });
});
