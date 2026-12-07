# Contrat d'API attendu par les Écrans 7 et 9 — F7 Partage aidant (à valider avec Dev 1)

Le mobile (Dev 2) appelle ces routes quand `USE_MOCK_PARTAGE = false` (`src/constants/index.ts`).
Toutes les réponses : `{ "success": true, "data": ..., "message"?: string }`. JWT obligatoire
(`Authorization: Bearer`). Le **rôle est toujours déduit du JWT côté serveur**, jamais envoyé par l'app.

La table `liens_aidant` du schéma (`src/db/schema.sql`) fait foi :
`id UUID PK · patient_id → utilisateurs · aidant_id → utilisateurs UNIQUE · statut lien_statut (EN_ATTENTE | ACCEPTE) · cree_le TIMESTAMPTZ`.
Règles du plan : invitation **vers un aidant déjà inscrit** ; un aidant ne suit qu'**un seul** patient
(`UNIQUE(aidant_id)`) ; un refus ou une révocation **supprime la ligne** (coupure sans délai) ;
planning consultable **en lecture seule stricte** uniquement.

## GET /api/liens-aidant/moi — le lien de l'utilisateur connecté
- Rôle `PATIENT` ou `AIDANT` (403 sinon).
- Réponse 200 : `data = null` si aucun lien, sinon :
  ```json
  {
    "id": "UUID",
    "statut": "EN_ATTENTE",
    "creeLe": "2026-12-08T10:00:00.000Z",
    "aidant":   { "id": "UUID", "prenom": "Karim", "nom": "Ben Salah", "email": "karim@dwaya.tn" },
    "patient":  null
  }
  ```
  (`patient` rempli pour la vue AIDANT, `aidant` rempli pour la vue PATIENT — l'autre champ reste `null`.)
- Vue PATIENT : le lien actif du patient (le mobile gère **un seul** lien à la fois côté interface ;
  la création renvoie 409 si un lien existe déjà, voir ci-dessous).

## POST /api/liens-aidant — invitation par e-mail (Écran 7)
- Rôle `PATIENT` obligatoire (403 sinon).
- Corps : `{ "email": "karim@dwaya.tn" }`.
- Vérifications serveur, dans cet ordre :
  1. **400** e-mail invalide ;
  2. **404** `Aucun compte Aidant inscrit avec cet e-mail.` — l'aidant doit exister, être inscrit
     **et** avoir le rôle `AIDANT` (un patient ne peut pas s'inviter lui-même : 400) ;
  3. **409** `Vous avez déjà un lien avec un aidant. Révoquez-le avant d'inviter.` (lien `EN_ATTENTE`
     ou `ACCEPTE` du patient) ;
  4. **409** `Cet aidant suit déjà le planning d'un patient.` (contrainte `UNIQUE(aidant_id)`).
- Réponse 201 : `data` = lien créé, `statut: "EN_ATTENTE"`, `aidant` rempli.
- Aucun e-mail réel à envoyer dans le MVP : l'acceptation se fait sur l'Écran 9 du compte invité.

## POST /api/liens-aidant/:id/accepter — acceptation (Écran 9)
- Rôle `AIDANT` obligatoire (403) et `:id` doit être **son** lien (403 sinon).
- Effet : `statut = 'ACCEPTE'`. Réponse 200 : `data` = lien mis à jour, `patient` rempli.
- **404** si l'invitation n'existe plus (annulée par le patient entre-temps).

## DELETE /api/liens-aidant/:id — révocation (patient) ou refus (aidant)
- Rôle `PATIENT` (propriétaire du lien) **ou** `AIDANT` (destinataire) — 403 sinon.
- Effet : **suppression immédiate de la ligne** (révocation/refus sans délai). Réponse 204.
- Après suppression : `GET /liens-aidant/moi` renvoie `null` des deux côtés.

## GET /api/partage/planning — planning en lecture seule (Écran 9)
- Rôle `AIDANT` obligatoire.
- **403 (SEC-04)** si le lien de l'aidant est `EN_ATTENTE`, révoqué ou absent :
  `Accès refusé : le lien avec le patient n'est pas actif.` (sans fuite de données).
- Réponse 200 :
  ```json
  {
    "patient":  { "id": "UUID", "prenom": "Salma", "nom": "Ben Salah" },
    "genereLe": "2026-12-08T09:30:00.000Z",
    "prises": [
      {
        "id": "UUID",
        "serieId": "UUID",
        "medicamentNom": "Glucophage 850 mg",
        "dosage": "850 mg",
        "heurePrevue": "2026-12-08T07:00:00.000Z",
        "statut": "PRIS",
        "rappelActif": true
      }
    ]
  }
  ```
- Noms de champs acceptés par le mobile : `creeLe`/`cree_le`, `heurePrevue`/`heure_prevue`,
  `medicamentNom`/`medicament_nom`, `serieId`/`serie_id`, `rappelActif`/`rappel_actif` (normalisation
  dans `lienAidantService.ts`). Horodatages en TIMESTAMPTZ ; l'affichage est à l'heure de Tunis
  (`Africa/Tunis`) côté mobile.
- **Aucune route de modification accessible à l'AIDANT** (SEC-03 : créer, modifier ou marquer
  « Pris » une prise d'un patient → 403). Le mobile n'affiche d'ailleurs aucun bouton d'action.

## Référence d'implémentation (Express + pg) — adapter aux middlewares de Dev 1
```ts
router.get('/liens-aidant/moi', authenticate, getMonLien);
router.post('/liens-aidant', authenticate, requireRole('PATIENT'), inviterAidant);
router.post('/liens-aidant/:id/accepter', authenticate, requireRole('AIDANT'), accepterLien);
router.delete('/liens-aidant/:id', authenticate, supprimerLien); // patient propriétaire OU aidant destinataire
router.get('/partage/planning', authenticate, requireRole('AIDANT'), requireLienAccepte, getPlanningPartage);
// requireLienAccepte : SELECT ... WHERE aidant_id = req.user.id AND statut = 'ACCEPTE' → 403 (SEC-04) sinon
```

## Déconnexion et cycle de vie
À la déconnexion (ou sur un 401), le mobile efface de sa mémoire le lien et le planning
(`resetPartage` dans `src/store/index.ts`) : aucune donnée du patient ne reste sur l'appareil
après la sortie du compte aidant.
