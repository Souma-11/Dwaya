// ============================================================
// DWAYA – Écran 1 : Connexion (F1)
// Pas de lien « Mot de passe oublié » (retiré du périmètre MVP)
// ============================================================
import React, {useEffect, useState} from 'react';
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import ScreenContainer from '../../components/ui/ScreenContainer';
import TextField from '../../components/ui/TextField';
import Button from '../../components/ui/Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {USE_MOCK_AUTH} from '../../constants';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {clearError, login} from '../../store/slices/authSlice';
import {validateLogin} from '../../utils/validation';
import type {RootStackParamList} from '../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Connexion'>;

const ConnexionScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const {isLoading, error} = useAppSelector(s => s.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{email?: string; password?: string}>({});

  useEffect(() => () => {
    dispatch(clearError());
  }, [dispatch]);

  const submit = () => {
    const e = validateLogin(email, password);
    setErrors(e);
    if (Object.keys(e).length === 0) {
      dispatch(login({email: email.trim(), password}));
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.logo}>Dwaya</Text>
          <Text style={styles.titre}>Connexion</Text>
          <Text style={styles.sous}>Retrouvez vos médicaments et vos rappels.</Text>

          <TextField
            label="Adresse e-mail"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            returnKeyType="next"
          />
          <TextField
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />

          {error ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Button title="Se connecter" onPress={submit} loading={isLoading} style={styles.cta} />

          <Pressable onPress={() => navigation.navigate('Inscription')} style={styles.link} accessibilityRole="link">
            <Text style={styles.linkText}>Pas encore de compte ? <Text style={styles.linkBold}>Créer un compte</Text></Text>
          </Pressable>

          {USE_MOCK_AUTH ? (
            <Text style={styles.demo}>
              Mode démo (API non connectée) : salma@dwaya.tn · karim@dwaya.tn · sami.benali@dwaya.tn — mot de passe password123
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  flex: {flex: 1},
  scroll: {padding: 24, paddingTop: 40},
  logo: {fontFamily: FONTS.titre, fontSize: 32, color: COLORS.turquoiseTexte, marginBottom: 24},
  titre: {fontFamily: FONTS.titre, fontSize: SIZES.h1, color: COLORS.texte},
  sous: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texteSecondaire, marginTop: 4, marginBottom: 24},
  errorBox: {backgroundColor: COLORS.erreurFond, borderRadius: SIZES.rayon, padding: 12, marginBottom: 12},
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  cta: {marginTop: 4},
  link: {minHeight: SIZES.boutonMin, alignItems: 'center', justifyContent: 'center', marginTop: 12},
  linkText: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texte},
  linkBold: {fontFamily: FONTS.texteBold, color: COLORS.turquoiseTexte},
  demo: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 24, textAlign: 'center'},
});

export default ConnexionScreen;
