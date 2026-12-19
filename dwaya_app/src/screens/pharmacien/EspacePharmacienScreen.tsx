// ============================================================
// DWAYA – Écran 8 : Espace Pharmacien (F6)
// ============================================================
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Alert,
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {
  clearNotice,
  clearUpdateError,
  countByStatut,
  fetchMedicaments,
  filterMedicaments,
  StatutFilter,
  updateStatutMedicament,
} from '../../store/slices/medicamentSlice';
import {logout} from '../../store/slices/authSlice';
import {Medicament, MedicamentStatut} from '../../types';
import MedicamentCard from '../../components/pharmacien/MedicamentCard';
import FilterChips from '../../components/pharmacien/FilterChips';
import HeroHeader from '../../components/ui/HeroHeader';
import Button from '../../components/ui/Button';
import Snackbar from '../../components/ui/Snackbar';
import EmptyState from '../../components/ui/EmptyState';
import {IconClose, IconPill, IconSearch} from '../../components/ui/DwayaIcons';
import {COLORS, FONTS, SHADOWS, SIZES} from '../../constants/theme';
import {formatTime} from '../../utils/format';

const NOTICE_DURATION_MS = 2500;

const EspacePharmacienScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const {medicaments, isLoading, isUpdating, error, updateError, notice, lastSync} =
    useAppSelector(state => state.medicaments);
  const pharmacieId = user?.pharmacieId;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatutFilter>('TOUS');

  const load = useCallback(() => {
    if (pharmacieId) {
      dispatch(fetchMedicaments(pharmacieId));
    }
  }, [dispatch, pharmacieId]);

  useEffect(() => {
    load();
  }, [load]);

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
  const visibles = useMemo(
    () => filterMedicaments(medicaments, query, filter),
    [medicaments, query, filter],
  );

  const renderItem = useCallback(
    ({item}: {item: Medicament}) => (
      <MedicamentCard
        medicament={item}
        isUpdating={!!isUpdating[item.id]}
        onStatutChange={handleStatutChange}
      />
    ),
    [isUpdating, handleStatutChange],
  );

  return (
    <View style={styles.root}>
      <HeroHeader
        compact
        eyebrow="Officine"
        title="Espace Pharmacien"
        subtitle={`${user?.prenom ?? ''} ${user?.nom ?? ''}`.trim()}
        rightSlot={
          <Button
            title="Déconnexion"
            variant="outlineLight"
            onPress={handleLogout}
            style={styles.logoutBtn}
          />
        }>
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, styles.kpiOk]}>{counts.DISPONIBLE}</Text>
            <Text style={styles.kpiLabel}>Disponibles</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, styles.kpiWarn]}>{counts.A_CONFIRMER}</Text>
            <Text style={styles.kpiLabel}>À confirmer</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, styles.kpiKo]}>{counts.RUPTURE}</Text>
            <Text style={styles.kpiLabel}>Rupture</Text>
          </View>
        </View>
      </HeroHeader>

      <View style={styles.syncBar}>
        <Text style={styles.syncText}>Synchronisé à {formatTime(lastSync)}</Text>
        <Text style={styles.syncCount}>
          {counts.TOUS} médicament{counts.TOUS !== 1 ? 's' : ''}
        </Text>
      </View>

      {!pharmacieId ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>
            Votre compte n’est rattaché à aucune pharmacie. Le rattachement est validé côté serveur par l’équipe Dwaya.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.searchWrap}>
            <View style={styles.searchBox}>
              <IconSearch size={18} color={COLORS.turquoise} />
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
              {query.length > 0 ? (
                <Pressable
                  onPress={() => setQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Effacer la recherche"
                  style={styles.clearBtn}>
                  <IconClose size={15} color={COLORS.texteSecondaire} />
                </Pressable>
              ) : null}
            </View>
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
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={load}
            colors={[COLORS.turquoise]}
          />
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          !isLoading && pharmacieId && !error ? (
            <EmptyState
              icon={<IconPill size={26} color={COLORS.turquoise} />}
              title={
                medicaments.length === 0
                  ? 'Aucun médicament en stock'
                  : 'Aucun résultat'
              }
              subtitle={
                medicaments.length === 0
                  ? 'Votre catalogue d’officine est actuellement vide.'
                  : 'Essayez un autre nom ou réinitialisez les filtres.'
              }
            />
          ) : undefined
        }
      />

      <Snackbar
        message={updateError ?? notice}
        variant={updateError ? 'error' : 'success'}
        onDismiss={updateError ? () => dispatch(clearUpdateError()) : undefined}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: COLORS.fond},
  logoutBtn: {paddingHorizontal: 14},
  kpiRow: {flexDirection: 'row', gap: 10},
  kpiCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  kpiValue: {fontFamily: FONTS.titre, fontSize: 22},
  kpiOk: {color: COLORS.menthe},
  kpiWarn: {color: '#FCD34D'},
  kpiKo: {color: '#FCA5A5'},
  kpiLabel: {fontFamily: FONTS.texteMedium, fontSize: 12, color: COLORS.texteMutedDark, marginTop: 1},
  syncBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bordureClaire,
    backgroundColor: COLORS.blanc,
  },
  syncText: {fontFamily: FONTS.texte, fontSize: 13, color: COLORS.texteSecondaire},
  syncCount: {fontFamily: FONTS.texteBold, fontSize: 13, color: COLORS.texte},
  searchWrap: {paddingHorizontal: 16, paddingTop: 12},
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SIZES.champ,
    borderWidth: 1.5,
    borderColor: COLORS.bordureClaire,
    borderRadius: 14,
    paddingLeft: 14,
    backgroundColor: COLORS.blanc,
    gap: 8,
    ...SHADOWS.card,
  },
  search: {
    flex: 1,
    fontFamily: FONTS.texte,
    fontSize: 15,
    color: COLORS.texte,
    paddingVertical: 10,
  },
  clearBtn: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
  errorBanner: {
    backgroundColor: COLORS.erreurFond,
    borderWidth: 1,
    borderColor: COLORS.rupture,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 14,
  },
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  retry: {minHeight: SIZES.boutonMin, justifyContent: 'center'},
  retryText: {fontFamily: FONTS.texteBold, fontSize: SIZES.base, color: COLORS.erreur},
  list: {paddingVertical: 8, paddingBottom: 92, flexGrow: 1},
});

export default EspacePharmacienScreen;
