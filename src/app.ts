import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes';
import ordonnancesRoutes from './routes/ordonnancesRoutes';
import searchRoutes from './routes/searchRoutes';
import stockRoutes from './routes/stockRoutes';
import fcmRoutes from './routes/fcmRoutes';
import aidantRoutes from './routes/aidantRoutes';
import prisesRoutes from './routes/prisesRoutes';
import partageRoutes from './routes/partageRoutes';
import { executerCycleRappels } from './services/cronService';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '3mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Route interne protégée pour déclenchement externe du cron sans veille
app.post('/api/internal/cron/rappels', async (req, res, next) => {
  try {
    const expectedSecret =
      process.env.CRON_SECRET ??
      (process.env.NODE_ENV === 'production' ? undefined : 'dwaya-cron-secret');
    const providedSecret = req.header('x-cron-secret');
    if (!expectedSecret || providedSecret !== expectedSecret) {
      res.status(403).json({ error: 'Secret cron invalide' });
      return;
    }
    const stats = await executerCycleRappels();
    res.status(200).json({ status: 'ok', ...stats });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/recherche', searchRoutes);
app.use('/api/ordonnances', ordonnancesRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/fcm', fcmRoutes);
app.use('/api/aidant', aidantRoutes);
app.use('/api/prises', prisesRoutes);
app.use('/api/partage', partageRoutes);
app.use((_req, res) => {
  res.status(404).json({ error: 'Route introuvable' });
});
app.use(errorHandler);

export default app;