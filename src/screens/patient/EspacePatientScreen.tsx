// ============================================================
// DWAYA – Accueil Patient (profil Salma)
// ============================================================
import React, {useCallback} from 'react';
import {Alert, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Button from '../../components/ui/Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {logout} from '../../store/slices/authSlice';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'AccueilPatient'>;

const FONCTIONS: {titre: string; detail: string; badge: string}[] = [
  {
    titre: 'Recherche',
    detail: 'Trouver un médicament près de chez moi, statut frais à 4 h.',
    badge: 'Bientôt',
  },
  {
    titre: 'Carte et itinéraire',
    detail: 'Pharmacies OpenStreetMap et itinéraire en une touche.',
    badge: 'Bientôt',
  },
  {
    titre: 'Planning et rappels',
    detail: 'Mes prises sur 7 jours et les rappels push FCM.',
    badge: 'Bientôt',
  },
  {
    titre: 'Ordonnances',
    detail: 'Mes ordonnances en photo, privées et authentifiées.',
    badge: 'Bientôt',
  },
];

const EspacePatientScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);

  const ouvrirProfil = useCallback(() => navigation.navigate('ProfilPatient'), [navigation]);
  const ouvrirFonction = useCallback(
    (f: (typeof FONCTIONS)[number]) =>
      navigation.navigate('EnConstruction', {titre: f.titre, detail: f.detail}),
    [navigation],
  );

  const handleLogout = useCallback(() => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      {text: 'Annuler', style: 'cancel'},
      {text: 'Déconnexion', style: 'destructive', onPress: () => dispatch(logout())},
    ]);
  }, [dispatch]);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Dwaya</Text>
          <Text style={styles.headerSub}>Bonjour {user?.prenom} {user?.nom}</Text>
        </View>
        <Button title="Déconnexion" variant="outlineLight" onPress={handleLogout} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={ouvrirProfil}
          accessibilityRole="button"
          accessibilityLabel="Ouvrir mon profil et le partage avec mon aidant"
          style={({pressed}) => [styles.profil, pressed && styles.pressed]}>
          <Text style={styles.profilTitre}>Mon profil & partage</Text>
          <Text style={styles.profilTexte}>
            Inviter un aidant à suivre mon planning, en lecture seule, et révoquer son accès à tout moment.
          </Text>
          <Text style={styles.profilLien}>Gérer mon partage aidant →</Text>
        </Pressable>

        <Text style={styles.section}>Mes fonctions Dwaya</Text>

        {FONCTIONS.map(f => (
          <Pressable
            key={f.titre}
            onPress={() => ouvrirFonction(f)}
            accessibilityRole="button"
            accessibilityLabel={`${f.titre} : ${f.detail}`}
            style={({pressed}) => [styles.carte, pressed && styles.pressed]}>
            <View style={styles.carteTexte}>
              <Text style={styles.carteTitre}>{f.titre}</Text>
              <Text style={styles.carteDetail}>{f.detail}</Text>
            </View>
            <Text style={styles.carteBadge}>{f.badge}</Text>
          </Pressable>
        ))}
      </ScrollView>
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
  headerText: {flex: 1, paddingRight: 12},
  headerTitle: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.blanc},
  headerSub: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.menthe, marginTop: 2},
  scroll: {padding: 16, paddingBottom: 32},
  pressed: {opacity: 0.85},
  profil: {
    backgroundColor: COLORS.turquoise,
    borderRadius: SIZES.rayon,
    padding: 16,
    marginBottom: 24,
  },
  profilTitre: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.blanc},
  profilTexte: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.blanc, marginTop: 6, lineHeight: 22},
  profilLien: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.menthe, marginTop: 10},
  section: {
    fontFamily: FONTS.sousTitre,
    fontSize: SIZES.petit,
    color: COLORS.texteSecondaire,
    marginBottom: 8,
  },
  carte: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    padding: 14,
    marginBottom: 10,
    minHeight: SIZES.boutonMin,
  },
  carteTexte: {flex: 1, paddingRight: 10},
  carteTitre: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.texte},
  carteDetail: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
  carteBadge: {
    fontFamily: FONTS.texteBold,
    fontSize: SIZES.petit,
    color: COLORS.turquoiseTexte,
  },
});

export default EspacePatientScreen;
