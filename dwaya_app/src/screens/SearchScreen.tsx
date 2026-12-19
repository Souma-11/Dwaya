// ============================================================
// DWAYA – Écrans 3 & 4 : Recherche & Carte OSM (F2 / F3)
// ============================================================
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import {PharmacyMap} from '../components/PharmacyMap';
import HeroHeader from '../components/ui/HeroHeader';
import EmptyState from '../components/ui/EmptyState';
import StatutBadge from '../components/ui/StatutBadge';
import {
  IconClock,
  IconClose,
  IconLogout,
  IconMapPin,
  IconNavigation,
  IconSearch,
} from '../components/ui/DwayaIcons';
import {searchMedications} from '../services/dwayaApi';
import {useAppDispatch} from '../hooks/useAppStore';
import {logout} from '../store/slices/authSlice';
import {COLORS, FONTS, SHADOWS, SIZES} from '../constants/theme';
import {
  Coordinates,
  formatFreshnessLabel,
  PharmacieResultat,
} from '../types/pharmacy';

type FilterMode = 'TOUS' | 'DISPONIBLE' | 'FRAIS_4H';
type ViewMode = 'CARTE' | 'LISTE';

const SUGGESTIONS = ['Doliprane', 'Metformine', 'Ventoline', 'Amlodipine', 'Levothyrox', 'Kardegic'];

