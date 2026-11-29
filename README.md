# Dwaya
Dwaya réunit dans une seule app la disponibilité locale des médicaments en pharmacie, le suivi des prises et les ordonnances sécurisées, avec partage aidant et mise à jour rapide côté officine. Fini les appels et trajets inutiles face aux ruptures : un parcours fluide, fiable et humain, bâti sur React Native, Node.js, PostgreSQL et OpenStreetMap.

## Backend local

The API requires Node.js and a local PostgreSQL database. The ignored `.env` file
contains Codespaces-local development settings; do not use its JWT secret in
production.

```sh
npm install
createdb dwaya
npm run seed
npm run dev
```

The seed command creates the schema from `src/db/schema.sql` and loads demo data.
The API health check is available at `GET /health`; authentication routes are
mounted under `/api/auth`.
