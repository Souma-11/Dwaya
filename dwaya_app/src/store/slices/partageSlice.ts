// ============================================================
// DWAYA – Redux Slice Partage Aidant (Écrans 7 et 9 – F7)
// Un seul envoi à la fois (invitation, acceptation, révocation),
// messages lisibles selon les réponses du serveur (SEC-03/SEC-04).
// ============================================================
import {createSlice, createAsyncThunk, PayloadAction} from '@reduxjs/toolkit';
import {lienAidantService} from '../../services/lienAidantService';
import {LienAidant, PartageState, PlanningPartage, User} from '../../types';

const initialState: PartageState = {
  lien: null,
  lienCharge: false,
  planning: null,
  isLoading: false,
  planningLoading: false,
  isSubmitting: false,
  error: null,
  planningError: null,
  notice: null,
  lastSync: null,
};

/** Messages lisibles selon la réponse du serveur (règles F7 du plan). */
export const messageFromError = (err: any, fallback: string): string => {
  const status = err?.response?.status;
  if (status === 403) {
    return "Accès refusé : le lien avec le patient n'est pas actif.";
  }
  if (status === 404) {
    return err?.response?.data?.message ?? 'Aucun lien ou aidant trouvé.';
  }
  if (status === 409) {
    return err?.response?.data?.message ?? 'Un lien existe déjà.';
  }
  if (status === 400) {
    return err?.response?.data?.message ?? 'Adresse e-mail invalide.';
  }
  if (!err?.response) {
    return "Pas de connexion au serveur : l'action n'a pas été enregistrée.";
  }
  return err.response.data?.message ?? fallback;
};

const userOf = (getState: () => any): User => getState().auth.user as User;

export const fetchMonLien = createAsyncThunk<LienAidant | null, void, {state: any; rejectValue: string}>(
  'partage/fetchLien',
  async (_arg, {getState, rejectWithValue}) => {
    try {
      return await lienAidantService.getMonLien(userOf(getState));
    } catch (err) {
      return rejectWithValue(messageFromError(err, 'Erreur de chargement du lien.'));
    }
  },
);

export const inviterAidant = createAsyncThunk<LienAidant, string, {state: any; rejectValue: string}>(
  'partage/inviter',
  async (email, {getState, rejectWithValue}) => {
    try {
      return await lienAidantService.inviter(userOf(getState), email);
    } catch (err) {
      return rejectWithValue(messageFromError(err, "Impossible d'envoyer l'invitation."));
    }
  },
  {
    // Un seul envoi à la fois : pas de double invitation par double appui.
    condition: (_arg, {getState}) => !getState().partage.isSubmitting,
  },
);

export const accepterLien = createAsyncThunk<LienAidant, string, {state: any; rejectValue: string}>(
  'partage/accepter',
  async (lienId, {getState, rejectWithValue}) => {
    try {
      return await lienAidantService.accepter(userOf(getState), lienId);
    } catch (err) {
      return rejectWithValue(messageFromError(err, "Impossible d'accepter l'invitation."));
    }
  },
  {
    condition: (_arg, {getState}) => !getState().partage.isSubmitting,
  },
);

export type SupprimerMotif = 'REVOQUER' | 'REFUSER' | 'ANNULER';

export const supprimerLien = createAsyncThunk<
  {lienId: string; motif: SupprimerMotif},
  {lienId: string; motif: SupprimerMotif},
  {state: any; rejectValue: string}
>(
  'partage/supprimer',
  async ({lienId, motif}, {getState, rejectWithValue}) => {
    try {
      await lienAidantService.supprimer(userOf(getState), lienId);
      return {lienId, motif};
    } catch (err) {
      return rejectWithValue(messageFromError(err, 'Impossible de supprimer le lien.'));
    }
  },
  {
    condition: (_arg, {getState}) => !getState().partage.isSubmitting,
  },
);

