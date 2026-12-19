// ============================================================
// DWAYA – État vide harmonisé avec halo et action optionnelle
// ============================================================
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import Button from './Button';

interface Props {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}

const EmptyState: React.FC<Props> = ({icon, title, subtitle, actionLabel, onAction}) => (
  <View style={styles.wrap}>
    <View style={styles.haloOuter}>
      <View style={styles.haloInner}>{icon}</View>
    </View>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.subtitle}>{subtitle}</Text>
    {actionLabel && onAction ? (
      <Button title={actionLabel} onPress={onAction} style={styles.cta} />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  haloOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.turquoiseClair,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  haloInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.blanc,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.titre,
    fontSize: 18,
    color: COLORS.texte,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    color: COLORS.texteSecondaire,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  cta: {
    marginTop: 20,
    minWidth: 220,
  },
});

export default EmptyState;
