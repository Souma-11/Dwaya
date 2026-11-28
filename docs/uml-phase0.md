# Diagrammes UML Dwaya - Phase 0 (Dev 3 : F2, F3 & F5)

## 1. Diagramme de classes
```mermaid
classDiagram
  class Utilisateur { +UUID id; +String nom; +String email; +RoleUtilisateur role; +Boolean consentementRgpd }
  class Pharmacie { +UUID id; +String nom; +String adresse; +String horaires; +Double latitude; +Double longitude }
  class Medicament { +UUID id; +String nom; +String dosage; +String forme }
  class StockPharmacie { +StatutStock statutDeclare; +DateTime verifieLe; +calculerStatutEffectif() StatutStock }
  class Ordonnance { +UUID id; +String medecin; +Date dateOrdonnance; +String note; +String mimeType; +Integer tailleOctets; +ByteArray photoData }
  Utilisateur "1" --> "0..*" Ordonnance : possede >
  Pharmacie "1" *-- "0..*" StockPharmacie : detient >
  Medicament "1" <-- "0..*" StockPharmacie : concerne >
```

## 2. Sequence - Recherche & Carte OSM (F2 + F3)
```mermaid
sequenceDiagram
  actor Salma
  participant App
  participant GPS
  participant API
  participant MapsApp
  Salma->>App: Recherche medicament (Doliprane)
  App->>GPS: Demande position (ACCESS_FINE_LOCATION)
  alt GPS autorise
    GPS-->>App: Coordonnees (lat, lng)
    App->>API: GET /api/recherche?q=Doliprane&lat=...&lng=...
    API-->>App: 200 OK (fraicheur 4h, tri distanceKm)
  else GPS refuse ou indisponible
    GPS-->>App: Refus / Timeout
    App->>API: GET /api/recherche?q=Doliprane
    API-->>App: 200 OK (gpsActif false, distanceKm null, tri statut)
  end
  Salma->>App: Ouvre carte OSM et touche Itineraire
  App->>MapsApp: Linking.openURL("geo:lat,lng?q=...")
```

## 3. Sequence - Ordonnances privees (F5)
```mermaid
sequenceDiagram
  actor Salma
  participant App
  participant API
  Salma->>App: Photo + medecin + date + note
  App->>App: Compresse image (<= 2 Mo, JPEG/PNG/WEBP)
  App->>API: POST /api/ordonnances (multipart/form-data + JWT)
  API-->>App: 201 Created (stockage BYTEA, sans binaire)
  Salma->>App: Liste ses ordonnances
  App->>API: GET /api/ordonnances (JWT)
  API-->>App: 200 OK (metadonnees uniquement, sans BYTEA)
  Salma->>App: Ouvre photo ordonnance
  App->>API: GET /api/ordonnances/:id/photo (JWT)
  alt patient_id == req.user.id
    API-->>App: 200 OK (flux binaire image)
  else Autre utilisateur (Test SEC-05)
    API-->>App: 403 Forbidden
  end
```
