import type { UserRole } from '../middlewares/auth';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: UserRole;
        pharmacie_id: string | null;
      };
    }
  }
}

export {};
