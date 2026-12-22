import React, {useEffect, useState} from 'react';
import {Modal, StyleSheet, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Button from './Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

const KEY = 'dwaya_intro_vue';
const PAGES = [
  ['Trouvez votre médicament', 'Cherchez par nom ou DCI pour voir quelles pharmacies l’ont en stock.'],
  ['Que veut dire « À confirmer » ?', 'Un stock non vérifié depuis plus de 4 h doit être confirmé auprès de la pharmacie avant de vous déplacer.'],
  ['Votre position', 'Elle sert à classer les pharmacies de la plus proche à la plus éloignée.'],
  ['Vos rappels', 'Les notifications vous préviennent à l’heure de chaque prise.'],
];

/** Présentation affichée une seule fois, à la première ouverture. */
const IntroModal: React.FC = () => {
  const [page, setPage] = useState<number | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(vue => (vue ? null : setPage(0)))
      .catch(() => {});
  }, []);

  if (page === null) {
    return null;
  }
  const fermer = () => {
    setPage(null);
    AsyncStorage.setItem(KEY, '1').catch(() => {});
  };
  const derniere = page === PAGES.length - 1;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fermer}>
      <View style={styles.fond}>
        <View style={styles.carte}>
          <Text style={styles.etape} accessibilityLabel={`Étape ${page + 1} sur ${PAGES.length}`}>
            {PAGES.map((_, i) => (i === page ? '●' : '○')).join('  ')}
          </Text>
          <Text style={styles.icone}>{['💊', '🕓', '📍', '🔔'][page]}</Text>
          <Text style={styles.titre}>{PAGES[page][0]}</Text>
          <Text style={styles.texte}>{PAGES[page][1]}</Text>
          <Button title={derniere ? 'Commencer' : 'Suivant'} onPress={derniere ? fermer : () => setPage(page + 1)} />
          {derniere ? null : <Text accessibilityRole="button" onPress={fermer} style={styles.passer}>Passer</Text>}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fond: {flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(15,32,53,0.65)'},
  carte: {backgroundColor: COLORS.blanc, borderRadius: SIZES.rayonLg, padding: 24},
  icone: {fontSize: 48, textAlign: 'center', marginTop: 8},
  etape: {textAlign: 'center',fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texteSecondaire},
  titre: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.texte, marginTop: 8},
  texte: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texte, lineHeight: 24, marginVertical: 16},
  passer: {alignSelf: 'center', padding: 12, color: COLORS.texteSecondaire, fontFamily: FONTS.texteMedium},
});

export default IntroModal;
