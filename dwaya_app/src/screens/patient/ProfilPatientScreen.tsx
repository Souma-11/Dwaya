// ============================================================
// DWAYA – Écran 7 : Profil et partage (Patient – F7)
// Invitation d'un aidant DÉJÀ INSCRIT par son e-mail, statut du lien
// (EN_ATTENTE / ACCEPTE), révocation immédiate. L'aidant ne voit le
// planning qu'en LECTURE SEULE (contrôle serveur – SEC-04).
// ============================================================
import {confirmer} from '../../components/ui/Confirm';
import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import ScreenContainer from '../../components/ui/ScreenContainer';
import TextField from '../../components/ui/TextField';
import Button from '../../components/ui/Button';
import Snackbar from '../../components/ui/Snackbar';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {EMAIL_RE} from '../../utils/validation';
import {formatDateTime, formatRelative} from '../../utils/format';
import {logout} from '../../store/slices/authSlice';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {
  clearError,
  clearNotice,
  fetchMonLien,
  inviterAidant,
  supprimerLien,
} from '../../store/slices/partageSlice';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'ProfilPatient'>;

const NOTICE_DURATION_MS = 2500;

const initiales = (prenom?: string, nom?: string): string =>
  `${prenom?.charAt(0) ?? ''}${nom?.charAt(0) ?? ''}`.toUpperCase() || '?';

const ProfilPatientScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  const {lien, lienCharge, isLoading, isSubmitting, error, notice} = useAppSelector(s => s.partage);

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();

  // Chargement du lien au montage et retour d'écran (le statut peut avoir changé)
  useEffect(() => {
    dispatch(fetchMonLien());
    return () => {
      dispatch(clearError());
      dispatch(clearNotice());
    };
  }, [dispatch]);

  // La confirmation disparaît toute seule (même règle que l'Écran 8)
  useEffect(() => {
    if (!notice) {
      return;
    }
    const t = setTimeout(() => dispatch(clearNotice()), NOTICE_DURATION_MS);
    return () => clearTimeout(t);
  }, [notice, dispatch]);

  const rafraichir = useCallback(() => {
    dispatch(fetchMonLien());
  }, [dispatch]);

  const inviter = () => {
    if (!EMAIL_RE.test(email.trim())) {
      setEmailError('Adresse e-mail invalide');
      return;
    }
    setEmailError(undefined);
    dispatch(inviterAidant(email));
    setEmail('');
  };

  const revoquer = useCallback(() => {
    if (!lien) {
      return;
    }
    confirmer(
      'Révoquer l\u2019accès',
      `${lien.aidant?.prenom ?? 'Votre aidant'} ne pourra plus consulter votre planning. L'accès est coupé immédiatement.`,
      [
        {text: 'Annuler', style: 'cancel'},
        {
          text: 'Révoquer',
          style: 'destructive',
          onPress: () => dispatch(supprimerLien({lienId: lien.id, motif: 'REVOQUER'})),
        },
      ],
    );
  }, [dispatch, lien]);

  const annulerInvitation = useCallback(() => {
    if (!lien) {
      return;
    }
    confirmer('Annuler l\u2019invitation', `L'invitation envoyée à ${lien.aidant?.email ?? ''} sera supprimée.`, [
      {text: 'Annuler', style: 'cancel'},
      {
        text: 'Annuler l\u2019invitation',
        style: 'destructive',
        onPress: () => dispatch(supprimerLien({lienId: lien.id, motif: 'ANNULER'})),
      },
    ]);
  }, [dispatch, lien]);

  const accepte = lien?.statut === 'ACCEPTE';
  const enAttente = lien?.statut === 'EN_ATTENTE';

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
          <Text style={styles.headerTitle}>Mon profil</Text>
          <Text style={styles.headerSub}>{user?.prenom} {user?.nom}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={isLoading && lienCharge} onRefresh={rafraichir} colors={[COLORS.turquoise]} />
        }>
        {/* Carte d'identité */}
        <View style={styles.carte}>
          <View style={styles.avatar}>
            <Text style={styles.avatarTexte}>{initiales(user?.prenom, user?.nom)}</Text>
          </View>
          <View style={styles.identite}>
            <Text style={styles.nom}>{user?.prenom} {user?.nom}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleTexte}>Patient</Text>
            </View>
          </View>
        </View>

        {/* Section partage aidant (F7) */}
        <Text style={styles.sectionTitre}>Partage avec un aidant</Text>
        <Text style={styles.sectionTexte}>
          Un aidant de confiance peut consulter votre planning de prises, en lecture seule. Il doit déjà
          avoir un compte Dwaya avec le rôle Aidant. Vous pouvez couper son accès à tout moment, sans délai.
        </Text>

        {!lienCharge && isLoading ? (
          <ActivityIndicator color={COLORS.turquoise} style={styles.loader} />
        ) : error ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={rafraichir} accessibilityRole="button" style={styles.retry}>
              <Text style={styles.retryText}>Réessayer</Text>
            </Pressable>
          </View>
        ) : lien && accepte ? (
          <View style={styles.carte}>
            <View style={[styles.avatar, styles.avatarAidant]}>
              <Text style={styles.avatarTexte}>{initiales(lien.aidant?.prenom, lien.aidant?.nom)}</Text>
            </View>
            <View style={styles.identite}>
              <Text style={styles.nom}>
                {lien.aidant?.prenom} {lien.aidant?.nom}
              </Text>
              <Text style={styles.email}>{lien.aidant?.email}</Text>
              <Text style={styles.lienInfo}>
                Consulte votre planning depuis le {formatDateTime(lien.creeLe)}
              </Text>
            </View>
          </View>
        ) : lien && enAttente ? (
          <View style={[styles.carte, styles.carteAttente]}>
            <View style={styles.identite}>
              <Text style={styles.nom}>Invitation envoyée</Text>
              <Text style={styles.email}>{lien.aidant?.email}</Text>
              <Text style={styles.lienInfo}>
                En attente de son acceptation · {formatRelative(lien.creeLe)}
              </Text>
            </View>
          </View>
        ) : null}

        {lienCharge && accepte ? (
          <Button
            title="Révoquer l'accès"
            variant="outlineDanger"
            onPress={revoquer}
            loading={isSubmitting}
            style={styles.boutonDanger}
            accessibilityLabel="Révoquer l'accès de l'aidant"
          />
        ) : null}
        {lienCharge && enAttente ? (
          <Button
            title="Annuler l'invitation"
            variant="outlineDanger"
            onPress={annulerInvitation}
            loading={isSubmitting}
            style={styles.boutonDanger}
            accessibilityLabel="Annuler l'invitation de l'aidant"
          />
        ) : null}
        {lienCharge && !lien ? (
          <View style={styles.formulaire}>
            <TextField
              label="E-mail de l'aidant (compte déjà créé)"
              value={email}
              onChangeText={setEmail}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              accessibilityLabel={"Adresse e-mail de l\u2019aidant"}
              placeholder="karim@exemple.tn"
            />
            <Button
              title="Inviter cet aidant"
              onPress={inviter}
              loading={isSubmitting}
              accessibilityLabel="Inviter cet aidant"
            />
          </View>
        ) : null}
        <Button
          title="Se déconnecter"
          variant="outlineDanger"
          style={{marginTop: 32}}
          onPress={() =>
            confirmer('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
              {text: 'Annuler', style: 'cancel'},
              {text: 'Se déconnecter', style: 'destructive', onPress: () => dispatch(logout())},
            ])
          }
        />
      </ScrollView>

      <Snackbar message={notice} variant="success" />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  back: {minHeight: SIZES.boutonMin, justifyContent: 'center', marginRight: 8},
  backText: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.menthe},
  headerText: {flex: 1, paddingRight: 12},
  headerTitle: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.blanc},
  headerSub: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.menthe, marginTop: 2},
  scroll: {padding: 16, paddingBottom: 48},
  carte: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    padding: 14,
  },
  carteAttente: {borderColor: COLORS.aConfirmer},
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarAidant: {backgroundColor: COLORS.bleuNuit},
  avatarTexte: {fontFamily: FONTS.titre, fontSize: 20, color: COLORS.blanc},
  identite: {flex: 1},
  nom: {fontFamily: FONTS.sousTitre, fontSize: SIZES.h2, color: COLORS.texte},
  email: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.fond,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  roleTexte: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.texte},
  lienInfo: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.turquoiseTexte, marginTop: 8},
  sectionTitre: {fontFamily: FONTS.sousTitre, fontSize: SIZES.h2, color: COLORS.texte, marginTop: 24},
  sectionTexte: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texteSecondaire,
    marginTop: 6,
    marginBottom: 12,
    lineHeight: 22,
  },
  loader: {marginTop: 24},
  errorBanner: {
    backgroundColor: COLORS.erreurFond,
    padding: 12,
    borderRadius: SIZES.rayon,
    marginTop: 8,
  },
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  retry: {minHeight: SIZES.boutonMin, justifyContent: 'center'},
  retryText: {fontFamily: FONTS.texteBold, fontSize: SIZES.base, color: COLORS.erreur},
  boutonDanger: {marginTop: 12},
  formulaire: {marginTop: 8},
});

export default ProfilPatientScreen;
