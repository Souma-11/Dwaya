// ============================================================
// DWAYA – Badge de statut : couleur + point + libellé texte
// (la couleur n'est jamais le seul porteur de l'information)
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES, STATUT_UI, Statut, tint} from '../../constants/theme';

const StatutBadge: React.FC<{statut: Statut}> = ({statut}) => {
  const {label, color} = STATUT_UI[statut];
  return (
    <View
      accessibilityLabel={`Statut : ${label}`}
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

export default StatutBadge;
