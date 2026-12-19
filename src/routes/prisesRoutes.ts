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

// F4 : le planning est strictement prive au patient connecte.
// Aucun aidant ni pharmacien ne peut lire ou modifier ces prises (SEC-03).
prisesRoutes.use(authenticateJWT, requireRole('PATIENT'));

prisesRoutes.get('/', getPrises);
prisesRoutes.post('/', createPriseSerie);

// La route de serie doit precede `/:id` pour ne pas etre capturee par ce dernier.
prisesRoutes.delete('/serie/:serieId', deletePriseSerie);
prisesRoutes.patch('/:id', updatePrise);
prisesRoutes.delete('/:id', deletePrise);

export default prisesRoutes;
