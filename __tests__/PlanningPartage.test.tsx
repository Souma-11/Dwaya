// ============================================================
// DWAYA – Tests du parcours de Karim (Écran 9 – F7)
// Carte d'acceptation, planning en LECTURE SEULE, refus, SEC-04.
// ============================================================
import React from 'react';
import {Alert, Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {store} from '../src/store';
import PlanningPartageScreen from '../src/screens/aidant/PlanningPartageScreen';
import {login, logout} from '../src/store/slices/authSlice';
import {__resetMockPartage, __setMockLatency, __forceLien, __failNextCall} from '../src/services/mockPartage';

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

describe('Écran 9 : Planning partagé (vue Aidant)', () => {
  let r!: R;
  beforeEach(async () => {
    __resetMockPartage();
    __setMockLatency(0);
    await ReactTestRenderer.act(async () => {
      await store.dispatch(login({email: 'karim@dwaya.tn', password: 'password123'}));
    });
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><PlanningPartageScreen /></Provider>);
    });
    await flush();
  });
  afterEach(async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); await store.dispatch(logout()); });
  });

  it('sans lien : explique comment être invité (e-mail du compte aidant)', () => {
    const s = json(r);
    expect(s).toContain('Aucun lien avec un patient');
    expect(s).toContain('karim@dwaya.tn');
    expect(s).toContain('depuis son profil');
  });

  it('invitation EN_ATTENTE : carte d\u2019acceptation avec Accepter / Refuser', async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); });
    __forceLien('mock-salma', 'mock-karim', 'EN_ATTENTE');
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><PlanningPartageScreen /></Provider>);
    });
    await flush();
    const s = json(r);
    expect(s).toContain('Salma Ben Salah vous invite à suivre son planning');
    expect(s).toContain('lecture seule');
    expect(s).toContain("Accepter l'invitation");
    expect(s).toContain('Refuser');
    // Pas encore de planning : rien du contenu médical ne doit apparaître
    expect(s).not.toContain('Glucophage');
  });

  it('acceptation → planning en LECTURE SEULE, sans aucune action de modification', async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); });
    __forceLien('mock-salma', 'mock-karim', 'ACCEPTE');
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><PlanningPartageScreen /></Provider>);
    });
    await flush();
    const s = json(r);
    expect(s).toContain('Lecture seule');
    expect(s).toContain('Salma Ben Salah');
    expect(s).toContain('Glucophage 850 mg');
    // Statuts toujours doublés d'un libellé texte (accessibilité)
    expect(['Prévu', 'À prendre', 'Pris'].some(statut => s.includes(statut))).toBe(true);
    // Aucun bouton d'action sur les prises (SEC-03) : pas de « Marquer pris » ni de suppression
    expect(s).not.toContain('Marquer');
    expect(s).not.toContain('Supprimer');
    expect(store.getState().partage.planning?.prises.length).toBeGreaterThan(0);
  });

  it('refus de l\u2019invitation → plus de lien (ligne supprimée)', async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); });
    __forceLien('mock-salma', 'mock-karim', 'EN_ATTENTE');
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><PlanningPartageScreen /></Provider>);
    });
    await flush();
    const alertSpy = jest.spyOn(Alert, 'alert');
    await press(r, "Refuser l'invitation");
    expect(alertSpy).toHaveBeenCalled();
    const buttons = alertSpy.mock.calls[0][2] as any[] | undefined;
    await ReactTestRenderer.act(async () => { buttons?.find(b => b.text === 'Refuser')?.onPress?.(); });
    await flush();
    expect(json(r)).toContain('Aucun lien avec un patient');
    expect(store.getState().partage.lien).toBeNull();
    alertSpy.mockRestore();
  });

  it('SEC-04 : lecture refusée quand le serveur renvoie 403', async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); });
    __forceLien('mock-salma', 'mock-karim', 'ACCEPTE');
    __failNextCall(403, "Accès refusé : le lien avec le patient n'est pas actif.");
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><PlanningPartageScreen /></Provider>);
    });
    await flush();
    expect(json(r)).toContain("Accès refusé : le lien avec le patient n'est pas actif.");
    expect(store.getState().partage.planning).toBeNull();
  });

  it('la déconnexion efface le lien et le planning', async () => {
    await ReactTestRenderer.act(async () => { r.unmount(); });
    __forceLien('mock-salma', 'mock-karim', 'ACCEPTE');
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><PlanningPartageScreen /></Provider>);
    });
    await flush();
    await ReactTestRenderer.act(async () => { await store.dispatch(logout()); });
    expect(store.getState().partage.lien).toBeNull();
    expect(store.getState().partage.planning).toBeNull();
    expect(store.getState().partage.lienCharge).toBe(false);
  });
});
