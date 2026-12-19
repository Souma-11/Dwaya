import 'dotenv/config';
import app from './app';
import { getJwtSecret } from './config/jwt';
import { pool } from './config/db';
import { getFcmDisabledReason, initFirebaseAdmin } from './services/firebaseAdmin';
import { startRappelScheduler, stopRappelScheduler } from './services/rappelScheduler';

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  getJwtSecret();
  await pool.query('SELECT 1');

  if (initFirebaseAdmin()) {
    console.log('FCM: notifications de rappel actives.');
  } else {
    console.warn(
      `FCM: notifications de rappel desactivees (${getFcmDisabledReason() ?? 'configuration absente'}). ` +
        "Le backend continue de demarrer normalement.",
    );
  }

  const server = app.listen(port, () => {
    console.log(`Dwaya API listening on port ${port}`);
  });

  startRappelScheduler();

  const shutdown = (signal: string): void => {
    console.log(`Signal ${signal} recu : arret du planificateur et du serveur.`);
    stopRappelScheduler();
    server.close(() => {
      void pool.end().catch(() => undefined);
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start Dwaya API:', error);
  process.exitCode = 1;
});
