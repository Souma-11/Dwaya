// ============================================================
// DWAYA – Partage aidant simulé (démo hors-ligne F7 – Écrans 7 et 9)
// Actif uniquement si USE_MOCK_PARTAGE = true (voir constants/index.ts).
// À supprimer quand l'API F7 de Dev 1 est déployée (docs/CONTRAT_API_F7.md).
// Règles du plan reproduites : invitation vers un aidant DÉJÀ inscrit,
// un seul lien par aidant (UNIQUE(aidant_id)), révocation/refus immédiats,
// planning strictement en lecture seule pour l'aidant (SEC-04).
// ============================================================
import {LienStatut, PlanningPartage, Prise, PriseStatut} from '../types';

interface MockPersonne {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: 'PATIENT' | 'AIDANT';
}

const utilisateurs: MockPersonne[] = [
  {id: 'mock-salma', prenom: 'Salma', nom: 'Ben Salah', email: 'salma@dwaya.tn', role: 'PATIENT'},
  {id: 'mock-karim', prenom: 'Karim', nom: 'Ben Salah', email: 'karim@dwaya.tn', role: 'AIDANT'},
];

interface MockLien {
  id: string;
  patientId: string;
  aidantId: string;
  statut: LienStatut;
  creeLe: string;
}

let liens: MockLien[] = [];
let latency = 350;
let failNext: {status: number; message: string} | null = null;
let lienCounter = 0;

export class MockPartageError extends Error {
  response: {status: number; data: {message: string}};
  constructor(status: number, message: string) {
    super(message);
    this.response = {status, data: {message}};
  }
}

const wait = () => new Promise<void>(resolve => setTimeout(resolve, latency));
const guard = () => {
  if (failNext) {
    const f = failNext;
    failNext = null;
    throw new MockPartageError(f.status, f.message);
  }
};

// ---------- Planning de démonstration (fil rouge : la Metformine de Salma) ----------
const MIN = 60 * 1000;
const HOUR = 60 * MIN;

/** Une prise passée de plus d'une heure est PRIS, celle de l'heure écoulée est A_PRENDRE (cron), les suivantes PREVU. */
const statutPrise = (heureISO: string, now: number): PriseStatut => {
  const t = new Date(heureISO).getTime();
  if (t <= now - HOUR) {
    return 'PRIS';
  }
  if (t <= now) {
    return 'A_PRENDRE';
  }
  return 'PREVU';
};

/** Partie date AAAA-MM-JJ à l'heure de Tunis (UTC+1 constant). */
const jourTunis = (ms: number): string =>
  new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));

let priseCounter = 0;

const prise = (datePart: string, heure: string, medicamentNom: string, dosage: string, serieId: string, now: number): Prise => {
  const heureISO = new Date(`${datePart}T${heure}:00+01:00`).toISOString();
  priseCounter += 1;
  return {
    id: `mock-prise-${priseCounter}`,
    serieId,
    medicamentNom,
    dosage,
    heurePrevue: heureISO,
    statut: statutPrise(heureISO, now),
    rappelActif: true,
  };
};

