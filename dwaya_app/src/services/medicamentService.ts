// ============================================================
// DWAYA – Service Stock / Médicaments (Écran 8 – F6)
// Contrat du plan : PUT /stock/{pharmId}/{medId} ; liste : GET /stock/{pharmId}
// (voir docs/CONTRAT_API_F6.md)
// ============================================================
import api from './api';
import {mockStock} from './mockStock';
import {USE_MOCK_STOCK} from '../constants';
import {ApiResponse, Medicament, MedicamentStatut} from '../types';

/** Accepte `verifieLe` (contrat) ou les anciens noms renvoyés par le premier backend. */
export const normalizeMedicament = (raw: any): Medicament => ({
  id: String(raw.id ?? raw.medicamentId),
  nom: raw.nom,
  dci: raw.dci ?? '',
  dosage: raw.dosage ?? '',
  forme: raw.forme ?? '',
  statut: raw.statut,
  verifieLe: raw.verifieLe ?? raw.derniereMiseAJour ?? raw.derniere_mise_a_jour,
  pharmacieId: String(raw.pharmacieId ?? raw.pharmacie_id ?? ''),
});

export const medicamentService = {
  async getMedicaments(pharmacieId: string): Promise<Medicament[]> {
    if (USE_MOCK_STOCK) {
      return mockStock.getMedicaments(pharmacieId);
    }
    const response = await api.get<ApiResponse<any[]>>(`/stock/${pharmacieId}`);
    return response.data.data.map(normalizeMedicament);
  },

  async updateStatut(pharmacieId: string, medicamentId: string, statut: MedicamentStatut): Promise<Medicament> {
    if (USE_MOCK_STOCK) {
      return mockStock.updateStatut(pharmacieId, medicamentId, statut);
    }
    const response = await api.put<ApiResponse<any>>(`/stock/${pharmacieId}/${medicamentId}`, {statut});
    return normalizeMedicament(response.data.data);
  },
};
