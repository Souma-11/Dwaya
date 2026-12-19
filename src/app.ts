import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes';
import internalRoutes from './routes/internalRoutes';
import ordonnancesRoutes from './routes/ordonnancesRoutes';
import prisesRoutes from './routes/prisesRoutes';
import searchRoutes from './routes/searchRoutes';
import stockRoutes from './routes/stockRoutes';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/recherche', searchRoutes);
app.use('/api/ordonnances', ordonnancesRoutes);
app.use('/api/prises', prisesRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/internal', internalRoutes);
app.use(errorHandler);

export default app;
