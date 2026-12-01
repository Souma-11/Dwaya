# Contrat d'API attendu par le mobile — F1 (à valider avec Dev 1)

Le mobile (Dev 2) appelle ces routes quand `USE_MOCK_AUTH = false` (`src/constants/index.ts`).
Toutes les réponses : `{ "success": true, "data": ..., "message"?: string }`.

## POST /api/auth/register
Corps : `{ nom, prenom, email, password, role: "PATIENT"|"AIDANT"|"PHARMACIEN", consentement: true, consentementLe: ISO-8601, fcmToken: string|null }`
- 400 si `consentement !== true`.
- Un rôle PHARMACIEN **ne donne aucun droit** : le rattachement à une officine se fait uniquement côté serveur (seed / validation).
- 409 si e-mail déjà utilisé. Mot de passe haché (bcrypt).
- Réponse 201 : `data = { token: string(JWT), user: { id, nom, prenom, email, role, pharmacieId?: string } }`

## POST /api/auth/login
Corps : `{ email, password, fcmToken: string|null }` → 401 « Identifiants incorrects » sinon `data = { token, user }`.
- Si `fcmToken` fourni : le retirer des autres comptes (`WHERE fcm_token = $1 AND id <> $2`) puis l'enregistrer pour ce compte.

## POST /api/auth/logout  (JWT obligatoire)
Corps vide. Met `fcm_token = NULL` pour l'utilisateur du JWT. → 204.

## F6 (Phase 1) — contrat du plan
`PUT /api/stock/:pharmId/:medId` avec `{ statut }` ; rôle PHARMACIEN **et** `pharmId` = officine rattachée (403 sinon).
Champ d'horodatage : `verifieLe` (le mobile utilise encore `derniereMiseAJour` à renommer).
