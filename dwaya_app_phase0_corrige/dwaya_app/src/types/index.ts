// ============================================================
// DWAYA – Types globaux
// ============================================================

export type Role = 'PATIENT' | 'AIDANT' | 'PHARMACIEN';

export type MedicamentStatut = 'DISPONIBLE' | 'RUPTURE' | 'A_CONFIRMER';

export interface Medicament {
  id: string;
  nom: string;
  dci: string;
  dosage: string;
  forme: string;
  statut: MedicamentStatut;
  /** Alias de `verifieLe` dans le contrat du plan : à renommer avec Dev 1 en Phase 1. */
  derniereMiseAJour: string;
  pharmacieId: string;
}

export interface Pharmacie {
  id: string;
  nom: string;
  adresse: string;
  latitude: number;
  longitude: number;
  telephone: string;
}

/** Utilisateur connecté (tous rôles). `pharmacieId` n'existe que pour un PHARMACIEN rattaché. */
export interface User {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  pharmacieId?: string;
}

export interface Session {
  user: User;
  token: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  nom: string;
  prenom: string;
  email: string;
  password: string;
  role: Role;
  /** Doit être true : consentement explicite (F1). */
  consentement: true;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  /** false tant que la session stockée n'a pas été lue (Splash affiché). */
  isBootstrapped: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface MedicamentState {
  medicaments: Medicament[];
  isLoading: boolean;
  isUpdating: {[id: string]: boolean};
  error: string | null;
  lastSync: string | null;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface UpdateStatutPayload {
  medicamentId: string;
  statut: MedicamentStatut;
}
