import { Router } from 'express';
import { getPharmacyStock, updateStockStatut } from '../controllers/stockController';
import {
  authenticateJWT,
  requirePharmacienAttached,
  requireRole,
} from '../middlewares/auth';

const stockRoutes = Router();

stockRoutes.get(
  '/:pharmId',
  authenticateJWT,
  requireRole('PHARMACIEN'),
  requirePharmacienAttached,
  getPharmacyStock,
);

stockRoutes.put(
  '/:pharmId/:medId',
  authenticateJWT,
  requireRole('PHARMACIEN'),
  requirePharmacienAttached,
  updateStockStatut,
);

export default stockRoutes;