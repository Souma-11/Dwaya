import 'dotenv/config';
import app from './app';
import { getJwtSecret } from './config/jwt';
import { pool } from './config/db';
import { demarrerCronRappels } from './services/cronService';

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  getJwtSecret();
  await pool.query('SELECT 1');
  app.listen(port, () => {
    console.log(`Dwaya API listening on port ${port}`);
    demarrerCronRappels(30_000);
  });
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start Dwaya API:', error);
  process.exitCode = 1;
});