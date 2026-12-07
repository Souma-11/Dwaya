import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {store} from '../src/store';
import EspacePharmacienScreen from '../src/screens/pharmacien/EspacePharmacienScreen';
import {login, logout} from '../src/store/slices/authSlice';
import {__resetMockStock, __setMockLatency} from '../src/services/mockStock';

// Ces tests couvrent les parcours MOBILE en mode démo (mocks locaux), sans serveur :
// on force USE_MOCK_AUTH / USE_MOCK_STOCK à true même si les constants passés à false
// après la livraison de l'API de Dev 1 (sinon le login tenterait un vrai appel HTTP).
jest.mock('../src/constants', () => ({
  ...jest.requireActual('../src/constants'),
  USE_MOCK_AUTH: true,
  USE_MOCK_STOCK: true,
  USE_MOCK_PARTAGE: true,
}));

jest.mock('react-native-safe-area-context', () => {
  const R = require('react');
  const {View} = require('react-native');
  return {SafeAreaView: (p: any) => R.createElement(View, p), SafeAreaProvider: (p: any) => R.createElement(View, p)};
});

type R = ReactTestRenderer.ReactTestRenderer;
const flush = () => ReactTestRenderer.act(async () => { await new Promise<void>(r => setTimeout(r, 20)); });
const flat = (c: any): string => (Array.isArray(c) ? c.map(flat).join('') : typeof c === 'string' || typeof c === 'number' ? String(c) : '');
const json = (r: R) => r.root.findAllByType(Text).map(t => flat(t.props.children)).join(' | ');
const press = async (r: R, label: string) => {
  const node = r.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  expect(node).toBeDefined();
  await ReactTestRenderer.act(async () => { node.props.onPress(); });
  await flush();
};

describe('Parcours de Dr Sami (Écran 8)', () => {
  let r: R;
  beforeEach(async () => {
    __resetMockStock();
    __setMockLatency(0);
    await ReactTestRenderer.act(async () => {
      await store.dispatch(login({email: 'sami.benali@dwaya.tn', password: 'password123'}));
    });
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><EspacePharmacienScreen /></Provider>);
    });
    await flush();
  });
  afterEach(async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); await store.dispatch(logout()); });
  });

  it('affiche la liste du stock de sa pharmacie avec les compteurs', () => {
    const s = json(r);
    expect(s).toContain('Doliprane 1000 mg');
    expect(s).toContain('Tous (8)');
    expect(s).toContain('Vérifié');
  });

  it('change un statut en une touche et confirme', async () => {
    await press(r, 'Doliprane 1000 mg : Rupture');
    expect(store.getState().medicaments.medicaments.find(m => m.nom === 'Doliprane 1000 mg')!.statut).toBe('RUPTURE');
    expect(json(r)).toContain('Doliprane 1000 mg : Rupture'); // message de confirmation
  });

  it('filtre la liste avec les chips', async () => {
    await press(r, /* chip Rupture */ 'Filtre Rupture, 2 médicament(s)');
    const s = json(r);
    expect(s).toContain('Glucophage 850 mg');
    expect(s).not.toContain('Doliprane 1000 mg');
  });

  it('la déconnexion vide les données de la pharmacie', async () => {
    await ReactTestRenderer.act(async () => { await store.dispatch(logout()); });
    expect(store.getState().medicaments.medicaments).toEqual([]);
    expect(store.getState().auth.user).toBeNull();
  });
});
