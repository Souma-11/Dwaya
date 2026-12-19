// ============================================================
// DWAYA – App.tsx (Point d'entrée)
// ============================================================
import React, {useEffect} from 'react';
import {Provider} from 'react-redux';
import {store} from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import {useAppDispatch, useAppSelector} from './src/hooks/useAppStore';
import {loadAuthFromStorage} from './src/store/slices/authSlice';
import {demarrerSessionFcm} from './src/fcm/session';

const AppContent: React.FC = () => {
  const dispatch = useAppDispatch();
  const {isAuthenticated, user, token} = useAppSelector(s => s.auth);

  useEffect(() => {
    dispatch(loadAuthFromStorage());
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated && user?.id && token) {
      demarrerSessionFcm(user.id, token).catch(() => {
        console.warn('[FCM] Initialisation impossible pour cette session.');
      });
    }
  }, [isAuthenticated, user?.id, token]);

  return <AppNavigator />;
};

const App: React.FC = () => (
  <Provider store={store}>
    <AppContent />
  </Provider>
);

export default App;