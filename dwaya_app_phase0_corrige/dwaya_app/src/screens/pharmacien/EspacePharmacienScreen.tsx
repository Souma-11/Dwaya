// ============================================================
// DWAYA – Écran 8 : Espace Pharmacien (F6)
// NB : écran livré en Phase 1 ; ici seulement adapté à la charte et à l'auth par rôle.
// ============================================================
import React, {useEffect, useCallback} from 'react';
import {View, Text, FlatList, StyleSheet, RefreshControl, Alert} from 'react-native';
import {useAppDispatch, useAppSelector} from '../../hooks/useAppStore';
import {fetchMedicaments, updateStatutMedicament} from '../../store/slices/medicamentSlice';
import {logout} from '../../store/slices/authSlice';
import {Medicament, MedicamentStatut} from '../../types';
import MedicamentCard from '../../components/pharmacien/MedicamentCard';
import ScreenContainer from '../../components/ui/ScreenContainer';
import Button from '../../components/ui/Button';
import {COLORS, FONTS, SIZES} from '../../constants/theme';
import {formatTime} from '../../utils/format';

const EspacePharmacienScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const {medicaments, isLoading, isUpdating, error, lastSync} = useAppSelector(state => state.medicaments);
  const pharmacieId = user?.pharmacieId;

  const load = useCallback(() => {
    if (pharmacieId) {
      dispatch(fetchMedicaments(pharmacieId));
    }
  }, [dispatch, pharmacieId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatutChange = useCallback(
    (medicamentId: string, statut: MedicamentStatut) => {
      if (pharmacieId) {
        dispatch(updateStatutMedicament({pharmacieId, medicamentId, statut}));
      }
    },
    [dispatch, pharmacieId],
  );

  const handleLogout = useCallback(() => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      {text: 'Annuler', style: 'cancel'},
      {text: 'Déconnexion', style: 'destructive', onPress: () => dispatch(logout())},
    ]);
  }, [dispatch]);

  const renderItem = useCallback(
    ({item}: {item: Medicament}) => (
      <MedicamentCard medicament={item} isUpdating={!!isUpdating[item.id]} onStatutChange={handleStatutChange} />
    ),
    [isUpdating, handleStatutChange],
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Espace Pharmacien</Text>
          <Text style={styles.headerSub}>{user?.prenom} {user?.nom}</Text>
        </View>
        <Button title="Déconnexion" variant="outlineLight" onPress={handleLogout} />
      </View>

      <View style={styles.syncBar}>
        <Text style={styles.syncText}>Dernière synchronisation : {formatTime(lastSync)}</Text>
        <Text style={styles.syncCount}>{medicaments.length} médicament{medicaments.length !== 1 ? 's' : ''}</Text>
      </View>

      {!pharmacieId ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>
            Votre compte n'est rattaché à aucune pharmacie. Le rattachement est validé côté serveur par l'équipe Dwaya.
          </Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={medicaments}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} colors={[COLORS.turquoise]} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          !isLoading && pharmacieId ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Aucun médicament trouvé.</Text>
            </View>
          ) : undefined
        }
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.bleuNuit,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerText: {flex: 1, paddingRight: 12},
  headerTitle: {fontFamily: FONTS.titre, fontSize: SIZES.h2, color: COLORS.blanc},
  headerSub: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.menthe, marginTop: 2},
  syncBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.blanc,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bordure,
  },
  syncText: {fontFamily: FONTS.texte, fontSize: SIZES.petit, color: COLORS.texteSecondaire},
  syncCount: {fontFamily: FONTS.texteBold, fontSize: SIZES.petit, color: COLORS.texte},
  errorBanner: {backgroundColor: COLORS.erreurFond, padding: 12, marginHorizontal: 16, marginTop: 8, borderRadius: SIZES.rayon},
  errorText: {fontFamily: FONTS.texteMedium, fontSize: SIZES.petit, color: COLORS.erreur},
  list: {paddingVertical: 8, paddingBottom: 24},
  empty: {alignItems: 'center', marginTop: 60},
  emptyText: {fontFamily: FONTS.texte, fontSize: SIZES.base, color: COLORS.texteSecondaire},
});

export default EspacePharmacienScreen;
