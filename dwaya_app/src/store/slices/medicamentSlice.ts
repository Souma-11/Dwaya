// ============================================================
// DWAYA – Redux Slice Médicaments (Écran 8 – F6)
// Mise à jour « une touche » : optimiste, avec retour arrière si le serveur refuse.
// ============================================================
import {createSlice, createAsyncThunk} from '@reduxjs/toolkit';
import {medicamentService} from '../../services/medicamentService';
import {Medicament, MedicamentState, MedicamentStatut} from '../../types';
import {STATUT_UI} from '../../constants/theme';

const initialState: MedicamentState = {
  medicaments: [],
  isLoading: false,
  isUpdating: {},
  previous: {},
  error: null,
  updateError: null,
  notice: null,
  lastSync: null,
};

/** Messages lisibles selon la réponse du serveur (403/404 : règles F6, SEC-01/SEC-02). */
export const messageFromError = (err: any, fallback: string): string => {
  const status = err?.response?.status;
  if (status === 403) {
    return "Accès refusé : vous ne pouvez modifier que le stock de votre pharmacie.";
  }
  if (status === 404) {
    return 'Médicament introuvable.';
  }
  if (status === 400) {
    return err?.response?.data?.message ?? 'Statut invalide.';
  }
  if (!err?.response) {
    return "Pas de connexion au serveur : la modification n'a pas été enregistrée.";
  }
  return err.response.data?.message ?? fallback;
};

export const fetchMedicaments = createAsyncThunk<Medicament[], string, {rejectValue: string}>(
  'medicaments/fetch',
  async (pharmacieId, {rejectWithValue}) => {
    try {
      return await medicamentService.getMedicaments(pharmacieId);
    } catch (err) {
      return rejectWithValue(messageFromError(err, 'Erreur de chargement de la liste.'));
    }
  },
);

interface UpdateArg {
  pharmacieId: string;
  medicamentId: string;
  statut: MedicamentStatut;
}

export const updateStatutMedicament = createAsyncThunk<Medicament, UpdateArg, {state: {medicaments: MedicamentState}; rejectValue: string}>(
  'medicaments/updateStatut',
  async ({pharmacieId, medicamentId, statut}, {rejectWithValue}) => {
    try {
      return await medicamentService.updateStatut(pharmacieId, medicamentId, statut);
    } catch (err) {
      return rejectWithValue(messageFromError(err, 'Erreur de mise à jour.'));
    }
  },
  {
    // Une seule requête à la fois par médicament. Renvoyer le même statut est permis :
    // c'est une « reconfirmation » qui renouvelle la date de vérification (fraîcheur 4 h).
    condition: ({medicamentId}, {getState}) => !getState().medicaments.isUpdating[medicamentId],
  },
);

const medicamentSlice = createSlice({
  name: 'medicaments',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearUpdateError(state) {
      state.updateError = null;
    },
    clearNotice(state) {
      state.notice = null;
    },
    /** À la déconnexion : aucune donnée de pharmacie ne doit rester en mémoire. */
    resetMedicaments: () => initialState,
  },
  extraReducers: builder => {
    builder
      .addCase(fetchMedicaments.pending, state => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMedicaments.fulfilled, (state, {payload}) => {
        state.isLoading = false;
        state.medicaments = payload;
        state.lastSync = new Date().toISOString();
      })
      .addCase(fetchMedicaments.rejected, (state, {payload}) => {
        state.isLoading = false;
        state.error = payload ?? 'Erreur de chargement de la liste.';
      })
      .addCase(updateStatutMedicament.pending, (state, {meta}) => {
        const {medicamentId, statut} = meta.arg;
        const m = state.medicaments.find(x => x.id === medicamentId);
        state.updateError = null;
        state.notice = null;
        state.isUpdating[medicamentId] = true;
        if (m) {
          state.previous[medicamentId] = {statut: m.statut, verifieLe: m.verifieLe};
          m.statut = statut; // affichage immédiat
        }
      })
      .addCase(updateStatutMedicament.fulfilled, (state, {payload}) => {
        delete state.isUpdating[payload.id];
        delete state.previous[payload.id];
        const idx = state.medicaments.findIndex(m => m.id === payload.id);
        if (idx !== -1) {
          state.medicaments[idx] = payload;
        }
        state.notice = `${payload.nom} : ${STATUT_UI[payload.statut].label}`;
        state.lastSync = new Date().toISOString();
      })
      .addCase(updateStatutMedicament.rejected, (state, {meta, payload}) => {
        const id = meta.arg.medicamentId;
        const prev = state.previous[id];
        const m = state.medicaments.find(x => x.id === id);
        if (m && prev) {
          m.statut = prev.statut; // retour arrière
          m.verifieLe = prev.verifieLe;
        }
        delete state.previous[id];
        delete state.isUpdating[id];
        state.updateError = payload ?? 'Erreur de mise à jour.';
      });
  },
});

export const {clearError, clearUpdateError, clearNotice, resetMedicaments} = medicamentSlice.actions;
export default medicamentSlice.reducer;

// ---------------- Sélecteurs ----------------
export type StatutFilter = 'TOUS' | MedicamentStatut;

export const countByStatut = (list: Medicament[]): Record<StatutFilter, number> => ({
  TOUS: list.length,
  DISPONIBLE: list.filter(m => m.statut === 'DISPONIBLE').length,
  RUPTURE: list.filter(m => m.statut === 'RUPTURE').length,
  A_CONFIRMER: list.filter(m => m.statut === 'A_CONFIRMER').length,
});

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Filtre par statut et par texte (nom ou DCI, sans tenir compte des accents ni de la casse). */
export const filterMedicaments = (list: Medicament[], query: string, filter: StatutFilter): Medicament[] => {
  const q = norm(query.trim());
  return list.filter(
    m => (filter === 'TOUS' || m.statut === filter) && (!q || norm(m.nom).includes(q) || norm(m.dci).includes(q)),
  );
};
