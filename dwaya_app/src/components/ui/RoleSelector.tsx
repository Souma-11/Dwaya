// ============================================================
// DWAYA – Choix du rôle à l'inscription (Écran 2)
// ============================================================
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {USE_MOCK_AUTH} from '../../constants';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {Role} from '../../types';
import {IconCheck, IconPill, IconShield, IconUsers} from './DwayaIcons';

interface RoleOption {
  role: Role;
  titre: string;
  detail: string;
}

const ALL_OPTIONS: RoleOption[] = [
  {
    role: 'PATIENT',
    titre: 'Patient',
    detail: 'Rechercher un médicament, suivre mes prises et ordonnances',
  },
  {
    role: 'AIDANT',
    titre: 'Aidant',
    detail: 'Suivre le planning d’un proche en lecture seule',
  },
  {
    role: 'PHARMACIEN',
    titre: 'Pharmacien',
    detail: 'Compte rattaché à une officine (validé côté serveur)',
  },
];

const renderRoleIcon = (role: Role, selected: boolean) => {
  const color = selected ? COLORS.blanc : COLORS.turquoiseTexte;
  if (role === 'AIDANT') {
    return <IconUsers size={20} color={color} />;
  }
  if (role === 'PHARMACIEN') {
    return <IconShield size={20} color={color} />;
  }
  return <IconPill size={20} color={color} />;
};

interface Props {
  value: Role;
  onChange: (role: Role) => void;
}

const RoleSelector: React.FC<Props> = ({value, onChange}) => {
  const options = USE_MOCK_AUTH
    ? ALL_OPTIONS
    : ALL_OPTIONS.filter(o => o.role !== 'PHARMACIEN');

  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      <Text style={styles.label}>Je m’inscris en tant que</Text>
      {options.map(o => {
        const selected = o.role === value;
        return (
          <Pressable
            key={o.role}
            onPress={() => onChange(o.role)}
            accessibilityRole="radio"
            accessibilityState={{selected}}
            style={[styles.option, selected && styles.optionSelected]}>
            <View style={[styles.iconBox, selected && styles.iconBoxSelected]}>
              {renderRoleIcon(o.role, selected)}
            </View>
            <View style={styles.texts}>
              <Text style={styles.titre}>{o.titre}</Text>
              <Text style={styles.detail}>{o.detail}</Text>
            </View>
            <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
              {selected ? <IconCheck size={14} color={COLORS.blanc} /> : null}
            </View>
          </Pressable>
        );
      })}
      {!USE_MOCK_AUTH ? (
        <Text style={styles.pharmNote}>
          Vous êtes pharmacien titulaire ? Votre compte officine est activé par l’équipe Dwaya.
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {marginBottom: 16},
  label: {
    fontFamily: FONTS.texteBold,
    fontSize: SIZES.petit,
    color: COLORS.texte,
    marginBottom: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    borderWidth: 1.5,
    borderColor: COLORS.bordureClaire,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
    padding: 12,
    marginBottom: 10,
  },
  optionSelected: {
    borderColor: COLORS.turquoise,
    backgroundColor: COLORS.turquoiseClair,
    borderWidth: 2,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.blanc,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconBoxSelected: {
    backgroundColor: COLORS.turquoise,
  },
  texts: {flex: 1, paddingRight: 8},
  titre: {fontFamily: FONTS.sousTitre, fontSize: SIZES.base, color: COLORS.texte},
  detail: {
    fontFamily: FONTS.texte,
    fontSize: 13,
    color: COLORS.texteSecondaire,
    marginTop: 2,
    lineHeight: 18,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.bordure,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blanc,
  },
  checkCircleSelected: {
    borderColor: COLORS.turquoise,
    backgroundColor: COLORS.turquoise,
  },
  pharmNote: {
    fontFamily: FONTS.texte,
    fontSize: 13,
    color: COLORS.texteSecondaire,
    lineHeight: 18,
    marginTop: 2,
  },
});

export default RoleSelector;
