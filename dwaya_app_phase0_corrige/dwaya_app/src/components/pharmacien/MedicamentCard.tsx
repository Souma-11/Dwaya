// ============================================================
// DWAYA – Composant : Carte Médicament (one-touch statut)
// Boutons ≥ 48 px, texte ≥ 14 px, couleur toujours doublée d'un libellé
// ============================================================
import React, {memo} from 'react';
import {View, Text, Pressable, ActivityIndicator, StyleSheet} from 'react-native';
import {Medicament, MedicamentStatut} from '../../types';
import {COLORS, FONTS, SIZES, STATUT_UI, tint} from '../../constants/theme';
import StatutBadge from '../ui/StatutBadge';
import {formatDateTime} from '../../utils/format';

interface Props {
  medicament: Medicament;
  isUpdating: boolean;
  onStatutChange: (id: string, statut: MedicamentStatut) => void;
}

const STATUTS: MedicamentStatut[] = ['DISPONIBLE', 'RUPTURE', 'A_CONFIRMER'];

const MedicamentCard: React.FC<Props> = ({medicament, isUpdating, onStatutChange}) => {
  const {id, nom, dci, dosage, forme, statut, derniereMiseAJour} = medicament;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.info}>
          <Text style={styles.nom}>{nom}</Text>
          <Text style={styles.detail}>{dci} · {dosage} · {forme}</Text>
          <Text style={styles.maj}>Dernière mise à jour : {formatDateTime(derniereMiseAJour)}</Text>
        </View>
        <StatutBadge statut={statut} />
      </View>

      <View style={styles.actions}>
        {isUpdating ? (
          <ActivityIndicator color={COLORS.turquoise} style={styles.loader} />
        ) : (
          STATUTS.map(s => {
            const selected = statut === s;
            const {label, color} = STATUT_UI[s];
            return (
              <Pressable
                key={s}
                onPress={() => !selected && onStatutChange(id, s)}
                disabled={selected}
                accessibilityRole="button"
                accessibilityState={{selected}}
                accessibilityLabel={`Marquer ${nom} comme ${label}`}
                style={[
                  styles.btn,
                  {borderColor: selected ? color : COLORS.bordure},
                  selected && {backgroundColor: tint(color), borderWidth: 2},
                ]}>
                <Text style={[styles.btnText, selected && styles.btnTextSelected]}>{label}</Text>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayon,
    borderWidth: 1,
    borderColor: COLORS.bordure,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12},
  info: {flex: 1, paddingRight: 8},
  nom: {fontFamily: FONTS.sousTitre, fontSize: 18, color: COLORS.texte},
  detail: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
  maj: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 4},
  actions: {flexDirection: 'row', gap: 8},
  btn: {
    flex: 1,
    minHeight: SIZES.boutonMin,
    borderWidth: 1.5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blanc,
  },
  btnText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texte, textAlign: 'center'},
  btnTextSelected: {fontFamily: FONTS.texteBold},
  loader: {flex: 1, minHeight: SIZES.boutonMin},
});

export default memo(MedicamentCard);
