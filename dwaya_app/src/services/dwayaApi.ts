import AsyncStorage from '@react-native-async-storage/async-storage';
import {STORAGE_KEYS} from '../constants';
import {getActiveApiBaseUrl, notifyUnauthorized} from './api';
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
  get baseUrl(): string {
    return getHostUrl();
  },
  authToken: null as string | null,
};

function getHostUrl(): string {
  return getActiveApiBaseUrl().replace(/\/api\/?$/, '');
}

export function setDwayaAuthToken(token: string | null): void {
  DWAYA_API_CONFIG.authToken = token;
}

export function getDwayaAuthHeaders(): Record<string, string> {
  return DWAYA_API_CONFIG.authToken
    ? {Authorization: `Bearer ${DWAYA_API_CONFIG.authToken}`}
    : {};
}

async function ensureAuthToken(): Promise<string> {
  if (DWAYA_API_CONFIG.authToken) {
    return DWAYA_API_CONFIG.authToken;
  }
  const storedToken = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  if (storedToken) {
    DWAYA_API_CONFIG.authToken = storedToken;
    return storedToken;
  }
  throw new Error('Session expirée. Veuillez vous reconnecter.');
}

async function handleUnauthorized(): Promise<never> {
  DWAYA_API_CONFIG.authToken = null;
  await notifyUnauthorized();
  throw new Error('Session expirée. Veuillez vous reconnecter.');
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

function isValidStatutStock(
  value: unknown,
): value is PharmacieResultat['statutEffectif'] {
  return (
    value === 'DISPONIBLE' ||
    value === 'RUPTURE' ||
    value === 'A_CONFIRMER'
  );
}

function enrichAndSortStocks(
  rawList: Array<
    PharmacieStockBrut & {
      statutEffectif?: PharmacieResultat['statutEffectif'];
      estPerime4h?: boolean;
      distanceKm?: number | null;
    }
  >,
  userLocation: Coordinates | null,
  gpsActif: boolean,
): PharmacieResultat[] {
  const nowMs = Date.now();
  const enriched = rawList.map(item => {
    const fallbackStatus = computeEffectiveStatus(
      item.statutDeclare,
      item.verifieLe,
      nowMs,
    );
    const serverStatut = isValidStatutStock(item.statutEffectif) ? item.statutEffectif : null;
    const statutEffectif = serverStatut ?? fallbackStatus.statutEffectif;
    const estPerime4h = serverStatut !== null && typeof item.estPerime4h === 'boolean' ? item.estPerime4h : fallbackStatus.estPerime4h;
    const distanceKm =
      gpsActif && userLocation
        ? typeof item.distanceKm === 'number' && Number.isFinite(item.distanceKm)
          ? item.distanceKm
          : calculateDistanceKm(userLocation, {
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

  const searchParams = new URLSearchParams({q: trimmed});
  if (params.gpsActif && params.userLocation) {
    searchParams.append('lat', String(params.userLocation.latitude));
    searchParams.append('lng', String(params.userLocation.longitude));
  }

  const response = await fetch(
    `${getHostUrl()}/api/recherche?${searchParams.toString()}`,
    {
      method: 'GET',
      headers: buildAuthHeaders(),
    },
  );

  if (!response.ok) {
    throw new Error(`Erreur serveur lors de la recherche (${response.status})`);
  }

  const payload = await response.json();
  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.resultats)
    ? payload.resultats
    : [];

  return enrichAndSortStocks(rawList, params.userLocation, params.gpsActif);
}

function mapOrdonnanceFromApi(raw: any): Ordonnance {
  const resolvedUri =
    raw.imageUri || (raw.photoUrl ? `${getHostUrl()}${raw.photoUrl}` : '');
  return {
    ...raw,
    imageUri: resolvedUri,
  };
}

export async function getPrescriptions(): Promise<Ordonnance[]> {
  await ensureAuthToken();
  const response = await fetch(`${getHostUrl()}/api/ordonnances`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  });

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de charger vos ordonnances (${response.status})`);
  }

  const payload = await response.json();
  const list = Array.isArray(payload) ? payload : payload.ordonnances ?? [];
  return list.map(mapOrdonnanceFromApi);
}

export async function createPrescription(
  input: CreateOrdonnanceInput,
): Promise<Ordonnance> {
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
    response = await fetch(`${getHostUrl()}/api/ordonnances`, {
      method: 'POST',
      headers: buildAuthHeaders({'Content-Type': 'application/json'}),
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

    response = await fetch(`${getHostUrl()}/api/ordonnances`, {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: formData,
    });
  }

  if (response.status === 401) {
    await handleUnauthorized();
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

  const created = await response.json();
  return mapOrdonnanceFromApi(created);
}

export async function deletePrescription(id: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${getHostUrl()}/api/ordonnances/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders(),
    },
  );

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de supprimer l’ordonnance (${response.status})`);
  }
}

// ============================================================
// F4 : Planning et rappels Patient (Écran 5)
// ============================================================
export type StatutPrise = 'PREVU' | 'A_PRENDRE' | 'PRIS';

export interface PrisePatient {
  id: string;
  serieId: string;
  medicamentNom: string;
  dosage: string;
  heurePrevue: string;
  dateTunis: string;
  heureTunis: string;
  statut: StatutPrise;
  rappelActif: boolean;
  rappelEnvoyeLe: string | null;
}

export interface SerieTraitement {
  serieId: string;
  medicamentNom: string;
  dosage: string;
  heureTunis: string;
  dateDebut: string;
  dateFin: string;
  totalPrises: number;
  prisesEffectuees: number;
  estTerminee: boolean;
}

export interface PlanningPatientResponse {
  prises: PrisePatient[];
  series: SerieTraitement[];
}

export async function getPlanningPatient(): Promise<PlanningPatientResponse> {
  await ensureAuthToken();
  const response = await fetch(`${getHostUrl()}/api/prises`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  });

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de charger votre planning (${response.status})`);
  }

  return (await response.json()) as PlanningPatientResponse;
}

export async function createSerieTraitement(input: {
  medicamentNom: string;
  dosage: string;
  heure: string;
  rappelActif?: boolean;
}): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(`${getHostUrl()}/api/prises`, {
    method: 'POST',
    headers: buildAuthHeaders({'Content-Type': 'application/json'}),
    body: JSON.stringify(input),
  });

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    let msg = `Impossible d’ajouter ce traitement (${response.status})`;
    try {
      const data = await response.json();
      if (data?.error) msg = data.error;
    } catch {}
    throw new Error(msg);
  }
}

export async function marquerPriseEffectuee(priseId: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${getHostUrl()}/api/prises/${encodeURIComponent(priseId)}`,
    {
      method: 'PATCH',
      headers: buildAuthHeaders({'Content-Type': 'application/json'}),
      body: JSON.stringify({statut: 'PRIS'}),
    },
  );

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de valider la prise (${response.status})`);
  }
}

export async function supprimerPriseUnitaire(priseId: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${getHostUrl()}/api/prises/${encodeURIComponent(priseId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders(),
    },
  );

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de supprimer la prise (${response.status})`);
  }
}

