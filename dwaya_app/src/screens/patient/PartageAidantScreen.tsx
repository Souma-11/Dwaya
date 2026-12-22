import React, { useCallback, useEffect, useState } from 'react';
import {confirmer} from '../../components/ui/Confirm';
import {
  ActivityIndicator,
  Alert,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getLiensAidantPatient,
  inviterAidantParEmail,
  LienAidantPatient,
  revoquerLienAidant,
} from '../../services/dwayaApi';
import { COLORS, FONTS } from '../../constants/theme';

export const PartageAidantScreen: React.FC = () => {
  const [liens, setLiens] = useState<LienAidantPatient[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [emailInput, setEmailInput] = useState<string>('');
  const [inviting, setInviting] = useState<boolean>(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLiens = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getLiensAidantPatient();
      setLiens(data);
    } catch (err) {
      Alert.alert(
        'Erreur',
        err instanceof Error ? err.message : 'Impossible de charger les liens aidant.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLiens();
  }, [loadLiens]);

  const handleInvite = async () => {
    setErrorMsg(null);
    const trimmed = emailInput.trim();
    if (!trimmed.includes('@')) {
      setErrorMsg('Veuillez saisir une adresse e-mail valide.');
      return;
    }

    setInviting(true);
    try {
      await inviterAidantParEmail(trimmed);
      setEmailInput('');
      await loadLiens();
      Alert.alert('Invitation envoyée', `L’aidant (${trimmed}) peut désormais accepter votre partage.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invitation impossible.');
    } finally {
      setInviting(false);
    }
  };

  const confirmRevoke = (lien: LienAidantPatient) => {
    confirmer(
      'Révoquer l’accès de cet aidant ?',
      `${lien.aidant.nom} (${lien.aidant.email}) perdra immédiatement tout accès en lecture à votre planning.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Révoquer maintenant',
          style: 'destructive',
          onPress: async () => {
            setRevokingId(lien.id);
            try {
              await revoquerLienAidant(lien.id);
              await loadLiens();
            } catch (err) {
              Alert.alert(
                'Erreur',
                err instanceof Error ? err.message : 'Révocation impossible.',
              );
            } finally {
              setRevokingId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Partage Aidant</Text>
        <Text style={styles.headerSubtitle}>
          Suivi de vos prises en lecture seule
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Carte d'invitation par e-mail */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Inviter un aidant par e-mail</Text>
          <Text style={styles.sectionDesc}>
            L’aidant doit déjà posséder un compte Dwaya avec le rôle Aidant. Vos ordonnances privées ne sont jamais partagées.
          </Text>

          <TextInput
            value={emailInput}
            onChangeText={setEmailInput}
            placeholder="Ex : karim@dwaya.tn"
            placeholderTextColor={COLORS.texteSecondaire}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={handleInvite}
            disabled={inviting}
            accessibilityRole="button"
            style={[styles.inviteBtn, inviting && { opacity: 0.6 }]}
          >
            <Text style={styles.inviteBtnText}>
              {inviting ? 'Envoi de l’invitation...' : 'Envoyer l’invitation'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Liste des aidants liés ou en attente */}
        <Text style={styles.listHeader}>Aidants associés ({liens.length})</Text>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.turquoise} style={{ marginTop: 20 }} />
        ) : liens.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Aucun aidant lié actuellement</Text>
            <Text style={styles.emptyDesc}>
              Saisissez l’adresse e-mail d’un proche ci-dessus pour lui donner un accès en lecture seule à votre planning de prises.
            </Text>
          </View>
        ) : (
          liens.map(lien => {
            const isAccepted = lien.statut === 'ACCEPTE';
            const isBusy = revokingId === lien.id;
            return (
              <View key={lien.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, marginRight: 12, backgroundColor: COLORS.turquoiseTexte, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: COLORS.blanc, fontSize: 18, fontWeight: '700' }}>{lien.aidant.nom.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.aidantName}>{lien.aidant.nom}</Text>
                    <Text style={styles.aidantEmail}>{lien.aidant.email}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: isAccepted ? '#DCFCE7' : '#FEF3C7',
                        borderColor: isAccepted ? COLORS.disponible : COLORS.aConfirmer,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: isAccepted ? COLORS.disponible : '#92400E' },
                      ]}
                    >
                      {isAccepted ? 'Actif' : 'En attente'}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => confirmRevoke(lien)}
                  disabled={isBusy}
                  accessibilityRole="button"
                  style={styles.revokeBtn}
                >
                  <Text style={styles.revokeBtnText}>
                    {isBusy ? 'Révocation...' : 'Révoquer l’accès'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>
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
    paddingBottom: 14,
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
    fontSize: 13,
    marginTop: 3,
  },
  body: {
    padding: 16,
    backgroundColor: COLORS.fond,
    flexGrow: 1,
  },
  card: {
    backgroundColor: COLORS.blanc,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.bleuNuit,
  },
  sectionDesc: {
    fontSize: 14,
    color: COLORS.texteSecondaire,
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 20,
  },
  input: {
    backgroundColor: COLORS.fond,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    fontSize: 16,
    color: COLORS.texte,
  },
  errorBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: COLORS.erreurFond,
    borderWidth: 1,
    borderColor: COLORS.rupture,
  },
  errorText: {
    color: COLORS.erreur,
    fontSize: 14,
    fontWeight: '700',
  },
  inviteBtn: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteBtnText: {
    color: COLORS.blanc,
    fontSize: 16,
    fontWeight: '700',
  },
  listHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.bleuNuit,
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: COLORS.blanc,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.bleuNuit,
  },
  emptyDesc: {
    fontSize: 14,
    color: COLORS.texteSecondaire,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  aidantName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.bleuNuit,
  },
  aidantEmail: {
    fontSize: 14,
    color: COLORS.texteSecondaire,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  revokeBtn: {alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: 12, justifyContent: 'center'},
  revokeBtnText: {color: COLORS.rupture, fontSize: 14, fontFamily: FONTS.texteBold},
});