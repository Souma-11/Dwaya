// ============================================================
// DWAYA – Redux Store
// ============================================================
import {configureStore} from '@reduxjs/toolkit';
import authReducer, {sessionExpired} from './slices/authSlice';
import medicamentReducer from './slices/medicamentSlice';
import {setUnauthorizedHandler} from '../services/api';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    medicaments: medicamentReducer,
  },
});

// 401 renvoyé par l'API → retour à l'écran de connexion
setUnauthorizedHandler(() => store.dispatch(sessionExpired()));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
