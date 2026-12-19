// ============================================================
// DWAYA – Redux Store
// ============================================================
import {configureStore, createListenerMiddleware, isAnyOf} from '@reduxjs/toolkit';
import authReducer, {sessionExpired, logout} from './slices/authSlice';
import medicamentReducer, {resetMedicaments} from './slices/medicamentSlice';
import {setUnauthorizedHandler} from '../services/api';
import {arreterSessionFcm} from '../fcm/session';

// Vide les données de la pharmacie et arrete la session FCM des que la session se termine
// (déconnexion ou 401).
const listener = createListenerMiddleware();
listener.startListening({
  matcher: isAnyOf(logout.fulfilled, logout.rejected, sessionExpired),
  effect: async (_action, api) => {
    api.dispatch(resetMedicaments());
    try {
      if (typeof arreterSessionFcm === 'function') {
        await arreterSessionFcm();
      }
    } catch {
      // La deconnexion locale ne doit pas echouer.
    }
  },
});

export const store = configureStore({
  reducer: {
    auth: authReducer,
    medicaments: medicamentReducer,
  },
  middleware: getDefault => getDefault().prepend(listener.middleware),
});

// 401 renvoyé par l'API → retour à l'écran de connexion
setUnauthorizedHandler(() => store.dispatch(sessionExpired()));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
