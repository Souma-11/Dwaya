
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { authService } from '../../services/authService';
import { loadApiBaseUrlOverride } from '../../services/api';
import { arreterSessionFcm, demarrerSessionFcm } from '../../fcm/session';
import { AuthState, LoginPayload, RegisterPayload, Session } from '../../types';

const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isBootstrapped: false,
  isLoading: false,
  error: null,
};

const messageFrom = (err: any, fallback: string): string =>
  err?.response?.data?.error ??
  err?.response?.data?.message ??
  (err instanceof Error && err.message ? err.message : fallback);

const demarrerFcmPourSession = async (
  session: Session | null | undefined,
): Promise<void> => {
  const userId = session?.user?.id;
  const jwtToken = session?.token;

  if (!userId || !jwtToken) return;

  try {
    await demarrerSessionFcm(userId, jwtToken);
  } catch {
    // Une erreur FCM ne doit pas bloquer l'authentification.
  }
};

export const login = createAsyncThunk<Session, LoginPayload, { rejectValue: string }>(
  'auth/login',
  async (payload, { rejectWithValue }) => {
    try {
      const session = await authService.login(payload);
      await demarrerFcmPourSession(session);
      return session;
    } catch (err) {
      return rejectWithValue(
        messageFrom(err, 'Connexion impossible. Verifiez votre reseau.'),
      );
    }
  },
);

export const register = createAsyncThunk<Session, RegisterPayload, { rejectValue: string }>(
  'auth/register',
  async (payload, { rejectWithValue }) => {
    try {
      const session = await authService.register(payload);
      await demarrerFcmPourSession(session);
      return session;
    } catch (err) {
      return rejectWithValue(
        messageFrom(err, 'Inscription impossible. Verifiez votre reseau.'),
      );
    }
  },
);

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await arreterSessionFcm();
  } finally {
    await authService.logout();
  }
});

export const loadAuthFromStorage = createAsyncThunk(
  'auth/loadFromStorage',
  async () => {
    await loadApiBaseUrlOverride();
    const session = await authService.loadFromStorage();

    if (session) {
      await demarrerFcmPourSession(session);
    }

    return session;
  },
);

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
    sessionExpired() {
      return { ...initialState, isBootstrapped: true };
    },
  },
  extraReducers: builder => {
    builder
      .addCase(login.pending, state => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, { payload }: PayloadAction<Session>) =>
        open(state, payload),
      )
      .addCase(login.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.error = payload ?? 'Erreur de connexion';
      })
      .addCase(register.pending, state => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, { payload }: PayloadAction<Session>) =>
        open(state, payload),
      )
      .addCase(register.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.error = payload ?? "Erreur d'inscription";
      })
      .addCase(logout.fulfilled, () => ({ ...initialState, isBootstrapped: true }))
      .addCase(logout.rejected, () => ({ ...initialState, isBootstrapped: true }))
      .addCase(loadAuthFromStorage.fulfilled, (state, { payload }) => {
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

export const { clearError, sessionExpired } = authSlice.actions;
export default authSlice.reducer;
