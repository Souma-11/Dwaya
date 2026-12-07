// ============================================================
// DWAYA – Stock simulé (démo hors-ligne de l'Écran 8)
// Actif uniquement si USE_MOCK_STOCK = true (voir constants/index.ts).
// À supprimer quand l'API F6 de Dev 1 est déployée.
// ============================================================
import {Medicament, MedicamentStatut} from '../types';

export const MOCK_PHARMACIE_ID = '00000000-0000-0000-0000-000000000001';

const HOUR = 3600 * 1000;
const ago = (h: number) => new Date(Date.now() - h * HOUR).toISOString();

// Horodatages dynamiques (relatifs à maintenant), comme le seed exigé par le plan.
const seed = (): Medicament[] =>
  [
    ['Doliprane 1000 mg', 'Paracétamol', '1000 mg', 'Comprimé', 'DISPONIBLE', 0.5],
    ['Augmentin 1 g', 'Amoxicilline / Acide clavulanique', '1 g', 'Comprimé', 'DISPONIBLE', 5],
    ['Glucophage 850 mg', 'Metformine', '850 mg', 'Comprimé', 'RUPTURE', 1],
    ['Ventoline 100 µg', 'Salbutamol', '100 µg', 'Aérosol', 'A_CONFIRMER', 6],
    ['Lovenox 4000 UI', 'Énoxaparine', '4000 UI', 'Injectable', 'DISPONIBLE', 2],
    ['Tahor 20 mg', 'Atorvastatine', '20 mg', 'Comprimé', 'RUPTURE', 8],
    ['Spasfon', 'Phloroglucinol', '80 mg', 'Comprimé', 'DISPONIBLE', 0.2],
    ['Insuline Lantus', 'Insuline glargine', '100 UI/mL', 'Stylo', 'A_CONFIRMER', 12],
  ].map(([nom, dci, dosage, forme, statut, h], i) => ({
    id: `mock-med-${i + 1}`,
    nom: nom as string,
    dci: dci as string,
    dosage: dosage as string,
    forme: forme as string,
    statut: statut as MedicamentStatut,
    verifieLe: ago(h as number),
    pharmacieId: MOCK_PHARMACIE_ID,
  }));

let stock: Medicament[] = seed();
let latency = 350;
let failNext: {status: number; message: string} | null = null;

export class MockStockError extends Error {
  response: {status: number; data: {message: string}};
  constructor(status: number, message: string) {
    super(message);
    this.response = {status, data: {message}};
  }
}

const wait = () => new Promise<void>(resolve => setTimeout(resolve, latency));
const guard = (pharmacieId: string) => {
  if (failNext) {
    const f = failNext;
    failNext = null;
    throw new MockStockError(f.status, f.message);
  }
  // Même règle que le serveur : un pharmacien n'accède qu'à SA pharmacie.
  if (pharmacieId !== MOCK_PHARMACIE_ID) {
    throw new MockStockError(403, 'Accès refusé');
  }
};

export const mockStock = {
  async getMedicaments(pharmacieId: string): Promise<Medicament[]> {
    await wait();
    guard(pharmacieId);
    return stock.map(m => ({...m})).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  },
  async updateStatut(pharmacieId: string, medicamentId: string, statut: MedicamentStatut): Promise<Medicament> {
    await wait();
    guard(pharmacieId);
    const idx = stock.findIndex(m => m.id === medicamentId);
    if (idx === -1) {
      throw new MockStockError(404, 'Médicament introuvable');
    }
    stock[idx] = {...stock[idx], statut, verifieLe: new Date().toISOString()};
    return {...stock[idx]};
  },
};

// Utilitaires de test
export const __resetMockStock = () => {
  stock = seed();
  failNext = null;
};
export const __setMockLatency = (ms: number) => {
  latency = ms;
};
export const __failNextCall = (status: number, message: string) => {
  failNext = {status, message};
};
