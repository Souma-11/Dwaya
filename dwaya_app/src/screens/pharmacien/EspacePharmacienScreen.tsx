// ============================================================
// DWAYA – Écran 8 : Espace Pharmacien (F6)
// Liste du stock de la pharmacie rattachée, mise à jour en une touche
// (Disponible / Rupture / À confirmer), dernière vérification, déconnexion.
// ============================================================
import React, {useEffect, useCallback, useMemo, useRef, useState} from 'react';
import {View, Text, FlatList, StyleSheet, RefreshControl, Alert, AppState, TextInput, Pressable} from 'react-native';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {
  fetchMedicaments,
  updateStatutMedicament,
  clearNotice,
  clearUpdateError,
  countByStatut,
  filterMedicaments,
  StatutFilter,
} from '../../store/slices/medicamentSlice';
import {logout} from '../../store/slices/authSlice';
import {Medicament, MedicamentStatut} from '../../types';
import MedicamentCard from '../../components/pharmacien/MedicamentCard';
import FilterChips from '../../components/pharmacien/FilterChips';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Button from '../../components/ui/Button';
import Snackbar from '../../components/ui/Snackbar';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {formatTime} from '../../utils/format';

const NOTICE_DURATION_MS = 2500;

const EspacePharmacienScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const {medicaments, isLoading, isUpdating, error, updateError, notice, lastSync} = useAppSelector(state => state.medicaments);
  const pharmacieId = user?.pharmacieId;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatutFilter>('TOUS');

  const load = useCallback(() => {
    if (pharmacieId) {
      dispatch(fetchMedicaments(pharmacieId));
    }
  }, [dispatch, pharmacieId]);

  // Chargement initial
  useEffect(() => {
    load();
  }, [load]);

  // Rechargement quand l'application revient au premier plan (le stock peut avoir changé)
  const appState = useRef<string>(AppState.currentState ?? 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        load();
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, [load]);

  // La confirmation disparaît toute seule
  useEffect(() => {
    if (!notice) {
      return;
    }
    const t = setTimeout(() => dispatch(clearNotice()), NOTICE_DURATION_MS);
    return () => clearTimeout(t);
  }, [notice, dispatch]);

  const handleStatutChange = useCallback(
    (medicamentId: string, statut: MedicamentStatut) => {
      if (pharmacieId) {
        dispatch(updateStatutMedicament({pharmacieId, medicamentId, statut}));
      }
    },
    [dispatch, pharmacieId],
  );

  const handleLogout = useCallback(() => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      {text: 'Annuler', style: 'cancel'},
      {text: 'Déconnexion', style: 'destructive', onPress: () => dispatch(logout())},
    ]);
  }, [dispatch]);

  const counts = useMemo(() => countByStatut(medicaments), [medicaments]);
  const visibles = useMemo(() => filterMedicaments(medicaments, query, filter), [medicaments, query, filter]);

  const renderItem = useCallback(
    ({item}: {item: Medicament}) => (
      <MedicamentCard medicament={item} isUpdating={!!isUpdating[item.id]} onStatutChange={handleStatutChange} />
    ),
    [isUpdating, handleStatutChange],
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Espace Pharmacien</Text>
          <Text style={styles.headerSub}>{user?.prenom} {user?.nom}</Text>
        </View>
        <Button title="Déconnexion" variant="outlineLight" onPress={handleLogout} />
      </View>

      <View style={styles.syncBar}>
        <Text style={styles.syncText}>Synchronisé à {formatTime(lastSync)}</Text>
        <Text style={styles.syncCount}>{counts.TOUS} médicament{counts.TOUS !== 1 ? 's' : ''}</Text>
      </View>

      {!pharmacieId ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>
            Votre compte n'est rattaché à aucune pharmacie. Le rattachement est validé côté serveur par l'équipe Dwaya.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Rechercher un médicament (nom ou DCI)"
              placeholderTextColor={COLORS.texteSecondaire}
              accessibilityLabel="Rechercher un médicament"
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.search}
            />
          </View>
          <FilterChips value={filter} onChange={setFilter} counts={counts} />
        </>
      )}

      {error ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={load} accessibilityRole="button" style={styles.retry}>
            <Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={visibles}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} colors={[COLORS.turquoise]} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          !isLoading && pharmacieId && !error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {medicaments.length === 0 ? 'Aucun médicament dans votre stock.' : 'Aucun médicament ne correspond à votre recherche.'}
              </Text>
            </View>
          ) : undefined
        }
      />

      <Snackbar
        message={updateError ?? notice}
        variant={updateError ? 'error' : 'success'}
        onDismiss={updateError ? () => dispatch(clearUpdateError()) : undefined}
      />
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
  syncBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.blanc,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bordure,
  },
  syncText: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire},
  syncCount: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.texte},
  searchWrap: {paddingHorizontal: 16, paddingTop: 12},
  search: {
    minHeight: SIZES.champ,
    borderWidth: 1.5,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    paddingHorizontal: 14,
    backgroundColor: COLORS.blanc,
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texte,
  },
  errorBanner: {backgroundColor: COLORS.erreurFond, padding: 12, marginHorizontal: 16, marginTop: 8, borderRadius: SIZES.rayon},
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  retry: {minHeight: SIZES.boutonMin, justifyContent: 'center'},
  retryText: {fontFamily: FONTS.texteBold, fontSize: SIZES.base, color: COLORS.erreur},
  list: {paddingVertical: 8, paddingBottom: 88},
  empty: {alignItems: 'center', marginTop: 60, paddingHorizontal: 24},
  emptyText: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texteSecondaire, textAlign: 'center'},
});

export default EspacePharmacienScreen;
