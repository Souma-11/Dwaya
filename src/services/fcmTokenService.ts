import { pool } from '../config/db';

export type FcmPlateforme = 'android' | 'ios';

export async function enregistrerFcmToken(
  userId: string,
  fcmToken: string | null,
  plateforme: FcmPlateforme = 'android',
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (fcmToken) {
      await client.query(
        'DELETE FROM fcm_tokens WHERE fcm_token = $1 AND user_id <> $2',
        [fcmToken, userId],
      );
      await client.query(
        'UPDATE utilisateurs SET fcm_token = NULL WHERE fcm_token = $1 AND id <> $2',
        [fcmToken, userId],
      );
      await client.query(
        `INSERT INTO fcm_tokens (id, user_id, fcm_token, plateforme, mis_a_jour_le)
         VALUES (gen_random_uuid(), $1, $2, $3, NOW())
         ON CONFLICT (fcm_token)
         DO UPDATE SET user_id = EXCLUDED.user_id,
                       plateforme = EXCLUDED.plateforme,
                       mis_a_jour_le = NOW()`,
        [userId, fcmToken, plateforme],
      );
    }
    await client.query('UPDATE utilisateurs SET fcm_token = $1 WHERE id = $2', [
      fcmToken,
      userId,
    ]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function dissocierFcmToken(
  userId: string,
  fcmToken?: string,
): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const deleted = fcmToken
      ? await client.query(
          'DELETE FROM fcm_tokens WHERE user_id = $1 AND fcm_token = $2',
          [userId, fcmToken],
        )
      : await client.query('DELETE FROM fcm_tokens WHERE user_id = $1', [userId]);
    if (fcmToken) {
      await client.query(
        'UPDATE utilisateurs SET fcm_token = NULL WHERE id = $1 AND fcm_token = $2',
        [userId, fcmToken],
      );
    } else {
      await client.query('UPDATE utilisateurs SET fcm_token = NULL WHERE id = $1', [
        userId,
      ]);
    }
    await client.query('COMMIT');
    return deleted.rowCount ?? 0;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
