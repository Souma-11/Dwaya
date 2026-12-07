# Corrections Phase 0 — Dev 2 (Mobile UI Core)

## Ajouté (exigé par Plan.pdf, Phase 0, Dev 2)
| Exigence | Fichiers |
|---|---|
| Charte figée (couleurs, polices Montserrat Bold / DM Sans, base 16 px, boutons ≥ 48 px, badges) | `src/constants/theme.ts`, polices dans `android/app/src/main/assets/fonts/`, `src/components/ui/*` |
| Splash + routage par rôle (PATIENT / AIDANT / PHARMACIEN) | `src/screens/SplashScreen.tsx`, `src/navigation/AppNavigator.tsx`, `src/screens/shared/EspaceEnConstructionScreen.tsx` |
| Écran 1 — Connexion (sans « mot de passe oublié ») | `src/screens/auth/ConnexionScreen.tsx` |
| Écran 2 — Inscription + choix du rôle + consentement explicite | `src/screens/auth/InscriptionScreen.tsx`, `RoleSelector`, `ConsentCheckbox` |
| Auth F1 générique (register / login / logout) | `src/services/authService.ts`, `authSlice.ts`, `docs/CONTRAT_API_F1.md` |
| Tests (22) | `__tests__/` + `jest.setup.js`, `jest.config.js` |

## Corrigé dans le code existant
1. **Connexion bloquée sans Firebase** : `getToken()` n'était pas protégé → le login échouait tant que `google-services.json` manquait. Jeton FCM désormais facultatif.
2. **Couleurs de statut hors charte** (`#22C55E/#EF4444/#F59E0B`) → `#2E9E6B / #D64545 / #E8A23A`, badge = fond clair + bordure + point + libellé en bleu nuit (contrastes OK).
3. **Boutons trop petits** (hauteur < 48 px, texte 12 px) → ≥ 48 px, texte ≥ 14–16 px.
4. **401 sans effet** : l'intercepteur vidait le stockage mais pas Redux ; l'utilisateur restait sur l'écran protégé → `sessionExpired` + `setUnauthorizedHandler`.
5. **Déconnexion** : le serveur doit être appelé *avant* d'effacer le token (route protégée `POST /auth/logout`), nettoyage local garanti même hors réseau.
6. **Heures** affichées en `Africa/Tunis`.
7. **URL de l'API** : `10.0.2.2` ne marche que sur émulateur → `http://localhost:3000` avec `adb reverse tcp:3000 tcp:3000` (émulateur **et** téléphone réel) ; HTTPS obligatoire en release.
8. **Contraste** : le turquoise `#07808C` sur le fond `#F8FAFC` fait 4,48:1 (< 4,5) → variante `turquoiseTexte #066F7A` pour le texte sur fond clair (les boutons pleins restent `#07808C` avec texte blanc, 4,7:1).
9. **RN 0.88** : `StatusBar` n'accepte plus `backgroundColor` (edge-to-edge) ; `SafeAreaView` de `react-native-safe-area-context`.

## Reste à faire (hors Phase 0 de Dev 2)
- Dev 1 : API F1 (`docs/CONTRAT_API_F1.md`), schéma avec table utilisateurs + rôles, `logout` protégé par JWT, route `PUT /stock/:pharmId/:medId`. Passer ensuite `USE_MOCK_AUTH = false`.
- Dev 4 : Firebase (`google-services.json`, canal IMPORTANCE_HIGH, `onTokenRefresh`).
- `backend/.env` contient des secrets : ne pas le versionner (vérifier `.gitignore`).