export const SearchScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const [query, setQuery] = useState<string>('Doliprane');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('Doliprane');
  const [filterMode, setFilterMode] = useState<FilterMode>('TOUS');
  const [viewMode, setViewMode] = useState<ViewMode>('CARTE');
  const [gpsActif, setGpsActif] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [rawResults, setRawResults] = useState<PharmacieResultat[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedPharmacy, setSelectedPharmacy] = useState<PharmacieResultat | null>(null);

  // Debounce 350 ms pour éviter de saturer l'API à chaque touche
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setDebouncedQuery(trimmed);
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 350);
    return () => clearTimeout(timer);
  }, [query]);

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
        (pos: {coords: {latitude: number; longitude: number}}) => {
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
        {enableHighAccuracy: true, timeout: 10000, maximumAge: 15000},
      );
    } catch {
      setGpsActif(false);
      setUserLocation(null);
    }
  }, []);

  useEffect(() => {
    requestGpsPosition();
  }, [requestGpsPosition]);

  const fetchResults = useCallback(async () => {
    if (debouncedQuery.length < 2) {
      setRawResults([]);
      setErrorMsg(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await searchMedications({
        query: debouncedQuery,
        userLocation,
        gpsActif,
      });
      setRawResults(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de recherche');
      setRawResults([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, userLocation, gpsActif]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (debouncedQuery.length < 2) {
        setRawResults([]);
        setErrorMsg(null);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await searchMedications({
          query: debouncedQuery,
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
    run();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, userLocation, gpsActif]);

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

  const confirmLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous quitter votre session Dwaya ?', [
      {text: 'Annuler', style: 'cancel'},
      {text: 'Se déconnecter', style: 'destructive', onPress: () => dispatch(logout())},
    ]);
  };

  const renderPharmacyCard = (item: PharmacieResultat, isBottomOverlay: boolean) => (
    <View style={[styles.card, isBottomOverlay && styles.bottomOverlayCard]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleBlock}>
          <Text style={styles.pharmacyName} numberOfLines={1}>
            {item.nom}
          </Text>
          <Text style={styles.medicineSubtitle} numberOfLines={1}>
            {item.medicament} · {item.dosage} ({item.forme})
          </Text>
        </View>
        <StatutBadge statut={item.statutEffectif} />
      </View>

      <Text style={styles.addressText} numberOfLines={2}>
        {item.adresse}
      </Text>
      {item.horaires ? (
        <Text style={styles.hoursText}>Horaires : {item.horaires}</Text>
      ) : null}

      <View style={styles.metaRow}>
        <View style={styles.freshnessPill}>
          <IconClock size={13} color={item.estPerime4h ? COLORS.warningTexte : COLORS.turquoiseTexte} />
          <Text
            style={[
              styles.freshnessText,
              item.estPerime4h && styles.freshnessTextWarn,
            ]}>
            {formatFreshnessLabel(item.verifieLe)}
          </Text>
        </View>

        {gpsActif && item.distanceKm !== null ? (
          <View style={styles.distancePill}>
            <Text style={styles.distanceText}>{item.distanceKm} km</Text>
          </View>
        ) : (
          <Text style={styles.noDistanceText}>GPS inactif</Text>
        )}
      </View>

      <Pressable
        onPress={() => openNativeNavigation(item)}
        accessibilityRole="button"
        accessibilityLabel={`Lancer l'itinéraire vers ${item.nom}`}
        style={({pressed}) => [styles.ctaButton, pressed && styles.ctaPressed]}>
        <IconNavigation size={16} color={COLORS.blanc} />
        <Text style={styles.ctaButtonText}>Itinéraire</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <HeroHeader
        compact
        eyebrow="Disponibilité locale"
        title="Trouver un médicament"
        rightSlot={
          <Pressable
            onPress={confirmLogout}
            accessibilityRole="button"
            accessibilityLabel="Se déconnecter"
            style={styles.logoutIconBtn}>
            <IconLogout size={20} color={COLORS.blanc} />
          </Pressable>
        }>
        {/* Barre de recherche */}
        <View style={styles.searchBar}>
          <IconSearch size={19} color={COLORS.turquoise} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Nom ou DCI (ex : Doliprane, Metformine)"
            placeholderTextColor={COLORS.texteSecondaire}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Effacer la recherche"
              style={styles.clearBtn}>
              <IconClose size={16} color={COLORS.texteSecondaire} />
            </Pressable>
          ) : null}
        </View>

        {/* Suggestions rapides */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.suggestionsRow}>
          {SUGGESTIONS.map(item => {
            const active = query.trim().toLowerCase() === item.toLowerCase();
            return (
              <Pressable
                key={item}
                onPress={() => {
                  setQuery(item);
                  setDebouncedQuery(item);
                }}
                style={[styles.sugChip, active && styles.sugChipActive]}>
                <Text style={[styles.sugText, active && styles.sugTextActive]}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Filtres & sélecteur Carte / Liste */}
        <View style={styles.controlsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}>
            {(
              [
                ['TOUS', 'Tous'],
                ['DISPONIBLE', 'Disponibles'],
                ['FRAIS_4H', '< 4 h'],
              ] as Array<[FilterMode, string]>
            ).map(([key, label]) => {
              const active = filterMode === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setFilterMode(key)}
                  accessibilityRole="button"
                  style={[styles.filterChip, active && styles.filterChipActive]}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.viewSwitch}>
            <Pressable
              onPress={() => setViewMode('CARTE')}
              accessibilityRole="button"
              style={[styles.switchBtn, viewMode === 'CARTE' && styles.switchBtnActive]}>
              <Text style={[styles.switchText, viewMode === 'CARTE' && styles.switchTextActive]}>
                Carte
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('LISTE')}
              accessibilityRole="button"
              style={[styles.switchBtn, viewMode === 'LISTE' && styles.switchBtnActive]}>
              <Text style={[styles.switchText, viewMode === 'LISTE' && styles.switchTextActive]}>
                Liste ({results.length})
              </Text>
            </Pressable>
          </View>
        </View>
      </HeroHeader>

      {!gpsActif ? (
        <View style={styles.noGpsBanner}>
          <IconMapPin size={16} color={COLORS.warningTexte} />
          <Text style={styles.noGpsText}>
            GPS désactivé — tri par disponibilité et fraîcheur.
          </Text>
          <Pressable
            onPress={requestGpsPosition}
            accessibilityRole="button"
            style={styles.noGpsRetryBtn}>
            <Text style={styles.noGpsRetryText}>Activer</Text>
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.turquoise} />
          <Text style={styles.loadingText}>Recherche des pharmacies proches…</Text>
        </View>
      ) : errorMsg ? (
        <EmptyState
          icon={<IconMapPin size={26} color={COLORS.rupture} />}
          title="Connexion indisponible"
          subtitle={errorMsg}
          actionLabel="Réessayer"
          onAction={fetchResults}
        />
      ) : debouncedQuery.length < 2 ? (
        <EmptyState
          icon={<IconSearch size={26} color={COLORS.turquoise} />}
          title="Saisissez au moins 2 caractères"
          subtitle="Exemple : Doliprane, Metformine… Les stocks non vérifiés depuis plus de 4 h passent en « À confirmer »."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<IconMapPin size={26} color={COLORS.turquoise} />}
          title="Aucune pharmacie trouvée"
          subtitle="Essayez un autre médicament ou élargissez vos filtres de fraîcheur."
        />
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
          renderItem={({item}) => renderPharmacyCard(item, false)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: COLORS.fond},
  logoutIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderRadius: 14,
    minHeight: 50,
    paddingLeft: 14,
    gap: 8,
    ...SHADOWS.card,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.texte,
    fontSize: 15,
    color: COLORS.texte,
    paddingVertical: 10,
  },
  clearBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsRow: {
    gap: 6,
    paddingTop: 10,
    paddingBottom: 2,
  },
  sugChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: SIZES.rayonPill,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  sugChipActive: {
    backgroundColor: 'rgba(67,198,172,0.22)',
    borderColor: COLORS.menthe,
  },
  sugText: {fontFamily: FONTS.texteMedium, fontSize: 12, color: COLORS.texteMutedDark},
  sugTextActive: {fontFamily: FONTS.texteBold, color: COLORS.menthe},
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 8,
  },
  filterRow: {gap: 6, alignItems: 'center'},
  filterChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: SIZES.rayonPill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: COLORS.menthe,
    borderColor: COLORS.menthe,
  },
  filterText: {fontFamily: FONTS.texteMedium, color: COLORS.texteMutedDark, fontSize: 12},
  filterTextActive: {fontFamily: FONTS.texteBold, color: COLORS.bleuNuit},
  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.bleuNuitFonce,
    borderRadius: 12,
    padding: 3,
  },
  switchBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchBtnActive: {backgroundColor: COLORS.turquoise},
  switchText: {fontFamily: FONTS.texteMedium, color: COLORS.texteMutedDark, fontSize: 12},
  switchTextActive: {fontFamily: FONTS.texteBold, color: COLORS.blanc},
  noGpsBanner: {
    backgroundColor: COLORS.aConfirmerFond,
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.aConfirmer,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noGpsText: {
    flex: 1,
    fontFamily: FONTS.texteMedium,
    fontSize: 13,
    color: COLORS.warningTexte,
  },
  noGpsRetryBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: COLORS.bleuNuit,
    justifyContent: 'center',
  },
  noGpsRetryText: {fontFamily: FONTS.texteBold, color: COLORS.blanc, fontSize: 13},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10},
  loadingText: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire},
  mapWrapper: {flex: 1, marginTop: 8},
  listContent: {padding: 16, paddingBottom: 24},
  card: {
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayonLg,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    ...SHADOWS.card,
  },
  bottomOverlayCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    marginBottom: 0,
    ...SHADOWS.cardStrong,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitleBlock: {flex: 1},
  pharmacyName: {fontFamily: FONTS.sousTitre, fontSize: 17, color: COLORS.texte},
  medicineSubtitle: {
    fontFamily: FONTS.texteMedium,
    fontSize: 13,
    color: COLORS.turquoiseTexte,
    marginTop: 2,
  },
  addressText: {
    fontFamily: FONTS.texte,
    fontSize: 13,
    color: COLORS.texteSecondaire,
    marginTop: 6,
  },
  hoursText: {
    fontFamily: FONTS.texte,
    fontSize: 12,
    color: COLORS.texteSecondaire,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
    gap: 8,
  },
  freshnessPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  freshnessText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 12,
    color: COLORS.turquoiseTexte,
  },
  freshnessTextWarn: {color: COLORS.warningTexte},
  distancePill: {
    backgroundColor: COLORS.turquoiseClair,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: SIZES.rayonPill,
  },
  distanceText: {fontFamily: FONTS.texteBold, fontSize: 12, color: COLORS.turquoiseTexte},
  noDistanceText: {fontFamily: FONTS.texte, fontSize: 12, color: COLORS.texteSecondaire},
  ctaButton: {
    minHeight: SIZES.boutonMin,
    borderRadius: 13,
    backgroundColor: COLORS.turquoise,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.button,
  },
  ctaPressed: {opacity: 0.88, transform: [{scale: 0.99}]},
  ctaButtonText: {fontFamily: FONTS.sousTitre, color: COLORS.blanc, fontSize: SIZES.base},
});
