// ============================================================
// DWAYA – Service Partage Aidant (F7 : Écran 7 et Écran 9)
// Contrat du plan : invitation par e-mail vers un aidant DÉJÀ inscrit,
// acceptation, révocation immédiate (DELETE), planning en lecture
// seule stricte côté serveur (SEC-04). Voir docs/CONTRAT_API_F7.md.
// ============================================================
import api from './api';
import {mockPartage} from './mockPartage';
import {USE_MOCK_PARTAGE} from '../constants';
import {ApiResponse, LienAidant, PersonneLien, PlanningPartage, Prise, User} from '../types';

const normalizePersonne = (raw: any): PersonneLien | undefined =>
  raw
    ? {
        id: String(raw.id),
        prenom: raw.prenom ?? '',
        nom: raw.nom ?? '',
        email: raw.email ?? '',
      }
    : undefined;

/** Accepte `creeLe` (contrat) ou `cree_le` (colonnes PostgreSQL de Dev 1). */
export const normalizeLien = (raw: any): LienAidant => ({
  id: String(raw.id),
  statut: raw.statut,
  creeLe: raw.creeLe ?? raw.cree_le,
  aidant: normalizePersonne(raw.aidant),
  patient: normalizePersonne(raw.patient),
});

const normalizePrise = (raw: any): Prise => ({
  id: String(raw.id),
  serieId: String(raw.serieId ?? raw.serie_id ?? ''),
  medicamentNom: raw.medicamentNom ?? raw.medicament_nom ?? raw.nom ?? '',
  dosage: raw.dosage ?? '',
  heurePrevue: raw.heurePrevue ?? raw.heure_prevue,
  statut: raw.statut,
  rappelActif: raw.rappelActif ?? raw.rappel_actif ?? true,
});

export const normalizePlanning = (raw: any): PlanningPartage => ({
  patient: {
    id: String(raw.patient.id),
    prenom: raw.patient.prenom ?? '',
    nom: raw.patient.nom ?? '',
  },
  prises: (raw.prises ?? []).map(normalizePrise),
  genereLe: raw.genereLe ?? raw.genere_le ?? new Date().toISOString(),
});

export const lienAidantService = {
  /** Le lien de l'utilisateur connecté (null si aucun). Le rôle est déduit du JWT par le serveur. */
  async getMonLien(user: User): Promise<LienAidant | null> {
    if (USE_MOCK_PARTAGE) {
      const raw = await mockPartage.getMonLien(user);
      return raw ? normalizeLien(raw) : null;
    }
    const res = await api.get<ApiResponse<any | null>>('/liens-aidant/moi');
    return res.data.data ? normalizeLien(res.data.data) : null;
  },

  /** Le PATIENT invite un AIDANT déjà inscrit par son e-mail → lien EN_ATTENTE. */
  async inviter(user: User, email: string): Promise<LienAidant> {
    if (USE_MOCK_PARTAGE) {
      return normalizeLien(await mockPartage.inviter(user, email));
    }
    const res = await api.post<ApiResponse<any>>('/liens-aidant', {email: email.trim()});
    return normalizeLien(res.data.data);
  },

  /** L'AIDANT accepte l'invitation → lien ACCEPTE. */
  async accepter(user: User, lienId: string): Promise<LienAidant> {
    if (USE_MOCK_PARTAGE) {
      return normalizeLien(await mockPartage.accepter(user, lienId));
    }
    const res = await api.post<ApiResponse<any>>(`/liens-aidant/${lienId}/accepter`);
    return normalizeLien(res.data.data);
  },

  /** Révocation (PATIENT) ou refus (AIDANT) : la ligne est supprimée, l'accès coupé sans délai. */
  async supprimer(user: User, lienId: string): Promise<void> {
    if (USE_MOCK_PARTAGE) {
      return mockPartage.supprimer(user, lienId);
    }
    await api.delete(`/liens-aidant/${lienId}`);
  },

  /** Planning du patient en LECTURE SEULE (AIDANT, lien ACCEPTE exigé côté serveur — SEC-04). */
  async getPlanningPartage(user: User): Promise<PlanningPartage> {
    if (USE_MOCK_PARTAGE) {
      return mockPartage.getPlanningPartage(user);
    }
    const res = await api.get<ApiResponse<any>>('/partage/planning');
    return normalizePlanning(res.data.data);
  },
};
