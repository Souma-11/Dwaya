import {API_BASE_URL} from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  calculateDistanceKm,
  computeEffectiveStatus,
  Coordinates,
  PharmacieResultat,
  PharmacieStockBrut,
  sortPharmacyResults,
} from '../types/pharmacy';
import {
  CreateOrdonnanceInput,
  Ordonnance,
  validatePrescriptionFile,
} from '../types/prescription';

export const DWAYA_API_CONFIG = {
  useMock: false,
  baseUrl: API_BASE_URL.replace(/\/api\/?$/, ''),
  authToken: null as string | null,
};

export function setDwayaAuthToken(token: string | null): void {
  DWAYA_API_CONFIG.authToken = token;
}

async function ensureAuthToken(): Promise<string> {
  if (DWAYA_API_CONFIG.authToken) {
    return DWAYA_API_CONFIG.authToken;
  }
  const storedToken = await AsyncStorage.getItem('@dwaya/auth_token');
  if (storedToken) {
    DWAYA_API_CONFIG.authToken = storedToken;
    return storedToken;
  }
  throw new Error('Session expirée. Veuillez vous reconnecter.');
}

async function clearStoredSession(): Promise<void> {
  DWAYA_API_CONFIG.authToken = null;
  await AsyncStorage.removeMany([
    '@dwaya/auth_token',
    '@dwaya/user',
    '@dwaya/fcm_token',
  ]);
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  if (DWAYA_API_CONFIG.authToken) {
    headers.Authorization = `Bearer ${DWAYA_API_CONFIG.authToken}`;
  }
  return headers;
}

function enrichAndSortStocks(
  rawList: PharmacieStockBrut[],
  userLocation: Coordinates | null,
  gpsActif: boolean,
): PharmacieResultat[] {
  const nowMs = Date.now();
  const enriched = rawList.map(item => {
    const { statutEffectif, estPerime4h } = computeEffectiveStatus(
      item.statutDeclare,
      item.verifieLe,
      nowMs,
    );
    const distanceKm =
      gpsActif && userLocation
        ? calculateDistanceKm(userLocation, {
            latitude: item.latitude,
            longitude: item.longitude,
          })
        : null;

    return {
      ...item,
      statutEffectif,
      estPerime4h,
      distanceKm,
    };
  });

  return sortPharmacyResults(enriched, gpsActif);
}

export async function searchMedications(params: {
  query: string;
  userLocation: Coordinates | null;
  gpsActif: boolean;
}): Promise<PharmacieResultat[]> {
  const trimmed = params.query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const searchParams = new URLSearchParams({ q: trimmed });
  if (params.gpsActif && params.userLocation) {
    searchParams.append('lat', String(params.userLocation.latitude));
    searchParams.append('lng', String(params.userLocation.longitude));
  }

  const response = await fetch(
    `${DWAYA_API_CONFIG.baseUrl}/api/recherche?${searchParams.toString()}`,
    {
      method: 'GET',
      headers: buildAuthHeaders(),
    },
  );

  if (!response.ok) {
    throw new Error(`Erreur serveur lors de la recherche (${response.status})`);
  }

  const payload = await response.json();
  const rawList: PharmacieStockBrut[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.resultats)
    ? payload.resultats
    : [];

  return enrichAndSortStocks(rawList, params.userLocation, params.gpsActif);
}

export async function getPrescriptions(): Promise<Ordonnance[]> {
  await ensureAuthToken();
  const response = await fetch(`${DWAYA_API_CONFIG.baseUrl}/api/ordonnances`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  });

  if (response.status === 401) {
    await clearStoredSession();
    throw new Error('Session expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok) {
    throw new Error(`Impossible de charger vos ordonnances (${response.status})`);
  }

  const payload = await response.json();
  return Array.isArray(payload) ? payload : payload.ordonnances ?? [];
}

export async function createPrescription(input: CreateOrdonnanceInput): Promise<Ordonnance> {
  const titreClean = input.titre.trim();
  if (titreClean.length < 2) {
    throw new Error('Veuillez saisir un titre d’ordonnance (minimum 2 caractères).');
  }

  const validation = validatePrescriptionFile(input.mimeType, input.tailleOctets);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Fichier ordonnance invalide.');
  }

  await ensureAuthToken();

  let response: Response;
  if (input.fileUri.startsWith('data:')) {
    response = await fetch(`${DWAYA_API_CONFIG.baseUrl}/api/ordonnances`, {
      method: 'POST',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        titre: titreClean,
        medecin: input.medecin?.trim() || null,
        dateOrdonnance: input.dateOrdonnance,
        notes: input.notes?.trim() || null,
        mimeType: input.mimeType,
        fileBase64: input.fileUri,
      }),
    });
  } else {
    const formData = new FormData();
    formData.append('titre', titreClean);
    if (input.medecin?.trim()) {
      formData.append('medecin', input.medecin.trim());
    }
    formData.append('dateOrdonnance', input.dateOrdonnance);
    if (input.notes?.trim()) {
      formData.append('notes', input.notes.trim());
    }
    formData.append('fichier', {
      uri: input.fileUri,
      name: input.fileName,
      type: input.mimeType,
    } as any);

    response = await fetch(`${DWAYA_API_CONFIG.baseUrl}/api/ordonnances`, {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: formData,
    });
  }

  if (response.status === 401) {
    await clearStoredSession();
    throw new Error('Session expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok) {
    let serverMsg = `Échec de l’envoi de l’ordonnance (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error) {
        serverMsg = errBody.error;
      }
    } catch {}
    throw new Error(serverMsg);
  }

  return (await response.json()) as Ordonnance;
}

export async function deletePrescription(id: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${DWAYA_API_CONFIG.baseUrl}/api/ordonnances/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders(),
    },
  );

  if (response.status === 401) {
    await clearStoredSession();
    throw new Error('Session expirée. Veuillez vous reconnecter.');
  }

  if (!response.ok) {
    throw new Error(`Impossible de supprimer l’ordonnance (${response.status})`);
  }
}