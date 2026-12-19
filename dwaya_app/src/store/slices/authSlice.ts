// ============================================================
// DWAYA – Redux Slice Auth
// ============================================================
import {createSlice, createAsyncThunk, PayloadAction} from '@reduxjs/toolkit';
import {authService} from '../../services/authService';
import {loadApiBaseUrlOverride} from '../../services/api';
import {arreterSessionFcm} from '../../fcm/session';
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

export const login = createAsyncThunk<Session, LoginPayload, {rejectValue: string}>(
  'auth/login',
  async (payload, {rejectWithValue}) => {
    try {
      return await authService.login(payload);
    } catch (err) {
      return rejectWithValue(messageFrom(err, 'Connexion impossible. Vérifiez votre réseau.'));
    }
  },
);

export const register = createAsyncThunk<Session, RegisterPayload, {rejectValue: string}>(
  'auth/register',
  async (payload, {rejectWithValue}) => {
    try {
      return await authService.register(payload);
    } catch (err) {
      return rejectWithValue(messageFrom(err, 'Inscription impossible. Vérifiez votre réseau.'));
    }
  },
);

export const logout = createAsyncThunk('auth/logout', async () => {
  await arreterSessionFcm();
  await authService.logout();
});

export const loadAuthFromStorage = createAsyncThunk('auth/loadFromStorage', async () => {
  await loadApiBaseUrlOverride();
  return authService.loadFromStorage();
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
