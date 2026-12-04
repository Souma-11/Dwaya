import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';
import { authenticateJWT } from '../middlewares/auth';
import { envoyerNotificationPush } from '../services/fcmService';

const router = Router();

const registerTokenSchema = z.object({
  fcmToken: z.string().min(10),
  userId: z.string().min(1).optional(),
  plateforme: z.enum(['android', 'ios']).default('android'),
});

const deleteTokenSchema = z.object({
  fcmToken: z.string().min(10),
  userId: z.string().min(1).optional(),
});

const testPushSchema = z.object({
  fcmToken: z.string().min(10).optional(),
  userId: z.string().min(1).optional(),
  titre: z.string().min(1).max(120).optional(),
  corps: z.string().min(1).max(500).optional(),
});

router.post('/token', authenticateJWT, async (req: Request, res: Response) => {
  const parsed = registerTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid FCM token payload', details: parsed.error.issues });
    return;
  }

  const userId = req.user!.id;
  const { fcmToken, plateforme } = parsed.data;

  await pool.query(
    `INSERT INTO fcm_tokens (id, user_id, fcm_token, plateforme, mis_a_jour_le)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (fcm_token)
     DO UPDATE SET user_id = EXCLUDED.user_id,
                   plateforme = EXCLUDED.plateforme,
                   mis_a_jour_le = NOW()`,
    [randomUUID(), userId, fcmToken, plateforme],
  );

  await pool.query('UPDATE utilisateurs SET fcm_token = $1 WHERE id = $2', [fcmToken, userId]);

  res.status(200).json({ message: 'Token FCM enregistré' });
});

router.delete('/token', authenticateJWT, async (req: Request, res: Response) => {
  const parsed = deleteTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid FCM delete payload' });
    return;
  }

  const userId = req.user!.id;
  const { fcmToken } = parsed.data;

  const result = await pool.query(
    'DELETE FROM fcm_tokens WHERE user_id = $1 AND fcm_token = $2',
    [userId, fcmToken],
  );

  await pool.query(
    'UPDATE utilisateurs SET fcm_token = NULL WHERE id = $1 AND fcm_token = $2',
    [userId, fcmToken],
  );

  res.status(200).json({
    message: 'Token FCM dissocié',
    dissocies: result.rowCount ?? 0,
  });
});

router.post('/test', authenticateJWT, async (req: Request, res: Response) => {
  const parsed = testPushSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid push test payload' });
    return;
  }

  const userId = req.user!.id;
  const { fcmToken, titre, corps } = parsed.data;

  let tokens: string[] = [];
  if (fcmToken) {
    tokens = [fcmToken];
  } else {
    const rows = await pool.query<{ fcm_token: string }>(
      'SELECT fcm_token FROM fcm_tokens WHERE user_id = $1',
      [userId],
    );
    tokens = rows.rows.map((r) => r.fcm_token);
  }

  const resultat = await envoyerNotificationPush({
    tokens,
    title: titre ?? 'Dwaya — Rappel de prise',
    body: corps ?? 'Il est temps de prendre votre médicament.',
    data: { type: 'TEST_RAPPEL', userId },
  });

  if (resultat.invalides.length > 0) {
    await pool.query('DELETE FROM fcm_tokens WHERE fcm_token = ANY($1::text[])', [
      resultat.invalides,
    ]);
  }

  res.status(200).json({
    envoyes: resultat.envoyes,
    mode: resultat.mode,
  });
});

export default router;