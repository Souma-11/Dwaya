// ============================================================
// DWAYA – Redux Slice Médicaments (Écran 8)
// ============================================================
import {createSlice, createAsyncThunk} from '@reduxjs/toolkit';
import {medicamentService} from '../../services/medicamentService';
import {MedicamentState, MedicamentStatut} from '../../types';

const initialState: MedicamentState = {
  medicaments: [],
  isLoading: false,
  isUpdating: {},
  error: null,
  lastSync: null,
};

export const fetchMedicaments = createAsyncThunk(
  'medicaments/fetch',
  async (pharmacieId: string, {rejectWithValue}) => {
    try {
      return await medicamentService.getMedicaments(pharmacieId);
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Erreur de chargement');
    }
  },
);

export const updateStatutMedicament = createAsyncThunk(
  'medicaments/updateStatut',
  async (
    {pharmacieId, medicamentId, statut}: {
      pharmacieId: string;
      medicamentId: string;
      statut: MedicamentStatut;
    },
    {rejectWithValue},
  ) => {
    try {
      return await medicamentService.updateStatut(pharmacieId, medicamentId, statut);
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Erreur de mise à jour');
    }
  },
);

const medicamentSlice = createSlice({
  name: 'medicaments',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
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
        state.error = payload as string;
      })
      .addCase(updateStatutMedicament.pending, (state, {meta}) => {
        state.isUpdating[meta.arg.medicamentId] = true;
      })
      .addCase(updateStatutMedicament.fulfilled, (state, {payload}) => {
        state.isUpdating[payload.id] = false;
        const idx = state.medicaments.findIndex(m => m.id === payload.id);
        if (idx !== -1) {state.medicaments[idx] = payload;}
        state.lastSync = new Date().toISOString();
      })
      .addCase(updateStatutMedicament.rejected, (state, {meta, payload}) => {
        state.isUpdating[meta.arg.medicamentId] = false;
        state.error = payload as string;
      });
  },
});

export const {clearError} = medicamentSlice.actions;
export default medicamentSlice.reducer;
