import { Router } from 'express';
import {
  createPriseSerie,
  deletePrise,
  deletePriseSerie,
  getPrises,
  updatePrise,
} from '../controllers/prisesController';
import { authenticateJWT, requireRole } from '../middlewares/auth';

const prisesRoutes = Router();

prisesRoutes.use(authenticateJWT, requireRole('PATIENT'));
prisesRoutes.get('/', getPrises);
prisesRoutes.post('/', createPriseSerie);
prisesRoutes.delete('/serie/:serieId', deletePriseSerie);
prisesRoutes.patch('/:id', updatePrise);
prisesRoutes.delete('/:id', deletePrise);

export default prisesRoutes;
