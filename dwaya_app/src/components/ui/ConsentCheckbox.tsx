// ============================================================
// DWAYA – Case de consentement explicite (Écran 2)
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {IconCheck} from './DwayaIcons';

interface Props {
  checked: boolean;
  onToggle: () => void;
  error?: string;
}

const ConsentCheckbox: React.FC<Props> = ({checked, onToggle, error}) => (
  <View style={styles.wrap}>
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{checked}}
      style={[styles.card, checked && styles.cardChecked]}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <IconCheck size={16} color={COLORS.blanc} /> : null}
      </View>
      <Text style={styles.text}>
        J’accepte que mes données personnelles et de santé soient traitées par Dwaya pour le suivi de mes médicaments. Je peux retirer mon consentement à tout moment.
      </Text>
    </Pressable>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {marginBottom: 16},
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: SIZES.boutonMin,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.bordureClaire,
    backgroundColor: COLORS.surfaceSubtle,
  },
  cardChecked: {
    borderColor: COLORS.menthe,
    backgroundColor: COLORS.mentheClair,
  },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.turquoise,
    backgroundColor: COLORS.blanc,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  boxChecked: {backgroundColor: COLORS.turquoise, borderColor: COLORS.turquoise},
  text: {
    flex: 1,
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    lineHeight: 20,
    color: COLORS.texte,
  },
  error: {
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.erreur,
    marginTop: 6,
  },
});

export default ConsentCheckbox;
