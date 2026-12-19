import { timingSafeEqual } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { runRappelsDues } from '../services/rappelService';

const internalRoutes = Router();

function secretsMatch(provided: string, expected: string): boolean {
  const providedBuffer = Buffer.from(provided, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

function readSecret(req: Request): string | null {
  const headerSecret = req.header('x-cron-secret');

  if (headerSecret?.trim()) {
    return headerSecret.trim();
  }

  const bearer = req.header('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  return bearer?.trim() || null;
}

internalRoutes.post(
  '/cron/rappels',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const expected = process.env.CRON_SECRET;

      if (!expected) {
        res.status(503).json({
          error: 'Cron desactive : CRON_SECRET non configure.',
        });
        return;
      }

      const provided = readSecret(req);

      if (!provided || !secretsMatch(provided, expected)) {
        res.status(401).json({ error: 'Cron secret invalide.' });
        return;
      }

      const result = await runRappelsDues();
      res.status(200).json({ status: 'ok', ...result });
    } catch (error) {
      next(error);
    }
  },
);

export default internalRoutes;

