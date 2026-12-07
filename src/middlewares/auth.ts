import type { NextFunction, Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt';

export type UserRole = 'PATIENT' | 'AIDANT' | 'PHARMACIEN';

interface AuthToken extends JwtPayload {
  id: string;
  role: UserRole;
  pharmacie_id: string | null;
}

const userRoles: UserRole[] = ['PATIENT', 'AIDANT', 'PHARMACIEN'];

export function authenticateJWT(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const authorization = req.header('authorization');
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    if (
      typeof payload === 'string' ||
      typeof payload.id !== 'string' ||
      typeof payload.role !== 'string' ||
      !userRoles.includes(payload.role as UserRole) ||
      (payload.pharmacie_id !== null &&
        typeof payload.pharmacie_id !== 'string')
    ) {
      res.status(401).json({ error: 'Invalid authentication token' });
      return;
    }

    const authPayload = payload as AuthToken;
    req.user = {
      id: authPayload.id,
      role: authPayload.role,
      pharmacie_id: authPayload.pharmacie_id,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

export function requirePharmacienAttached(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (
    !req.user ||
    req.user.role !== 'PHARMACIEN' ||
    !req.user.pharmacie_id ||
    req.user.pharmacie_id !== req.params.pharmId
  ) {
    res.status(403).json({ error: 'Access restricted to the attached pharmacy' });
    return;
  }
  next();
}
