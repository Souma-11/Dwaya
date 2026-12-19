// ============================================================
// DWAYA – Bouton moderne (hauteur ≥ 48 px, texte ≥ 16 px)
// ============================================================
import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {COLORS, FONTS, SHADOWS, SIZES} from '../../constants/theme';

type Variant = 'primary' | 'secondary' | 'mint' | 'outlineLight' | 'outlineDanger';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
}

const Button: React.FC<Props> = ({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  style,
  icon,
  accessibilityLabel,
}) => {
  const inactive = disabled || loading;
  const textColor =
    variant === 'primary'
      ? COLORS.blanc
      : variant === 'mint'
        ? COLORS.bleuNuit
        : variant === 'secondary'
          ? COLORS.turquoiseTexte
          : variant === 'outlineDanger'
            ? COLORS.erreur
            : COLORS.blanc;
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
        variant === 'mint' && styles.mint,
        variant === 'secondary' && styles.secondary,
        variant === 'outlineLight' && styles.outlineLight,
        variant === 'outlineDanger' && styles.outlineDanger,
        inactive && styles.inactive,
        pressed && styles.pressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text style={[styles.text, {color: textColor}]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: SIZES.boutonMin,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  content: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center'},
  icon: {marginRight: 8},
  primary: {
    backgroundColor: COLORS.turquoise,
    borderColor: COLORS.turquoise,
    ...SHADOWS.button,
  },
  mint: {
    backgroundColor: COLORS.menthe,
    borderColor: COLORS.menthe,
  },
  secondary: {
    backgroundColor: COLORS.blanc,
    borderColor: COLORS.turquoise,
  },
  outlineLight: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.55)',
  },
  outlineDanger: {
    backgroundColor: COLORS.blanc,
    borderColor: COLORS.erreur,
  },
  inactive: {opacity: 0.52},
  pressed: {opacity: 0.86, transform: [{scale: 0.985}]},
  text: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base},
});

export default Button;
