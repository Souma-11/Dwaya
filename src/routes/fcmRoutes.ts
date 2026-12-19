import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db';
import { authenticateJWT } from '../middlewares/auth';
import { envoyerNotificationPush } from '../services/fcmService';
import {
  dissocierFcmToken,
  enregistrerFcmToken,
} from '../services/fcmTokenService';

const router = Router();

const registerTokenSchema = z.object({
  fcmToken: z.string().min(10).max(4096),
  plateforme: z.enum(['android', 'ios']).default('android'),
});

const deleteTokenSchema = z.object({
  fcmToken: z.string().min(10).max(4096).optional(),
});

const testPushSchema = z.object({
  titre: z.string().min(1).max(120).optional(),
  corps: z.string().min(1).max(500).optional(),
});

router.post('/token', authenticateJWT, async (req: Request, res: Response) => {
  const parsed = registerTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid FCM token payload', details: parsed.error.issues });
    return;
  }

  await enregistrerFcmToken(req.user!.id, parsed.data.fcmToken, parsed.data.plateforme);
  res.status(200).json({ message: 'Token FCM enregistré' });
});

router.delete('/token', authenticateJWT, async (req: Request, res: Response) => {
  const parsed = deleteTokenSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid FCM delete payload', details: parsed.error.issues });
    return;
  }

  const dissocies = await dissocierFcmToken(req.user!.id, parsed.data.fcmToken);
  res.status(200).json({ message: 'Token FCM dissocié', dissocies });
});

router.post('/test', authenticateJWT, async (req: Request, res: Response) => {
  const parsed = testPushSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid push test payload', details: parsed.error.issues });
    return;
  }

  const userId = req.user!.id;
  const rows = await pool.query<{ fcm_token: string }>(
    'SELECT fcm_token FROM fcm_tokens WHERE user_id = $1',
    [userId],
  );
  const tokens = rows.rows.map((r) => r.fcm_token);

  const resultat = await envoyerNotificationPush({
    tokens,
    title: parsed.data.titre ?? 'Dwaya — Rappel de prise',
    body: parsed.data.corps ?? 'Il est temps de prendre votre médicament.',
    data: { type: 'TEST_RAPPEL', userId },
  });

  if (resultat.invalides.length > 0) {
    await pool.query('DELETE FROM fcm_tokens WHERE fcm_token = ANY($1::text[])', [
      resultat.invalides,
    ]);
  }

  res.status(200).json({
    envoyes: resultat.mode === 'fcm_v1' ? resultat.envoyes : 0,
    simules: resultat.mode === 'simulation' ? resultat.envoyes : 0,
    mode: resultat.mode,
  });
});

export default router;
