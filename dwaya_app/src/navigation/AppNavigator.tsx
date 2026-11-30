// ============================================================
// DWAYA – Navigation : Splash + routage par rôle (F1)
//   non connecté → Connexion (Écran 1) / Inscription (Écran 2)
//   PHARMACIEN   → Espace Pharmacien (Écran 8)
//   AIDANT       → Planning partagé (Écran 9, Phase 2 – provisoire)
//   PATIENT      → Accueil patient (Écrans 3 à 7, autres membres – provisoire)
// ============================================================
import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAppSelector} from '../hooks/useAppStore';
import SplashScreen from '../screens/SplashScreen';
import ConnexionScreen from '../screens/auth/ConnexionScreen';
import InscriptionScreen from '../screens/auth/InscriptionScreen';
import EspacePharmacienScreen from '../screens/pharmacien/EspacePharmacienScreen';
import EspaceEnConstructionScreen from '../screens/shared/EspaceEnConstructionScreen';

export type RootStackParamList = {
  Connexion: undefined;
  Inscription: undefined;
  EspacePharmacien: undefined;
  PlanningPartage: undefined;
  AccueilPatient: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const PatientHome: React.FC = () => (
  <EspaceEnConstructionScreen
    titre="Espace Patient"
    detail="Recherche (Écran 3), carte (Écran 4), planning (Écran 5), ordonnances (Écran 6) et partage (Écran 7) seront branchés ici par l'équipe."
  />
);

const AidantHome: React.FC = () => (
  <EspaceEnConstructionScreen
    titre="Planning partagé"
    detail="L'Écran 9 (planning en lecture seule + carte d'acceptation du lien) sera développé en Phase 2."
  />
);

const AppNavigator: React.FC = () => {
  const {isBootstrapped, isAuthenticated, user} = useAppSelector(s => s.auth);

  if (!isBootstrapped) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {!isAuthenticated || !user ? (
          <>
            <Stack.Screen name="Connexion" component={ConnexionScreen} />
            <Stack.Screen name="Inscription" component={InscriptionScreen} />
          </>
        ) : user.role === 'PHARMACIEN' ? (
          <Stack.Screen name="EspacePharmacien" component={EspacePharmacienScreen} />
        ) : user.role === 'AIDANT' ? (
          <Stack.Screen name="PlanningPartage" component={AidantHome} />
        ) : (
          <Stack.Screen name="AccueilPatient" component={PatientHome} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
