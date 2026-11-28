# Contrat d'API Dwaya — Périmètre Dev 3 (F2 & F5)

- **Version :** 1.0 (Phase 0 — Cadrage & Fondations figé)
- **Authentification requise :** `Authorization: Bearer <token_jwt>` sur toutes les routes
- **Rôle requis :** `PATIENT` (`403 Forbidden` si un compte `PHARMACIEN` ou `AIDANT` tente d'accéder aux ordonnances privées)

---

## 1. Schéma SQL PostgreSQL (Tables périmètre F2, F3 & F5)

```sql
CREATE TYPE statut_stock AS ENUM ('DISPONIBLE', 'RUPTURE', 'A_CONFIRMER');

CREATE TABLE pharmacies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom VARCHAR(150) NOT NULL,
  adresse TEXT NOT NULL,
  horaires VARCHAR(120),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE medicaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom VARCHAR(150) NOT NULL,
  dosage VARCHAR(60),
  forme VARCHAR(60)
);

CREATE TABLE stocks (
  pharmacie_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  medicament_id UUID NOT NULL REFERENCES medicaments(id) ON DELETE CASCADE,
  statut statut_stock NOT NULL DEFAULT 'A_CONFIRMER',
  verifie_le TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (pharmacie_id, medicament_id)
);

CREATE TABLE ordonnances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  medecin VARCHAR(150) NOT NULL,
  date_ordonnance DATE NOT NULL,
  note TEXT,
  mime_type VARCHAR(50) NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  taille_octets INTEGER NOT NULL CHECK (taille_octets > 0 AND taille_octets <= 2097152),
  photo_data BYTEA NOT NULL,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ordonnances_patient ON ordonnances(patient_id, date_ordonnance DESC);