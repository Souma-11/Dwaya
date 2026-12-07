// ============================================================
// DWAYA – Carte d'une prise du planning partagé (Écran 9 – F7)
// Lecture seule : aucune action de modification n'est proposée à
// l'aidant (règle SEC-03 du plan, garantie côté serveur).
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Prise} from '../../types';
import PriseStatutBadge from '../ui/PriseStatutBadge';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {formatTime} from '../../utils/format';

const PriseCard: React.FC<{prise: Prise}> = ({prise}) => (
  <View style={styles.card} accessibilityLabel={`${prise.medicamentNom} à ${formatTime(prise.heurePrevue)}`}>
    <Text style={styles.heure}>{formatTime(prise.heurePrevue)}</Text>
    <View style={styles.texts}>
      <Text style={styles.nom}>{prise.medicamentNom}</Text>
      {prise.dosage ? <Text style={styles.dosage}>{prise.dosage}</Text> : null}
    </View>
    <PriseStatutBadge statut={prise.statut} />
  </View>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    padding: 12,
    marginBottom: 8,
  },
  heure: {
    fontFamily: FONTS.texteBold,
    fontSize: SIZES.base,
    color: COLORS.turquoiseTexte,
    minWidth: 56,
  },
  texts: {flex: 1, paddingRight: 8},
  nom: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.texte},
  dosage: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
});

export default PriseCard;
