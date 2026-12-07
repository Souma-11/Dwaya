// ============================================================
// DWAYA – Carte Médicament (Écran 8) : mise à jour du statut en UNE touche
// Boutons ≥ 48 px, texte ≥ 14 px, couleur toujours doublée d'un libellé
// ============================================================
import React, {memo} from 'react';
import {View, Text, Pressable, ActivityIndicator, StyleSheet} from 'react-native';
import {Medicament, MedicamentStatut} from '../../types';
import {COLORS, FONTS, SIZES, STATUT_UI, tint} from '../../constants/theme';
import {STALE_AFTER_HOURS} from '../../constants';
import StatutBadge from '../ui/StatutBadge';
import {formatDateTime, formatRelative, isStale} from '../../utils/format';

interface Props {
  medicament: Medicament;
  isUpdating: boolean;
  onStatutChange: (id: string, statut: MedicamentStatut) => void;
  /** Injectable pour les tests ; par défaut l'heure courante. */
  now?: number;
}

const STATUTS: MedicamentStatut[] = ['DISPONIBLE', 'RUPTURE', 'A_CONFIRMER'];

const MedicamentCard: React.FC<Props> = ({medicament, isUpdating, onStatutChange, now}) => {
  const {id, nom, dci, dosage, forme, statut, verifieLe} = medicament;
  const stale = isStale(verifieLe, STALE_AFTER_HOURS, now);

  return (
    <View style={styles.card} testID={`medicament-${id}`}>
      <View style={styles.header}>
        <View style={styles.info}>
          <Text style={styles.nom}>{nom}</Text>
          <Text style={styles.detail}>{dci} · {dosage} · {forme}</Text>
        </View>
        <StatutBadge statut={statut} />
      </View>

      <Text style={styles.maj}>
        Vérifié {formatRelative(verifieLe, now)} · {formatDateTime(verifieLe)}
      </Text>
      {stale && statut !== 'A_CONFIRMER' ? (
        <Text style={styles.stale}>
          Plus de {STALE_AFTER_HOURS} h : les patients voient « À confirmer ». Touchez le statut pour le reconfirmer.
        </Text>
      ) : null}

      <View style={styles.actions}>
        {STATUTS.map(s => {
          const selected = statut === s;
          const {label, color} = STATUT_UI[s];
          // Statut courant : touchable seulement s'il est périmé (reconfirmation = nouvelle date de vérification)
          const canPress = !isUpdating && (!selected || (stale && s !== 'A_CONFIRMER'));
          return (
            <Pressable
              key={s}
              onPress={() => canPress && onStatutChange(id, s)}
              disabled={!canPress}
              accessibilityRole="button"
              accessibilityState={{selected, disabled: !canPress, busy: isUpdating}}
              accessibilityLabel={`${nom} : ${label}`}
              style={[
                styles.btn,
                {borderColor: selected ? color : COLORS.bordure},
                selected && [styles.btnSelected, {backgroundColor: tint(color)}],
                isUpdating && styles.btnDisabled,
              ]}>
              <Text style={[styles.btnText, selected && styles.btnTextSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {isUpdating ? (
        <View style={styles.saving} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={COLORS.turquoise} />
          <Text style={styles.savingText}>Enregistrement…</Text>
        </View>
      ) : null}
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
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  info: {flex: 1, paddingRight: 8},
  nom: {fontFamily: FONTS.sousTitre, fontSize: 18, color: COLORS.texte},
  detail: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
  maj: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 8, marginBottom: 4},
  stale: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texte, backgroundColor: '#E8A23A26', borderRadius: 8, padding: 8, marginBottom: 4},
  actions: {flexDirection: 'row', gap: 8, marginTop: 8},
  btn: {
    flex: 1,
    minHeight: SIZES.boutonMin,
    borderWidth: 1.5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blanc,
    paddingHorizontal: 4,
  },
  btnSelected: {borderWidth: 2},
  btnDisabled: {opacity: 0.6},
  btnText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.texte, textAlign: 'center'},
  btnTextSelected: {fontFamily: FONTS.texteBold},
  saving: {flexDirection: 'row', alignItems: 'center', marginTop: 8},
  savingText: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginLeft: 8},
});

export default memo(MedicamentCard);
