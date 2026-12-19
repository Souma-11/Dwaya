// ============================================================
// DWAYA – Notification flottante en bas d'écran (confirmation/erreur)
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SHADOWS, SIZES} from '../../constants/theme';

interface Props {
  message: string | null;
  variant?: 'success' | 'error';
  onDismiss?: () => void;
  bottomOffset?: number;
}

const Snackbar: React.FC<Props> = ({
  message,
  variant = 'success',
  onDismiss,
  bottomOffset = 16,
}) => {
  if (!message) {
    return null;
  }
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={variant === 'error' ? 'alert' : undefined}
      style={[
        styles.bar,
        {bottom: bottomOffset},
        variant === 'error' ? styles.error : styles.success,
      ]}>
      <View
        style={[
          styles.dot,
          variant === 'error' ? styles.dotError : styles.dotSuccess,
        ]}
      />
      <Text style={styles.text}>{message}</Text>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Fermer le message"
          style={styles.close}>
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
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    ...SHADOWS.cardStrong,
  },
  success: {backgroundColor: COLORS.bleuNuit},
  error: {backgroundColor: COLORS.erreur},
  dot: {width: 10, height: 10, borderRadius: 5, marginRight: 10},
  dotSuccess: {backgroundColor: COLORS.menthe},
  dotError: {backgroundColor: '#FCA5A5'},
  text: {
    flex: 1,
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.blanc,
    paddingVertical: 12,
  },
  close: {
    minHeight: SIZES.boutonMin,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  closeText: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.menthe},
});

export default Snackbar;
