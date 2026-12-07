import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SearchScreen } from '../SearchScreen';
import { PrescriptionsScreen } from '../PrescriptionsScreen';
import { PlanningPatientScreen } from './PlanningPatientScreen';
import { PartageAidantScreen } from './PartageAidantScreen';
import { useAppDispatch } from '../../hooks/useAppStore';
import { logout } from '../../store/slices/authSlice';
import { COLORS, FONTS } from '../../constants/theme';

type PatientTab = 'RECHERCHE' | 'PLANNING' | 'ORDONNANCES' | 'PARTAGE';

export const EspacePatientScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<PatientTab>('RECHERCHE');

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {activeTab === 'RECHERCHE' ? (
          <SearchScreen />
        ) : activeTab === 'PLANNING' ? (
          <PlanningPatientScreen />
        ) : activeTab === 'ORDONNANCES' ? (
          <PrescriptionsScreen />
        ) : (
          <PartageAidantScreen />
        )}
      </View>

      <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <Pressable
          onPress={() => setActiveTab('RECHERCHE')}
          style={[styles.tabItem, activeTab === 'RECHERCHE' && styles.tabItemActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, activeTab === 'RECHERCHE' && styles.tabTextActive]}>
            Carte
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('PLANNING')}
          style={[styles.tabItem, activeTab === 'PLANNING' && styles.tabItemActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, activeTab === 'PLANNING' && styles.tabTextActive]}>
            Planning
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('ORDONNANCES')}
          style={[styles.tabItem, activeTab === 'ORDONNANCES' && styles.tabItemActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, activeTab === 'ORDONNANCES' && styles.tabTextActive]}>
            Ordonnances
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('PARTAGE')}
          style={[styles.tabItem, activeTab === 'PARTAGE' && styles.tabItemActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, activeTab === 'PARTAGE' && styles.tabTextActive]}>
            Aidant
          </Text>
        </Pressable>

        <Pressable
          onPress={() => dispatch(logout())}
          style={styles.logoutBtn}
          accessibilityRole="button"
          accessibilityLabel="Se déconnecter"
        >
          <Text style={styles.logoutText}>Quitter</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingTop: 8,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  tabItemActive: {
    backgroundColor: '#E6F4F1',
  },
  tabText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 12,
    color: COLORS.texteSecondaire,
  },
  tabTextActive: {
    color: COLORS.turquoiseTexte,
    fontWeight: '700',
  },
  logoutBtn: {
    minHeight: 48,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 12,
    color: COLORS.texte,
  },
});

export default EspacePatientScreen;