import { Router } from 'express';
import {
  login,
  logout,
  register,
  updateFcmToken,
} from '../controllers/authController';
import { authenticateJWT } from '../middlewares/auth';
import { createRateLimiter } from '../middlewares/rateLimit';

const authRoutes = Router();

const authLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  message: 'Trop de requêtes d’authentification. Patientez une minute.',
});

authRoutes.post('/register', authLimiter, register);
authRoutes.post('/login', authLimiter, login);
authRoutes.put('/fcm-token', authenticateJWT, updateFcmToken);
authRoutes.post('/logout', authenticateJWT, logout);

export default authRoutes;
