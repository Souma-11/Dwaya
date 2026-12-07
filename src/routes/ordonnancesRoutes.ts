import { randomUUID } from 'crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { pool } from '../config/db';
import { authenticateJWT, requireRole } from '../middlewares/auth';

const router = Router();
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DATE_ORDONNANCE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
});

function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return false;
}

let columnChecked = false;
async function ensureTitreColumn(): Promise<void> {
  if (columnChecked) return;
  await pool.query('ALTER TABLE ordonnances ADD COLUMN IF NOT EXISTS titre TEXT');
  columnChecked = true;
}

function formatOrdonnanceMeta(row: {
  id: string;
  titre: string | null;
  medecin: string;
  date_ordonnance: Date | string;
  note: string | null;
  mime_type: string;
  taille_octets: number;
  cree_le: Date | string;
}) {
  const dateStr =
    row.date_ordonnance instanceof Date
      ? row.date_ordonnance.toISOString().slice(0, 10)
      : String(row.date_ordonnance).slice(0, 10);

  return {
    id: row.id,
    titre: row.titre || row.medecin || 'Ordonnance médicale',
    medecin: row.medecin || null,
    dateOrdonnance: dateStr,
    notes: row.note ?? null,
    photoUrl: `/api/ordonnances/${row.id}/photo`,
    mimeType: row.mime_type,
    tailleOctets: row.taille_octets,
    creeLe: new Date(row.cree_le).toISOString(),
  };
}

router.use(authenticateJWT);

// Route dédiée authentifiée vérifiant strictement la propriété (SEC-05 -> 403 si autre utilisateur)
router.get('/:id/photo', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await pool.query<{
      patient_id: string;
      mime_type: string;
      photo_data: Buffer;
    }>(
      'SELECT patient_id, mime_type, photo_data FROM ordonnances WHERE id = $1',
      [id],
    );

    const row = result.rows[0];
    if (!row) {
      res.status(404).json({ error: 'Ordonnance introuvable.' });
      return;
    }

    if (row.patient_id !== req.user!.id) {
      res.status(403).json({ error: 'Accès interdit à cette ordonnance.' });
      return;
    }

    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).send(row.photo_data);
  } catch (error) {
    next(error);
  }
});

// Liste des ordonnances SANS charger les données binaires BYTEA (Plan.pdf §4)
router.get('/', requireRole('PATIENT'), async (req, res, next) => {
  try {
    await ensureTitreColumn();
    const result = await pool.query(
      `SELECT id, titre, medecin, date_ordonnance, note, mime_type, taille_octets, cree_le
       FROM ordonnances
       WHERE patient_id = $1
       ORDER BY cree_le DESC`,
      [req.user!.id],
    );
    res.status(200).json({ ordonnances: result.rows.map(formatOrdonnanceMeta) });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  requireRole('PATIENT'),
  (req: Request, res: Response, next: NextFunction) => {
    const contentType = req.header('content-type') ?? '';
    if (!contentType.includes('multipart/form-data')) {
      next();
      return;
    }
    upload.single('fichier')(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Fichier trop volumineux (maximum 2 Mo).' });
        return;
      }
      if (err) {
        next(err);
        return;
      }
      next();
    });
  },
  async (req, res, next) => {
    try {
      await ensureTitreColumn();
      const titre = typeof req.body?.titre === 'string' ? req.body.titre.trim() : '';
      const medecinRaw = typeof req.body?.medecin === 'string' ? req.body.medecin.trim() : '';
      const dateOrdonnance =
        typeof req.body?.dateOrdonnance === 'string'
          ? req.body.dateOrdonnance.trim()
          : new Date().toISOString().slice(0, 10);
      const notes =
        typeof req.body?.notes === 'string' && req.body.notes.trim().length > 0
          ? req.body.notes.trim()
          : null;

      if (titre.length < 2) {
        res.status(400).json({ error: 'Titre d’ordonnance invalide (minimum 2 caractères).' });
        return;
      }

      if (
        !DATE_ORDONNANCE_REGEX.test(dateOrdonnance) ||
        Number.isNaN(Date.parse(`${dateOrdonnance}T00:00:00Z`))
      ) {
        res.status(400).json({ error: 'Date d’ordonnance invalide (AAAA-MM-JJ attendu).' });
        return;
      }

      let mimeType = '';
      let fileBuffer: Buffer | null = null;

      if (req.file) {
        mimeType = req.file.mimetype.toLowerCase();
        fileBuffer = req.file.buffer;
      } else if (typeof req.body?.fileBase64 === 'string' && typeof req.body?.mimeType === 'string') {
        mimeType = req.body.mimeType.trim().toLowerCase();
        const cleanedBase64 = req.body.fileBase64.replace(/^data:[^;]+;base64,/, '');
        fileBuffer = Buffer.from(cleanedBase64, 'base64');
      }

      if (!fileBuffer || fileBuffer.length === 0) {
        res.status(400).json({ error: 'Fichier image requis.' });
        return;
      }

      if (!ALLOWED_MIMES.has(mimeType) || !hasValidImageSignature(fileBuffer, mimeType)) {
        res.status(400).json({ error: 'Format non supporté (JPEG, PNG ou WebP uniquement).' });
        return;
      }

      if (fileBuffer.length > MAX_FILE_BYTES) {
        res.status(400).json({ error: 'Taille de fichier invalide (maximum 2 Mo).' });
        return;
      }

      const id = randomUUID();
      const medecinDb = medecinRaw.length > 0 ? medecinRaw : 'Médecin non précisé';

      const inserted = await pool.query(
        `INSERT INTO ordonnances
           (id, patient_id, titre, medecin, date_ordonnance, note, mime_type, taille_octets, photo_data)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, titre, medecin, date_ordonnance, note, mime_type, taille_octets, cree_le`,
        [
          id,
          req.user!.id,
          titre,
          medecinDb,
          dateOrdonnance,
          notes,
          mimeType,
          fileBuffer.length,
          fileBuffer,
        ],
      );

      res.status(201).json(formatOrdonnanceMeta(inserted.rows[0]));
    } catch (error) {
      next(error);
    }
  },
);

router.delete('/:id', requireRole('PATIENT'), async (req, res, next) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const deleted = await pool.query(
      'DELETE FROM ordonnances WHERE id = $1 AND patient_id = $2 RETURNING id',
      [id, req.user!.id],
    );
    if (deleted.rowCount === 0) {
      res.status(404).json({ error: 'Ordonnance introuvable.' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;