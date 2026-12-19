// ============================================================
// DWAYA – Carte Médicament (Écran 8) : mise à jour en UNE touche
// ============================================================
import React, {memo} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {Medicament, MedicamentStatut} from '../../types';
import {COLORS, FONTS, SHADOWS, SIZES, STATUT_UI} from '../../constants/theme';
import {STALE_AFTER_HOURS} from '../../constants';
import StatutBadge from '../ui/StatutBadge';
import {IconClock} from '../ui/DwayaIcons';
import {formatDateTime, formatRelative, isStale} from '../../utils/format';

interface Props {
  medicament: Medicament;
  isUpdating: boolean;
  onStatutChange: (id: string, statut: MedicamentStatut) => void;
  now?: number;
}

const STATUTS: MedicamentStatut[] = ['DISPONIBLE', 'RUPTURE', 'A_CONFIRMER'];

const MedicamentCard: React.FC<Props> = ({medicament, isUpdating, onStatutChange, now}) => {
  const {id, nom, dci, dosage, forme, statut, verifieLe} = medicament;
  const stale = isStale(verifieLe, STALE_AFTER_HOURS, now);
  const accentColor = STATUT_UI[statut].color;

  return (
    <View style={styles.card} testID={`medicament-${id}`}>
      <View style={[styles.accentBar, {backgroundColor: accentColor}]} />
      <View style={styles.body}>
        <View style={styles.header}>
          <View style={styles.info}>
            <Text style={styles.nom}>{nom}</Text>
            <Text style={styles.detail}>
              {[dci, dosage, forme].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <StatutBadge statut={statut} />
        </View>

        <View style={styles.metaRow}>
          <IconClock size={14} color={COLORS.texteSecondaire} />
          <Text style={styles.maj}>
            Vérifié {formatRelative(verifieLe, now)} · {formatDateTime(verifieLe)}
          </Text>
        </View>

        {stale && statut !== 'A_CONFIRMER' ? (
          <View style={styles.staleBox}>
            <Text style={styles.stale}>
              Plus de {STALE_AFTER_HOURS} h : affiché « À confirmer » aux patients. Touchez le statut pour reconfirmer.
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {STATUTS.map(s => {
            const selected = statut === s;
            const {label, color, bg} = STATUT_UI[s];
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
                  selected
                    ? [styles.btnSelected, {backgroundColor: bg, borderColor: color}]
                    : styles.btnIdle,
                  isUpdating && styles.btnDisabled,
                ]}>
                <Text style={[styles.btnText, selected && styles.btnTextSelected]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isUpdating ? (
          <View style={styles.saving} accessibilityLiveRegion="polite">
            <ActivityIndicator size="small" color={COLORS.turquoise} />
            <Text style={styles.savingText}>Enregistrement en cours…</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.blanc,
    borderRadius: SIZES.rayonLg,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    marginHorizontal: 16,
    marginVertical: 7,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  accentBar: {width: 5},
  body: {flex: 1, padding: 14},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8},
  info: {flex: 1},
  nom: {fontFamily: FONTS.sousTitre, fontSize: 17, color: COLORS.texte},
  detail: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire, marginTop: 2},
  metaRow: {flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 4},
  maj: {fontFamily: FONTS.texte, fontSize: 13, color: COLORS.texteSecondaire, flex: 1},
  staleBox: {
    backgroundColor: COLORS.aConfirmerFond,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.aConfirmer,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  stale: {fontFamily: FONTS.texteMedium, fontSize: 13, color: COLORS.warningTexte, lineHeight: 18},
  actions: {flexDirection: 'row', gap: 8, marginTop: 10},
  btn: {
    flex: 1,
    minHeight: SIZES.boutonMin,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  btnIdle: {
    borderWidth: 1.5,
    borderColor: COLORS.bordureClaire,
    backgroundColor: COLORS.surfaceSubtle,
  },
  btnSelected: {
    borderWidth: 2,
  },
  btnDisabled: {opacity: 0.58},
  btnText: {
    fontFamily: FONTS.texteMedium,
    fontSize: 13,
    color: COLORS.texte,
    textAlign: 'center',
  },
  btnTextSelected: {fontFamily: FONTS.texteBold},
  saving: {flexDirection: 'row', alignItems: 'center', marginTop: 8},
  savingText: {fontFamily: FONTS.texte, fontSize: 13, color: COLORS.texteSecondaire, marginLeft: 8},
});

export default memo(MedicamentCard);
