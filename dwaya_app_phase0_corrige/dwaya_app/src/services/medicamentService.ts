// ============================================================
// DWAYA – Service Médicaments (Écran 8)
// ============================================================
import api from './api';
import {Medicament, MedicamentStatut, ApiResponse} from '../types';

export const medicamentService = {
  async getMedicaments(pharmacieId: string): Promise<Medicament[]> {
    const response = await api.get<ApiResponse<Medicament[]>>(
      `/pharmacies/${pharmacieId}/medicaments`,
    );
    return response.data.data;
  },

  async updateStatut(
    pharmacieId: string,
    medicamentId: string,
    statut: MedicamentStatut,
  ): Promise<Medicament> {
    const response = await api.patch<ApiResponse<Medicament>>(
      `/pharmacies/${pharmacieId}/medicaments/${medicamentId}/statut`,
      {statut},
    );
    return response.data.data;
  },
};
