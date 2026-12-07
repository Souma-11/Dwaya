// ============================================================
// DWAYA – Redux Store
// ============================================================
import {configureStore, createListenerMiddleware, isAnyOf} from '@reduxjs/toolkit';
import authReducer, {sessionExpired, logout} from './slices/authSlice';
import medicamentReducer, {resetMedicaments} from './slices/medicamentSlice';
import partageReducer, {resetPartage} from './slices/partageSlice';
import {setUnauthorizedHandler} from '../services/api';

// Vide les données de la pharmacie et du partage aidant dès que la session
// se termine (déconnexion ou 401) : rien ne doit rester en mémoire.
const listener = createListenerMiddleware();
listener.startListening({
  matcher: isAnyOf(logout.fulfilled, logout.rejected, sessionExpired),
  effect: (_action, api) => {
    api.dispatch(resetMedicaments());
    api.dispatch(resetPartage());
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

// 401 renvoyé par l'API → retour à l'écran de connexion
setUnauthorizedHandler(() => store.dispatch(sessionExpired()));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
