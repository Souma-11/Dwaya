export const MAX_PRESCRIPTION_SIZE_BYTES = 2 * 1024 * 1024; // 2 Mo max (contrat F5)

export const ALLOWED_PRESCRIPTION_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type PrescriptionMimeType = (typeof ALLOWED_PRESCRIPTION_MIMES)[number];

export interface Ordonnance {
  id: string;
  titre: string;
  medecin: string | null;
  dateOrdonnance: string; // YYYY-MM-DD
  notes: string | null;
  imageUri: string;
  mimeType: PrescriptionMimeType;
  tailleOctets: number;
  creeLe: string; // ISO 8601
}

export interface CreateOrdonnanceInput {
  titre: string;
  medecin?: string;
  dateOrdonnance: string;
  notes?: string;
  fileUri: string;
  fileName: string;
  mimeType: string;
  tailleOctets: number;
}

export function validatePrescriptionFile(
  mimeType: string,
  tailleOctets: number,
): { valid: boolean; error?: string } {
  const normalizedMime = mimeType.toLowerCase();
  if (!ALLOWED_PRESCRIPTION_MIMES.includes(normalizedMime as PrescriptionMimeType)) {
    return {
      valid: false,
      error: 'Format non supporté. Utilisez une image JPEG, PNG ou WebP.',
    };
  }
  if (tailleOctets <= 0) {
    return {
      valid: false,
      error: 'Le fichier sélectionné est vide ou illisible.',
    };
  }
  if (tailleOctets > MAX_PRESCRIPTION_SIZE_BYTES) {
    const sizeMo = (tailleOctets / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `Fichier trop volumineux (${sizeMo} Mo). La limite est de 2 Mo maximum.`,
    };
  }
  return { valid: true };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}
