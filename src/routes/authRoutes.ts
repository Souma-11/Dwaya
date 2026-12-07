import { Router } from 'express';
import {
  login,
  logout,
  register,
  updateFcmToken,
} from '../controllers/authController';
import { authenticateJWT } from '../middlewares/auth';

const authRoutes = Router();

authRoutes.post('/register', register);
authRoutes.post('/login', login);
authRoutes.put('/fcm-token', authenticateJWT, updateFcmToken);
authRoutes.post('/logout', authenticateJWT, logout);

export default authRoutes;