export const fetchPlanningPartage = createAsyncThunk<PlanningPartage, void, {state: any; rejectValue: string}>(
  'partage/fetchPlanning',
  async (_arg, {getState, rejectWithValue}) => {
    try {
      return await lienAidantService.getPlanningPartage(userOf(getState));
    } catch (err) {
      return rejectWithValue(messageFromError(err, 'Erreur de chargement du planning.'));
    }
  },
);

const NOTICES: Record<SupprimerMotif, string> = {
  REVOQUER: "Accès révoqué : l'aidant ne voit plus votre planning.",
  REFUSER: 'Invitation refusée.',
  ANNULER: 'Invitation annulée.',
};

const partageSlice = createSlice({
  name: 'partage',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearPlanningError(state) {
      state.planningError = null;
    },
    clearNotice(state) {
      state.notice = null;
    },
    /** À la déconnexion : aucune donnée de partage ne doit rester en mémoire. */
    resetPartage: () => initialState,
  },
  extraReducers: builder => {
    builder
      .addCase(fetchMonLien.pending, state => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMonLien.fulfilled, (state, {payload}: PayloadAction<LienAidant | null>) => {
        state.isLoading = false;
        state.lienCharge = true;
        state.lien = payload;
        state.lastSync = new Date().toISOString();
      })
      .addCase(fetchMonLien.rejected, (state, {payload}) => {
        state.isLoading = false;
        state.lienCharge = true;
        state.error = payload ?? 'Erreur de chargement du lien.';
      })
      .addCase(inviterAidant.pending, state => {
        state.isSubmitting = true;
        state.error = null;
        state.notice = null;
      })
      .addCase(inviterAidant.fulfilled, (state, {payload}) => {
        state.isSubmitting = false;
        state.lien = payload;
        state.lienCharge = true;
        state.notice = `Invitation envoyée à ${payload.aidant?.email ?? ''}`;
        state.lastSync = new Date().toISOString();
      })
      .addCase(inviterAidant.rejected, (state, {payload}) => {
        state.isSubmitting = false;
        state.error = payload ?? "Impossible d'envoyer l'invitation.";
      })
      .addCase(accepterLien.pending, state => {
        state.isSubmitting = true;
        state.error = null;
        state.notice = null;
      })
      .addCase(accepterLien.fulfilled, (state, {payload}) => {
        state.isSubmitting = false;
        state.lien = payload;
        state.notice = 'Lien accepté : vous suivez maintenant ce planning.';
        state.lastSync = new Date().toISOString();
      })
      .addCase(accepterLien.rejected, (state, {payload}) => {
        state.isSubmitting = false;
        state.error = payload ?? "Impossible d'accepter l'invitation.";
      })
      .addCase(supprimerLien.pending, state => {
        state.isSubmitting = true;
        state.error = null;
        state.notice = null;
      })
      .addCase(supprimerLien.fulfilled, (state, {payload}) => {
        state.isSubmitting = false;
        state.lien = null; // révocation immédiate : plus de lien ni de planning
        state.planning = null;
        state.notice = NOTICES[payload.motif];
        state.lastSync = new Date().toISOString();
      })
      .addCase(supprimerLien.rejected, (state, {payload}) => {
        state.isSubmitting = false;
        state.error = payload ?? 'Impossible de supprimer le lien.';
      })
      .addCase(fetchPlanningPartage.pending, state => {
        state.planningLoading = true;
        state.planningError = null;
      })
      .addCase(fetchPlanningPartage.fulfilled, (state, {payload}) => {
        state.planningLoading = false;
        state.planning = payload;
        state.lastSync = new Date().toISOString();
      })
      .addCase(fetchPlanningPartage.rejected, (state, {payload}) => {
        state.planningLoading = false;
        state.planningError = payload ?? 'Erreur de chargement du planning.';
      });
  },
});

export const {clearError, clearPlanningError, clearNotice, resetPartage} = partageSlice.actions;
export default partageSlice.reducer;
