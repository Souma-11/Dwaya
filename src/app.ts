import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes';
import internalRoutes from './routes/internalRoutes';
import ordonnancesRoutes from './routes/ordonnancesRoutes';
import prisesRoutes from './routes/prisesRoutes';
import searchRoutes from './routes/searchRoutes';
import stockRoutes from './routes/stockRoutes';
import fcmRoutes from './routes/fcmRoutes';
import aidantRoutes from './routes/aidantRoutes';
import partageRoutes from './routes/partageRoutes';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '3mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/recherche', searchRoutes);
app.use('/api/ordonnances', ordonnancesRoutes);
app.use('/api/prises', prisesRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/fcm', fcmRoutes);
app.use('/api/aidant', aidantRoutes);
app.use('/api/partage', partageRoutes);
app.use('/api/internal', internalRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route introuvable' });
});

app.use(errorHandler);

export default app;
