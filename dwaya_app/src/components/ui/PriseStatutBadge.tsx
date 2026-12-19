// ============================================================
// DWAYA – Badge de statut d'une prise : couleur + point + libellé texte
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, PRISE_STATUT_UI, PriseStatut, SIZES} from '../../constants/theme';

const PriseStatutBadge: React.FC<{statut: PriseStatut}> = ({statut}) => {
  const {label, color, bg} = PRISE_STATUT_UI[statut];
  return (
    <View
      accessibilityLabel={`Prise : ${label}`}
      style={[styles.badge, {backgroundColor: bg, borderColor: color}]}>
      <View style={[styles.dot, {backgroundColor: color}]} />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: SIZES.rayonPill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  dot: {width: 8, height: 8, borderRadius: 4, marginRight: 6},
  text: {fontFamily: FONTS.texteBold, fontSize: 13, color: COLORS.texte},
});

export default PriseStatutBadge;
