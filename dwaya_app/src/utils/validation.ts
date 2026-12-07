// ============================================================
// DWAYA – Validation des formulaires (Écrans 1 et 2)
// ============================================================
import {RegisterPayload} from '../types';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN = 8;

export type Errors<T extends string> = Partial<Record<T, string>>;

export const validateLogin = (email: string, password: string): Errors<'email' | 'password'> => {
  const errors: Errors<'email' | 'password'> = {};
  if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Adresse e-mail invalide';
  }
  if (!password) {
    errors.password = 'Mot de passe requis';
  }
  return errors;
};

export type RegisterForm = Omit<RegisterPayload, 'consentement'> & {confirmation: string; consentement: boolean};

export const validateRegister = (f: RegisterForm): Errors<'prenom' | 'nom' | 'email' | 'password' | 'confirmation' | 'consentement'> => {
  const errors: Errors<'prenom' | 'nom' | 'email' | 'password' | 'confirmation' | 'consentement'> = {};
  if (!f.prenom.trim()) {
    errors.prenom = 'Prénom requis';
  }
  if (!f.nom.trim()) {
    errors.nom = 'Nom requis';
  }
  if (!EMAIL_RE.test(f.email.trim())) {
    errors.email = 'Adresse e-mail invalide';
  }
  if (f.password.length < PASSWORD_MIN) {
    errors.password = `Au moins ${PASSWORD_MIN} caractères`;
  }
  if (f.confirmation !== f.password) {
    errors.confirmation = 'Les mots de passe ne correspondent pas';
  }
  if (!f.consentement) {
    errors.consentement = 'Votre consentement est nécessaire pour créer un compte';
  }
  return errors;
};
