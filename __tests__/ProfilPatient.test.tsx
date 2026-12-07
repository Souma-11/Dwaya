// ============================================================
// DWAYA – Tests du parcours de Salma (Accueil + Écran 7 – F7)
// Invitation d'un aidant déjà inscrit, statut du lien, révocation.
// ============================================================
import React from 'react';
import {Alert, Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {store} from '../src/store';
import EspacePatientScreen from '../src/screens/patient/EspacePatientScreen';
import ProfilPatientScreen from '../src/screens/patient/ProfilPatientScreen';
import {login, logout} from '../src/store/slices/authSlice';
import {__resetMockPartage, __setMockLatency, __forceLien} from '../src/services/mockPartage';

// Parcours mobile en mode démo (mocks locaux), sans serveur ni API.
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
const saisir = async (r: R, label: string, texte: string) => {
  const node = r.root.findAll(n => n.props.accessibilityLabel === label && n.props.onChangeText)[0];
  expect(node).toBeDefined();
  await ReactTestRenderer.act(async () => { node.props.onChangeText(texte); });
  await flush();
};

const navProfil = {goBack: jest.fn(), navigate: jest.fn()} as any;
const routeProfil = {key: 'ProfilPatient', name: 'ProfilPatient'} as any;
const navAccueil = {goBack: jest.fn(), navigate: jest.fn()} as any;
const routeAccueil = {key: 'AccueilPatient', name: 'AccueilPatient'} as any;

describe('Parcours de Salma (Accueil patient + Écran 7)', () => {
  let r!: R;
  beforeEach(async () => {
    __resetMockPartage();
    __setMockLatency(0);
    navAccueil.navigate.mockClear();
    navProfil.goBack.mockClear();
    await ReactTestRenderer.act(async () => {
      await store.dispatch(login({email: 'salma@dwaya.tn', password: 'password123'}));
    });
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}><EspacePatientScreen navigation={navAccueil} route={routeAccueil} /></Provider>,
      );
    });
    await flush();
  });
  afterEach(async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); await store.dispatch(logout()); });
  });

  it('l\u2019accueil patient présente les fonctions et l\u2019accès à l\u2019Écran 7', () => {
    const s = json(r);
    expect(s).toContain('Mon profil & partage');
    expect(s).toContain('Recherche');
    expect(s).toContain('Planning et rappels');
    expect(s).toContain('Gérer mon partage aidant');
  });

  it('la carte profil ouvre l\u2019Écran 7', async () => {
    await press(r, 'Ouvrir mon profil et le partage avec mon aidant');
    expect(navAccueil.navigate).toHaveBeenCalledWith('ProfilPatient');
  });
});

describe('Écran 7 : Profil et partage (invitation / révocation)', () => {
  let r!: R;
  beforeEach(async () => {
    __resetMockPartage();
    __setMockLatency(0);
    navProfil.goBack.mockClear();
    await ReactTestRenderer.act(async () => {
      await store.dispatch(login({email: 'salma@dwaya.tn', password: 'password123'}));
    });
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}><ProfilPatientScreen navigation={navProfil} route={routeProfil} /></Provider>,
      );
    });
    await flush();
  });
  afterEach(async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); await store.dispatch(logout()); });
  });

  it('affiche l\u2019identité et le formulaire d\u2019invitation sans lien', () => {
    const s = json(r);
    expect(s).toContain('Salma Ben Salah');
    expect(s).toContain('Partage avec un aidant');
    expect(s).toContain('Inviter cet aidant');
  });

  it('refuse un e-mail invalide sans envoyer d\u2019invitation', async () => {
    await saisir(r, 'Adresse e-mail de l\u2019aidant', 'pas-un-email');
    await press(r, 'Inviter cet aidant');
    expect(json(r)).toContain('Adresse e-mail invalide');
    expect(store.getState().partage.lien).toBeNull();
  });

  it('invite Karim et affiche le lien EN_ATTENTE', async () => {
    await saisir(r, 'Adresse e-mail de l\u2019aidant', 'karim@dwaya.tn');
    await press(r, 'Inviter cet aidant');
    await flush();
    const s = json(r);
    expect(s).toContain('Invitation envoyée à karim@dwaya.tn');
    expect(s).toContain("Annuler l'invitation");
    expect(store.getState().partage.lien?.statut).toBe('EN_ATTENTE');
  });

  it('signale un e-mail sans compte Aidant inscrit', async () => {
    await saisir(r, 'Adresse e-mail de l\u2019aidant', 'inconnu@dwaya.tn');
    await press(r, 'Inviter cet aidant');
    expect(json(r)).toContain('Aucun compte Aidant inscrit avec cet e-mail.');
  });

  it('révocation immédiate d\u2019un lien ACCEPTE', async () => {
    __forceLien('mock-salma', 'mock-karim', 'ACCEPTE');
    await ReactTestRenderer.act(async () => { r.unmount(); });
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}><ProfilPatientScreen navigation={navProfil} route={routeProfil} /></Provider>,
      );
    });
    await flush();
    const s = json(r);
    expect(s).toContain('Karim Ben Salah');
    expect(s).toContain("Révoquer l'accès");

    const alertSpy = jest.spyOn(Alert, 'alert');
    await press(r, "Révoquer l'accès de l'aidant");
    expect(alertSpy).toHaveBeenCalled();
    const buttons = alertSpy.mock.calls[0][2] as any[] | undefined;
    await ReactTestRenderer.act(async () => { buttons?.find(b => b.text === 'Révoquer')?.onPress?.(); });
    await flush();
    expect(json(r)).toContain('Accès révoqué');
    expect(store.getState().partage.lien).toBeNull();
    expect(json(r)).toContain('Inviter cet aidant'); // retour au formulaire
    alertSpy.mockRestore();
  });
});
