# Phase 1 — Dev 2 : Écran 8 (Espace Pharmacien) — F6

**Livrable du plan** : parcours complet de Dr Sami opérationnel sur mobile.
Vérifié : `tsc --noEmit` sans erreur, 41 tests Jest (dont parcours de Dr Sami de la connexion à la déconnexion). Non testé ici : exécution sur appareil Android, API réelle de Dev 1.

## Écart avec le plan corrigé
| Plan (Phase 1, Dev 2) | Avant | Maintenant |
|---|---|---|
| Liste des médicaments | Liste simple, sans filtre | Liste triée + recherche (nom/DCI, sans accents) + filtres Disponible / Rupture / À confirmer avec compteurs |
| Mise à jour en une touche | Requête puis attente du serveur, route `PATCH` hors contrat | Affichage **immédiat** (optimiste), retour arrière si refus, un seul envoi à la fois par médicament, route du plan `PUT /stock/:pharmId/:medId` |
| Dernière mise à jour | Date brute, nom `derniereMiseAJour` | `verifieLe` (nom du contrat), « il y a 3 h » + date à l'heure de Tunis, alerte quand > 4 h (règle de fraîcheur) |
| Déconnexion dissociant le `fcmToken` | Fait en Phase 0 | + les données de la pharmacie sont effacées de la mémoire à la déconnexion et au 401 |
| Restreint à la pharmacie rattachée (SEC-02) | Le serveur seul | + l'app n'utilise que le `pharmacieId` du compte ; messages clairs sur 403 / 404 / hors-ligne |

## Autres corrections
- **Erreurs silencieuses** : une erreur de mise à jour n'était visible que dans une bannière de chargement ; elle s'affiche maintenant dans un message fermable, la confirmation disparaît seule (2,5 s).
- **Reconfirmation** : un statut périmé (> 4 h) peut être renvoyé tel quel pour renouveler `verifieLe`.
- **Rechargement automatique** au retour de l'application au premier plan et par tirer-pour-rafraîchir, avec « Réessayer » en cas d'échec.
- **Accessibilité** : boutons et filtres ≥ 48 px, libellés parlants (« Doliprane : Rupture »), messages annoncés, statut jamais signalé par la couleur seule.

## À faire par les autres
- **Dev 1** : `GET /stock/:pharmId` et `PUT /stock/:pharmId/:medId` (voir `docs/CONTRAT_API_F6.md`), puis `USE_MOCK_AUTH = false` et `USE_MOCK_STOCK = false`.
- Le premier backend (routes `/pharmacies/:id/medicaments`, colonne `derniere_mise_a_jour`) n'est plus appelé par le mobile ; il est à remplacer par celui de Dev 1.
