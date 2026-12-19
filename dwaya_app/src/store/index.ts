
// ============================================================
// DWAYA – Redux Store
// ============================================================
import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import authReducer, { sessionExpired, logout } from './slices/authSlice';
import medicamentReducer, { resetMedicaments } from './slices/medicamentSlice';
import partageReducer, { resetPartage } from './slices/partageSlice';
import { setUnauthorizedHandler } from '../services/api';
import { arreterSessionFcm } from '../fcm/session';

// Vider les donnees et arreter FCM des que la session se termine.
const listener = createListenerMiddleware();

listener.startListening({
  matcher: isAnyOf(logout.fulfilled, logout.rejected, sessionExpired),
  effect: async (_action, api) => {
    api.dispatch(resetMedicaments());
    api.dispatch(resetPartage());

    try {
      await arreterSessionFcm();
    } catch {
      // La deconnexion locale ne doit pas echouer.
    }
  },
});

export const store = configureStore({
  reducer: {
    auth: authReducer,
    medicaments: medicamentReducer,
    partage: partageReducer,
  },
  middleware: getDefault => getDefault().prepend(listener.middleware),
});

// 401 renvoye par l'API : retour a l'ecran de connexion.
setUnauthorizedHandler(() => store.dispatch(sessionExpired()));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
