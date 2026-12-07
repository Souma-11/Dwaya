# Dwaya
Dwaya réunit dans une seule app la disponibilité locale des médicaments en pharmacie, le suivi des prises et les ordonnances sécurisées, avec partage aidant et mise à jour rapide côté officine. Fini les appels et trajets inutiles face aux ruptures : un parcours fluide, fiable et humain, bâti sur React Native, Node.js, PostgreSQL et OpenStreetMap.

## Backend local

The backend requires Node.js, PostgreSQL, and a database named `dwaya`. Start
your PostgreSQL server first and make sure your local PostgreSQL role can
create databases. These commands create the database, set the connection
settings for the current shell, and generate a development JWT secret:

```sh
createdb dwaya
export DATABASE_URL=postgresql:///dwaya
export JWT_SECRET="$(openssl rand -hex 32)"
npm install
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f src/db/schema.sql
npm run seed
npm run dev
```

`npm run seed` also applies `src/db/schema.sql` before loading demo data, so
running `psql` above explicitly is optional. The seed includes local demo
accounts and resets the demo patient's medication schedule; do not use those
accounts or the development secret in production.

`DATABASE_URL` and `JWT_SECRET` can instead be set in the ignored `.env` file.
`JWT_SECRET` must contain at least 32 characters. `PORT` is optional and
defaults to `3000`.

The implemented health check is `GET /health`. Authentication endpoints are
mounted under `/api/auth`: `POST /register`, `POST /login`, `PUT /fcm-token`,
and `POST /logout`. The current database schema is in
[`src/db/schema.sql`](src/db/schema.sql); the implemented API and exact table
columns are documented in [`docs/contrat-api-F2-F5.md`](docs/contrat-api-F2-F5.md).
