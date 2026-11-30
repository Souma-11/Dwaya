// ============================================================
// DWAYA – Écran provisoire des rôles dont les écrans sont réalisés par d'autres membres
// (Patient : Écrans 3 à 6 · Aidant : Écran 9 en Phase 2). Permet de valider le routage par rôle.
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Button from '../../components/ui/Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {logout} from '../../store/slices/authSlice';

interface Props {
  titre: string;
  detail: string;
}

const EspaceEnConstructionScreen: React.FC<Props> = ({titre, detail}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  return (
    <ScreenContainer>
      <View style={styles.center}>
        <Text style={styles.titre}>{titre}</Text>
        <Text style={styles.salut}>Bonjour {user?.prenom} {user?.nom}</Text>
        <Text style={styles.role}>Rôle : {user?.role}</Text>
        <Text style={styles.detail}>{detail}</Text>
        <Button title="Se déconnecter" variant="secondary" onPress={() => dispatch(logout())} style={styles.btn} />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center', padding: 24},
  titre: {fontFamily: FONTS.titre, fontSize: SIZES.h1, color: COLORS.texte},
  salut: {fontFamily: FONTS.sousTitre, fontSize: SIZES.h2, color: COLORS.turquoiseTexte, marginTop: 16},
  role: {fontFamily: FONTS.texteMedium, fontSize: SIZES.base, color: COLORS.texteSecondaire, marginTop: 4},
  detail: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texte, marginTop: 16, lineHeight: 24},
  btn: {marginTop: 32},
});

export default EspaceEnConstructionScreen;
