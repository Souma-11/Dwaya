import {configureStore} from '@reduxjs/toolkit';
import reducer, {
  fetchMedicaments,
  updateStatutMedicament,
  filterMedicaments,
  countByStatut,
} from '../src/store/slices/medicamentSlice';
import {__failNextCall, __resetMockStock, __setMockLatency, MOCK_PHARMACIE_ID} from '../src/services/mockStock';
import {USE_MOCK_STOCK} from '../src/constants';

const makeStore = () => configureStore({reducer: {medicaments: reducer}});
const describeMock = USE_MOCK_STOCK ? describe : describe.skip;

describeMock('medicamentSlice (stock simulé)', () => {
  beforeEach(() => {
    __resetMockStock();
    __setMockLatency(0);
  });

  it('charge la liste triée par nom', async () => {
    const store = makeStore();
    await store.dispatch(fetchMedicaments(MOCK_PHARMACIE_ID));
    const noms = store.getState().medicaments.medicaments.map(m => m.nom);
    expect(noms.length).toBe(8);
    expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, 'fr')));
  });

  it('refuse l\'accès au stock d\'une autre pharmacie (403)', async () => {
    const store = makeStore();
    await store.dispatch(fetchMedicaments('autre-pharmacie'));
    expect(store.getState().medicaments.error).toContain('Accès refusé');
    expect(store.getState().medicaments.medicaments).toEqual([]);
  });

  it('met à jour le statut en une touche et renouvelle verifieLe', async () => {
    const store = makeStore();
    await store.dispatch(fetchMedicaments(MOCK_PHARMACIE_ID));
    const m = store.getState().medicaments.medicaments.find(x => x.statut === 'DISPONIBLE')!;
    const avant = m.verifieLe;
    await new Promise<void>(r => setTimeout(r, 5));
    await store.dispatch(updateStatutMedicament({pharmacieId: MOCK_PHARMACIE_ID, medicamentId: m.id, statut: 'RUPTURE'}));
    const apres = store.getState().medicaments.medicaments.find(x => x.id === m.id)!;
    expect(apres.statut).toBe('RUPTURE');
    expect(new Date(apres.verifieLe).getTime()).toBeGreaterThan(new Date(avant).getTime());
    expect(store.getState().medicaments.notice).toContain('Rupture');
    expect(store.getState().medicaments.isUpdating[m.id]).toBeUndefined();
  });

  it('affiche le nouveau statut immédiatement (optimiste)', async () => {
    __setMockLatency(50);
    const store = makeStore();
    await store.dispatch(fetchMedicaments(MOCK_PHARMACIE_ID));
    const m = store.getState().medicaments.medicaments[0];
    const cible = m.statut === 'RUPTURE' ? 'DISPONIBLE' : 'RUPTURE';
    const p = store.dispatch(updateStatutMedicament({pharmacieId: MOCK_PHARMACIE_ID, medicamentId: m.id, statut: cible}));
    expect(store.getState().medicaments.medicaments.find(x => x.id === m.id)!.statut).toBe(cible);
    expect(store.getState().medicaments.isUpdating[m.id]).toBe(true);
    await p;
  });

  it('revient en arrière et signale l\'erreur si le serveur refuse', async () => {
    const store = makeStore();
    await store.dispatch(fetchMedicaments(MOCK_PHARMACIE_ID));
    const m = store.getState().medicaments.medicaments[0];
    const avant = {statut: m.statut, verifieLe: m.verifieLe};
    __failNextCall(403, 'Accès refusé');
    const cible = m.statut === 'RUPTURE' ? 'DISPONIBLE' : 'RUPTURE';
    await store.dispatch(updateStatutMedicament({pharmacieId: MOCK_PHARMACIE_ID, medicamentId: m.id, statut: cible}));
    const apres = store.getState().medicaments.medicaments.find(x => x.id === m.id)!;
    expect(apres.statut).toBe(avant.statut);
    expect(apres.verifieLe).toBe(avant.verifieLe);
    expect(store.getState().medicaments.updateError).toContain('Accès refusé');
    expect(store.getState().medicaments.isUpdating[m.id]).toBeUndefined();
  });

  it('ignore une 2e touche pendant qu\'une mise à jour est en cours', async () => {
    __setMockLatency(30);
    const store = makeStore();
    await store.dispatch(fetchMedicaments(MOCK_PHARMACIE_ID));
    const m = store.getState().medicaments.medicaments[0];
    const arg = {pharmacieId: MOCK_PHARMACIE_ID, medicamentId: m.id};
    const p1 = store.dispatch(updateStatutMedicament({...arg, statut: 'RUPTURE'}));
    const p2 = store.dispatch(updateStatutMedicament({...arg, statut: 'DISPONIBLE'}));
    await Promise.all([p1, p2]);
    expect(p2.arg.statut).toBe('DISPONIBLE');
    expect(store.getState().medicaments.medicaments.find(x => x.id === m.id)!.statut).toBe('RUPTURE');
  });
});

describe('filtres et compteurs', () => {
  const list: any[] = [
    {id: '1', nom: 'Doliprane', dci: 'Paracétamol', statut: 'DISPONIBLE'},
    {id: '2', nom: 'Ventoline', dci: 'Salbutamol', statut: 'A_CONFIRMER'},
    {id: '3', nom: 'Tahor', dci: 'Atorvastatine', statut: 'RUPTURE'},
  ];
  it('compte par statut', () => {
    expect(countByStatut(list)).toEqual({TOUS: 3, DISPONIBLE: 1, RUPTURE: 1, A_CONFIRMER: 1});
  });
  it('filtre par statut', () => {
    expect(filterMedicaments(list, '', 'RUPTURE').map(m => m.id)).toEqual(['3']);
  });
  it('cherche par nom ou DCI sans tenir compte des accents ni de la casse', () => {
    expect(filterMedicaments(list, 'paracetamol', 'TOUS').map(m => m.id)).toEqual(['1']);
    expect(filterMedicaments(list, 'VENTO', 'TOUS').map(m => m.id)).toEqual(['2']);
  });
});
