// ============================================================
// DWAYA – Bouton (hauteur minimale 48 px, texte ≥ 16 px)
// ============================================================
import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

type Variant = 'primary' | 'secondary' | 'outlineLight';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

const Button: React.FC<Props> = ({title, onPress, variant = 'primary', loading, disabled, style, accessibilityLabel}) => {
  const inactive = disabled || loading;
  const textColor = variant === 'primary' ? COLORS.blanc : variant === 'secondary' ? COLORS.turquoiseTexte : COLORS.blanc;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{disabled: !!inactive, busy: !!loading}}
      style={({pressed}) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'outlineLight' && styles.outlineLight,
        inactive && styles.inactive,
        pressed && styles.pressed,
        style,
      ]}>
      {loading ? <ActivityIndicator color={textColor} /> : <Text style={[styles.text, {color: textColor}]}>{title}</Text>}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: SIZES.boutonMin,
    paddingHorizontal: 20,
    borderRadius: SIZES.rayon,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  primary: {backgroundColor: COLORS.turquoise, borderColor: COLORS.turquoise},
  secondary: {backgroundColor: COLORS.blanc, borderColor: COLORS.turquoise},
  outlineLight: {backgroundColor: 'transparent', borderColor: COLORS.blanc},
  inactive: {opacity: 0.5},
  pressed: {opacity: 0.85},
  text: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base},
});

export default Button;
