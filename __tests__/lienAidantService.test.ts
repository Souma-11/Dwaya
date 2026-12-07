// ============================================================
// DWAYA – Tests du service F7 (mockPartage + normalisation)
// Règles du plan reproduites par le mock : aidant déjà inscrit,
// UNIQUE(aidant_id), révocation immédiate, lecture SEC-04.
// ============================================================
import {
  mockPartage,
  MockPartageError,
  __resetMockPartage,
  __setMockLatency,
  __forceLien,
  __failNextCall,
} from '../src/services/mockPartage';
import {normalizeLien, normalizePlanning} from '../src/services/lienAidantService';
import {User} from '../src/types';

const salma: User = {id: 'mock-salma', prenom: 'Salma', nom: 'Ben Salah', email: 'salma@dwaya.tn', role: 'PATIENT'};
const karim: User = {id: 'mock-karim', prenom: 'Karim', nom: 'Ben Salah', email: 'karim@dwaya.tn', role: 'AIDANT'};

const statusOf = (p: Promise<any>): Promise<number> =>
  p.catch((e: MockPartageError) => e.response.status);

beforeEach(() => {
  __resetMockPartage();
  __setMockLatency(0);
});

describe('Règles F7 du mock (identiques au contrat API)', () => {
  it('un patient invite un aidant déjà inscrit → EN_ATTENTE', async () => {
    const lien = await mockPartage.inviter(salma, '  Karim@Dwaya.tn  ');
    expect(lien.statut).toBe('EN_ATTENTE');
    expect(lien.aidant?.email).toBe('karim@dwaya.tn');
    expect(lien.patient).toBeUndefined(); // vue patient : seul l'aidant est exposé
  });

  it("refuse un e-mail sans compte Aidant inscrit (404)", async () => {
    await expect(statusOf(mockPartage.inviter(salma, 'inconnu@dwaya.tn'))).resolves.toBe(404);
  });

  it('un patient ne peut pas avoir deux liens (409)', async () => {
    await mockPartage.inviter(salma, 'karim@dwaya.tn');
    await expect(statusOf(mockPartage.inviter(salma, 'karim@dwaya.tn'))).resolves.toBe(409);
  });

  it('un aidant ne suit qu\u2019un seul patient (UNIQUE aidant_id → 409)', async () => {
    __forceLien('autre-patient', karim.id, 'ACCEPTE');
    await expect(statusOf(mockPartage.inviter(salma, 'karim@dwaya.tn'))).resolves.toBe(409);
  });

  it('l\u2019aidant accepte son invitation → ACCEPTE', async () => {
    const cree = await mockPartage.inviter(salma, 'karim@dwaya.tn');
    const accepte = await mockPartage.accepter(karim, cree.id);
    expect(accepte.statut).toBe('ACCEPTE');
    expect(accepte.patient?.prenom).toBe('Salma'); // vue aidant : le patient est exposé
  });

  it('accepter sans invitation → 404', async () => {
    await expect(statusOf(mockPartage.accepter(karim, 'mock-lien-999'))).resolves.toBe(404);
  });

  it('le planning est refusé sans lien ACCEPTE (SEC-04 → 403)', async () => {
    await expect(statusOf(mockPartage.getPlanningPartage(karim))).resolves.toBe(403);
    await mockPartage.inviter(salma, 'karim@dwaya.tn'); // EN_ATTENTE
    await expect(statusOf(mockPartage.getPlanningPartage(karim))).resolves.toBe(403);
  });

  it('le planning est livré après acceptation (lecture seule, statuts valides)', async () => {
    const cree = await mockPartage.inviter(salma, 'karim@dwaya.tn');
    await mockPartage.accepter(karim, cree.id);
    const planning = await mockPartage.getPlanningPartage(karim);
    expect(planning.patient.prenom).toBe('Salma');
    expect(planning.prises.length).toBeGreaterThan(0);
    for (const p of planning.prises) {
      expect(['PREVU', 'A_PRENDRE', 'PRIS']).toContain(p.statut);
      expect(p.medicamentNom.length).toBeGreaterThan(0);
    }
    expect(planning.prises.some(p => p.medicamentNom.includes('Glucophage'))).toBe(true);
  });

  it('la révocation par le patient supprime le lien immédiatement', async () => {
    const cree = await mockPartage.inviter(salma, 'karim@dwaya.tn');
    await mockPartage.accepter(karim, cree.id);
    await mockPartage.supprimer(salma, cree.id);
    await expect(mockPartage.getMonLien(salma)).resolves.toBeNull();
    await expect(mockPartage.getMonLien(karim)).resolves.toBeNull();
    await expect(statusOf(mockPartage.getPlanningPartage(karim))).resolves.toBe(403);
  });

  it('un aidant ne peut pas inviter (SEC-03 → 403)', async () => {
    await expect(statusOf(mockPartage.inviter(karim, 'karim@dwaya.tn'))).resolves.toBe(403);
  });

  it('failNext simule une panne serveur pour les écrans d\u2019erreur (une seule fois)', async () => {
    __failNextCall(403, 'Accès refusé : le lien avec le patient n\u2019est pas actif.');
    await expect(statusOf(mockPartage.getPlanningPartage(karim))).resolves.toBe(403);
    // Le fail n'arrive qu'une fois : avec un lien ACCEPTE, l'appel suivant réussit.
    __forceLien('mock-salma', 'mock-karim', 'ACCEPTE');
    await expect(mockPartage.getPlanningPartage(karim)).resolves.toBeDefined();
  });
});

describe('Normalisation des réponses API (noms snake_case de Dev 1)', () => {
  it('normalizeLien accepte cree_le et l\u2019objet aidant', () => {
    const lien = normalizeLien({
      id: 'l1',
      statut: 'EN_ATTENTE',
      cree_le: '2026-12-08T10:00:00.000Z',
      aidant: {id: 'a1', prenom: 'Karim', nom: 'Ben Salah', email: 'karim@dwaya.tn'},
    });
    expect(lien.creeLe).toBe('2026-12-08T10:00:00.000Z');
    expect(lien.aidant?.prenom).toBe('Karim');
    expect(lien.patient).toBeUndefined();
  });

  it('normalizePlanning mapte les prises (heure_prevue, medicament_nom, serie_id)', () => {
    const planning = normalizePlanning({
      patient: {id: 'p1', prenom: 'Salma', nom: 'Ben Salah'},
      genere_le: '2026-12-08T09:00:00.000Z',
      prises: [
        {
          id: 'prise-1',
          serie_id: 'serie-7',
          medicament_nom: 'Glucophage 850 mg',
          dosage: '850 mg',
          heure_prevue: '2026-12-08T07:00:00.000Z',
          statut: 'PRIS',
          rappel_actif: false,
        },
      ],
    });
    expect(planning.genereLe).toBe('2026-12-08T09:00:00.000Z');
    const p = planning.prises[0];
    expect(p.serieId).toBe('serie-7');
    expect(p.medicamentNom).toBe('Glucophage 850 mg');
    expect(p.heurePrevue).toBe('2026-12-08T07:00:00.000Z');
    expect(p.rappelActif).toBe(false);
  });
});
