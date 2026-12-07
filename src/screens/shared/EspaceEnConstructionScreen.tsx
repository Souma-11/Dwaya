// ============================================================
// DWAYA – Écran provisoire des fonctions réalisées par les autres membres
// (Patient : Écran 3 Recherche et Écran 4 Carte – Dev 3, Écran 5 Planning
// et Écran 6 Ordonnances – Dev 4 / Dev 3). Permet de valider le parcours
// de navigation en attendant leurs écrans définitifs.
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Button from '../../components/ui/Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {logout} from '../../store/slices/authSlice';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'EnConstruction'>;

const EspaceEnConstructionScreen: React.FC<Props> = ({route, navigation}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  const {titre, detail} = route.params;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Retour à l'accueil"
          style={styles.back}>
          <Text style={styles.backText}>← Retour</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>{titre}</Text>
          <Text style={styles.headerSub}>{user?.prenom} {user?.nom}</Text>
        </View>
        <Button title="Déconnexion" variant="outlineLight" onPress={() => dispatch(logout())} />
      </View>
      <View style={styles.center}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Écran en préparation</Text>
        </View>
        <Text style={styles.detail}>{detail}</Text>
        <Text style={styles.note}>
          L'interface suit les maquettes de l'Objectif 4 : une action principale par écran, des textes
          d'au moins 16 px et des boutons d'au moins 48 px de haut.
        </Text>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  back: {minHeight: SIZES.boutonMin, justifyContent: 'center', marginRight: 8},
  backText: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.menthe},
  headerText: {flex: 1, paddingRight: 12},
  headerTitle: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.blanc},
  headerSub: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.menthe, marginTop: 2},
  center: {flex: 1, justifyContent: 'center', padding: 24},
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.blanc,
    borderWidth: 2,
    borderColor: COLORS.aConfirmer,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 16,
  },
  badgeText: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.texte},
  detail: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texte, lineHeight: 24},
  note: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 16, lineHeight: 20},
});

export default EspaceEnConstructionScreen;