/** Planning sur 3 jours : Metformine 3 fois par jour + Tahor et Ventoline (comme l'Écran 5 de Dev 4). */
const seedPlanning = (patientId: string): PlanningPartage => {
  const now = Date.now();
  const jour0 = jourTunis(now);
  const jour1 = jourTunis(now + 24 * HOUR);
  const jour2 = jourTunis(now + 48 * HOUR);
  priseCounter = 0;
  const prises: Prise[] = [
    prise(jour0, '08:00', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour0, '14:00', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour0, '19:30', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour0, '21:00', 'Ventoline 100 µg', '100 µg', 'mock-serie-ventoline', now),
    prise(jour1, '08:00', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour1, '09:00', 'Tahor 20 mg', '20 mg', 'mock-serie-tahor', now),
    prise(jour1, '14:00', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour1, '19:30', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour2, '08:00', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour2, '14:00', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
    prise(jour2, '19:30', 'Glucophage 850 mg', '850 mg', 'mock-serie-metformine', now),
  ];
  const salma = utilisateurs.find(u => u.id === patientId) ?? utilisateurs[0];
  return {
    patient: {id: salma.id, prenom: salma.prenom, nom: salma.nom},
    prises,
    genereLe: new Date(now).toISOString(),
  };
};

// ---------- Opérations du mock ----------
const personne = (id: string): MockPersonne => utilisateurs.find(u => u.id === id) as MockPersonne;

const lienVuePatient = (l: MockLien) => ({...l, patient: undefined, aidant: personne(l.aidantId)});
const lienVueAidant = (l: MockLien) => ({...l, aidant: undefined, patient: personne(l.patientId)});

export const mockPartage = {
  /** GET /liens-aidant/moi — le lien de l'utilisateur connecté (PATIENT ou AIDANT), null si aucun. */
  async getMonLien(user: {id: string; role: string}): Promise<any | null> {
    await wait();
    guard();
    const lien =
      user.role === 'PATIENT'
        ? liens.find(l => l.patientId === user.id)
        : liens.find(l => l.aidantId === user.id);
    if (!lien) {
      return null;
    }
    return user.role === 'PATIENT' ? lienVuePatient(lien) : lienVueAidant(lien);
  },

  /** POST /liens-aidant — le PATIENT invite un AIDANT déjà inscrit par e-mail. */
  async inviter(user: {id: string; role: string}, email: string): Promise<any> {
    await wait();
    guard();
    if (user.role !== 'PATIENT') {
      throw new MockPartageError(403, 'Seul un patient peut inviter un aidant.');
    }
    const cible = utilisateurs.find(
      u => u.role === 'AIDANT' && u.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!cible) {
      throw new MockPartageError(404, 'Aucun compte Aidant inscrit avec cet e-mail.');
    }
    if (liens.some(l => l.patientId === user.id)) {
      throw new MockPartageError(409, 'Vous avez déjà un lien avec un aidant. Révoquez-le avant d\'inviter.');
    }
    if (liens.some(l => l.aidantId === cible.id)) {
      throw new MockPartageError(409, 'Cet aidant suit déjà le planning d\'un patient.');
    }
    lienCounter += 1;
    const lien: MockLien = {
      id: `mock-lien-${lienCounter}`,
      patientId: user.id,
      aidantId: cible.id,
      statut: 'EN_ATTENTE',
      creeLe: new Date().toISOString(),
    };
    liens.push(lien);
    return lienVuePatient(lien);
  },

  /** POST /liens-aidant/:id/accepter — l'AIDANT accepte son invitation EN_ATTENTE. */
  async accepter(user: {id: string; role: string}, lienId: string): Promise<any> {
    await wait();
    guard();
    const lien = liens.find(l => l.id === lienId && l.aidantId === user.id);
    if (!lien) {
      throw new MockPartageError(404, 'Aucune invitation à accepter.');
    }
    lien.statut = 'ACCEPTE';
    return lienVueAidant(lien);
  },

  /** DELETE /liens-aidant/:id — révocation (patient) ou refus (aidant), la ligne disparaît. */
  async supprimer(user: {id: string; role: string}, lienId: string): Promise<void> {
    await wait();
    guard();
    const idx = liens.findIndex(
      l => l.id === lienId && (l.patientId === user.id || l.aidantId === user.id),
    );
    if (idx === -1) {
      throw new MockPartageError(404, 'Aucun lien à supprimer.');
    }
    liens.splice(idx, 1); // révocation immédiate : coupé sans délai
  },

  /** GET /partage/planning — l'AIDANT lit le planning du patient lié, si son lien est ACCEPTE. */
  async getPlanningPartage(user: {id: string; role: string}): Promise<PlanningPartage> {
    await wait();
    guard();
    if (user.role !== 'AIDANT') {
      throw new MockPartageError(403, 'Seul un aidant peut consulter un planning partagé.');
    }
    const lien = liens.find(l => l.aidantId === user.id);
    if (!lien || lien.statut !== 'ACCEPTE') {
      // SEC-04 : lien EN_ATTENTE ou révoqué → lecture refusée.
      throw new MockPartageError(403, 'Accès refusé : le lien avec le patient n\'est pas actif.');
    }
    return seedPlanning(lien.patientId);
  },
};

// ---------- Utilitaires de test ----------
export const __resetMockPartage = () => {
  liens = [];
  latency = 350;
  failNext = null;
  lienCounter = 0;
  priseCounter = 0;
};
export const __setMockLatency = (ms: number) => {
  latency = ms;
};
export const __failNextCall = (status: number, message: string) => {
  failNext = {status, message};
};
/** Crée un lien existant (tests : ACCEPTE ou EN_ATTENTE sans passer par l'invitation). */
export const __forceLien = (patientId: string, aidantId: string, statut: LienStatut): MockLien => {
  lienCounter += 1;
  const lien: MockLien = {
    id: `mock-lien-${lienCounter}`,
    patientId,
    aidantId,
    statut,
    creeLe: new Date().toISOString(),
  };
  liens.push(lien);
  return lien;
};
