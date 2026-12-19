// ============================================================
// DWAYA – Écran 2 : Inscription + choix du rôle + consentement (F1)
// ============================================================
import React, {useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import HeroHeader from '../../components/ui/HeroHeader';
import TextField from '../../components/ui/TextField';
import Button from '../../components/ui/Button';
import RoleSelector from '../../components/ui/RoleSelector';
import ConsentCheckbox from '../../components/ui/ConsentCheckbox';
import {COLORS, FONTS, SHADOWS, SIZES} from '../../constants/theme';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {clearError, register} from '../../store/slices/authSlice';
import {Role} from '../../types';
import {RegisterForm, validateRegister} from '../../utils/validation';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Inscription'>;

const InscriptionScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const {isLoading, error} = useAppSelector(s => s.auth);
  const [form, setForm] = useState<RegisterForm>({
    prenom: '',
    nom: '',
    email: '',
    password: '',
    confirmation: '',
    role: 'PATIENT',
    consentement: false,
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateRegister>>({});

  useEffect(
    () => () => {
      dispatch(clearError());
    },
    [dispatch],
  );

  const set =
    <K extends keyof RegisterForm>(key: K) =>
    (value: RegisterForm[K]) =>
      setForm(f => ({...f, [key]: value}));

  const submit = () => {
    const e = validateRegister(form);
    setErrors(e);
    if (Object.keys(e).length === 0) {
      dispatch(
        register({
          prenom: form.prenom.trim(),
          nom: form.nom.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role as Role,
          consentement: true,
        }),
      );
    }
  };

  return (
    <View style={styles.root}>
      <HeroHeader
        compact
        eyebrow="Nouveau compte"
        title="Rejoindre Dwaya"
        subtitle="Créez votre espace personnel en moins d’une minute"
        onBack={() => navigation.goBack()}
        backLabel="Retour à la connexion"
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {paddingBottom: Math.max(insets.bottom, 24) + 20},
          ]}
          keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Informations personnelles</Text>
            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <TextField
                  label="Prénom"
                  value={form.prenom}
                  onChangeText={set('prenom')}
                  error={errors.prenom}
                  autoComplete="given-name"
                  placeholder="Salma"
                />
              </View>
              <View style={styles.halfField}>
                <TextField
                  label="Nom"
                  value={form.nom}
                  onChangeText={set('nom')}
                  error={errors.nom}
                  autoComplete="family-name"
                  placeholder="Ben Salah"
                />
              </View>
            </View>

            <TextField
              label="Adresse e-mail"
              value={form.email}
              onChangeText={set('email')}
              error={errors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              placeholder="salma@exemple.tn"
            />

            <Text style={styles.sectionLabel}>Sécurité</Text>
            <TextField
              label="Mot de passe (8 caractères minimum)"
              value={form.password}
              onChangeText={set('password')}
              error={errors.password}
              secureTextEntry
              autoCapitalize="none"
              placeholder="••••••••"
            />
            <TextField
              label="Confirmer le mot de passe"
              value={form.confirmation}
              onChangeText={set('confirmation')}
              error={errors.confirmation}
              secureTextEntry
              autoCapitalize="none"
              placeholder="••••••••"
            />

            <RoleSelector value={form.role} onChange={set('role')} />

            <ConsentCheckbox
              checked={form.consentement}
              onToggle={() => set('consentement')(!form.consentement)}
              error={errors.consentement}
            />

            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title="Créer mon compte"
              onPress={submit}
              loading={isLoading}
              disabled={!form.consentement}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: COLORS.fond},
  flex: {flex: 1},
  scroll: {padding: 16},
  card: {
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayonXl,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    ...SHADOWS.card,
  },
  sectionLabel: {
    fontFamily: FONTS.texteBold,
    fontSize: 12,
    color: COLORS.turquoiseTexte,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 10,
    marginTop: 4,
  },
  rowFields: {flexDirection: 'row', gap: 10},
  halfField: {flex: 1},
  errorBox: {
    backgroundColor: COLORS.erreurFond,
    borderWidth: 1,
    borderColor: COLORS.rupture,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
});

export default InscriptionScreen;
