import 'dotenv/config';
import app from './app';
import { getJwtSecret } from './config/jwt';
import { pool } from './config/db';
import { startRappelScheduler, stopRappelScheduler } from './services/rappelScheduler';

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

  startRappelScheduler();

  const shutdown = (signal: string): void => {
    console.log(`Dwaya API stopping (${signal})`);
    stopRappelScheduler();

    server.close(() => {
      void pool.end().finally(() => {
        process.exit(0);
      });
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start Dwaya API:', error);
  process.exitCode = 1;
});

