// ============================================================
// DWAYA – Splash (affiché pendant la lecture de la session stockée)
// ============================================================
import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import ScreenContainer from '../components/ui/ScreenContainer';
import {COLORS, FONTS} from '../constants/theme';

const SplashScreen: React.FC = () => (
  <ScreenContainer dark>
    <View style={styles.center}>
      <Text style={styles.logo}>Dwaya</Text>
      <Text style={styles.baseline}>Vos médicaments, simplement.</Text>
      <ActivityIndicator color={COLORS.menthe} size="large" style={styles.loader} />
    </View>
  </ScreenContainer>
);

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  logo: {fontFamily: FONTS.titre, fontSize: 44, color: COLORS.blanc},
  baseline: {fontFamily: FONTS.texte, fontSize: 16, color: COLORS.menthe, marginTop: 8},
  loader: {marginTop: 32},
});

export default SplashScreen;
