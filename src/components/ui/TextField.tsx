// ============================================================
// DWAYA – Champ de saisie avec libellé et message d'erreur
// ============================================================
import React from 'react';
import {StyleSheet, Text, TextInput, TextInputProps, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

interface Props extends TextInputProps {
  label: string;
  error?: string;
}

const TextField: React.FC<Props> = ({label, error, style, ...input}) => (
  <View style={styles.wrap}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      {...input}
      accessibilityLabel={input.accessibilityLabel ?? label}
      placeholderTextColor={COLORS.texteSecondaire}
      style={[styles.input, !!error && styles.inputError, style]}
    />
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {marginBottom: 14},
  label: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texte, marginBottom: 6},
  input: {
    minHeight: SIZES.champ,
    borderWidth: 1.5,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    paddingHorizontal: 14,
    backgroundColor: COLORS.blanc,
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texte,
  },
  inputError: {borderColor: COLORS.erreur},
  error: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur, marginTop: 4},
});

export default TextField;
