// ============================================================
// DWAYA – Redux Slice Auth
// ============================================================
import {createSlice, createAsyncThunk, PayloadAction} from '@reduxjs/toolkit';
import {authService} from '../../services/authService';
import {arreterSessionFcm, demarrerSessionFcm} from '../../fcm/session';
import {AuthState, LoginPayload, RegisterPayload, Session} from '../../types';

const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isBootstrapped: false,
  isLoading: false,
  error: null,
};

const messageFrom = (err: any, fallback: string): string =>
  err?.response?.data?.error ?? err?.response?.data?.message ?? (err instanceof Error && err.message ? err.message : fallback);

// Le demarrage FCM est toujours declenche pour une session authentifiee valide,
// et une erreur FCM/permission/reseau ne fait jamais echouer l'authentification.
const demarrerFcmPourSession = async (session: Session | null | undefined): Promise<void> => {
  const userId = session?.user?.id;
  const jwtToken = session?.token;
  if (!userId || !jwtToken) return;
  try {
    if (typeof demarrerSessionFcm === 'function') {
      await demarrerSessionFcm(userId, jwtToken);
    }
  } catch {
    // Ignore : la session applicative reste ouverte.
  }
};

export const login = createAsyncThunk<Session, LoginPayload, {rejectValue: string}>(
  'auth/login',
  async (payload, {rejectWithValue}) => {
    try {
      const session = await authService.login(payload);
      await demarrerFcmPourSession(session);
      return session;
    } catch (err) {
      return rejectWithValue(messageFrom(err, 'Connexion impossible. Vérifiez votre réseau.'));
    }
  },
);

export const register = createAsyncThunk<Session, RegisterPayload, {rejectValue: string}>(
  'auth/register',
  async (payload, {rejectWithValue}) => {
    try {
      const session = await authService.register(payload);
      await demarrerFcmPourSession(session);
      return session;
    } catch (err) {
      return rejectWithValue(messageFrom(err, 'Inscription impossible. Vérifiez votre réseau.'));
    }
  },
);

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    if (typeof arreterSessionFcm === 'function') {
      await arreterSessionFcm();
    }
  } finally {
    await authService.logout();
  }
});

export const loadAuthFromStorage = createAsyncThunk('auth/loadFromStorage', async () => {
  const session = await authService.loadFromStorage();
  if (session) {
    await demarrerFcmPourSession(session);
  }
  return session;
});

const open = (state: AuthState, session: Session) => {
  state.isLoading = false;
  state.isAuthenticated = true;
  state.user = session.user;
  state.token = session.token;
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    /** Session invalidée par le serveur (401) */
    sessionExpired() {
      return {...initialState, isBootstrapped: true};
    },
  },
  extraReducers: builder => {
    builder
      .addCase(login.pending, state => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, {payload}: PayloadAction<Session>) => open(state, payload))
      .addCase(login.rejected, (state, {payload}) => {
        state.isLoading = false;
        state.error = payload ?? 'Erreur de connexion';
      })
      .addCase(register.pending, state => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, {payload}: PayloadAction<Session>) => open(state, payload))
      .addCase(register.rejected, (state, {payload}) => {
        state.isLoading = false;
        state.error = payload ?? "Erreur d'inscription";
      })
      .addCase(logout.fulfilled, () => ({...initialState, isBootstrapped: true}))
      .addCase(logout.rejected, () => ({...initialState, isBootstrapped: true}))
      .addCase(loadAuthFromStorage.fulfilled, (state, {payload}) => {
        state.isBootstrapped = true;
        if (payload) {
          open(state, payload);
        }
      })
      .addCase(loadAuthFromStorage.rejected, state => {
        state.isBootstrapped = true;
      });
  },
});

export const {clearError, sessionExpired} = authSlice.actions;
export default authSlice.reducer;
