// ============================================================
// DWAYA – Choix du rôle à l'inscription (Écran 2)
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {Role} from '../../types';

const OPTIONS: {role: Role; titre: string; detail: string}[] = [
  {role: 'PATIENT', titre: 'Patient', detail: 'Chercher un médicament, planifier mes prises'},
  {role: 'AIDANT', titre: 'Aidant', detail: 'Suivre le planning d\'un proche en lecture seule'},
  {role: 'PHARMACIEN', titre: 'Pharmacien', detail: 'Le rattachement à votre officine est validé par l\'équipe Dwaya'},
];

interface Props {
  value: Role;
  onChange: (role: Role) => void;
}

const RoleSelector: React.FC<Props> = ({value, onChange}) => (
  <View style={styles.wrap} accessibilityRole="radiogroup">
    <Text style={styles.label}>Je suis</Text>
    {OPTIONS.map(o => {
      const selected = o.role === value;
      return (
        <Pressable
          key={o.role}
          onPress={() => onChange(o.role)}
          accessibilityRole="radio"
          accessibilityState={{selected}}
          style={[styles.option, selected && styles.optionSelected]}>
          <View style={[styles.radio, selected && styles.radioSelected]}>
            {selected ? <View style={styles.radioDot} /> : null}
          </View>
          <View style={styles.texts}>
            <Text style={styles.titre}>{o.titre}</Text>
            <Text style={styles.detail}>{o.detail}</Text>
          </View>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  wrap: {marginBottom: 14},
  label: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texte, marginBottom: 6},
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: COLORS.bordure,
    borderRadius: SIZES.rayon,
    backgroundColor: COLORS.blanc,
    padding: 12,
    marginBottom: 8,
  },
  optionSelected: {borderColor: COLORS.turquoise, borderWidth: 2},
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioSelected: {borderColor: COLORS.turquoise},
  radioDot: {width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.turquoise},
  texts: {flex: 1},
  titre: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.texte},
  detail: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
});

export default RoleSelector;
