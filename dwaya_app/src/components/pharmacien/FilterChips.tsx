// ============================================================
// DWAYA – Filtres de statut avec compteurs (Écran 8)
// ============================================================
import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text} from 'react-native';
import {COLORS, FONTS, SIZES, STATUT_UI} from '../../constants/theme';
import {StatutFilter} from '../../store/slices/medicamentSlice';

const OPTIONS: {key: StatutFilter; label: string}[] = [
  {key: 'TOUS', label: 'Tous'},
  {key: 'DISPONIBLE', label: STATUT_UI.DISPONIBLE.label},
  {key: 'RUPTURE', label: STATUT_UI.RUPTURE.label},
  {key: 'A_CONFIRMER', label: STATUT_UI.A_CONFIRMER.label},
];

interface Props {
  value: StatutFilter;
  onChange: (f: StatutFilter) => void;
  counts: Record<StatutFilter, number>;
}

const FilterChips: React.FC<Props> = ({value, onChange, counts}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={styles.row}>
    {OPTIONS.map(o => {
      const selected = o.key === value;
      return (
        <Pressable
          key={o.key}
          onPress={() => onChange(o.key)}
          accessibilityRole="button"
          accessibilityState={{selected}}
          accessibilityLabel={`Filtre ${o.label}, ${counts[o.key]} médicament(s)`}
          style={[styles.chip, selected && styles.chipSelected]}>
          <Text style={[styles.text, selected && styles.textSelected]}>
            {o.label} ({counts[o.key]})
          </Text>
        </Pressable>
      );
    })}
  </ScrollView>
);

const styles = StyleSheet.create({
  row: {paddingHorizontal: 16, paddingVertical: 10, gap: 8},
  chip: {
    minHeight: SIZES.boutonMin,
    paddingHorizontal: 16,
    borderRadius: SIZES.rayonPill,
    borderWidth: 1.5,
    borderColor: COLORS.bordureClaire,
    backgroundColor: COLORS.blanc,
    justifyContent: 'center',
  },
  chipSelected: {backgroundColor: COLORS.bleuNuit, borderColor: COLORS.bleuNuit},
  text: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texte},
  textSelected: {color: COLORS.blanc, fontFamily: FONTS.texteBold},
});

export default FilterChips;
