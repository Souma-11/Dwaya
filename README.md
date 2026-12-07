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

Copy `.env.example` to `.env` to configure the backend. `JWT_SECRET` must
contain at least 32 characters. `CRON_SECRET` protects
`POST /api/internal/cron/rappels`: it is mandatory when `NODE_ENV=production`
and falls back to a development-only value otherwise. `PORT` defaults to
`3000`. Set `FIREBASE_SERVICE_ACCOUNT_PATH` (or
`GOOGLE_APPLICATION_CREDENTIALS`) to a Firebase service-account JSON file to
switch push notifications from simulation to real FCM v1 delivery.

Available endpoints:

- `GET /health`
- `/api/auth`: `POST /register`, `POST /login`, `PUT /fcm-token`, `POST /logout`
- `/api/fcm`: `POST /token`, `DELETE /token`, `POST /test`
- `/api/stock`: `GET /:pharmId`, `PUT /:pharmId/:medId` (pharmacien attaché)
- `/api/recherche`: `GET /`
- `/api/ordonnances`: `GET /`, `POST /`, `GET /:id/photo`, `DELETE /:id`
- `/api/prises`: `GET /`, `POST /`, `PATCH /:id`, `DELETE /serie/:serieId`, `DELETE /:id`
- `/api/partage` (patient): `GET /`, `POST /inviter`, `POST /:lienId/accepter`, `DELETE /:lienId`
- `/api/aidant` (aidant): `GET /lien`, `POST /lien`, `POST /lien/:lienId/accepter`, `DELETE /lien/:lienId`, `GET /planning`, `POST /rappel`
- `POST /api/internal/cron/rappels` (secret partagé)

FCM tokens are registered and dissociated through one transactional path used
by `/api/auth` and `/api/fcm`; logout removes every registered device token of
the account. An aidant can only accept an invitation created by a patient; a
link requested by an aidant stays `EN_ATTENTE` until the patient calls
`POST /api/partage/:lienId/accepter`.

The current database schema is in [`src/db/schema.sql`](src/db/schema.sql).
Run `npm run test:security` after `npm install` to execute the five forbidden
access checks SEC-01..SEC-05 against the compiled app.

## Mobile

From `dwaya_app/`: `npm install`, `npm test`, `npm run lint`. The Android
release build must point at the deployed HTTPS API before real-device testing.

## Documentation

- [`AGENTS.md`](AGENTS.md) — rules and commands for coding agents.
- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) — phase progress, feature ownership, backend API map and open items.
- [`dev1.md`](dev1.md) — original roadmap and team responsibilities.
- [`docs/verification-sec-dev1.md`](docs/verification-sec-dev1.md) — executed SEC-01..SEC-05 evidence.
- `docs/contrat-api-F2-F5.md` and `docs/uml-phase0.md` — Dev 3 design notes; some statements in them predate the F2-F7 implementation and `docs/PROJECT_STATUS.md` is authoritative for current status.
