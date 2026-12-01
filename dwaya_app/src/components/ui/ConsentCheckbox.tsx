// ============================================================
// DWAYA – Case de consentement explicite (Écran 2)
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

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
      style={styles.row}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Text style={styles.tick}>✓</Text> : null}
      </View>
      <Text style={styles.text}>
        J'accepte que mes données personnelles et de santé soient traitées par Dwaya pour le suivi de mes
        médicaments. Je peux retirer mon consentement à tout moment.
      </Text>
    </Pressable>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {marginBottom: 16},
  row: {flexDirection: 'row', alignItems: 'flex-start', minHeight: SIZES.boutonMin},
  box: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.turquoise,
    backgroundColor: COLORS.blanc,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  boxChecked: {backgroundColor: COLORS.turquoise},
  tick: {color: COLORS.blanc, fontSize: 18, fontFamily: FONTS.texteBold},
  text: {flex: 1, fontFamily: FONTS.texte, fontSize: SIZES.petit, lineHeight: 20, color: COLORS.texte},
  error: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur, marginTop: 4},
});

export default ConsentCheckbox;