export async function supprimerSerieTraitement(serieId: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${getHostUrl()}/api/prises/serie/${encodeURIComponent(serieId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders(),
    },
  );

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de supprimer la série (${response.status})`);
  }
}

// ============================================================
// F7 : Partage Aidant côté Patient (Écran 7)
// ============================================================
export interface LienAidantPatient {
  id: string;
  statut: 'EN_ATTENTE' | 'ACCEPTE';
  invitePar?: string | null;
  creeLe: string;
  aidant: {
    id: string;
    nom: string;
    email: string;
  };
}

export async function getLiensAidantPatient(): Promise<LienAidantPatient[]> {
  await ensureAuthToken();
  const response = await fetch(`${getHostUrl()}/api/partage`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  });

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de charger vos aidants (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data?.liens) ? data.liens : [];
}

export async function inviterAidantParEmail(
  aidantEmail: string,
): Promise<LienAidantPatient> {
  await ensureAuthToken();
  const response = await fetch(`${getHostUrl()}/api/partage/inviter`, {
    method: 'POST',
    headers: buildAuthHeaders({'Content-Type': 'application/json'}),
    body: JSON.stringify({aidantEmail}),
  });

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    let msg = `Invitation impossible (${response.status})`;
    try {
      const data = await response.json();
      if (data?.error) msg = data.error;
    } catch {}
    throw new Error(msg);
  }

  const data = await response.json();
  return data.lien as LienAidantPatient;
}

export async function accepterLienAidantPatient(lienId: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${getHostUrl()}/api/partage/${encodeURIComponent(lienId)}/accepter`,
    {
      method: 'POST',
      headers: buildAuthHeaders(),
    },
  );

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    let msg = `Acceptation impossible (${response.status})`;
    try {
      const data = await response.json();
      if (data?.error) msg = data.error;
    } catch {}
    throw new Error(msg);
  }
}

export async function revoquerLienAidant(lienId: string): Promise<void> {
  await ensureAuthToken();
  const response = await fetch(
    `${getHostUrl()}/api/partage/${encodeURIComponent(lienId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders(),
    },
  );

  if (response.status === 401) {
    await handleUnauthorized();
  }
  if (!response.ok) {
    throw new Error(`Impossible de révoquer cet aidant (${response.status})`);
  }
}
