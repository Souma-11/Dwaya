import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import { createPrescription, getPrescriptions } from '../services/dwayaApi';
import { DWAYA_COLORS } from '../types/pharmacy';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const BASE_PICKER_OPTIONS = {
  mediaType: 'photo' as const,
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 0.7 as const,
  selectionLimit: 1,
  saveToPhotos: false,
};

const GALLERY_PICKER_OPTIONS = {
  ...BASE_PICKER_OPTIONS,
  ...(Platform.OS === 'android'
    ? { restrictMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] }
    : {}),
};

interface SelectedFile {
  fileUri: string;
  fileName: string;
  mimeType: string;
  tailleOctets: number;
}

interface OrdonnanceListItem {
  id: string;
  titre: string;
  medecin: string | null;
  dateOrdonnance: string;
  notes: string | null;
  mimeType: string;
  tailleOctets: number;
  creeLe: string;
}

function validateImageFile(
  mimeType: string,
  tailleOctets: number,
): { valid: boolean; error?: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      valid: false,
      error: 'Format non supporté (JPEG, PNG ou WebP uniquement).',
    };
  }
  if (!Number.isFinite(tailleOctets) || tailleOctets <= 0) {
    return {
      valid: false,
      error: 'Taille de fichier introuvable ou vide.',
    };
  }
  if (tailleOctets > MAX_FILE_BYTES) {
    return {
      valid: false,
      error: 'Fichier trop volumineux (maximum 2 Mo).',
    };
  }
  return { valid: true };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function isValidIsoDate(value: string): boolean {
  return DATE_REGEX.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export const PrescriptionsScreen: React.FC = () => {
  const [items, setItems] = useState<OrdonnanceListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isAddModalVisible, setIsAddModalVisible] = useState<boolean>(false);
  const [titre, setTitre] = useState<string>('');
  const [medecin, setMedecin] = useState<string>('');
  const [dateOrdonnance, setDateOrdonnance] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadList = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const data = await getPrescriptions();
      setItems(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de charger vos ordonnances.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openAddModal = () => {
    setTitre('');
    setMedecin('');
    setDateOrdonnance(new Date().toISOString().slice(0, 10));
    setNotes('');
    setSelectedFile(null);
    setFormError(null);
    setIsAddModalVisible(true);
  };

  const closeAddModal = () => {
    if (submitting || isPicking) {
      return;
    }
    setIsAddModalVisible(false);
  };

  const handlePickerResponse = (response: ImagePickerResponse) => {
    if (response.didCancel) {
      return;
    }

    if (response.errorCode) {
      if (response.errorCode === 'permission') {
        setFormError(
          'Autorisation refusée. Activez la permission dans les paramètres du téléphone.',
        );
      } else if (response.errorCode === 'camera_unavailable') {
        setFormError('Caméra indisponible sur cet appareil.');
      } else {
        setFormError(
          response.errorMessage ?? 'Erreur lors de la sélection de la photo.',
        );
      }
      return;
    }

    const asset: Asset | undefined = response.assets?.[0];
    if (!asset?.uri) {
      setFormError('Aucune image valide retournée.');
      return;
    }

    const mimeType = (asset.type ?? 'image/jpeg').toLowerCase();
    const tailleOctets = asset.fileSize ?? 0;
    const fileName = asset.fileName ?? `ordonnance_${Date.now()}.jpg`;

    const check = validateImageFile(mimeType, tailleOctets);
    if (!check.valid) {
      setSelectedFile(null);
      setFormError(check.error ?? 'Fichier non conforme (JPEG/PNG/WebP, 2 Mo max).');
      return;
    }

    setFormError(null);
    setSelectedFile({
      fileUri: asset.uri,
      fileName,
      mimeType,
      tailleOctets,
    });
  };

  const handleCapturePhoto = async () => {
    if (isPicking || submitting) {
      return;
    }
    setFormError(null);
    setIsPicking(true);
    try {
      const response = await launchCamera(BASE_PICKER_OPTIONS);
      handlePickerResponse(response);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Impossible d’ouvrir la caméra.',
      );
    } finally {
      setIsPicking(false);
    }
  };

  const handlePickFromGallery = async () => {
    if (isPicking || submitting) {
      return;
    }
    setFormError(null);
    setIsPicking(true);
    try {
      const response = await launchImageLibrary(GALLERY_PICKER_OPTIONS);
      handlePickerResponse(response);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Impossible d’ouvrir la galerie.',
      );
    } finally {
      setIsPicking(false);
    }
  };

  const handleCreate = async () => {
    setFormError(null);

    const titreClean = titre.trim();
    if (titreClean.length < 2) {
      setFormError('Saisissez un titre d’ordonnance (minimum 2 caractères).');
      return;
    }

    const dateClean = dateOrdonnance.trim();
    if (!isValidIsoDate(dateClean)) {
      setFormError('Date invalide (format attendu : AAAA-MM-JJ).');
      return;
    }

    if (!selectedFile) {
      setFormError('Prenez une photo ou choisissez une image dans la galerie.');
      return;
    }

    const fileCheck = validateImageFile(
      selectedFile.mimeType,
      selectedFile.tailleOctets,
    );
    if (!fileCheck.valid) {
      setFormError(fileCheck.error ?? 'Fichier non conforme.');
      return;
    }

    setSubmitting(true);
    try {
      await createPrescription({
        titre: titreClean,
        medecin: medecin.trim() || undefined,
        dateOrdonnance: dateClean,
        notes: notes.trim() || undefined,
        fileUri: selectedFile.fileUri,
        fileName: selectedFile.fileName,
        mimeType: selectedFile.mimeType,
        tailleOctets: selectedFile.tailleOctets,
      });
      setIsAddModalVisible(false);
      await loadList();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’enregistrement de l’ordonnance.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderItem = ({ item }: { item: OrdonnanceListItem }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.titre}
        </Text>
        <Text style={styles.cardDate}>{item.dateOrdonnance}</Text>
      </View>

      <Text style={styles.cardMeta}>
        {item.medecin ? item.medecin : 'Médecin non précisé'}
      </Text>
      {item.notes ? <Text style={styles.cardNotes}>{item.notes}</Text> : null}

      <View style={styles.cardFooter}>
        <Text style={styles.fileBadge}>
          {item.mimeType.replace('image/', '').toUpperCase()} •{' '}
          {formatBytes(item.tailleOctets)}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View style={styles.headerTextBlock}>
          <Text style={styles.headerTitle}>Mes ordonnances</Text>
          <Text style={styles.headerSubtitle}>
            Stockage privé sécurisé (JPEG, PNG, WebP — 2 Mo max)
          </Text>
        </View>
        <TouchableOpacity
          onPress={openAddModal}
          accessibilityRole="button"
          accessibilityLabel="Ajouter une ordonnance"
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>+ Ajouter</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={DWAYA_COLORS.teal} />
          <Text style={styles.stateSubtitle}>Chargement des ordonnances...</Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.centerState}>
          <Text style={styles.stateTitle}>Erreur de chargement</Text>
          <Text style={styles.stateSubtitle}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => loadList()} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadList(true)}
              colors={[DWAYA_COLORS.teal]}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Text style={styles.stateTitle}>Aucune ordonnance enregistrée</Text>
              <Text style={styles.stateSubtitle}>
                Appuyez sur « + Ajouter » pour prendre une photo ou choisir une image.
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={isAddModalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeAddModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>Nouvelle ordonnance</Text>

              <Text style={styles.label}>Titre *</Text>
              <TextInput
                value={titre}
                onChangeText={setTitre}
                placeholder="Ex. Traitement grippe"
                placeholderTextColor={DWAYA_COLORS.textMuted}
                style={styles.input}
                editable={!submitting}
              />

              <Text style={styles.label}>Médecin</Text>
              <TextInput
                value={medecin}
                onChangeText={setMedecin}
                placeholder="Ex. Dr. Ben Ali"
                placeholderTextColor={DWAYA_COLORS.textMuted}
                style={styles.input}
                editable={!submitting}
              />

              <Text style={styles.label}>Date (AAAA-MM-JJ) *</Text>
              <TextInput
                value={dateOrdonnance}
                onChangeText={setDateOrdonnance}
                placeholder="2026-12-17"
                placeholderTextColor={DWAYA_COLORS.textMuted}
                style={styles.input}
                autoCapitalize="none"
                editable={!submitting}
              />

              <Text style={styles.label}>Notes</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Informations complémentaires..."
                placeholderTextColor={DWAYA_COLORS.textMuted}
                style={[styles.input, styles.notesInput]}
                multiline
                editable={!submitting}
              />

              <Text style={styles.label}>Photo de l’ordonnance *</Text>
              <View style={styles.pickerRow}>
                <TouchableOpacity
                  onPress={handleCapturePhoto}
                  disabled={isPicking || submitting}
                  style={[
                    styles.pickerBtn,
                    (isPicking || submitting) && styles.disabledBtn,
                  ]}
                >
                  <Text style={styles.pickerBtnText}>Prendre une photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handlePickFromGallery}
                  disabled={isPicking || submitting}
                  style={[
                    styles.pickerBtn,
                    (isPicking || submitting) && styles.disabledBtn,
                  ]}
                >
                  <Text style={styles.pickerBtnText}>Galerie</Text>
                </TouchableOpacity>
              </View>

              {selectedFile ? (
                <View style={styles.previewBox}>
                  <Image
                    source={{ uri: selectedFile.fileUri }}
                    resizeMode="contain"
                    style={styles.previewImage}
                  />
                  <Text style={styles.previewMeta} numberOfLines={1}>
                    {selectedFile.fileName} • {formatBytes(selectedFile.tailleOctets)}
                  </Text>
                </View>
              ) : null}

              {formError ? (
                <Text style={styles.formError}>{formError}</Text>
              ) : null}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  onPress={closeAddModal}
                  disabled={submitting || isPicking}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleCreate}
                  disabled={submitting || isPicking}
                  style={[
                    styles.saveBtn,
                    (submitting || isPicking) && styles.disabledBtn,
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color={DWAYA_COLORS.white} />
                  ) : (
                    <Text style={styles.saveBtnText}>Enregistrer</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.navy,
  },
  header: {
    backgroundColor: DWAYA_COLORS.navy,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 10,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextBlock: {
    flex: 1,
  },
  headerTitle: {
    color: DWAYA_COLORS.white,
    fontSize: 18,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  addBtn: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: DWAYA_COLORS.mint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: {
    color: DWAYA_COLORS.navy,
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    backgroundColor: DWAYA_COLORS.background,
    flexGrow: 1,
  },
  card: {
    backgroundColor: DWAYA_COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
  },
  cardDate: {
    fontSize: 13,
    fontWeight: '600',
    color: DWAYA_COLORS.teal,
  },
  cardMeta: {
    fontSize: 14,
    color: DWAYA_COLORS.textMuted,
    marginTop: 4,
  },
  cardNotes: {
    fontSize: 13,
    color: DWAYA_COLORS.textPrimary,
    marginTop: 6,
    lineHeight: 18,
  },
  cardFooter: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fileBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: DWAYA_COLORS.textMuted,
  },
  centerState: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 14,
    color: DWAYA_COLORS.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 14,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: DWAYA_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryBtnText: {
    color: DWAYA_COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: DWAYA_COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: DWAYA_COLORS.navy,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: DWAYA_COLORS.textPrimary,
    backgroundColor: DWAYA_COLORS.background,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pickerBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  pickerBtnText: {
    color: DWAYA_COLORS.teal,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  previewBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
    borderRadius: 10,
    padding: 10,
    backgroundColor: DWAYA_COLORS.background,
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: 160,
    borderRadius: 8,
  },
  previewMeta: {
    fontSize: 12,
    color: DWAYA_COLORS.textMuted,
    marginTop: 8,
  },
  formError: {
    marginTop: 12,
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    marginBottom: 6,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: DWAYA_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: DWAYA_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    color: DWAYA_COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.6,
  },
});