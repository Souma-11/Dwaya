import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {store} from '../src/store';
import EspacePharmacienScreen from '../src/screens/pharmacien/EspacePharmacienScreen';
import {login, logout} from '../src/store/slices/authSlice';
import {authService} from '../src/services/authService';
import {__resetMockStock, __setMockLatency, MOCK_PHARMACIE_ID} from '../src/services/mockStock';

jest.mock('../src/constants', () => ({
  ...jest.requireActual('../src/constants'),
  USE_MOCK_STOCK: true,
}));

jest.mock('../src/fcm/session', () => ({
  arreterSessionFcm: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-native-safe-area-context', () => {
  const R = require('react');
  const {View} = require('react-native');
  return {
    SafeAreaView: (p: any) => R.createElement(View, p),
    SafeAreaProvider: (p: any) => R.createElement(View, p),
  };
});

type R = ReactTestRenderer.ReactTestRenderer;
const flush = () =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(r => setTimeout(r, 20));
  });
const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join('') : typeof c === 'string' || typeof c === 'number' ? String(c) : '';
const json = (r: R) => r.root.findAllByType(Text).map(t => flat(t.props.children)).join(' | ');
const press = async (r: R, label: string) => {
  const node = r.root.findAll(
    n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  )[0];
  expect(node).toBeDefined();
  await ReactTestRenderer.act(async () => {
    node.props.onPress();
  });
  await flush();
};

describe('Parcours de Dr Sami (Écran 8)', () => {
  let r: R;

  beforeEach(async () => {
    __resetMockStock();
    __setMockLatency(0);

    jest.spyOn(authService, 'login').mockResolvedValue({
      token: 'mock-jwt-token',
      user: {
        id: '10000000-0000-4000-8000-000000000003',
        nom: 'Ben Ali',
        prenom: 'Dr Sami',
        email: 'sami@dwaya.tn',
        role: 'PHARMACIEN',
        pharmacieId: MOCK_PHARMACIE_ID,
      },
    } as any);
    jest.spyOn(authService, 'logout').mockResolvedValue(undefined);

    await ReactTestRenderer.act(async () => {
      await store.dispatch(login({email: 'sami@dwaya.tn', password: 'Password123!'}));
    });
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}>
          <EspacePharmacienScreen />
        </Provider>,
      );
    });
    await flush();
  });

  afterEach(async () => {
    await ReactTestRenderer.act(async () => {
      r.unmount();
      await store.dispatch(logout());
    });
    jest.restoreAllMocks();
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
    expect(json(r)).toContain('Doliprane 1000 mg : Rupture');
  });

  it('filtre la liste avec les chips', async () => {
    await press(r, 'Filtre Rupture, 2 médicament(s)');
    const s = json(r);
    expect(s).toContain('Glucophage 850 mg');
    expect(s).not.toContain('Doliprane 1000 mg');
  });

  it('la déconnexion vide les données de la pharmacie', async () => {
    await ReactTestRenderer.act(async () => {
      await store.dispatch(logout());
    });
    expect(store.getState().medicaments.medicaments).toEqual([]);
    expect(store.getState().auth.user).toBeNull();
  });
});