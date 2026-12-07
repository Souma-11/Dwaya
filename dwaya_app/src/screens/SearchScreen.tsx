import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { PharmacyMap } from '../components/PharmacyMap';
import { searchMedications } from '../services/dwayaApi';
import {
  Coordinates,
  DWAYA_COLORS,
  formatFreshnessLabel,
  getStatusMeta,
  PharmacieResultat,
} from '../types/pharmacy';

type FilterMode = 'TOUS' | 'DISPONIBLE' | 'FRAIS_4H';
type ViewMode = 'CARTE' | 'LISTE';

export const SearchScreen: React.FC = () => {
  const [query, setQuery] = useState<string>('Doliprane');
  const [filterMode, setFilterMode] = useState<FilterMode>('TOUS');
  const [viewMode, setViewMode] = useState<ViewMode>('CARTE');
  const [gpsActif, setGpsActif] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [rawResults, setRawResults] = useState<PharmacieResultat[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedPharmacy, setSelectedPharmacy] = useState<PharmacieResultat | null>(null);

  const requestGpsPosition = useCallback(async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          setGpsActif(false);
          setUserLocation(null);
          return;
        }
      }

      Geolocation.getCurrentPosition(
        (pos: { coords: { latitude: number; longitude: number } }) => {
          setUserLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          setGpsActif(true);
        },
        () => {
          setGpsActif(false);
          setUserLocation(null);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
      );
    } catch {
      setGpsActif(false);
      setUserLocation(null);
    }
  }, []);

  useEffect(() => {
    requestGpsPosition();
  }, [requestGpsPosition]);

  useEffect(() => {
    let cancelled = false;

    const loadResults = async () => {
      if (query.trim().length < 2) {
        setRawResults([]);
        setErrorMsg(null);
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await searchMedications({
          query,
          userLocation,
          gpsActif,
        });
        if (!cancelled) {
          setRawResults(data);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Erreur de recherche');
          setRawResults([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadResults();
    return () => {
      cancelled = true;
    };
  }, [query, userLocation, gpsActif]);

  const results: PharmacieResultat[] = useMemo(() => {
    return rawResults.filter(item => {
      if (filterMode === 'DISPONIBLE') {
        return item.statutEffectif === 'DISPONIBLE';
      }
      if (filterMode === 'FRAIS_4H') {
        return !item.estPerime4h;
      }
      return true;
    });
  }, [rawResults, filterMode]);

  useEffect(() => {
    if (results.length === 0) {
      setSelectedPharmacy(null);
      return;
    }
    if (!selectedPharmacy || !results.some(r => r.id === selectedPharmacy.id)) {
      setSelectedPharmacy(results[0]);
    }
  }, [results, selectedPharmacy]);

  const openNativeNavigation = async (pharmacy: PharmacieResultat) => {
    const label = encodeURIComponent(pharmacy.nom);
    const geoUrl = `geo:${pharmacy.latitude},${pharmacy.longitude}?q=${pharmacy.latitude},${pharmacy.longitude}(${label})`;
    const webFallback = `https://www.openstreetmap.org/?mlat=${pharmacy.latitude}&mlon=${pharmacy.longitude}#map=17/${pharmacy.latitude}/${pharmacy.longitude}`;

    try {
      const supported = await Linking.canOpenURL(geoUrl);
      await Linking.openURL(supported ? geoUrl : webFallback);
    } catch {
      await Linking.openURL(webFallback);
    }
  };

  const renderPharmacyCard = (item: PharmacieResultat, isBottomOverlay: boolean) => {
    const statusMeta = getStatusMeta(item.statutEffectif);
    return (
      <View style={[styles.card, isBottomOverlay && styles.bottomOverlayCard]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleBlock}>
            <Text style={styles.pharmacyName} numberOfLines={1}>
              {item.nom}
            </Text>
            <Text style={styles.medicineSubtitle}>
              {item.medicament} • {item.dosage} ({item.forme})
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusMeta.bgColor, borderColor: statusMeta.color },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: statusMeta.color }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>

        <Text style={styles.addressText}>{item.adresse}</Text>
        {item.horaires ? (
          <Text style={styles.hoursText}>Horaires : {item.horaires}</Text>
        ) : null}

        <View style={styles.metaRow}>
          <Text style={styles.freshnessText}>{formatFreshnessLabel(item.verifieLe)}</Text>
          <Text style={styles.distanceText}>
            {gpsActif && item.distanceKm !== null ? `${item.distanceKm} km` : 'GPS inactif'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => openNativeNavigation(item)}
          accessibilityRole="button"
          accessibilityLabel={`Lancer l'itinéraire vers ${item.nom}`}
          style={styles.ctaButton}
        >
          <Text style={styles.ctaButtonText}>Itinéraire</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>Rechercher un médicament</Text>
          <View style={styles.viewSwitch}>
            <TouchableOpacity
              onPress={() => setViewMode('CARTE')}
              style={[styles.switchBtn, viewMode === 'CARTE' && styles.switchBtnActive]}
            >
              <Text style={[styles.switchText, viewMode === 'CARTE' && styles.switchTextActive]}>
                Carte
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setViewMode('LISTE')}
              style={[styles.switchBtn, viewMode === 'LISTE' && styles.switchBtnActive]}
            >
              <Text style={[styles.switchText, viewMode === 'LISTE' && styles.switchTextActive]}>
                Liste ({results.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.searchBar}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Nom du médicament (ex: Doliprane)..."
            placeholderTextColor={DWAYA_COLORS.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => setQuery('')}
              accessibilityLabel="Effacer la recherche"
              style={styles.clearBtn}
            >
              <Text style={styles.clearBtnText}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          <TouchableOpacity
            onPress={() => setFilterMode('TOUS')}
            style={[styles.filterChip, filterMode === 'TOUS' && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filterMode === 'TOUS' && styles.filterTextActive]}>
              Tous
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFilterMode('DISPONIBLE')}
            style={[styles.filterChip, filterMode === 'DISPONIBLE' && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filterMode === 'DISPONIBLE' && styles.filterTextActive]}>
              Disponibles
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFilterMode('FRAIS_4H')}
            style={[styles.filterChip, filterMode === 'FRAIS_4H' && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filterMode === 'FRAIS_4H' && styles.filterTextActive]}>
              Vérifiés &lt; 4 h
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {!gpsActif ? (
        <View style={styles.noGpsBanner}>
          <Text style={styles.noGpsText}>
            GPS désactivé — tri par disponibilité et fraîcheur des stocks.
          </Text>
          <TouchableOpacity onPress={requestGpsPosition} style={styles.noGpsRetryBtn}>
            <Text style={styles.noGpsRetryText}>Activer</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={DWAYA_COLORS.teal} />
          <Text style={styles.emptySubtitle}>Recherche des pharmacies en cours...</Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Connexion indisponible</Text>
          <Text style={styles.emptySubtitle}>{errorMsg}</Text>
        </View>
      ) : query.trim().length < 2 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Saisissez au moins 2 caractères</Text>
          <Text style={styles.emptySubtitle}>
            Exemple : Doliprane, Augmentin... Les stocks de plus de 4 h passent automatiquement en statut « À confirmer ».
          </Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Aucune pharmacie trouvée</Text>
          <Text style={styles.emptySubtitle}>
            Essayez un autre médicament ou élargissez vos filtres de fraîcheur.
          </Text>
        </View>
      ) : viewMode === 'CARTE' ? (
        <View style={styles.mapWrapper}>
          <PharmacyMap
            pharmacies={results}
            selectedId={selectedPharmacy ? selectedPharmacy.id : null}
            onSelectPharmacy={setSelectedPharmacy}
            userLocation={userLocation}
            gpsActif={gpsActif}
          />
          {selectedPharmacy ? renderPharmacyCard(selectedPharmacy, true) : null}
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => renderPharmacyCard(item, false)}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.navy,
  },
  header: {
    backgroundColor: DWAYA_COLORS.navy,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 10,
    paddingBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitle: {
    color: DWAYA_COLORS.white,
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: '#102238',
    borderRadius: 10,
    padding: 3,
  },
  switchBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchBtnActive: {
    backgroundColor: DWAYA_COLORS.teal,
  },
  switchText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  switchTextActive: {
    color: DWAYA_COLORS.white,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DWAYA_COLORS.white,
    borderRadius: 12,
    minHeight: 48,
    paddingLeft: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: DWAYA_COLORS.textPrimary,
    paddingVertical: 10,
  },
  clearBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: DWAYA_COLORS.textMuted,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334E68',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: DWAYA_COLORS.mint,
    borderColor: DWAYA_COLORS.mint,
  },
  filterText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  filterTextActive: {
    color: DWAYA_COLORS.navy,
    fontWeight: '700',
  },
  noGpsBanner: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  noGpsText: {
    flex: 1,
    fontSize: 13,
    color: '#92400E',
    fontWeight: '600',
    marginRight: 8,
  },
  noGpsRetryBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#92400E',
    justifyContent: 'center',
  },
  noGpsRetryText: {
    color: DWAYA_COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  mapWrapper: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.background,
  },
  listContent: {
    padding: 16,
    backgroundColor: DWAYA_COLORS.background,
    flexGrow: 1,
  },
  card: {
    backgroundColor: DWAYA_COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
  },
  bottomOverlayCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    marginBottom: 0,
    elevation: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitleBlock: {
    flex: 1,
  },
  pharmacyName: {
    fontSize: 17,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
  },
  medicineSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: DWAYA_COLORS.teal,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  addressText: {
    fontSize: 14,
    color: DWAYA_COLORS.textMuted,
    marginTop: 6,
  },
  hoursText: {
    fontSize: 13,
    color: DWAYA_COLORS.textMuted,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  freshnessText: {
    fontSize: 13,
    color: DWAYA_COLORS.textMuted,
    fontWeight: '500',
  },
  distanceText: {
    fontSize: 13,
    color: DWAYA_COLORS.navy,
    fontWeight: '700',
  },
  ctaButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: DWAYA_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButtonText: {
    color: DWAYA_COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
  emptyState: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: DWAYA_COLORS.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});
