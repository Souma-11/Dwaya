# Phase 2 — Dev 2 : Écran 7 (Profil Patient) et Écran 9 (Planning partagé) — F7

**Livrable du plan** : parcours complet Patient ↔ Aidant fonctionnel.
Vérifié : `tsc --noEmit` sans erreur, suite Jest au vert (voir « Tests » ci-dessous). Non testé ici :
API réelle de Dev 1 (non livrée au moment de la phase) et exécution sur appareil Android.

## Ce qui était cassé dans le dépôt (corrigé en passant)
| Défaut | Effet avant | Maintenant |
|---|---|---|
| `src/services/dwayaApi.ts` absent mais importé par `authService` | **Compilation impossible** (`Cannot find module './dwayaApi'`) | Module créé : jeton JWT en mémoire posé au login et retiré à la déconnexion |
| `src/screens/patient/EspacePatientScreen.tsx` absent mais importé par le navigateur | **Compilation impossible** (`Cannot find module '../screens/patient/EspacePatientScreen'`) | Accueil Patient créé : carte profil (Écran 7) + navigation vers les Écrans 3 à 6 de Dev 3/Dev 4 |
| `android:usesCleartextTraffic="${usesCleartextTraffic}"` sans `manifestPlaceholders` | Build Android en échec (placeholder jamais remplacé) | `true` en debug (HTTP local via `adb reverse`), `false` en release (HTTPS obligatoire) |
| Tests E2E mobiles démarrés alors que `USE_MOCK_* = false` | Suite Jest rouge (le login tentait un vrai appel HTTP) | Les tests forcent le mode démo via `jest.mock('../src/constants')` ; ils restent au vert sans serveur |

## Écart avec le plan corrigé (Écran 7)
| Plan (Phase 2, Dev 2) | Réalisé |
|---|---|
| Invitation et révocation aidant | Invitation par **e-mail d'un aidant déjà inscrit** (`POST /liens-aidant`), statuts `EN_ATTENTE` / `ACCEPTE` affichés avec dates, **révocation immédiate** (`DELETE`) avec confirmation |
| Intégrer le parcours F7 | Accueil Patient → Écran 7 → invitation → Écran 9 → acceptation → lecture du planning → révocation, avec écran de retour à chaque étape |
| Textes harmonisés Salma/Karim | Cohérence assumée : **Salma est la mère de Karim** ; Écran 9 « Salma Ben Salah vous invite à suivre son planning » (le « Planning de Papa » de la maquette est remplacé) |

## Écart avec le plan corrigé (Écran 9)
| Plan (Phase 2, Dev 2) | Réalisé |
|---|---|
| Planning partagé en lecture seule | Planning groupé **par jour à l'heure de Tunis**, badges Prévu / À prendre / Pris (couleur **toujours doublée d'un libellé**), aucun bouton d'action (SEC-03) |
| Carte d'acceptation du lien | Carte turquoise « Salma Ben Salah vous invite… » avec **Accepter** / **Refuser** tant qu'aucun lien n'est actif |
| Révocation | Refus (aidant) et révocation (patient) suppriment le lien des deux côtés : retour à l'état « aucun lien », planning effacé de la mémoire |

## Conception
- **Slice `partage`** (`src/store/slices/partageSlice.ts`) : un seul envoi à la fois (`condition` sur `isSubmitting`), messages lisibles selon la réponse (400 / 403 / 404 / 409, SEC-03/SEC-04), confirmations éphémères (2,5 s), `resetPartage` à la déconnexion et au 401.
- **Service `lienAidantService`** (`src/services/lienAidantService.ts`) : routes du contrat (voir `docs/CONTRAT_API_F7.md`), normalisation des champs `snake_case` de Dev 1 (`cree_le`, `heure_prevue`, `serie_id`, `rappel_actif`).
- **Mock `mockPartage`** (`src/services/mockPartage.ts`) : règles du plan reproduites (aidant déjà inscrit, `UNIQUE(aidant_id)`, coupure sans délai, 403 sur planning sans lien `ACCEPTE`) + planning de démonstration (fil rouge Metformine de Salma) tant que `USE_MOCK_PARTAGE = true`.
- **Design System** : nouvelle variante de bouton `outlineDanger` (contraste `#D64545` vérifié ≥ 4,5:1 dans `__tests__/theme.test.ts`), badges `PriseStatutBadge`, carte `PriseCard`, navigation 3 profils finalisée dans `AppNavigator`.

## Tests
- `lienAidantService.test.ts` : 11 règles métier du mock + normalisation snake_case.
- `ProfilPatient.test.tsx` : accueil patient, navigation vers l'Écran 7, e-mail invalide, invitation
  EN_ATTENTE, e-mail inconnu, révocation d'un lien ACCEPTE (via la confirmation système).
- `PlanningPartage.test.tsx` : état sans lien, carte d'acceptation, acceptation → lecture seule
  sans bouton « Marquer », refus, erreur SEC-04, déconnexion.
- `EspacePharmacien.test.tsx` : remis au vert en mode démo (voir tableau des défauts ci-dessus).

## Accessibilité et charte
Boutons ≥ 48 px, textes ≥ 16 px (14 px pour les libellés secondaires), statuts jamais signalés par
la couleur seule, libellés accessibilité parlants (« Révoquer l'accès de l'aidant », « Accepter
l'invitation »), bandeau explicite « Lecture seule : … Seul le patient peut modifier ses prises ».

## À faire par les autres
- **Dev 1** : implémenter l'API F7 exactement comme décrit dans `docs/CONTRAT_API_F7.md`
  (`GET /liens-aidant/moi`, `POST /liens-aidant`, `POST /liens-aidant/:id/accepter`,
  `DELETE /liens-aidant/:id`, `GET /partage/planning` avec contrôle SEC-04), puis passer
  `USE_MOCK_PARTAGE = false` dans `src/constants/index.ts`.
- **Dev 4** : l'Écran 9 consomme `prises` (statuts `PREVU` / `A_PRENDRE` / `PRIS`) : prévoir que le
  cron bascule les statuts côté serveur, l'écran aidant les affiche sans jamais les modifier.
- **Dev 3** : remplacer les écrans provisoires « En préparation » de l'accueil Patient par les
  Écrans 3, 4 et 6 (la navigation et les paramètres de route sont déjà en place).
