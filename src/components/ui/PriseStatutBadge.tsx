// ============================================================
// DWAYA – Badge de statut d'une prise : couleur + point + libellé texte
// (même règle d'accessibilité que StatutBadge : la couleur n'est jamais
// le seul porteur de l'information)
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES, PRISE_STATUT_UI, PriseStatut, tint} from '../../constants/theme';

const PriseStatutBadge: React.FC<{statut: PriseStatut}> = ({statut}) => {
  const {label, color} = PRISE_STATUT_UI[statut];
  return (
    <View
      accessibilityLabel={`Prise : ${label}`}
      style={[styles.badge, {backgroundColor: tint(color), borderColor: color}]}>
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
    borderWidth: 2,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: {width: 10, height: 10, borderRadius: 5, marginRight: 6},
  text: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.texte},
});

export default PriseStatutBadge;
