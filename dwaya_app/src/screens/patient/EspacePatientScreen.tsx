// ============================================================
// DWAYA – Espace Patient (4 onglets principaux + barre élevée)
// ============================================================
import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import IntroModal from '../../components/ui/IntroModal';
import {SearchScreen} from '../SearchScreen';
import {PrescriptionsScreen} from '../PrescriptionsScreen';
import {PlanningPatientScreen} from './PlanningPatientScreen';
import {PartageAidantScreen} from './PartageAidantScreen';
import {
  IconClock,
  IconDocument,
  IconMapPin,
  IconUsers,
} from '../../components/ui/DwayaIcons';
import {COLORS, FONTS, SHADOWS, SIZES} from '../../constants/theme';

type PatientTab = 'RECHERCHE' | 'PLANNING' | 'ORDONNANCES' | 'PARTAGE';

interface Props {
  navigation?: {
    navigate?: (screen: string, params?: unknown) => void;
  };
  route?: unknown;
}

const TABS: Array<{key: PatientTab; label: string}> = [
  {key: 'RECHERCHE', label: 'Recherche'},
  {key: 'PLANNING', label: 'Planning'},
  {key: 'ORDONNANCES', label: 'Ordonnances'},
  {key: 'PARTAGE', label: 'Aidant'},
];

const renderTabIcon = (key: PatientTab, active: boolean) => {
  const color = active ? COLORS.turquoiseTexte : COLORS.texteSecondaire;
  if (key === 'PLANNING') {
    return <IconClock size={20} color={color} />;
  }
  if (key === 'ORDONNANCES') {
    return <IconDocument size={20} color={color} />;
  }
  if (key === 'PARTAGE') {
    return <IconUsers size={20} color={color} />;
  }
  return <IconMapPin size={20} color={color} />;
};

export const EspacePatientScreen: React.FC<Props> = ({navigation}) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<PatientTab>('RECHERCHE');

  return (
    <View style={styles.container}>
      <IntroModal />
      <View style={styles.content}>
        {/* La recherche reste montée : requête, filtres et carte sont conservés */}
        <View style={[styles.content, activeTab !== 'RECHERCHE' && styles.hidden]}>
          <SearchScreen onOpenProfile={() => navigation?.navigate?.('ProfilPatient')} />
        </View>
        {activeTab === 'RECHERCHE' ? null : activeTab === 'PLANNING' ? (
          <PlanningPatientScreen />
        ) : activeTab === 'ORDONNANCES' ? (
          <PrescriptionsScreen />
        ) : (
          <PartageAidantScreen />
        )}
      </View>

      <View style={[styles.tabBar, {paddingBottom: Math.max(insets.bottom, 10)}]}>
        {TABS.map(tab => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[styles.tabItem, active && styles.tabItemActive]}
              accessibilityRole="tab"
              accessibilityState={{selected: active}}
              accessibilityLabel={tab.label}>
              <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                {renderTabIcon(tab.key, active)}
              </View>
              <Text
                style={[styles.tabText, active && styles.tabTextActive]}
                numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.fond,
  },
  content: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanc,
    borderTopWidth: 1,
    borderTopColor: COLORS.bordureClaire,
    paddingHorizontal: 10,
    paddingTop: 8,
    gap: 6,
    ...SHADOWS.floatingBar,
  },
  tabItem: {
    flex: 1,
    minHeight: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  tabItemActive: {
    backgroundColor: COLORS.turquoiseClair,
  },
  iconWrap: {
    marginBottom: 2,
  },
  iconWrapActive: {
    transform: [{scale: 1.05}],
  },
  tabText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 12,
    color: COLORS.texteSecondaire,
  },
  tabTextActive: {
    fontFamily: FONTS.texteBold,
    color: COLORS.turquoiseTexte,
  },
});

export default EspacePatientScreen;
