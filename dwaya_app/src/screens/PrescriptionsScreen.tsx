import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import {
  createPrescription,
  deletePrescription,
  DWAYA_API_CONFIG,
  getDwayaAuthHeaders,
  getPrescriptions,
} from '../services/dwayaApi';
import { DWAYA_COLORS } from '../types/pharmacy';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DANGER_COLOR = '#D64545';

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
  imageUri?: string | null;
  photoUrl?: string | null;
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
  if (!DATE_REGEX.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function resolvePrescriptionImageUri(item: OrdonnanceListItem): string {
  const candidate = (item.imageUri ?? '').trim();
  if (candidate.length > 0) {
    if (
      candidate.startsWith('http://') ||
      candidate.startsWith('https://') ||
      candidate.startsWith('data:') ||
      candidate.startsWith('file://') ||
      candidate.startsWith('content://')
    ) {
      return candidate;
    }
    const sep = candidate.startsWith('/') ? '' : '/';
    return `${DWAYA_API_CONFIG.baseUrl}${sep}${candidate}`;
  }

  const photoUrl = (item.photoUrl ?? '').trim();
  if (photoUrl.length > 0) {
    if (
      photoUrl.startsWith('http://') ||
      photoUrl.startsWith('https://') ||
      photoUrl.startsWith('data:')
    ) {
      return photoUrl;
    }
    const sep = photoUrl.startsWith('/') ? '' : '/';
    return `${DWAYA_API_CONFIG.baseUrl}${sep}${photoUrl}`;
  }

  return '';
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

  const [selectedOrder, setSelectedOrder] = useState<OrdonnanceListItem | null>(
    null,
  );
  const [imageLoading, setImageLoading] = useState<boolean>(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageReloadKey, setImageReloadKey] = useState<number>(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const openDetailModal = (item: OrdonnanceListItem) => {
    const uri = resolvePrescriptionImageUri(item);
    setSelectedOrder(item);
    setImageError(null);
    setImageLoading(Boolean(uri));
    setImageReloadKey(0);
  };

  const closeDetailModal = () => {
    if (deletingId) {
      return;
    }
    setSelectedOrder(null);
    setImageLoading(false);
    setImageError(null);
  };

  const retryDetailImage = () => {
    setImageError(null);
    setImageLoading(true);
    setImageReloadKey(prev => prev + 1);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setErrorMsg(null);
    try {
      await deletePrescription(id);
      setItems(prev => prev.filter(item => item.id !== id));
      setSelectedOrder(prev => (prev?.id === id ? null : prev));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer l\'ordonnance.';
      Alert.alert('Suppression impossible', msg);
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (item: OrdonnanceListItem) => {
    if (deletingId) {
      return;
    }
    Alert.alert(
      'Supprimer l\'ordonnance',
      `Voulez-vous supprimer « ${item.titre} » ? Cette action est définitive.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            handleDelete(item.id);
          },
        },
      ],
    );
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
      setFormError(
        check.error ?? 'Fichier non conforme (JPEG/PNG/WebP, 2 Mo max).',
      );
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
        err instanceof Error ? err.message : 'Impossible d\'ouvrir la caméra.',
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
        err instanceof Error ? err.message : 'Impossible d\'ouvrir la galerie.',
      );
    } finally {
      setIsPicking(false);
    }
  };

  const handleCreate = async () => {
    setFormError(null);

    const titreClean = titre.trim();
    if (titreClean.length < 2) {
      setFormError('Saisissez un titre d\'ordonnance (minimum 2 caractères).');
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
          : 'Erreur lors de l\'enregistrement de l\'ordonnance.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const detailImageUri = selectedOrder
    ? resolvePrescriptionImageUri(selectedOrder)
    : '';
  const detailImageSource = detailImageUri
    ? detailImageUri.startsWith('data:')
      ? { uri: detailImageUri }
      : { uri: detailImageUri, headers: getDwayaAuthHeaders() }
    : null;

  const renderItem = ({ item }: { item: OrdonnanceListItem }) => {
    const isDeleting = deletingId === item.id;
    return (
      <View style={styles.card}>
        <TouchableOpacity
          onPress={() => openDetailModal(item)}
          accessibilityRole="button"
          accessibilityLabel={`Voir le détail de ${item.titre}`}
          activeOpacity={0.75}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.titre}
            </Text>
            <Text style={styles.cardDate}>{item.dateOrdonnance}</Text>
          </View>

          <Text style={styles.cardMeta}>
            {item.medecin ? item.medecin : 'Médecin non précisé'}
          </Text>
          {item.notes ? (
            <Text style={styles.cardNotes} numberOfLines={2}>
              {item.notes}
            </Text>
          ) : null}

          <View style={styles.cardFooter}>
            <Text style={styles.fileBadge}>
              {item.mimeType.replace('image/', '').toUpperCase()} •{' '}
              {formatBytes(item.tailleOctets)}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.cardActions}>
          <TouchableOpacity
            onPress={() => openDetailModal(item)}
            accessibilityRole="button"
            accessibilityLabel={`Voir la photo de ${item.titre}`}
            style={styles.viewBtn}
          >
            <Text style={styles.viewBtnText}>Voir photo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => confirmDelete(item)}
            disabled={deletingId !== null}
            accessibilityRole="button"
            accessibilityLabel={`Supprimer ${item.titre}`}
            style={[
              styles.deleteBtn,
              deletingId !== null && styles.disabledBtn,
            ]}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={DANGER_COLOR} />
            ) : (
              <Text style={styles.deleteBtnText}>Supprimer</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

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
          <TouchableOpacity
            onPress={() => loadList()}
            accessibilityRole="button"
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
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
                Appuyez sur « + Ajouter » pour prendre une photo ou choisir une
                image.
              </Text>
            </View>
          }
        />
      )}

      {/* Modale d'ajout */}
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
                placeholder="2026-12-19"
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
                    {selectedFile.fileName} •{' '}
                    {formatBytes(selectedFile.tailleOctets)}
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

      {/* Modale de détail et photo privée authentifiée */}
      <Modal
        visible={selectedOrder !== null}
        animationType="slide"
        transparent
        onRequestClose={closeDetailModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedOrder ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailTitle}>{selectedOrder.titre}</Text>
                  <Text style={styles.detailDate}>
                    {selectedOrder.dateOrdonnance}
                  </Text>
                </View>

                <Text style={styles.detailMeta}>
                  {selectedOrder.medecin
                    ? selectedOrder.medecin
                    : 'Médecin non précisé'}{' '}
                  • {selectedOrder.mimeType.replace('image/', '').toUpperCase()}{' '}
                  • {formatBytes(selectedOrder.tailleOctets)}
                </Text>

                {selectedOrder.notes ? (
                  <Text style={styles.detailNotes}>{selectedOrder.notes}</Text>
                ) : null}

                <View style={styles.detailImageBox}>
                  {detailImageSource ? (
                    <>
                      <Image
                        key={`${selectedOrder.id}-${imageReloadKey}`}
                        source={detailImageSource}
                        resizeMode="contain"
                        style={styles.detailImage}
                        onLoadStart={() => {
                          setImageLoading(true);
                          setImageError(null);
                        }}
                        onLoad={() => setImageLoading(false)}
                        onLoadEnd={() => setImageLoading(false)}
                        onError={() => {
                          setImageLoading(false);
                          setImageError(
                            'Impossible de charger la photo privée (vérifiez votre session ou le serveur).',
                          );
                        }}
                      />
                      {imageLoading ? (
                        <View style={styles.imageOverlay}>
                          <ActivityIndicator
                            size="large"
                            color={DWAYA_COLORS.teal}
                          />
                          <Text style={styles.imageOverlayText}>
                            Chargement sécurisé...
                          </Text>
                        </View>
                      ) : null}
                      {imageError ? (
                        <View style={styles.imageOverlay}>
                          <Text style={styles.imageErrorText}>
                            {imageError}
                          </Text>
                          <TouchableOpacity
                            onPress={retryDetailImage}
                            accessibilityRole="button"
                            style={styles.retryBtn}
                          >
                            <Text style={styles.retryBtnText}>Réessayer</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </>
                  ) : (
                    <Text style={styles.imageOverlayText}>
                      Aucune photo associée à cette ordonnance.
                    </Text>
                  )}
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    onPress={() => confirmDelete(selectedOrder)}
                    disabled={deletingId !== null}
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer ${selectedOrder.titre}`}
                    style={[
                      styles.dangerSolidBtn,
                      deletingId !== null && styles.disabledBtn,
                    ]}
                  >
                    {deletingId === selectedOrder.id ? (
                      <ActivityIndicator color={DWAYA_COLORS.white} />
                    ) : (
                      <Text style={styles.dangerSolidBtnText}>Supprimer</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={closeDetailModal}
                    disabled={deletingId !== null}
                    accessibilityRole="button"
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelBtnText}>Fermer</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            ) : null}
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
    paddingTop:
      Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 10,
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
    minHeight: 48,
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
  cardActions: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 10,
  },
  viewBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  viewBtnText: {
    color: DWAYA_COLORS.teal,
    fontSize: 14,
    fontWeight: '700',
  },
  deleteBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: DANGER_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  deleteBtnText: {
    color: DANGER_COLOR,
    fontSize: 14,
    fontWeight: '700',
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
    minHeight: 48,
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
    minHeight: 48,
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
    color: DANGER_COLOR,
    fontSize: 13,
    fontWeight: '600',
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  detailTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
  },
  detailDate: {
    fontSize: 14,
    fontWeight: '600',
    color: DWAYA_COLORS.teal,
  },
  detailMeta: {
    fontSize: 13,
    color: DWAYA_COLORS.textMuted,
    marginTop: 6,
  },
  detailNotes: {
    fontSize: 14,
    color: DWAYA_COLORS.textPrimary,
    marginTop: 10,
    lineHeight: 20,
    backgroundColor: DWAYA_COLORS.background,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
  },
  detailImageBox: {
    marginTop: 14,
    minHeight: 260,
    borderWidth: 1,
    borderColor: DWAYA_COLORS.border,
    borderRadius: 12,
    backgroundColor: DWAYA_COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    padding: 8,
  },
  detailImage: {
    width: '100%',
    height: 300,
    borderRadius: 8,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(248, 250, 252, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  imageOverlayText: {
    fontSize: 14,
    color: DWAYA_COLORS.textMuted,
    textAlign: 'center',
    marginTop: 8,
  },
  imageErrorText: {
    fontSize: 14,
    fontWeight: '600',
    color: DANGER_COLOR,
    textAlign: 'center',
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
  dangerSolidBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: DANGER_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dangerSolidBtnText: {
    color: DWAYA_COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.6,
  },
});