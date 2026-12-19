// ============================================================
// DWAYA – Carte d'une prise du planning partagé (Écran 9 – F7)
// Lecture seule stricte
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Prise} from '../../types';
import PriseStatutBadge from '../ui/PriseStatutBadge';
import {COLORS, FONTS, PRISE_STATUT_UI, SHADOWS, SIZES} from '../../constants/theme';
import {formatTime} from '../../utils/format';

const PriseCard: React.FC<{prise: Prise}> = ({prise}) => {
  const accent = PRISE_STATUT_UI[prise.statut].color;
  return (
    <View
      style={styles.card}
      accessibilityLabel={`${prise.medicamentNom} à ${formatTime(prise.heurePrevue)}`}>
      <View style={[styles.stripe, {backgroundColor: accent}]} />
      <View style={styles.inner}>
        <View style={styles.timePill}>
          <Text style={styles.heure}>{formatTime(prise.heurePrevue)}</Text>
        </View>
        <View style={styles.texts}>
          <Text style={styles.nom}>{prise.medicamentNom}</Text>
          {prise.dosage ? <Text style={styles.dosage}>{prise.dosage}</Text> : null}
        </View>
        <PriseStatutBadge statut={prise.statut} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    borderRadius: SIZES.rayonLg,
    marginBottom: 10,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  stripe: {width: 5},
  inner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  timePill: {
    backgroundColor: COLORS.turquoiseClair,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 64,
    alignItems: 'center',
  },
  heure: {
    fontFamily: FONTS.titre,
    fontSize: 15,
    color: COLORS.turquoiseTexte,
  },
  texts: {flex: 1, paddingRight: 4},
  nom: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.texte},
  dosage: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
});

export default PriseCard;
