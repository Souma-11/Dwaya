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
  /** Date de dernière vérification du statut (ISO-8601, TIMESTAMPTZ) : `verifieLe` dans le contrat du plan. */
  verifieLe: string;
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
  /** Mises à jour en cours (une touche = une requête, pas de double envoi). */
  isUpdating: {[id: string]: boolean};
  /** Valeurs d'avant la mise à jour optimiste, pour revenir en arrière en cas d'échec. */
  previous: {[id: string]: {statut: MedicamentStatut; verifieLe: string}};
  /** Erreur de chargement de la liste. */
  error: string | null;
  /** Erreur de mise à jour d'un statut (affichée dans une bannière fermable). */
  updateError: string | null;
  /** Confirmation de la dernière mise à jour réussie. */
  notice: string | null;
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

export type LienStatut = 'EN_ATTENTE' | 'ACCEPTE';

export type PriseStatut = 'PREVU' | 'A_PRENDRE' | 'PRIS';

export interface PersonneLien {
  id: string;
  prenom: string;
  nom: string;
  email: string;
}

export interface LienAidant {
  id: string;
  statut: LienStatut;
  creeLe: string;
  aidant?: PersonneLien;
  patient?: PersonneLien;
}

export interface Prise {
  id: string;
  serieId: string;
  medicamentNom: string;
  dosage: string;
  heurePrevue?: string;
  statut: PriseStatut;
  rappelActif: boolean;
}

export interface PlanningPartage {
  patient: {
    id: string;
    prenom: string;
    nom: string;
  };
  prises: Prise[];
  genereLe: string;
}

export interface PartageState {
  lien: LienAidant | null;
  lienCharge: boolean;
  planning: PlanningPartage | null;
  isLoading: boolean;
  planningLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  planningError: string | null;
  notice: string | null;
  lastSync: string | null;
}
