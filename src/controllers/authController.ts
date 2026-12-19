import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { getJwtSecret } from '../config/jwt';
import { pool } from '../config/db';
import type { UserRole } from '../middlewares/auth';
import {
  dissocierFcmToken,
  enregistrerFcmToken,
} from '../services/fcmTokenService';

const registerSchema = z
  .object({
    nom: z.string().trim().min(1).max(150),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(72),
    role: z.enum(['PATIENT', 'AIDANT']).default('PATIENT'),
    consentement_rgpd: z.boolean(),
    fcm_token: z.string().trim().min(1).max(4096).optional(),
    fcmToken: z.string().trim().min(1).max(4096).optional(),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(72),
    fcm_token: z.string().trim().min(1).max(4096).optional(),
    fcmToken: z.string().trim().min(1).max(4096).optional(),
  })
  .strict();

const fcmTokenSchema = z
  .object({
    fcm_token: z.string().trim().min(1).max(4096).nullable().optional(),
    fcmToken: z.string().trim().min(1).max(4096).nullable().optional(),
  })
  .strict();

interface UserRecord {
  id: string;
  nom: string;
  email: string;
  mot_de_passe_hash: string;
  role: UserRole;
  consentement_rgpd: boolean;
  pharmacie_id: string | null;
  cree_le: Date;
}

function createToken(user: Pick<UserRecord, 'id' | 'role' | 'pharmacie_id'>) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      pharmacie_id: user.pharmacie_id,
    },
    getJwtSecret(),
    { expiresIn: '1h' },
  );
}

function safeUser(user: UserRecord) {
  return {
    id: user.id,
    nom: user.nom,
    email: user.email,
    role: user.role,
    consentement_rgpd: user.consentement_rgpd,
    pharmacie_id: user.pharmacie_id,
    cree_le: user.cree_le,
  };
}

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données d’inscription invalides', details: parsed.error.issues });
    return;
  }

  const { nom, email, password, role, consentement_rgpd } = parsed.data;
  const fcmToken = parsed.data.fcm_token ?? parsed.data.fcmToken ?? null;
  if (consentement_rgpd !== true) {
    res.status(400).json({ error: 'Le consentement RGPD explicite est obligatoire' });
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  try {
    const result = await pool.query<UserRecord>(
      `INSERT INTO utilisateurs
         (id, nom, email, mot_de_passe_hash, role, consentement_rgpd)
       VALUES (gen_random_uuid(), $1, LOWER($2), $3, $4, $5)
       RETURNING id, nom, email, mot_de_passe_hash, role,
                 consentement_rgpd, pharmacie_id, cree_le`,
      [nom, email, hash, role, consentement_rgpd],
    );
    const user = result.rows[0];
    if (fcmToken) {
      await enregistrerFcmToken(user.id, fcmToken);
    }
    res.status(201).json({ token: createToken(user), user: safeUser(user) });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({ error: 'Un compte existe déjà avec cette adresse e-mail' });
      return;
    }
    throw error;
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de connexion invalides', details: parsed.error.issues });
    return;
  }

  const { email, password } = parsed.data;
  const fcmToken = parsed.data.fcm_token ?? parsed.data.fcmToken;
  const result = await pool.query<UserRecord>(
    `SELECT id, nom, email, mot_de_passe_hash, role, consentement_rgpd,
            pharmacie_id, cree_le
     FROM utilisateurs
     WHERE email = LOWER($1)`,
    [email],
  );
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.mot_de_passe_hash))) {
    res.status(401).json({ error: 'Identifiants incorrects' });
    return;
  }

  if (fcmToken !== undefined) {
    await enregistrerFcmToken(user.id, fcmToken);
  }
  res.status(200).json({ token: createToken(user), user: safeUser(user) });
}

export async function updateFcmToken(
  req: Request,
  res: Response,
): Promise<void> {
  const parsed = fcmTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Jeton FCM invalide', details: parsed.error.issues });
    return;
  }

  const fcmToken = parsed.data.fcm_token ?? parsed.data.fcmToken ?? null;
  await enregistrerFcmToken(req.user!.id, fcmToken);
  res.status(204).end();
}

export async function logout(req: Request, res: Response): Promise<void> {
  await dissocierFcmToken(req.user!.id);
  res.status(204).end();
}
