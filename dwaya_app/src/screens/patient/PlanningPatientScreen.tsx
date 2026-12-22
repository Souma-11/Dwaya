import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {confirmer} from '../../components/ui/Confirm';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { dateFr } from '../../utils/dateFr';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSelector } from '../../hooks/useAppStore';
import {
  createSerieTraitement,
  getPlanningPatient,
  marquerPriseEffectuee,
  PrisePatient,
  SerieTraitement,
  StatutPrise,
  supprimerPriseUnitaire,
  supprimerSerieTraitement,
} from '../../services/dwayaApi';
import { COLORS, FONTS } from '../../constants/theme';

type PlanningFilter = 'AUJOURDHUI' | 'SERIES' | 'TOUTES';

function getTodayTunisIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find(p => p.type === 'year')?.value ?? '2026';
  const m = parts.find(p => p.type === 'month')?.value ?? '01';
  const d = parts.find(p => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function getStatutBadge(statut: StatutPrise) {
  if (statut === 'PRIS') {
    return { label: 'Pris', bg: '#DCFCE7', border: COLORS.disponible, text: COLORS.disponible };
  }
  if (statut === 'A_PRENDRE') {
    return { label: 'À prendre', bg: '#FEF3C7', border: COLORS.aConfirmer, text: '#92400E' };
  }
  return { label: 'Prévu', bg: '#E0F2FE', border: COLORS.turquoise, text: COLORS.turquoiseTexte };
}

export const PlanningPatientScreen: React.FC = () => {
  const [prises, setPrises] = useState<PrisePatient[]>([]);
  const [series, setSeries] = useState<SerieTraitement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<PlanningFilter>('AUJOURDHUI');
  const userId = useAppSelector(s => s.auth.user?.id);
  const [horsLigne, setHorsLigne] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modale ajout traitement (7 jours)
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [medicamentNom, setMedicamentNom] = useState<string>('');
  const [dosage, setDosage] = useState<string>('');
  const [heure, setHeure] = useState<string>('08:00');
  const [rappelActif, setRappelActif] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadPlanning = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPlanningPatient();
      setPrises(data.prises);
      setSeries(data.series);
      setHorsLigne(false);
      AsyncStorage.setItem('dwaya_planning_cache', JSON.stringify({ userId, ...data })).catch(() => {});
    } catch (err) {
      const brut = await AsyncStorage.getItem('dwaya_planning_cache').catch(() => null);
      if (brut) {
        try {
          const cache = JSON.parse(brut);
          if (
            cache &&
            cache.userId === userId &&
            Array.isArray(cache.prises) &&
            Array.isArray(cache.series)
          ) {
            setPrises(cache.prises);
            setSeries(cache.series);
            setHorsLigne(true);
            return;
          }
        } catch {
          AsyncStorage.removeItem('dwaya_planning_cache').catch(() => {});
        }
      }
      Alert.alert(
        'Erreur',
        err instanceof Error ? err.message : 'Impossible de charger votre planning.',
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadPlanning();
  }, [loadPlanning]);

  const todayTunis = useMemo(() => getTodayTunisIso(), []);

  const displayedPrises = useMemo(() => {
    if (filter === 'AUJOURDHUI') {
      return prises.filter(p => p.dateTunis === todayTunis);
    }
    return prises;
  }, [prises, filter, todayTunis]);

  const duJour = prises.filter(p => p.dateTunis === todayTunis);
  const prisesFaites = duJour.filter(p => p.statut === 'PRIS').length;

  const openAddModal = (prefill?: { nom: string; dosage: string; heure: string }) => {
    setMedicamentNom(prefill?.nom ?? '');
    setDosage(prefill?.dosage ?? '');
    setHeure(prefill?.heure ?? '08:00');
    setRappelActif(true);
    setFormError(null);
    setModalVisible(true);
  };

  const handleCreateSerie = async () => {
    setFormError(null);
    if (medicamentNom.trim().length < 2) {
      setFormError('Veuillez saisir le nom du médicament (2 caractères minimum).');
      return;
    }
    if (dosage.trim().length < 1) {
      setFormError('Veuillez saisir le dosage (ex : 500 mg, 1 comprimé).');
      return;
    }
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(heure.trim())) {
      setFormError('Heure invalide : utilisez le format HH:mm (ex : 08:30).');
      return;
    }

    setSubmitting(true);
    try {
      await createSerieTraitement({
        medicamentNom: medicamentNom.trim(),
        dosage: dosage.trim(),
        heure: heure.trim(),
        rappelActif,
      });
      setModalVisible(false);
      await loadPlanning();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarquerPris = async (prise: PrisePatient) => {
    setBusyId(prise.id);
    try {
      await marquerPriseEffectuee(prise.id);
      await loadPlanning();
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Validation impossible.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeletePrise = (prise: PrisePatient) => {
    confirmer(
      'Supprimer cette prise ?',
      `Retirer uniquement la prise de ${prise.medicamentNom} du ${prise.dateTunis} à ${prise.heureTunis} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setBusyId(prise.id);
            try {
              await supprimerPriseUnitaire(prise.id);
              await loadPlanning();
            } catch (err) {
              Alert.alert('Erreur', err instanceof Error ? err.message : 'Suppression impossible.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const confirmDeleteSerie = (serie: SerieTraitement) => {
    confirmer(
      'Supprimer toute la série ?',
      `Toutes les occurrences de ${serie.medicamentNom} (${serie.dosage}) seront supprimées.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer la série',
          style: 'destructive',
          onPress: async () => {
            setBusyId(serie.serieId);
            try {
              await supprimerSerieTraitement(serie.serieId);
              await loadPlanning();
            } catch (err) {
              Alert.alert('Erreur', err instanceof Error ? err.message : 'Suppression impossible.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const renderPriseCard = ({ item }: { item: PrisePatient }) => {
    const badge = getStatutBadge(item.statut);
    const isBusy = busyId === item.id;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleBlock}>
            <Text style={hStyles.grand}>{item.heureTunis}</Text>
            <Text style={styles.medTitle}>
              {item.medicamentNom} • {item.dosage}
            </Text>
            <Text style={styles.timeMeta}>
              {item.dateTunis === todayTunis ? 'Aujourd’hui' : dateFr(item.dateTunis)}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
            <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          {item.statut !== 'PRIS' ? (
            <TouchableOpacity
              onPress={() => handleMarquerPris(item)}
              disabled={isBusy}
              accessibilityRole="button"
              style={styles.markTakenBtn}
            >
              <Text style={styles.markTakenText}>
                {isBusy ? 'Validation...' : '✓ Marquer comme pris'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.doneBanner}>
              <Text style={styles.doneBannerText}>Prise validée</Text>
            </View>
          )}

          <TouchableOpacity
            onPress={() => confirmDeletePrise(item)}
            disabled={isBusy}
            accessibilityRole="button"
            style={styles.deleteUnitBtn}
          >
            <Text style={styles.deleteUnitText}>Supprimer</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderSerieCard = ({ item }: { item: SerieTraitement }) => {
    const isBusy = busyId === item.serieId;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleBlock}>
            <Text style={styles.medTitle}>
              {item.medicamentNom} • {item.dosage}
            </Text>
            <Text style={styles.timeMeta}>Chaque jour à {item.heureTunis}</Text>
            <Text style={styles.serieEndText}>
              Fin de série : {dateFr(item.dateFin)} ({item.prisesEffectuees}/{item.totalPrises} prises)
            </Text>
            <View style={[progres.piste, { backgroundColor: '#E2E8F0' }]}>
              <View style={[progres.barre, { width: `${(item.prisesEffectuees / Math.max(item.totalPrises, 1)) * 100}%` }]} />
            </View>
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: item.estTerminee ? '#F1F5F9' : '#E0F2FE',
                borderColor: item.estTerminee ? '#94A3B8' : COLORS.turquoise,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: item.estTerminee ? '#475569' : COLORS.turquoiseTexte },
              ]}
            >
              {item.estTerminee ? 'Terminée' : 'Active (7 j)'}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={() =>
              openAddModal({
                nom: item.medicamentNom,
                dosage: item.dosage,
                heure: item.heureTunis,
              })
            }
            style={styles.recreateBtn}
          >
            <Text style={styles.recreateBtnText}>↻ Renouveler 7 j</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => confirmDeleteSerie(item)}
            disabled={isBusy}
            style={styles.deleteUnitBtn}
          >
            <Text style={styles.deleteUnitText}>Supprimer série</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerTextArea}>
            <Text style={styles.headerTitle}>Mon Planning</Text>
            <Text style={styles.headerSubtitle}>
              Vos rappels de prise sur 7 jours
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => openAddModal()}
            accessibilityRole="button"
            style={styles.addBtn}
          >
            <Text style={styles.addBtnText}>+ Traitement</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterBar}>
          <TouchableOpacity
            onPress={() => setFilter('AUJOURDHUI')}
            style={[styles.filterChip, filter === 'AUJOURDHUI' && styles.filterChipActive]}
          >
            <Text
              style={[styles.filterChipText, filter === 'AUJOURDHUI' && styles.filterChipTextActive]}
            >
              Aujourd’hui ({prises.filter(p => p.dateTunis === todayTunis).length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setFilter('SERIES')}
            style={[styles.filterChip, filter === 'SERIES' && styles.filterChipActive]}
          >
            <Text
              style={[styles.filterChipText, filter === 'SERIES' && styles.filterChipTextActive]}
            >
              Séries ({series.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setFilter('TOUTES')}
            style={[styles.filterChip, filter === 'TOUTES' && styles.filterChipActive]}
          >
            <Text
              style={[styles.filterChipText, filter === 'TOUTES' && styles.filterChipTextActive]}
            >
              Toutes ({prises.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {horsLigne ? (
        <TouchableOpacity onPress={loadPlanning} accessibilityRole="button" style={{ backgroundColor: '#FDF5E6', padding: 14 }}>
          <Text style={{ color: COLORS.warningTexte, fontFamily: FONTS.texteMedium }}>
            Planning non actualisé : dernières données enregistrées. Touchez pour réessayer.
          </Text>
        </TouchableOpacity>
      ) : null}

      {!loading && filter === 'AUJOURDHUI' && duJour.length > 0 ? (
        <View style={progres.fond}>
        <View style={progres.carte} accessible>
          <Text style={progres.titre}>
            {prisesFaites === duJour.length
              ? 'Toutes les prises du jour sont faites'
              : `${prisesFaites} sur ${duJour.length} prises faites aujourd’hui`}
          </Text>
          {duJour.some(p => p.statut !== 'PRIS') ? (
            <Text style={hStyles.prochaine}>
              À prendre : {duJour.filter(p => p.statut !== 'PRIS').map(p => p.heureTunis).sort()[0]}
            </Text>
          ) : null}
          <View style={progres.piste}>
            <View style={[progres.barre, { width: `${(prisesFaites / duJour.length) * 100}%` }]} />
          </View>
        </View>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.turquoise} />
          <Text style={styles.emptySubtitle}>Chargement du planning...</Text>
        </View>
      ) : filter === 'SERIES' ? (
        series.length === 0 ? (
          <View style={styles.centered}>
            <Text style={styles.emptyTitle}>Aucune série de traitement</Text>
            <Text style={styles.emptySubtitle}>
              Planifiez un médicament sur 7 jours pour recevoir vos rappels push automatiquement.
            </Text>
          </View>
        ) : (
          <FlatList
            data={series}
            keyExtractor={item => item.serieId}
            contentContainerStyle={styles.listContent}
            renderItem={renderSerieCard}
          />
        )
      ) : displayedPrises.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Aucune prise sur cette période</Text>
          <Text style={styles.emptySubtitle}>
            Appuyez sur « + Traitement » pour générer un suivi sur 7 jours.
          </Text>
        </View>
      ) : (
        <FlatList
          data={displayedPrises}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={info => (
            <>
              {filter !== 'AUJOURDHUI' && info.item.dateTunis !== displayedPrises[info.index - 1]?.dateTunis ? (
                <Text style={hStyles.jour}>{info.item.dateTunis === todayTunis ? 'Aujourd’hui' : dateFr(info.item.dateTunis)}</Text>
              ) : null}
              {renderPriseCard(info)}
            </>
          )}
        />
      )}

      {/* Modale d'ajout d'une série sur 7 jours */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Nouveau traitement (7 jours)</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>Annuler</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.formBody}>
            <Text style={styles.label}>Nom du médicament *</Text>
            <TextInput
              value={medicamentNom}
              onChangeText={setMedicamentNom}
              placeholder="Ex : Levothyrox, Metformine..."
              placeholderTextColor={COLORS.texteSecondaire}
              style={styles.input}
            />

            <Text style={styles.label}>Dosage *</Text>
            <TextInput
              value={dosage}
              onChangeText={setDosage}
              placeholder="Ex : 50 µg, 1 comprimé..."
              placeholderTextColor={COLORS.texteSecondaire}
              style={styles.input}
            />

            <Text style={styles.label}>Heure de prise quotidienne (Tunis, HH:mm) *</Text>
            <TextInput
              value={heure}
              onChangeText={setHeure}
              placeholder="08:00"
              placeholderTextColor={COLORS.texteSecondaire}
              style={styles.input}
            />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Activer le rappel push FCM</Text>
                <Text style={styles.switchSub}>
                  Notification haute priorité envoyée à l’heure prévue
                </Text>
              </View>
              <Switch
                value={rappelActif}
                onValueChange={setRappelActif}
                trackColor={{ false: '#CBD5E1', true: COLORS.menthe }}
                thumbColor={COLORS.bleuNuit}
              />
            </View>

            {formError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={handleCreateSerie}
              disabled={submitting}
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? 'Génération sur 7 jours...' : 'Planifier sur 7 jours'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bleuNuit,
  },
  header: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 10,
    paddingBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTextArea: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FONTS.titre,
    color: COLORS.blanc,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontFamily: FONTS.texte,
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  addBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.menthe,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontFamily: FONTS.texteBold,
    color: COLORS.bleuNuit,
    fontSize: 14,
    fontWeight: '700',
  },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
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
    backgroundColor: COLORS.menthe,
    borderColor: COLORS.menthe,
  },
  filterChipText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: COLORS.bleuNuit,
    fontWeight: '700',
  },
  centered: {
    flex: 1,
    backgroundColor: COLORS.fond,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.bleuNuit,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.texteSecondaire,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  listContent: {
    padding: 16,
    backgroundColor: COLORS.fond,
    flexGrow: 1,
  },
  card: {
    backgroundColor: COLORS.blanc,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
  medTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.bleuNuit,
  },
  timeMeta: {
    fontSize: 13,
    color: COLORS.texteSecondaire,
    marginTop: 3,
  },
  serieEndText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.turquoiseTexte,
    marginTop: 4,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  markTakenBtn: {flex: 1, backgroundColor: COLORS.turquoiseTexte, borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center'},
  markTakenText: {
    color: COLORS.blanc,
    fontSize: 15,
    fontWeight: '700',
  },
  doneBanner: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBannerText: {
    color: COLORS.disponible,
    fontSize: 14,
    fontWeight: '700',
  },
  recreateBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: COLORS.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recreateBtnText: {
    color: COLORS.blanc,
    fontSize: 14,
    fontWeight: '700',
  },
  deleteUnitBtn: {alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: 12, justifyContent: 'center'},
  deleteUnitText: {color: COLORS.texteSecondaire, fontSize: 13, textDecorationLine: 'underline'},
  modalSafe: {
    flex: 1,
    backgroundColor: COLORS.fond,
  },
  modalHeader: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: COLORS.blanc,
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  modalClose: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#102238',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: COLORS.blanc,
    fontSize: 14,
    fontWeight: '600',
  },
  formBody: {
    padding: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.bleuNuit,
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    fontSize: 16,
    color: COLORS.texte,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
    gap: 10,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.bleuNuit,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.texteSecondaire,
    marginTop: 2,
  },
  errorBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.erreurFond,
    borderWidth: 1,
    borderColor: COLORS.rupture,
  },
  errorText: {
    color: COLORS.erreur,
    fontSize: 14,
    fontWeight: '700',
  },
  submitBtn: {
    marginTop: 20,
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: COLORS.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: COLORS.blanc,
    fontSize: 16,
    fontWeight: '700',
  },
});
const hStyles = StyleSheet.create({
  prochaine: { fontFamily: FONTS.texteMedium, fontSize: 13, color: COLORS.texte, marginTop: 4 },
  grand: { fontFamily: FONTS.titre, fontSize: 26, color: COLORS.turquoiseTexte },
  jour: { fontFamily: FONTS.sousTitre, fontSize: 15, color: COLORS.texte, marginBottom: 8, marginTop: 4 },
});

const progres = StyleSheet.create({
  fond: { backgroundColor: COLORS.fond },
  carte: { margin: 16, marginBottom: 0, padding: 16, borderRadius: 16, backgroundColor: COLORS.turquoiseClair },
  titre: { fontFamily: FONTS.sousTitre, fontSize: 15, color: COLORS.texte },
  piste: { height: 10, borderRadius: 5, backgroundColor: COLORS.blanc, marginTop: 10, overflow: 'hidden' },
  barre: { height: 10, borderRadius: 5, backgroundColor: COLORS.disponible },
});
