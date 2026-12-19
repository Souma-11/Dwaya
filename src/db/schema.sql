
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('PATIENT', 'AIDANT', 'PHARMACIEN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE stock_statut AS ENUM ('DISPONIBLE', 'RUPTURE', 'A_CONFIRMER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE prise_statut AS ENUM ('PREVU', 'A_PRENDRE', 'PRIS');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE lien_statut AS ENUM ('EN_ATTENTE', 'ACCEPTE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS pharmacies (
  id UUID PRIMARY KEY,
  nom TEXT NOT NULL,
  adresse TEXT NOT NULL,
  horaires TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS utilisateurs (
  id UUID PRIMARY KEY,
  nom TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mot_de_passe_hash TEXT NOT NULL,
  role user_role NOT NULL,
  consentement_rgpd BOOLEAN NOT NULL,
  fcm_token TEXT,
  pharmacie_id UUID REFERENCES pharmacies(id),
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medicaments (
  id UUID PRIMARY KEY,
  nom TEXT NOT NULL,
  dci TEXT,
  dosage TEXT NOT NULL,
  forme TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stocks (
  pharmacie_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  medicament_id UUID NOT NULL REFERENCES medicaments(id) ON DELETE CASCADE,
  statut stock_statut NOT NULL,
  verifie_le TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (pharmacie_id, medicament_id)
);

CREATE TABLE IF NOT EXISTS prises (
  id UUID PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES utilisateurs(id),
  serie_id UUID NOT NULL,
  medicament_nom TEXT NOT NULL,
  dosage TEXT NOT NULL,
  heure_prevue TIMESTAMPTZ NOT NULL,
  statut prise_statut NOT NULL DEFAULT 'PREVU',
  rappel_actif BOOLEAN NOT NULL DEFAULT TRUE,
  rappel_verrouille_le TIMESTAMPTZ,
  rappel_envoye_le TIMESTAMPTZ,
  rappel_tentatives INT NOT NULL DEFAULT 0
    CHECK (rappel_tentatives >= 0 AND rappel_tentatives <= 3)
);

CREATE TABLE IF NOT EXISTS ordonnances (
  id UUID PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  medecin VARCHAR NOT NULL,
  date_ordonnance DATE NOT NULL,
  note TEXT,
  mime_type VARCHAR(50) NOT NULL
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  taille_octets INT NOT NULL
    CHECK (taille_octets > 0 AND taille_octets <= 2097152),
  photo_data BYTEA NOT NULL,
  titre TEXT,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS liens_aidant (
  id UUID PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES utilisateurs(id),
  aidant_id UUID NOT NULL UNIQUE REFERENCES utilisateurs(id),
  statut lien_statut NOT NULL DEFAULT 'EN_ATTENTE',
  invite_par UUID REFERENCES utilisateurs(id),
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (patient_id <> aidant_id)
);

CREATE TABLE IF NOT EXISTS fcm_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  fcm_token TEXT NOT NULL UNIQUE,
  plateforme TEXT NOT NULL DEFAULT 'android',
  cree_le TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  mis_a_jour_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE medicaments ADD COLUMN IF NOT EXISTS dci TEXT;
ALTER TABLE ordonnances ADD COLUMN IF NOT EXISTS titre TEXT;
ALTER TABLE liens_aidant ADD COLUMN IF NOT EXISTS invite_par UUID REFERENCES utilisateurs(id);

CREATE INDEX IF NOT EXISTS idx_medicaments_nom ON medicaments(nom);
CREATE INDEX IF NOT EXISTS idx_prises_heure_statut ON prises(heure_prevue, statut);
CREATE INDEX IF NOT EXISTS idx_stocks_verifie_le ON stocks(verifie_le);
CREATE INDEX IF NOT EXISTS idx_fcm_tokens_user_id ON fcm_tokens(user_id);

-- F4 : acces au planning d'un patient et selection des rappels dus par le cron.
CREATE INDEX IF NOT EXISTS idx_prises_patient_heure ON prises(patient_id, heure_prevue);
CREATE INDEX IF NOT EXISTS idx_prises_rappel_du ON prises(heure_prevue)
  WHERE rappel_envoye_le IS NULL AND rappel_actif;
