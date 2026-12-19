// ============================================================
// DWAYA – Splash moderne avec halo menthe/turquoise
// ============================================================
import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import ScreenContainer from '../components/ui/ScreenContainer';
import {DwayaLogoMark} from '../components/ui/DwayaIcons';
import {COLORS, FONTS, SIZES} from '../constants/theme';

const SplashScreen: React.FC = () => (
  <ScreenContainer dark>
    <View style={styles.container}>
      <View style={styles.orbTop} pointerEvents="none" />
      <View style={styles.orbBottom} pointerEvents="none" />

      <View style={styles.center}>
        <View style={styles.logoHalo}>
          <DwayaLogoMark size={78} />
        </View>
        <Text style={styles.logo}>Dwaya</Text>
        <Text style={styles.baseline}>Vos médicaments, simplement.</Text>
        <ActivityIndicator color={COLORS.menthe} size="large" style={styles.loader} />
      </View>

      <View style={styles.footer}>
        <View style={styles.pill}>
          <View style={styles.pillDot} />
          <Text style={styles.pillText}>Santé locale · Tunisie</Text>
        </View>
      </View>
    </View>
  </ScreenContainer>
);

const styles = StyleSheet.create({
  container: {flex: 1, overflow: 'hidden', position: 'relative'},
  orbTop: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: COLORS.menthe,
    opacity: 0.12,
    top: -100,
    right: -80,
  },
  orbBottom: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: COLORS.turquoise,
    opacity: 0.24,
    bottom: -90,
    left: -70,
  },
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24},
  logoHalo: {
    padding: 12,
    borderRadius: 34,
    backgroundColor: 'rgba(67,198,172,0.14)',
    marginBottom: 18,
  },
  logo: {fontFamily: FONTS.titre, fontSize: 44, color: COLORS.blanc, letterSpacing: -0.5},
  baseline: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.menthe, marginTop: 6},
  loader: {marginTop: 34},
  footer: {alignItems: 'center', paddingBottom: 32},
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: SIZES.rayonPill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
  pillDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.menthe},
  pillText: {fontFamily: FONTS.texteMedium, fontSize: 13, color: COLORS.texteMutedDark},
});

export default SplashScreen;
