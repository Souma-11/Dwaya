import AsyncStorage from '@react-native-async-storage/async-storage';
import {authService} from '../src/services/authService';
import {STORAGE_KEYS, USE_MOCK_AUTH} from '../src/constants';

// Ces tests couvrent le mode démo (USE_MOCK_AUTH = true).
const describeMock = USE_MOCK_AUTH ? describe : describe.skip;

describeMock('authService (mode démo)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('connecte Dr Sami avec le rôle PHARMACIEN et sa pharmacie', async () => {
    const s = await authService.login({email: 'sami.benali@dwaya.tn', password: 'password123'});
    expect(s.user.role).toBe('PHARMACIEN');
    expect(s.user.pharmacieId).toBeDefined();
    expect(await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBe(s.token);
  });

  it('refuse un mauvais mot de passe', async () => {
    await expect(authService.login({email: 'salma@dwaya.tn', password: 'faux'})).rejects.toThrow('Identifiants incorrects');
  });

  it('un pharmacien inscrit n\'est rattaché à aucune officine', async () => {
    const s = await authService.register({
      prenom: 'Nouveau', nom: 'Pharma', email: 'nouveau.pharma@dwaya.tn', password: 'password123',
      role: 'PHARMACIEN', consentement: true,
    });
    expect(s.user.pharmacieId).toBeUndefined();
  });

  it('refuse un e-mail déjà utilisé', async () => {
    await expect(
      authService.register({prenom: 'A', nom: 'B', email: 'salma@dwaya.tn', password: 'password123', role: 'PATIENT', consentement: true}),
    ).rejects.toThrow('déjà utilisé');
  });

  it('restaure la session puis la supprime à la déconnexion', async () => {
    await authService.login({email: 'karim@dwaya.tn', password: 'password123'});
    expect((await authService.loadFromStorage())?.user.role).toBe('AIDANT');
    await authService.logout();
    expect(await authService.loadFromStorage()).toBeNull();
  });
});
