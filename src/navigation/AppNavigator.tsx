// ============================================================
// DWAYA – Navigation : Splash + routage par rôle (3 profils)
//   non connecté → Connexion (Écran 1) / Inscription (Écran 2)
//   PATIENT      → Accueil patient (Écrans 3–6, Dev 3/Dev 4) + Écran 7 Profil & partage (Dev 2)
//   AIDANT       → Écran 9 Planning partagé en lecture seule (Dev 2)
//   PHARMACIEN   → Écran 8 Espace Pharmacien (Dev 2)
// Le parcours de démonstration suit les maquettes de l'Objectif 4 :
// une action principale par écran, deux touches maximum.
// ============================================================
import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAppSelector} from '../hooks/useAppStore';
import SplashScreen from '../screens/SplashScreen';
import ConnexionScreen from '../screens/auth/ConnexionScreen';
import InscriptionScreen from '../screens/auth/InscriptionScreen';
import EspacePharmacienScreen from '../screens/pharmacien/EspacePharmacienScreen';
import EspacePatientScreen from '../screens/patient/EspacePatientScreen';
import ProfilPatientScreen from '../screens/patient/ProfilPatientScreen';
import PlanningPartageScreen from '../screens/aidant/PlanningPartageScreen';
import EspaceEnConstructionScreen from '../screens/shared/EspaceEnConstructionScreen';

export type RootStackParamList = {
  Connexion: undefined;
  Inscription: undefined;
  EspacePharmacien: undefined;
  AccueilPatient: undefined;
  /** Écran 7 – profil Salma et gestion du lien aidant (F7). */
  ProfilPatient: undefined;
  /** Écran 9 – planning de Salma en lecture seule pour Karim (F7). */
  PlanningPartage: undefined;
  /** Écran provisoire des fonctions des autres membres (Écrans 3 à 6). */
  EnConstruction: {titre: string; detail: string};
};

const Stack = createNativeStackNavigator<RootStackParamList>();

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
          <Stack.Screen name="PlanningPartage" component={PlanningPartageScreen} />
        ) : (
          <>
            <Stack.Screen name="AccueilPatient" component={EspacePatientScreen} />
            <Stack.Screen name="ProfilPatient" component={ProfilPatientScreen} />
            <Stack.Screen name="EnConstruction" component={EspaceEnConstructionScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
