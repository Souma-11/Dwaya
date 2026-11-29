# Backend Dwaya — implementation actuelle et périmètre prévu

Ce document distingue les fonctionnalités présentes dans le backend de celles
qui restent prévues pour les phases F2 à F5. Le schéma faisant foi est
[`../src/db/schema.sql`](../src/db/schema.sql), et les routes actuellement
montées sont définies dans
[`../src/routes/authRoutes.ts`](../src/routes/authRoutes.ts).

## 1. Schéma PostgreSQL actuellement implémenté

Les tables et colonnes ci-dessous correspondent au schéma exécuté par
`src/db/schema.sql`. Les noms sont ceux de la base, en `snake_case`.

| Table | Colonnes (type; contraintes/defaults) |
| --- | --- |
| `utilisateurs` | `id UUID PRIMARY KEY`; `nom TEXT NOT NULL`; `email TEXT NOT NULL UNIQUE`; `mot_de_passe_hash TEXT NOT NULL`; `role user_role NOT NULL`; `consentement_rgpd BOOLEAN NOT NULL`; `fcm_token TEXT` nullable; `pharmacie_id UUID` nullable, référence `pharmacies(id)`; `cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()` |
| `pharmacies` | `id UUID PRIMARY KEY`; `nom TEXT NOT NULL`; `adresse TEXT NOT NULL`; `horaires TEXT` nullable; `latitude DOUBLE PRECISION NOT NULL`; `longitude DOUBLE PRECISION NOT NULL`; `cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()` |
| `medicaments` | `id UUID PRIMARY KEY`; `nom TEXT NOT NULL`; `dosage TEXT NOT NULL`; `forme TEXT NOT NULL` |
| `stocks` | `pharmacie_id UUID NOT NULL`, référence `pharmacies(id)` avec `ON DELETE CASCADE`; `medicament_id UUID NOT NULL`, référence `medicaments(id)` avec `ON DELETE CASCADE`; `statut stock_statut NOT NULL`; `verifie_le TIMESTAMPTZ NOT NULL DEFAULT NOW()`; clé primaire composée (`pharmacie_id`, `medicament_id`) |
| `prises` | `id UUID PRIMARY KEY`; `patient_id UUID NOT NULL`, référence `utilisateurs(id)`; `serie_id UUID NOT NULL`; `medicament_nom TEXT NOT NULL`; `dosage TEXT NOT NULL`; `heure_prevue TIMESTAMPTZ NOT NULL`; `statut prise_statut NOT NULL DEFAULT 'PREVU'`; `rappel_actif BOOLEAN NOT NULL DEFAULT TRUE`; `rappel_verrouille_le TIMESTAMPTZ` nullable; `rappel_envoye_le TIMESTAMPTZ` nullable; `rappel_tentatives INT NOT NULL DEFAULT 0` |
| `ordonnances` | `id UUID PRIMARY KEY`; `patient_id UUID NOT NULL`, référence `utilisateurs(id)` avec `ON DELETE CASCADE`; `medecin VARCHAR NOT NULL`; `date_ordonnance DATE NOT NULL`; `note TEXT` nullable; `mime_type VARCHAR(50) NOT NULL`, limité à `image/jpeg`, `image/png`, `image/webp`; `taille_octets INT NOT NULL`, strictement supérieur à 0 et inférieur ou égal à 2 097 152; `photo_data BYTEA NOT NULL`; `cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()` |
| `liens_aidant` | `id UUID PRIMARY KEY`; `patient_id UUID NOT NULL`, référence `utilisateurs(id)`; `aidant_id UUID NOT NULL UNIQUE`, référence `utilisateurs(id)`; `statut lien_statut NOT NULL DEFAULT 'EN_ATTENTE'`; `cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()` |

Les types enum sont `user_role` (`PATIENT`, `AIDANT`, `PHARMACIEN`),
`stock_statut` (`DISPONIBLE`, `RUPTURE`, `A_CONFIRMER`), `prise_statut`
(`PREVU`, `A_PRENDRE`, `PRIS`) et `lien_statut` (`EN_ATTENTE`, `ACCEPTE`).
Les index supplémentaires sont `idx_medicaments_nom` sur `medicaments(nom)`,
`idx_prises_heure_statut` sur `prises(heure_prevue, statut)` et
`idx_stocks_verifie_le` sur `stocks(verifie_le)`.

## 2. Routes actuellement implémentées

Toutes les routes d'authentification sont préfixées par `/api/auth`.
`POST /register` et `POST /login` sont publiques. `PUT /fcm-token` et
`POST /logout` exigent un en-tête `Authorization: Bearer <token>`. Les tokens
JWT ont une durée de validité d'une heure et contiennent `id`, `role` et
`pharmacie_id`.

### `POST /api/auth/register`

Corps JSON strict :

| Champ | Règle |
| --- | --- |
| `nom` | chaîne nettoyée des espaces périphériques, 1 à 150 caractères |
| `email` | adresse email valide, au plus 254 caractères; stockée en minuscules |
| `password` | chaîne de 8 à 72 caractères; hashée avec bcrypt |
| `role` | `PATIENT` ou `AIDANT`; défaut `PATIENT` |
| `consentement_rgpd` | booléen obligatoire et doit être `true` |

Réponses : `201` avec `{ token, user }`; `400` pour des données invalides ou
l'absence de consentement; `409` si l'adresse email existe déjà. `user` expose
`id`, `nom`, `email`, `role`, `consentement_rgpd`, `pharmacie_id` et `cree_le`,
jamais le hash du mot de passe.

### `POST /api/auth/login`

Corps JSON strict : `email` (email valide, au plus 254 caractères),
`password` (1 à 72 caractères), et `fcm_token` optionnel (chaîne non vide,
nettoyée, au plus 4096 caractères). Réponses : `200` avec `{ token, user }`;
`400` si les données sont invalides; `401` si l'email ou le mot de passe ne
correspond pas. Si `fcm_token` est fourni, il est enregistré sur le compte.

### `PUT /api/auth/fcm-token`

Authentification requise. Corps JSON strict : `{ "fcm_token": string | null }`;
une chaîne doit être non vide après nettoyage et au plus 4096 caractères.
Réponses : `204` après mise à jour; `400` si le corps est invalide.

### `POST /api/auth/logout`

Authentification requise. Efface le `fcm_token` du compte et répond `204`.
Cette route ne révoque pas le JWT déjà émis.

Les requêtes portant un corps JSON acceptent une taille maximale de 2 Mo. Le
health check est `GET /health` et répond `200` avec `{ "status": "ok" }`.

## 3. Données de démonstration

`npm run seed` exécute le schéma puis insère ou met à jour quatre pharmacies,
six médicaments, trois comptes de démonstration, un lien patient-aidant, les
stocks correspondants et un programme de prises de sept jours pour le patient
de démonstration. Le programme existant de ce patient est supprimé puis recréé
à chaque exécution. Le mot de passe commun de démonstration défini par le seed
est `Password123!`; ces comptes et ce mot de passe sont réservés au
développement local.

## 4. Fonctionnalités prévues, non présentes dans le backend actuel

Les opérations de recherche de médicaments et de stocks, la consultation de
pharmacies et d'ordonnances, le téléversement ou le téléchargement de photos
d'ordonnance, ainsi que l'accès privé par rôle décrits dans les documents de
cadrage ne sont pas implémentés par les routes actuelles. En particulier, il
n'existe pas encore de routes `/api/recherche` ni `/api/ordonnances`; les tables
correspondantes existent dans le schéma, mais ne sont pas exposées par une API.
