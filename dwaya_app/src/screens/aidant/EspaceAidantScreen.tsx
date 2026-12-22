import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {confirmer} from '../../components/ui/Confirm';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {COLORS, FONTS, SIZES, tint} from '../../constants/theme';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {logout} from '../../store/slices/authSlice';
import {
  aidantService,
  type LienAidant,
  type OrdonnancePartagee,
  type PrisePartagee,
  type PriseStatut,
} from '../../services/aidantService';

type AidantTab = 'PLANNING' | 'ORDONNANCES';
type HorizonFiltre = 'AUJOURDHUI' | 'SEMAINE';

const PRISE_UI: Record<PriseStatut, {label: string; color: string}> = {
  PREVU: {label: 'Prévu', color: COLORS.turquoiseTexte},
  A_PRENDRE: {label: 'À prendre', color: COLORS.aConfirmer},
  PRIS: {label: 'Pris', color: COLORS.disponible},
};

function formatHeureTunis(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Tunis',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    const d = new Date(new Date(iso).getTime() + 3600 * 1000);
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }
}

function formatJourTunis(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Tunis',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function cleJourTunis(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Tunis',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return new Date(date.getTime() + 3600 * 1000).toISOString().slice(0, 10);
  }
}

export const EspaceAidantScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const {user, token} = useAppSelector(s => s.auth);

  const [lien, setLien] = useState<LienAidant | null>(null);
  const [prises, setPrises] = useState<PrisePartagee[]>([]);
  const [ordonnances, setOrdonnances] = useState<OrdonnancePartagee[]>([]);
  const [patientEmail, setPatientEmail] = useState('salma@dwaya.tn');

  const [activeTab, setActiveTab] = useState<AidantTab>('PLANNING');
  const [horizon, setHorizon] = useState<HorizonFiltre>('AUJOURDHUI');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const chargerDonnees = useCallback(
    async (silencieux = false) => {
      if (!token) return;
      if (!silencieux) setLoading(true);
      setError(null);

      try {
        const resLien = await aidantService.getLien(token);
        setLien(resLien.lien);

        if (resLien.lien?.statut === 'ACCEPTE') {
          const planning = await aidantService.getPlanning(token);
          setPrises(planning.prises);
          setOrdonnances(planning.ordonnances);
        } else {
          setPrises([]);
          setOrdonnances([]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur de chargement');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useEffect(() => {
    chargerDonnees();
  }, [chargerDonnees]);

  const handleCreerLien = async () => {
    if (!token || !patientEmail.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await aidantService.creerLien(token, patientEmail.trim());
      setLien(res.lien);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer le lien');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccepterLien = async () => {
    if (!token || !lien) return;
    setSubmitting(true);
    setError(null);
    try {
      await aidantService.accepterLien(token, lien.id);
      await chargerDonnees(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'accepter le lien");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupprimerLien = () => {
    if (!token || !lien) return;
    confirmer(
      'Dissocier le patient',
      `Voulez-vous interrompre le suivi de ${lien.patient.nom} ?`,
      [
        {text: 'Annuler', style: 'cancel'},
        {
          text: 'Dissocier',
          style: 'destructive',
          onPress: async () => {
            setSubmitting(true);
            try {
              await aidantService.supprimerLien(token, lien.id);
              setLien(null);
              setPrises([]);
              setOrdonnances([]);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Échec de dissociation');
            } finally {
              setSubmitting(false);
            }
          },
        },
      ],
    );
  };

  const handleEnvoyerRappel = async (prise: PrisePartagee) => {
    if (!token) return;
    setSendingId(prise.id);
    try {
      const heure = formatHeureTunis(prise.heure_prevue);
      const res = await aidantService.envoyerRappel(token, {
        medicamentNom: prise.medicament_nom,
        dosage: prise.dosage,
        heurePrevue: heure,
      });
      Alert.alert('Notification push', res.message);
    } catch (err) {
      Alert.alert(
        'Échec du rappel',
        err instanceof Error ? err.message : "Impossible d'envoyer la notification",
      );
    } finally {
      setSendingId(null);
    }
  };

  const prisesFiltrees = useMemo(() => {
    if (horizon === 'SEMAINE') return prises;
    const aujourdhui = cleJourTunis(new Date());
    const duJour = prises.filter(p => cleJourTunis(new Date(p.heure_prevue)) === aujourdhui);
    return duJour.length > 0 ? duJour : prises.slice(0, 8);
  }, [prises, horizon]);

  return (
    <View style={styles.container}>
      {/* En-tête Aidant */}
      <View style={[styles.header, {paddingTop: Math.max(insets.top, 14) + 8}]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextBox}>
            <Text style={styles.headerSubtitle}>ESPACE AIDANT · LECTURE SEULE</Text>
            <Text style={styles.headerTitle}>Bonjour, {user?.nom ?? 'Aidant'}</Text>
          </View>
          {lien?.statut === 'ACCEPTE' && (
            <Pressable
              onPress={handleSupprimerLien}
              style={styles.unlinkBadge}
              accessibilityRole="button"
            >
              <Text style={styles.unlinkBadgeText}>Suivi : {lien.patient.nom}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.turquoise} />
          <Text style={styles.helperText}>Chargement du suivi patient...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                chargerDonnees(true);
              }}
              tintColor={COLORS.turquoise}
            />
          }
        >
          {error && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* CAS 1 : Aucun lien patient */}
          {!lien && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Relier un proche patient</Text>
              <Text style={styles.cardDesc}>
                Saisissez l’adresse e-mail du compte patient Dwaya pour consulter son planning de
                prises en lecture seule et lui envoyer des rappels.
              </Text>

              <Text style={styles.label}>E-mail du patient</Text>
              <TextInput
                value={patientEmail}
                onChangeText={setPatientEmail}
                placeholder="ex: salma@dwaya.tn"
                placeholderTextColor={COLORS.texteSecondaire}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />

              <Pressable
                onPress={handleCreerLien}
                disabled={submitting}
                style={[styles.primaryBtn, submitting && styles.btnDisabled]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryBtnText}>
                  {submitting ? 'Envoi...' : 'Demander le suivi'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* CAS 2 : Carte d'acceptation du lien (EN_ATTENTE) */}
          {lien && lien.statut === 'EN_ATTENTE' && (
            <View style={styles.card}>
              <View style={styles.pendingPill}>
                <Text style={styles.pendingPillText}>Invitation en attente</Text>
              </View>
              <Text style={styles.cardTitle}>Suivi partagé avec {lien.patient.nom}</Text>
              <Text style={styles.cardDesc}>
                Compte patient : {lien.patient.email}. En acceptant ce lien, vous accédez en
                lecture seule aux horaires de prise et aux ordonnances de {lien.patient.nom}.
              </Text>

              <View style={styles.actionRow}>
                <Pressable
                  onPress={handleAccepterLien}
                  disabled={submitting}
                  style={[styles.primaryBtn, styles.flexBtn, submitting && styles.btnDisabled]}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryBtnText}>
                    {submitting ? 'Validation...' : 'Accepter le lien'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSupprimerLien}
                  disabled={submitting}
                  style={styles.secondaryBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryBtnText}>Refuser</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* CAS 3 : Lien accepté — Planning ou Ordonnances en lecture seule */}
          {lien && lien.statut === 'ACCEPTE' && activeTab === 'PLANNING' && (
            <>
              <View style={styles.filterRow}>
                <Pressable
                  onPress={() => setHorizon('AUJOURDHUI')}
                  style={[styles.chip, horizon === 'AUJOURDHUI' && styles.chipActive]}
                >
                  <Text style={[styles.chipText, horizon === 'AUJOURDHUI' && styles.chipTextActive]}>
                    Aujourd’hui
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setHorizon('SEMAINE')}
                  style={[styles.chip, horizon === 'SEMAINE' && styles.chipActive]}
                >
                  <Text style={[styles.chipText, horizon === 'SEMAINE' && styles.chipTextActive]}>
                    Toutes les prises ({prises.length})
                  </Text>
                </Pressable>
              </View>

              {prisesFiltrees.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Aucune prise programmée</Text>
                  <Text style={styles.cardDesc}>
                    {lien.patient.nom} n’a pas encore de rappels de traitement enregistrés.
                  </Text>
                </View>
              ) : (
                prisesFiltrees.map(prise => {
                  const statutInfo = PRISE_UI[prise.statut] ?? PRISE_UI.PREVU;
                  const heure = formatHeureTunis(prise.heure_prevue);
                  const jour = formatJourTunis(prise.heure_prevue);
                  const enCours = sendingId === prise.id;

                  return (
                    <View key={prise.id} style={styles.priseCard}>
                      <View style={styles.priseTop}>
                        <View style={styles.timeBadge}>
                          <Text style={styles.timeText}>{heure}</Text>
                          <Text style={styles.dayText}>{jour}</Text>
                        </View>

                        <View style={styles.priseInfo}>
                          <Text style={styles.medName}>{prise.medicament_nom}</Text>
                          <Text style={styles.medDosage}>{prise.dosage}</Text>
                        </View>

                        <View
                          style={[
                            styles.statutBadge,
                            {backgroundColor: tint(statutInfo.color)},
                          ]}
                        >
                          <Text style={[styles.statutText, {color: statutInfo.color}]}>
                            {statutInfo.label}
                          </Text>
                        </View>
                      </View>

                      <Pressable
                        onPress={() => handleEnvoyerRappel(prise)}
                        disabled={enCours}
                        style={[styles.remindBtn, enCours && styles.btnDisabled]}
                        accessibilityRole="button"
                      >
                        <Text style={styles.remindBtnText}>
                          {enCours ? 'Envoi du rappel...' : 'Envoyer un rappel push'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </>
          )}

          {lien && lien.statut === 'ACCEPTE' && activeTab === 'ORDONNANCES' && (
            <>
              {ordonnances.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Aucune ordonnance partagée</Text>
                  <Text style={styles.cardDesc}>
                    Les ordonnances ajoutées par {lien.patient.nom} apparaîtront ici en lecture
                    seule.
                  </Text>
                </View>
              ) : (
                ordonnances.map(ord => (
                  <View key={ord.id} style={styles.card}>
                    <Text style={styles.medName}>Dr {ord.medecin}</Text>
                    <Text style={styles.medDosage}>
                      Date : {String(ord.date_ordonnance).slice(0, 10)}
                    </Text>
                    {ord.note ? <Text style={styles.cardDesc}>{ord.note}</Text> : null}
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Barre de navigation basse avec marge SafeArea Android */}
      <View style={[styles.tabBar, {paddingBottom: Math.max(insets.bottom, 10)}]}>
        <Pressable
          onPress={() => setActiveTab('PLANNING')}
          style={[styles.tabItem, activeTab === 'PLANNING' && styles.tabItemActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, activeTab === 'PLANNING' && styles.tabTextActive]}>
            Planning partagé
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('ORDONNANCES')}
          style={[styles.tabItem, activeTab === 'ORDONNANCES' && styles.tabItemActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, activeTab === 'ORDONNANCES' && styles.tabTextActive]}>
            Ordonnances ({ordonnances.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() =>
            confirmer('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
              {text: 'Annuler', style: 'cancel'},
              {text: 'Se déconnecter', style: 'destructive', onPress: () => dispatch(logout())},
            ])
          }
          style={styles.logoutBtn}
          accessibilityRole="button"
          accessibilityLabel="Se déconnecter"
        >
          <Text style={styles.logoutText}>Quitter</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.fond,
  },
  header: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: SIZES.espace,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTextBox: {
    flex: 1,
  },
  headerSubtitle: {
    fontFamily: FONTS.texteBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: COLORS.menthe,
    marginBottom: 4,
  },
  headerTitle: {
    fontFamily: FONTS.titre,
    fontSize: 22,
    color: COLORS.blanc,
  },
  unlinkBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  unlinkBadgeText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 12,
    color: COLORS.blanc,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  helperText: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    color: COLORS.texteSecondaire,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: SIZES.espace,
    gap: 12,
  },
  errorBanner: {
    backgroundColor: COLORS.erreurFond,
    padding: 12,
    borderRadius: SIZES.rayon,
    borderWidth: 1,
    borderColor: COLORS.erreur,
  },
  errorText: {
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.erreur,
  },
  card: {
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayon,
    padding: SIZES.espace,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardTitle: {
    fontFamily: FONTS.sousTitre,
    fontSize: 18,
    color: COLORS.texte,
  },
  cardDesc: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    lineHeight: 20,
    color: COLORS.texteSecondaire,
  },
  label: {
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.texte,
    marginTop: 4,
  },
  input: {
    height: SIZES.champ,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    paddingHorizontal: 14,
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texte,
    backgroundColor: COLORS.fond,
  },
  pendingPill: {
    alignSelf: 'flex-start',
    backgroundColor: tint(COLORS.aConfirmer),
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  pendingPillText: {
    fontFamily: FONTS.texteBold,
    fontSize: 12,
    color: '#9A6700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
  primaryBtn: {
    minHeight: SIZES.boutonMin,
    backgroundColor: COLORS.turquoise,
    borderRadius: SIZES.rayon,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: FONTS.texteBold,
    fontSize: SIZES.base,
    color: COLORS.blanc,
  },
  secondaryBtn: {
    minHeight: SIZES.boutonMin,
    borderRadius: SIZES.rayon,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: COLORS.blanc,
  },
  secondaryBtnText: {
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.texte,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
  },
  chipActive: {
    backgroundColor: COLORS.bleuNuit,
    borderColor: COLORS.bleuNuit,
  },
  chipText: {
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.texteSecondaire,
  },
  chipTextActive: {
    color: COLORS.blanc,
  },
  priseCard: {
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayon,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  priseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timeBadge: {
    backgroundColor: '#EEF6F7',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 74,
  },
  timeText: {
    fontFamily: FONTS.titre,
    fontSize: 16,
    color: COLORS.turquoiseTexte,
  },
  dayText: {
    fontFamily: FONTS.texte,
    fontSize: 11,
    color: COLORS.texteSecondaire,
    marginTop: 2,
  },
  priseInfo: {
    flex: 1,
  },
  medName: {
    fontFamily: FONTS.sousTitre,
    fontSize: 16,
    color: COLORS.texte,
  },
  medDosage: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    color: COLORS.texteSecondaire,
    marginTop: 2,
  },
  statutBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  statutText: {
    fontFamily: FONTS.texteBold,
    fontSize: 12,
  },
  remindBtn: {
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: '#E6F4F1',
    borderWidth: 1,
    borderColor: '#B8E0D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remindBtnText: {
    fontFamily: FONTS.texteBold,
    fontSize: SIZES.petit,
    color: COLORS.turquoiseTexte,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingTop: 8,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemActive: {
    backgroundColor: '#E6F4F1',
  },
  tabText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 13,
    color: COLORS.texteSecondaire,
  },
  tabTextActive: {
    color: COLORS.turquoiseTexte,
    fontWeight: '700',
  },
  logoutBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 12,
    color: COLORS.texte,
  },
});

export default EspaceAidantScreen;