// ============================================================
// DWAYA – Badge de statut : couleur + point + libellé texte
// (la couleur n'est jamais le seul porteur de l'information)
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES, STATUT_UI, Statut} from '../../constants/theme';

const StatutBadge: React.FC<{statut: Statut}> = ({statut}) => {
  const {label, color, bg} = STATUT_UI[statut];
  return (
    <View
      accessibilityLabel={`Statut : ${label}`}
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

export default StatutBadge;
