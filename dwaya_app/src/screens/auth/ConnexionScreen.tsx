// ============================================================
// DWAYA – Écran 1 : Connexion (F1)
// Pas de lien « Mot de passe oublié » (hors périmètre MVP)
// ============================================================
import React, {useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import TextField from '../../components/ui/TextField';
import Button from '../../components/ui/Button';
import {
  DwayaLogoMark,
  IconShield,
  IconUsers,
} from '../../components/ui/DwayaIcons';
import {COLORS, FONTS, SHADOWS, SIZES} from '../../constants/theme';
import {USE_MOCK_AUTH} from '../../constants';
import {
  getActiveApiBaseUrl,
  resetActiveApiBaseUrl,
  setActiveApiBaseUrl,
} from '../../services/api';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {clearError, login} from '../../store/slices/authSlice';
import {validateLogin} from '../../utils/validation';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Connexion'>;

const DEMO_ACCOUNTS = [
  {label: 'Salma', role: 'Patient', email: 'salma@dwaya.tn', password: 'Password123!'},
  {label: 'Karim', role: 'Aidant', email: 'karim@dwaya.tn', password: 'Password123!'},
  {label: 'Dr Sami', role: 'Pharmacien', email: 'sami@dwaya.tn', password: 'Password123!'},
];

const ConnexionScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const {isLoading, error} = useAppSelector(s => s.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{email?: string; password?: string}>({});

  // Config serveur API (mode __DEV__ uniquement pour tester facilement en Wi-Fi sur Android)
  const [serverModal, setServerModal] = useState(false);
  const [serverUrl, setServerUrl] = useState(getActiveApiBaseUrl());
  const [serverHint, setServerHint] = useState<string | null>(null);

  useEffect(
    () => () => {
      dispatch(clearError());
    },
    [dispatch],
  );

  const submit = () => {
    const e = validateLogin(email, password);
    setErrors(e);
    if (Object.keys(e).length === 0) {
      dispatch(login({email: email.trim(), password}));
    }
  };

  const applyDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrors({});
    dispatch(clearError());
  };

  const saveServerUrl = async () => {
    if (!/^https?:\/\/.+/i.test(serverUrl.trim())) {
      setServerHint('Entrez une URL valide (ex : http://192.168.1.20:3000/api)');
      return;
    }
    const saved = await setActiveApiBaseUrl(serverUrl);
    setServerUrl(saved);
    setServerHint(null);
    setServerModal(false);
  };

  const resetServer = async () => {
    const def = await resetActiveApiBaseUrl();
    setServerUrl(def);
    setServerHint(null);
    setServerModal(false);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {paddingBottom: Math.max(insets.bottom, 24) + 12},
          ]}
          keyboardShouldPersistTaps="handled">
          {/* En-tête héroïque */}
          <View style={[styles.hero, {paddingTop: Math.max(insets.top, 20) + 22}]}>
            <View style={styles.orbMint} pointerEvents="none" />
            <View style={styles.orbTeal} pointerEvents="none" />
            <View style={styles.brandRow}>
              <DwayaLogoMark size={52} />
              <View style={styles.brandTexts}>
                <Text style={styles.logo}>Dwaya</Text>
                <Text style={styles.tagline}>Pharmacies &amp; suivi des prises</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>Bienvenue sur votre espace santé</Text>
            <Text style={styles.heroSub}>
              Retrouvez la disponibilité locale de vos médicaments et gérez vos rappels en toute confidentialité.
            </Text>
          </View>

          {/* Carte formulaire flottante */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Connexion</Text>
            <TextField
              label="Adresse e-mail"
              value={email}
              onChangeText={setEmail}
              error={errors.email}
              placeholder="ex : salma@dwaya.tn"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              returnKeyType="next"
              leftIcon={<IconUsers size={18} color={COLORS.turquoise} />}
            />
            <TextField
              label="Mot de passe"
              value={password}
              onChangeText={setPassword}
              error={errors.password}
              placeholder="Votre mot de passe"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              leftIcon={<IconShield size={18} color={COLORS.turquoise} />}
            />

            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title="Se connecter"
              onPress={submit}
              loading={isLoading}
              style={styles.cta}
            />

            <Pressable
              onPress={() => navigation.navigate('Inscription')}
              style={styles.link}
              accessibilityRole="link">
              <Text style={styles.linkText}>
                Pas encore de compte ?{' '}
                <Text style={styles.linkBold}>Créer un compte</Text>
              </Text>
            </Pressable>
          </View>

          {/* Raccourcis comptes démo & config serveur (__DEV__ uniquement) */}
          {__DEV__ || USE_MOCK_AUTH ? (
            <View style={styles.devPanel}>
              <Text style={styles.devTitle}>Comptes de démonstration (dev)</Text>
              <View style={styles.demoRow}>
                {DEMO_ACCOUNTS.map(acc => (
                  <Pressable
                    key={acc.email}
                    onPress={() => applyDemo(acc.email, acc.password)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remplir le compte ${acc.label}`}
                    style={styles.demoChip}>
                    <Text style={styles.demoName}>{acc.label}</Text>
                    <Text style={styles.demoRole}>{acc.role}</Text>
                  </Pressable>
                ))}
              </View>

              {__DEV__ && !USE_MOCK_AUTH ? (
                <Pressable
                  onPress={() => {
                    setServerUrl(getActiveApiBaseUrl());
                    setServerHint(null);
                    setServerModal(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Configurer l'URL du serveur API"
                  style={styles.serverPill}>
                  <Text style={styles.serverPillText} numberOfLines={1}>
                    Serveur : {getActiveApiBaseUrl()}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modale configuration URL serveur en développement Wi-Fi */}
      <Modal
        visible={serverModal}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Serveur API (développement)</Text>
            <Text style={styles.modalSub}>
              En USB avec `adb reverse tcp:3000 tcp:3000`, gardez localhost. En Wi-Fi, indiquez l’IP locale de votre PC (ex : http://192.168.1.25:3000/api).
            </Text>
            <TextField
              label="URL de base de l’API"
              value={serverUrl}
              onChangeText={setServerUrl}
              error={serverHint ?? undefined}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Button title="Enregistrer" onPress={saveServerUrl} />
            <Button
              title="Réinitialiser (localhost)"
              variant="secondary"
              onPress={resetServer}
              style={styles.modalBtnGap}
            />
            <Pressable
              onPress={() => setServerModal(false)}
              style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Fermer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: COLORS.fond},
  flex: {flex: 1},
  scroll: {flexGrow: 1},
  hero: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: 22,
    paddingBottom: 56,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
    position: 'relative',
  },
  orbMint: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: COLORS.menthe,
    opacity: 0.14,
    top: -80,
    right: -60,
  },
  orbTeal: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.turquoise,
    opacity: 0.25,
    bottom: -60,
    left: -40,
  },
  brandRow: {flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22},
  brandTexts: {flex: 1},
  logo: {fontFamily: FONTS.titre, fontSize: 30, color: COLORS.blanc, letterSpacing: -0.5},
  tagline: {fontFamily: FONTS.texteMedium, fontSize: 13, color: COLORS.menthe, marginTop: 1},
  heroTitle: {fontFamily: FONTS.titre, fontSize: 22, color: COLORS.blanc, lineHeight: 29},
  heroSub: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    color: COLORS.texteMutedDark,
    marginTop: 8,
    lineHeight: 20,
  },
  card: {
    backgroundColor: COLORS.blanc,
    marginHorizontal: 18,
    marginTop: -34,
    borderRadius: SIZES.rayonXl,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    ...SHADOWS.cardStrong,
  },
  cardTitle: {
    fontFamily: FONTS.titre,
    fontSize: SIZES.h2,
    color: COLORS.texte,
    marginBottom: 16,
  },
  errorBox: {
    backgroundColor: COLORS.erreurFond,
    borderWidth: 1,
    borderColor: COLORS.rupture,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  cta: {marginTop: 4},
  link: {
    minHeight: SIZES.boutonMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  linkText: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texte},
  linkBold: {fontFamily: FONTS.texteBold, color: COLORS.turquoiseTexte},
  devPanel: {
    marginHorizontal: 18,
    marginTop: 18,
    padding: 14,
    borderRadius: SIZES.rayonLg,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
  },
  devTitle: {
    fontFamily: FONTS.texteBold,
    fontSize: 12,
    color: COLORS.texteSecondaire,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  demoRow: {flexDirection: 'row', gap: 8},
  demoChip: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  demoName: {fontFamily: FONTS.texteBold, fontSize: 13, color: COLORS.texte},
  demoRole: {fontFamily: FONTS.texte, fontSize: 11, color: COLORS.turquoiseTexte, marginTop: 1},
  serverPill: {
    minHeight: 40,
    marginTop: 10,
    borderRadius: 10,
    backgroundColor: COLORS.turquoiseClair,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  serverPillText: {fontFamily: FONTS.texteMedium, fontSize: 12, color: COLORS.turquoiseTexte},
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,32,53,0.58)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayonXl,
    padding: 20,
    ...SHADOWS.cardStrong,
  },
  modalTitle: {fontFamily: FONTS.titre, fontSize: 18, color: COLORS.texte},
  modalSub: {
    fontFamily: FONTS.texte,
    fontSize: 13,
    color: COLORS.texteSecondaire,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 14,
  },
  modalBtnGap: {marginTop: 10},
  modalCancel: {
    minHeight: SIZES.boutonMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  modalCancelText: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.texteSecondaire},
});

export default ConnexionScreen;
