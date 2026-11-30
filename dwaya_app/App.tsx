// ============================================================
// DWAYA – App.tsx (Point d'entrée)
// ============================================================
import React, {useEffect} from 'react';
import {Provider} from 'react-redux';
import {store} from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import {useAppDispatch} from './src/hooks/useAppStore';
import {loadAuthFromStorage} from './src/store/slices/authSlice';

const AppContent: React.FC = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(loadAuthFromStorage());
  }, [dispatch]);

  return <AppNavigator />;
};

const App: React.FC = () => (
  <Provider store={store}>
    <AppContent />
  </Provider>
);

export default App;
