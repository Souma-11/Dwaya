import React, {useEffect, useState} from 'react';
import {AlertButton, Modal, StyleSheet, Text, View} from 'react-native';
import Button from './Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

type Demande = {titre: string; message: string; boutons: AlertButton[]};
let ouvrir: (d: Demande) => void = () => {};

/** Même signature qu'Alert.alert, avec l'apparence de Dwaya. */
export const confirmer = (titre: string, message: string, boutons: AlertButton[]) =>
  ouvrir({titre, message, boutons});

export const ConfirmHost: React.FC = () => {
  const [d, setD] = useState<Demande | null>(null);
  useEffect(() => {
    ouvrir = setD;
    return () => {
      ouvrir = () => {};
    };
  }, []);
  if (!d) {
    return null;
  }
  const action = d.boutons.find(b => b.style !== 'cancel');
  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => setD(null)}>
      <View style={s.fond}>
        <View style={s.feuille}>
          <Text style={s.titre}>⚠ {d.titre}</Text>
          <Text style={s.message}>{d.message}</Text>
          <Button title={action?.text ?? 'Confirmer'} variant="outlineDanger" onPress={() => { setD(null); action?.onPress?.(); }} />
          <Button title="Annuler" variant="secondary" onPress={() => setD(null)} style={s.annuler} />
        </View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  fond: {flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,32,53,0.55)'},
  feuille: {backgroundColor: COLORS.blanc, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32},
  titre: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.texte},
  message: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texte, lineHeight: 23, marginVertical: 16},
  annuler: {marginTop: 10},
});
