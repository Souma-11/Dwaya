import 'dotenv/config';
import app from './app';
import { getJwtSecret } from './config/jwt';
import { pool } from './config/db';
import { demarrerCronRappels } from './services/cronService';

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  getJwtSecret();
  if (process.env.NODE_ENV === 'production' && !process.env.CRON_SECRET) {
    throw new Error('CRON_SECRET must be set when NODE_ENV=production.');
  }
  await pool.query('SELECT 1');
  const server = app.listen(port, () => {
    console.log(`Dwaya API listening on port ${port}`);
  });
  const cron = demarrerCronRappels(30_000);

  const arreter = (signal: string): void => {
    console.log(`Dwaya API stopping (${signal})`);
    clearInterval(cron);
    server.close(() => {
      void pool.end().finally(() => {
        process.exit(0);
      });
    });
  };

  process.on('SIGTERM', () => arreter('SIGTERM'));
  process.on('SIGINT', () => arreter('SIGINT'));
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start Dwaya API:', error);
  process.exitCode = 1;
});
