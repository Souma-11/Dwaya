import {getActiveApiBaseUrl, notifyUnauthorized} from './api';

export type LienStatut = 'EN_ATTENTE' | 'ACCEPTE';
export type PriseStatut = 'PREVU' | 'A_PRENDRE' | 'PRIS';

export interface PatientResume {
  id: string;
  nom: string;
  email: string;
}

export interface LienAidant {
  id: string;
  statut: LienStatut;
  invitePar?: string | null;
  cree_le: string;
  patient: PatientResume;
}

export interface PrisePartagee {
  id: string;
  serie_id: string;
  medicament_nom: string;
  dosage: string;
  heure_prevue: string;
  statut: PriseStatut;
  rappel_actif: boolean;
}

export interface OrdonnancePartagee {
  id: string;
  medecin: string;
  date_ordonnance: string;
  note: string | null;
  cree_le: string;
}

export interface PlanningAidantResponse {
  patient: PatientResume;
  prises: PrisePartagee[];
  ordonnances: OrdonnancePartagee[];
}

async function requestAidant<T>(
  token: string,
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  body?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(`${getActiveApiBaseUrl()}/aidant${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401) {
    await notifyUnauthorized();
    throw new Error('Session expirée. Veuillez vous reconnecter.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Erreur serveur (${response.status})`);
  }
  return data as T;
}

export const aidantService = {
  getLien(token: string) {
    return requestAidant<{lien: LienAidant | null}>(token, '/lien');
  },
  creerLien(token: string, patientEmail: string) {
    return requestAidant<{lien: LienAidant}>(token, '/lien', 'POST', {patientEmail});
  },
  accepterLien(token: string, lienId: string) {
    return requestAidant<{message: string; lien: LienAidant}>(
      token,
      `/lien/${encodeURIComponent(lienId)}/accepter`,
      'POST',
    );
  },
  supprimerLien(token: string, lienId: string) {
    return requestAidant<{message: string}>(
      token,
      `/lien/${encodeURIComponent(lienId)}`,
      'DELETE',
    );
  },
  getPlanning(token: string) {
    return requestAidant<PlanningAidantResponse>(token, '/planning');
  },
  envoyerRappel(
    token: string,
    payload: {medicamentNom: string; dosage?: string; heurePrevue?: string},
  ) {
    return requestAidant<{envoyes: number; mode: string; message: string}>(
      token,
      '/rappel',
      'POST',
      payload,
    );
  },
};
