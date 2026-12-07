# Procès-verbal — tests d’accès interdits (Dev 1)

Date : 2026-12-07

Commande exécutée :

```sh
npm install
npm run test:security
```

`npm run test:security` compile le backend (`tsc`) puis lance
`node --test tests/security.test.js`. Les tests utilisent l’application Express
réelle, un JWT signé avec `JWT_SECRET`, et une base PostgreSQL simulée qui ne
retourne que les lignes nécessaires à chaque cas. Aucune donnée de démonstration
n’est modifiée.

| Cas | Tentative | Résultat observé | Statut |
| :--- | :--- | :--- | :--- |
| SEC-01 | `PATIENT` → `PUT /api/stock/:pharmId/:medId` | `403` (`Insufficient permissions`) | Réussi |
| SEC-02 | `PHARMACIEN` → `PUT /api/stock/:autrePharmacie/:medId` | `403` (`Access restricted to the attached pharmacy`) | Réussi |
| SEC-02 bis | `PHARMACIEN` → `PUT` sur son officine rattachée | `200`, horodatage `verifieLe` renvoyé | Réussi |
| SEC-03 | `AIDANT` → `PATCH /api/prises/:id` et `POST /api/prises` | `403` (`Insufficient permissions`) | Réussi |
| SEC-04 | `AIDANT` avec lien `EN_ATTENTE` → `GET /api/aidant/planning` | `403` (`Veuillez accepter le lien…`) | Réussi |
| SEC-04 bis | `AIDANT` dont le lien a été révoqué → `GET /api/aidant/planning` | `404` (aucun patient lié, sans fuite de données) | Réussi |
| SEC-05 | `PATIENT` → `GET /api/ordonnances/:id/photo` d’un autre compte | `403` (`Accès interdit à cette ordonnance`) | Réussi |
| SEC-05 bis | Propriétaire de l’ordonnance → `GET /:id/photo` | `200` | Réussi |
| F7 | `AIDANT` → `POST /api/aidant/lien/:id/accepter` sur une demande créée par lui-même | `403` (invitation patient requise) | Réussi |

Résultat du runner : **6 tests, 6 réussis, 0 échec**.

Correctifs Dev 1 livrés avec ce procès-verbal :

- cycle de vie `fcmToken` unifié entre `utilisateurs.fcm_token` et `fcm_tokens`
  via `src/services/fcmTokenService.ts` (enregistrement et dissociation
  transactionnels, déconnexion qui supprime tous les jetons du compte) ;
- contradiction F7 supprimée : un aidant ne peut accepter que l’invitation
  envoyée par le patient (`invite_par`), une demande créée par l’aidant reste
  en attente jusqu’à `POST /api/partage/:lienId/accepter` ;
- route interne du cron protégée par `CRON_SECRET` en production, ajout d’un
  gestionnaire 404 et arrêt propre du serveur ;
- schéma SQL aligné (`titre`, `invite_par`, contraintes) et validation des
  images d’ordonnance par signature binaire ;
- documentation des routes dans `README.md` et configuration type dans
  `.env.example`.

Limites : ces tests portent sur les contrôles d’accès applicatifs. La phase 3
demande également une répétition sur le serveur déployé avec la base réelle, la
vérification des logs cron/FCM et la mesure FCM ≥ 95 % sur appareils physiques
(responsabilités Dev 1/Dev 4). Le service FCM reste en mode simulation tant que
`FIREBASE_SERVICE_ACCOUNT_PATH` n’est pas configuré ; les statistiques
`envoyes` ne doivent pas être comptées comme des réceptions réelles dans ce
mode.
