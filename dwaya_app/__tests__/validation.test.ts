import {validateLogin, validateRegister} from '../src/utils/validation';

const base = {
  prenom: 'Salma', nom: 'Ben Salah', email: 'salma@dwaya.tn',
  password: 'password123', confirmation: 'password123', role: 'PATIENT' as const, consentement: true,
};

describe('Écran 1 : validation de la connexion', () => {
  it('accepte des identifiants valides', () => {
    expect(validateLogin('salma@dwaya.tn', 'x')).toEqual({});
  });
  it('refuse un e-mail invalide et un mot de passe vide', () => {
    expect(validateLogin('pas-un-mail', '')).toEqual({email: 'Adresse e-mail invalide', password: 'Mot de passe requis'});
  });
});

describe('Écran 2 : validation de l\'inscription', () => {
  it('accepte un formulaire complet avec consentement', () => {
    expect(validateRegister(base)).toEqual({});
  });
  it('exige le consentement explicite', () => {
    expect(validateRegister({...base, consentement: false}).consentement).toBeDefined();
  });
  it('exige 8 caractères et une confirmation identique', () => {
    const e = validateRegister({...base, password: 'abc', confirmation: 'abd'});
    expect(e.password).toBeDefined();
    expect(e.confirmation).toBeDefined();
  });
});
