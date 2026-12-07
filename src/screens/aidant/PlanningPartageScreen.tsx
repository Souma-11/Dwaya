// ============================================================
// DWAYA – Écran 9 : Planning partagé (Aidant – F7)
// Lecture seule stricte (SEC-03 / SEC-04).
// ============================================================
import React, {useCallback, useEffect, useMemo, useRef} from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Button from '../../components/ui/Button';
import Snackbar from '../../components/ui/Snackbar';
import PriseCard from '../../components/partage/PriseCard';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {formatDateTime, formatRelative, groupPrisesParJour, GroupeJour} from '../../utils/format';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {
  accepterLien,
  clearNotice,
  fetchMonLien,
  fetchPlanningPartage,
  supprimerLien,
} from '../../store/slices/partageSlice';
import {logout} from '../../store/slices/authSlice';

const NOTICE_DURATION_MS = 2500;

const PlanningPartageScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  const {lien, lienCharge, planning, isLoading, planningLoading, isSubmitting, error, planningError, notice} =
    useAppSelector(s => s.partage);

  const rafraichir = useCallback(() => {
    dispatch(fetchMonLien());
    if (lien?.statut === 'ACCEPTE') {
      dispatch(fetchPlanningPartage());
    }
  }, [dispatch, lien?.statut]);

  useEffect(() => {
    dispatch(fetchMonLien());
  }, [dispatch]);

  useEffect(() => {
    if (lien?.statut === 'ACCEPTE') {
      dispatch(fetchPlanningPartage());
    }
  }, [dispatch, lien?.statut, lien?.id]);

  const appState = useRef<string>(AppState.currentState ?? 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        rafraichir();
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, [rafraichir]);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const t = setTimeout(() => dispatch(clearNotice()), NOTICE_DURATION_MS);
    return () => clearTimeout(t);
  }, [notice, dispatch]);

  const handleLogout = useCallback(() => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      {text: 'Annuler', style: 'cancel'},
      {text: 'Déconnexion', style: 'destructive', onPress: () => dispatch(logout())},
    ]);
  }, [dispatch]);

  const accepter = useCallback(() => {
    if (lien) {
      dispatch(accepterLien(lien.id));
    }
  }, [dispatch, lien]);

  const refuser = useCallback(() => {
    if (!lien) {
      return;
    }
    Alert.alert(
      'Refuser l\u2019invitation',
      `Vous ne suivrez plus le planning de ${lien.patient?.prenom ?? 'ce patient'}. L'invitation est supprimée.`,
      [
        {text: 'Annuler', style: 'cancel'},
        {
          text: 'Refuser',
          style: 'destructive',
          onPress: () => dispatch(supprimerLien({lienId: lien.id, motif: 'REFUSER'})),
        },
      ],
    );
  }, [dispatch, lien]);

  const groupes = useMemo<GroupeJour[]>(() => groupPrisesParJour(planning?.prises ?? []), [planning]);

  const accepte = lien?.statut === 'ACCEPTE';
  const enAttente = lien?.statut === 'EN_ATTENTE';

  const renderItem = ({item}: {item: GroupeJour}) => (
    <View style={styles.jour}>
      <Text style={styles.jourTitre}>{item.jour}</Text>
      {item.prises.map(p => (
        <PriseCard key={p.id} prise={p} />
      ))}
    </View>
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Planning partagé</Text>
          <Text style={styles.headerSub}>
            {accepte && planning
              ? `Lecture seule · ${planning.patient.prenom} ${planning.patient.nom}`
              : accepte && lien?.patient
              ? `Lecture seule · ${lien.patient.prenom} ${lien.patient.nom}`
              : 'Suivi d\u2019un proche en lecture seule'}
          </Text>
        </View>
        <Button title="Déconnexion" variant="outlineLight" onPress={handleLogout} />
      </View>

      {!lienCharge && isLoading ? (
        <ActivityIndicator color={COLORS.turquoise} style={styles.loader} />
      ) : error && !enAttente && !accepte ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={rafraichir} accessibilityRole="button" style={styles.retry}>
            <Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : lienCharge && !lien ? (
        <View style={styles.vide}>
          <Text style={styles.videTitre}>Aucun lien avec un patient</Text>
          <Text style={styles.videTexte}>
            Pour suivre le planning d'un proche, celui-ci doit vous inviter depuis son profil
            avec l'adresse e-mail de votre compte Aidant : {user?.email}.
          </Text>
        </View>
      ) : enAttente && lien?.patient ? (
        <View style={styles.carteAcceptation}>
          <Text style={styles.invitationTitre}>
            {lien.patient.prenom} {lien.patient.nom} vous invite à suivre son planning
          </Text>
          <Text style={styles.invitationTexte}>
            Invitation envoyée {formatRelative(lien.creeLe)}. Vous verrez ses prises de médicaments en
            lecture seule : vous ne pourrez rien modifier ni marquer comme pris.
          </Text>
          <Button
            title="Accepter l'invitation"
            onPress={accepter}
            loading={isSubmitting}
            accessibilityLabel="Accepter l'invitation"
          />
          <Button
            title="Refuser"
            variant="outlineDanger"
            onPress={refuser}
            disabled={isSubmitting}
            style={styles.boutonRefuser}
            accessibilityLabel="Refuser l'invitation"
          />
        </View>
      ) : accepte ? (
        <>
          <View style={styles.lectureSeule} accessibilityRole="text">
            <Text style={styles.lectureSeuleTexte}>
              Lecture seule : vous consultez le planning de{' '}
              {planning?.patient.prenom ?? lien?.patient?.prenom}. Seul le patient peut modifier ses prises.
            </Text>
          </View>
          {planningError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorText}>{planningError}</Text>
              <Pressable onPress={rafraichir} accessibilityRole="button" style={styles.retry}>
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            </View>
          ) : null}
          <FlatList
            data={groupes}
            keyExtractor={item => item.cle}
            renderItem={renderItem}
            refreshControl={
              <RefreshControl refreshing={planningLoading} onRefresh={rafraichir} colors={[COLORS.turquoise]} />
            }
            contentContainerStyle={styles.liste}
            ListEmptyComponent={
              !planningLoading && !planningError ? (
                <Text style={styles.videTexte}>Aucune prise planifiée pour le moment.</Text>
              ) : undefined
            }
            ListFooterComponent={
              planning ? (
                <Text style={styles.pied}>
                  {planning.prises.length} prise{planning.prises.length !== 1 ? 's' : ''} planifiée
                  {planning.prises.length !== 1 ? 's' : ''} · mise à jour le{' '}
                  {formatDateTime(planning.genereLe)}
                </Text>
              ) : undefined
            }
          />
        </>
      ) : null}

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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerText: {flex: 1, paddingRight: 12},
  headerTitle: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.blanc},
  headerSub: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.menthe, marginTop: 2},
  loader: {marginTop: 32},
  vide: {alignItems: 'center', marginTop: 60, padding: 24},
  videTitre: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.texte, textAlign: 'center'},
  videTexte: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texteSecondaire,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 24,
  },
  carteAcceptation: {
    margin: 16,
    backgroundColor: COLORS.blanc,
    borderWidth: 2,
    borderColor: COLORS.turquoise,
    borderRadius: SIZES.rayon,
    padding: 16,
  },
  invitationTitre: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.texte},
  invitationTexte: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texteSecondaire,
    marginTop: 8,
    marginBottom: 16,
    lineHeight: 22,
  },
  boutonRefuser: {marginTop: 12},
  lectureSeule: {
    backgroundColor: COLORS.fond,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bordure,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  lectureSeuleTexte: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.turquoiseTexte},
  errorBanner: {
    backgroundColor: COLORS.erreurFond,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: SIZES.rayon,
  },
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  retry: {minHeight: SIZES.boutonMin, justifyContent: 'center'},
  retryText: {fontFamily: FONTS.texteBold, fontSize: SIZES.base, color: COLORS.erreur},
  liste: {padding: 16, paddingBottom: 48},
  jour: {marginBottom: 16},
  jourTitre: {
    fontFamily: FONTS.sousTitre,
    fontSize: SIZES.base,
    color: COLORS.texte,
    textTransform: 'capitalize',
    marginBottom: 8,
  },
  pied: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    color: COLORS.texteSecondaire,
    textAlign: 'center',
    marginTop: 8,
  },
});

export default PlanningPartageScreen;
