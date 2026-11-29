# Modèle de données Dwaya et flux prévus

Le diagramme de classes décrit les tables actuellement définies dans
[`../src/db/schema.sql`](../src/db/schema.sql). Les noms de tables et de
colonnes correspondent aux identifiants PostgreSQL réels. Les séquences
ci-dessous sont des parcours de cadrage et ne décrivent pas des routes déjà
disponibles, sauf mention explicite.

## 1. Tables implémentées

```mermaid
classDiagram
  class utilisateurs {
    UUID id PK
    TEXT nom
    TEXT email UK
    TEXT mot_de_passe_hash
    user_role role
    BOOLEAN consentement_rgpd
    TEXT fcm_token
    UUID pharmacie_id FK
    TIMESTAMPTZ cree_le
  }
  class pharmacies {
    UUID id PK
    TEXT nom
    TEXT adresse
    TEXT horaires
    DOUBLE_PRECISION latitude
    DOUBLE_PRECISION longitude
    TIMESTAMPTZ cree_le
  }
  class medicaments {
    UUID id PK
    TEXT nom
    TEXT dosage
    TEXT forme
  }
  class stocks {
    UUID pharmacie_id PK, FK
    UUID medicament_id PK, FK
    stock_statut statut
    TIMESTAMPTZ verifie_le
  }
  class prises {
    UUID id PK
    UUID patient_id FK
    UUID serie_id
    TEXT medicament_nom
    TEXT dosage
    TIMESTAMPTZ heure_prevue
    prise_statut statut
    BOOLEAN rappel_actif
    TIMESTAMPTZ rappel_verrouille_le
    TIMESTAMPTZ rappel_envoye_le
    INT rappel_tentatives
  }
  class ordonnances {
    UUID id PK
    UUID patient_id FK
    VARCHAR medecin
    DATE date_ordonnance
    TEXT note
    VARCHAR mime_type
    INT taille_octets
    BYTEA photo_data
    TIMESTAMPTZ cree_le
  }
  class liens_aidant {
    UUID id PK
    UUID patient_id FK
    UUID aidant_id UK, FK
    lien_statut statut
    TIMESTAMPTZ cree_le
  }
  pharmacies "1" <-- "0..*" utilisateurs : pharmacie_id
  utilisateurs "1" <-- "0..*" prises : patient_id
  utilisateurs "1" <-- "0..*" ordonnances : patient_id
  utilisateurs "1" <-- "0..*" liens_aidant : patient_id
  utilisateurs "1" <-- "0..1" liens_aidant : aidant_id
  pharmacies "1" <-- "0..*" stocks : pharmacie_id
  medicaments "1" <-- "0..*" stocks : medicament_id
```

## 2. Authentification actuellement implémentée

```mermaid
sequenceDiagram
  actor Client
  participant API
  participant DB as PostgreSQL
  Client->>API: POST /api/auth/register ou /api/auth/login
  API->>DB: Créer ou rechercher utilisateur dans utilisateurs
  DB-->>API: Données utilisateur
  API-->>Client: 201 ou 200 avec JWT et utilisateur sans hash
  Client->>API: PUT /api/auth/fcm-token avec Bearer JWT
  API->>DB: Mettre à jour utilisateurs.fcm_token
  API-->>Client: 204 No Content
  Client->>API: POST /api/auth/logout avec Bearer JWT
  API->>DB: Effacer utilisateurs.fcm_token
  API-->>Client: 204 No Content
```

## 3. Parcours prévus, non implémentés

Les séquences de recherche locale, carte OpenStreetMap et gestion des photos
d'ordonnance restent des parcours de conception. Les routes de recherche
`/api/recherche` et d'ordonnances `/api/ordonnances` mentionnées ci-dessous
n'existent pas dans le backend actuel; elles ne doivent pas être considérées
comme un contrat API livré.

### Recherche et carte OSM (prévu)

```mermaid
sequenceDiagram
  actor Patient
  participant App
  participant GPS
  participant API prévue
  participant MapsApp
  Patient->>App: Recherche médicament
  App->>GPS: Demande de position
  GPS-->>App: Coordonnées ou refus
  App->>API prévue: GET /api/recherche (route à créer)
  API prévue-->>App: Résultats à définir
  App->>MapsApp: Ouverture de l'itinéraire (si souhaité)
```

### Ordonnances privées (prévu)

```mermaid
sequenceDiagram
  actor Patient
  participant App
  participant API prévue
  Patient->>App: Sélection d'une photo et métadonnées
  App->>API prévue: Opération ordonnance (route à créer)
  API prévue-->>App: Réponse à définir
```
