// ============================================================
// DWAYA – En-tête héroïque bleu nuit avec orbes d'ambiance subtils
// ============================================================
import React from 'react';
import {Pressable, StatusBar, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {IconArrowLeft} from './DwayaIcons';

interface Props {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  onBack?: () => void;
  backLabel?: string;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
  compact?: boolean;
}

const HeroHeader: React.FC<Props> = ({
  title,
  subtitle,
  eyebrow,
  onBack,
  backLabel = 'Retour',
  rightSlot,
  children,
  compact,
}) => {
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, 12) + (compact ? 6 : 10);

  return (
    <View style={[styles.container, {paddingTop: topPad}, compact && styles.compact]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.orbMint} pointerEvents="none" />
      <View style={styles.orbTeal} pointerEvents="none" />

      <View style={styles.row}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            style={styles.backBtn}>
            <IconArrowLeft size={20} color={COLORS.blanc} />
          </Pressable>
        ) : null}

        <View style={styles.titleBlock}>
          {eyebrow ? (
            <View style={styles.eyebrowPill}>
              <View style={styles.eyebrowDot} />
              <Text style={styles.eyebrowText}>{eyebrow}</Text>
            </View>
          ) : null}
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightSlot ? <View style={styles.right}>{rightSlot}</View> : null}
      </View>

      {children ? <View style={styles.bottom}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: SIZES.espace,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  compact: {
    paddingBottom: 14,
  },
  orbMint: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: COLORS.menthe,
    opacity: 0.12,
    top: -65,
    right: -45,
  },
  orbTeal: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: COLORS.turquoise,
    opacity: 0.22,
    bottom: -55,
    left: -30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(67,198,172,0.18)',
    borderRadius: SIZES.rayonPill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 6,
    gap: 6,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.menthe,
  },
  eyebrowText: {
    fontFamily: FONTS.texteBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: COLORS.menthe,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: FONTS.titre,
    fontSize: 22,
    color: COLORS.blanc,
    lineHeight: 28,
  },
  subtitle: {
    fontFamily: FONTS.texte,
    fontSize: SIZES.petit,
    color: COLORS.texteMutedDark,
    marginTop: 2,
    lineHeight: 19,
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  bottom: {
    marginTop: 14,
  },
});

export default HeroHeader;
