// ============================================================
// DWAYA – Conteneur d'écran (zones sûres + fond de la charte)
// ============================================================
import React from 'react';
import {StatusBar, StyleSheet, ViewStyle} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {COLORS} from '../../constants/theme';

interface Props {
  children: React.ReactNode;
  dark?: boolean; // fond bleu nuit (Splash)
  style?: ViewStyle;
}

const ScreenContainer: React.FC<Props> = ({children, dark, style}) => (
  <SafeAreaView style={[styles.container, dark && styles.dark, style]}>
    <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
    {children}
  </SafeAreaView>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: COLORS.fond},
  dark: {backgroundColor: COLORS.bleuNuit},
});

export default ScreenContainer;
