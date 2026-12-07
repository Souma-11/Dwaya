// ============================================================
// DWAYA – Écran 2 : Inscription + choix du rôle + consentement explicite (F1)
// ============================================================
import React, {useEffect, useState} from 'react';
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import ScreenContainer from '../../components/ui/ScreenContainer';
import TextField from '../../components/ui/TextField';
import Button from '../../components/ui/Button';
import RoleSelector from '../../components/ui/RoleSelector';
import ConsentCheckbox from '../../components/ui/ConsentCheckbox';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {clearError, register} from '../../store/slices/authSlice';
import {Role} from '../../types';
import {RegisterForm, validateRegister} from '../../utils/validation';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Inscription'>;

const InscriptionScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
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

  useEffect(() => () => {
    dispatch(clearError());
  }, [dispatch]);

  const set = <K extends keyof RegisterForm>(key: K) => (value: RegisterForm[K]) =>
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
    <ScreenContainer>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => navigation.goBack()} style={styles.back} accessibilityRole="button" accessibilityLabel="Retour à la connexion">
            <Text style={styles.backText}>← Connexion</Text>
          </Pressable>
          <Text style={styles.titre}>Créer un compte</Text>

          <TextField label="Prénom" value={form.prenom} onChangeText={set('prenom')} error={errors.prenom} autoComplete="given-name" />
          <TextField label="Nom" value={form.nom} onChangeText={set('nom')} error={errors.nom} autoComplete="family-name" />
          <TextField
            label="Adresse e-mail"
            value={form.email}
            onChangeText={set('email')}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
          />
          <TextField
            label="Mot de passe (8 caractères minimum)"
            value={form.password}
            onChangeText={set('password')}
            error={errors.password}
            secureTextEntry
            autoCapitalize="none"
          />
          <TextField
            label="Confirmer le mot de passe"
            value={form.confirmation}
            onChangeText={set('confirmation')}
            error={errors.confirmation}
            secureTextEntry
            autoCapitalize="none"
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

          <Button title="Créer mon compte" onPress={submit} loading={isLoading} disabled={!form.consentement} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  flex: {flex: 1},
  scroll: {padding: 24, paddingBottom: 48},
  back: {minHeight: SIZES.boutonMin, justifyContent: 'center', alignSelf: 'flex-start'},
  backText: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.turquoiseTexte},
  titre: {fontFamily: FONTS.titre, fontSize: SIZES.h1, color: COLORS.texte, marginBottom: 20},
  errorBox: {backgroundColor: COLORS.erreurFond, borderRadius: SIZES.rayon, padding: 12, marginBottom: 12},
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
});

export default InscriptionScreen;
