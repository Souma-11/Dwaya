// ============================================================
// DWAYA – Message bref en bas d'écran (confirmation ou erreur)
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

interface Props {
  message: string | null;
  variant?: 'success' | 'error';
  onDismiss?: () => void;
}

const Snackbar: React.FC<Props> = ({message, variant = 'success', onDismiss}) => {
  if (!message) {
    return null;
  }
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={variant === 'error' ? 'alert' : undefined}
      style={[styles.bar, variant === 'error' ? styles.error : styles.success]}>
      <Text style={styles.text}>{message}</Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Fermer le message" style={styles.close}>
          <Text style={styles.closeText}>Fermer</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    borderRadius: SIZES.rayon,
    paddingLeft: 16,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SIZES.boutonMin,
    elevation: 4,
  },
  success: {backgroundColor: COLORS.bleuNuit},
  error: {backgroundColor: COLORS.erreur},
  text: {flex: 1, fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.blanc, paddingVertical: 10},
  close: {minHeight: SIZES.boutonMin, paddingHorizontal: 16, justifyContent: 'center'},
  closeText: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.blanc},
});

export default Snackbar;
