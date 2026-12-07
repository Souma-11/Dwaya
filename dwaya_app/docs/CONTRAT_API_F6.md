# Contrat d'API attendu par l'Écran 8 — F6 Espace pharmacien (à valider avec Dev 1)

Le mobile appelle ces routes quand `USE_MOCK_STOCK = false` (`src/constants/index.ts`).
Toutes les réponses : `{ "success": true, "data": ... }`. JWT obligatoire (`Authorization: Bearer`).

## GET /api/stock/:pharmId  — liste du stock de la pharmacie
- Rôle `PHARMACIEN` **et** `pharmId` = officine rattachée au compte (déterminée côté serveur, jamais fournie par l'app) → sinon **403**.
- `data` : tableau de `{ id, nom, dci, dosage, forme, statut: "DISPONIBLE"|"RUPTURE"|"A_CONFIRMER", verifieLe: ISO-8601, pharmacieId }`
- Le statut renvoyé à l'écran 8 est le statut **stocké** (la bascule de fraîcheur à 4 h ne s'applique qu'aux résultats de recherche des patients, F2) ; l'app affiche simplement une alerte quand `verifieLe` a plus de 4 h.

## PUT /api/stock/:pharmId/:medId  — mise à jour en une touche
- Corps : `{ "statut": "DISPONIBLE"|"RUPTURE"|"A_CONFIRMER" }` (pas de quantités).
- 400 statut invalide · **403** rôle ≠ PHARMACIEN (SEC-01) ou autre officine (SEC-02) · 404 médicament absent de cette officine.
- Effet : `statut = $1`, `verifieLe = NOW()` ; renvoyer la ligne mise à jour dans `data`.
- Renvoyer le **même** statut est valide : c'est une reconfirmation qui renouvelle `verifieLe`.

## Compatibilité
Le mobile accepte aussi les anciens noms de champs (`derniereMiseAJour`, `derniere_mise_a_jour`) via `normalizeMedicament`.
Les routes du premier backend (`/pharmacies/:id/medicaments`, PATCH `.../statut`) ne sont plus appelées.

## Référence d'implémentation (Express + pg) — adapter aux noms du schéma de Dev 1
```ts
router.get('/stock/:pharmId', authenticate, requireRole('PHARMACIEN'), requireOwnPharmacy, listStock);
router.put('/stock/:pharmId/:medId', authenticate, requireRole('PHARMACIEN'), requireOwnPharmacy, updateStatut);
// requireOwnPharmacy : lire la pharmacie du compte en base (ou dans le JWT signé) et comparer à req.params.pharmId → 403 sinon
```
