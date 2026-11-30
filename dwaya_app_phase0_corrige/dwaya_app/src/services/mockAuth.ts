// ============================================================
// DWAYA – Authentification simulée (démo hors-ligne)
// Actif uniquement si USE_MOCK_AUTH = true (voir constants/index.ts).
// À supprimer quand l'API F1 de Dev 1 est déployée.
// ============================================================
import {LoginPayload, RegisterPayload, Session, User} from '../types';

interface MockAccount extends User {
  password: string;
}

const accounts: MockAccount[] = [
  {id: 'mock-salma', nom: 'Ben Salah', prenom: 'Salma', email: 'salma@dwaya.tn', password: 'password123', role: 'PATIENT'},
  {id: 'mock-karim', nom: 'Ben Salah', prenom: 'Karim', email: 'karim@dwaya.tn', password: 'password123', role: 'AIDANT'},
  {
    id: '00000000-0000-0000-0000-000000000002',
    nom: 'Ben Ali',
    prenom: 'Sami',
    email: 'sami.benali@dwaya.tn',
    password: 'password123',
    role: 'PHARMACIEN',
    pharmacieId: '00000000-0000-0000-0000-000000000001',
  },
];

const wait = (ms = 350) => new Promise<void>(resolve => setTimeout(resolve, ms));
const strip = ({password: _p, ...user}: MockAccount): User => user;

export class MockAuthError extends Error {}

export const mockLogin = async ({email, password}: LoginPayload): Promise<Session> => {
  await wait();
  const acc = accounts.find(a => a.email.toLowerCase() === email.trim().toLowerCase());
  if (!acc || acc.password !== password) {
    throw new MockAuthError('Identifiants incorrects');
  }
  return {user: strip(acc), token: `mock-token-${acc.id}`};
};

export const mockRegister = async (p: RegisterPayload): Promise<Session> => {
  await wait();
  if (accounts.some(a => a.email.toLowerCase() === p.email.trim().toLowerCase())) {
    throw new MockAuthError('Cet e-mail est déjà utilisé');
  }
  // Un PHARMACIEN inscrit n'est rattaché à aucune officine (règle du plan : rattachement côté serveur uniquement).
  const acc: MockAccount = {
    id: `mock-${Date.now()}`,
    nom: p.nom.trim(),
    prenom: p.prenom.trim(),
    email: p.email.trim(),
    password: p.password,
    role: p.role,
  };
  accounts.push(acc);
  return {user: strip(acc), token: `mock-token-${acc.id}`};
};
