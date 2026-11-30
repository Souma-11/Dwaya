import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {store} from '../src/store';
import AppNavigator from '../src/navigation/AppNavigator';
import {loadAuthFromStorage} from '../src/store/slices/authSlice';

jest.mock('react-native-safe-area-context', () => {
  const R = require('react');
  const {View} = require('react-native');
  return {SafeAreaView: (p: any) => R.createElement(View, p), SafeAreaProvider: (p: any) => R.createElement(View, p)};
});

// Stub du Stack natif : rend le premier écran déclaré (suffit pour tester le routage par rôle)
jest.mock('@react-navigation/native-stack', () => {
  const R = require('react');
  const first = (children: any): any => {
    for (const c of R.Children.toArray(children)) {
      if (c.type === R.Fragment) {
        const f = first(c.props.children);
        if (f) { return f; }
      } else if (c.props?.component) { return c; }
    }
    return null;
  };
  return {
    createNativeStackNavigator: () => ({
      Navigator: ({children}: any) => { const s = first(children); return s ? R.createElement(s.props.component) : null; },
      Screen: () => null,
    }),
  };
});

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  JSON.stringify(r.toJSON());

describe('Navigation par rôle', () => {
  it('affiche le Splash puis l\'Écran 1 (Connexion) sans session', async () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><AppNavigator /></Provider>);
    });
    expect(texts(r)).toContain('Vos médicaments, simplement.'); // Splash
    await ReactTestRenderer.act(async () => {
      await store.dispatch(loadAuthFromStorage());
    });
    expect(texts(r)).toContain('Se connecter'); // Écran 1
    expect(texts(r)).not.toContain('Mot de passe oublié');
  });
});
