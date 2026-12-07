# Dwaya — instructions for coding agents

## What this repository is

Dwaya is an MVP mobile app for finding medicines in nearby pharmacies, tracking doses, storing private prescriptions, and sharing a patient's planning with a caregiver.

- Backend: Node.js + Express 5 + TypeScript + PostgreSQL (`pg`), JWT auth, FCM v1 push, atomic SQL cron.
- Mobile: React Native + TypeScript (`dwaya_app/`), Android target, OpenStreetMap, Firebase Cloud Messaging.
- Source of truth for scope and roles: [`dev1.md`](dev1.md).
- Current implementation status and remaining work: [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).
- Security verification record: [`docs/verification-sec-dev1.md`](docs/verification-sec-dev1.md).

## Layout

| Path | Purpose |
| :--- | :--- |
| `src/` | Backend API, routes, controllers, middlewares, services, DB schema and seed |
| `dwaya_app/` | React Native mobile application |
| `docs/` | API contracts, UML notes, verification records |
| `tests/security.test.js` | Executable SEC-01..SEC-05 access-control suite |

## Commands

Backend, from the repository root:

```sh
npm install
cp .env.example .env
npm run build
npm run test:security
npm run seed
npm run dev
```

- `npm run build` is the TypeScript typecheck; there is no separate lint script on the backend.
- `npm run test:security` compiles and runs the five forbidden-access checks plus F7 consent checks against the Express app with a mocked PostgreSQL pool.
- `npm run seed` applies `src/db/schema.sql` and resets the demo data; do not run it against production.

Mobile, from `dwaya_app/`:

```sh
npm install
npm test
npm run lint
```

## Environment

`.env` is ignored and must never be committed. Required variables:

- `DATABASE_URL` — PostgreSQL connection string.
- `JWT_SECRET` — at least 32 characters.
- `CRON_SECRET` — required when `NODE_ENV=production`; protects `POST /api/internal/cron/rappels`.
- `FIREBASE_SERVICE_ACCOUNT_PATH` or `GOOGLE_APPLICATION_CREDENTIALS` — path to a Firebase service-account JSON file. Without it, FCM runs in simulation mode and `envoyes` must not be counted as real deliveries.

## Backend conventions

- Validate every request body/params with `zod`; return 400 with `details` on validation errors.
- Authenticate with `authenticateJWT`; enforce roles with `requireRole(...)`; scope every read/write to `req.user.id` or the pharmacist's attached `pharmacie_id`.
- Forbidden access must return `403` (or `404` without leaking data) as defined by SEC-01..SEC-05 in `dev1.md`.
- FCM token registration and dissociation go through `src/services/fcmTokenService.ts` so `utilisateurs.fcm_token` and `fcm_tokens` stay consistent. Logout dissociates all device tokens of the account.
- Only a patient invitation can be accepted by an aidant. An aidant-initiated link stays `EN_ATTENTE` until the patient calls `POST /api/partage/:lienId/accepter`.
- Schema changes belong in `src/db/schema.sql` first; add idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` statements for deployed databases.
- Errors are handled by `src/middlewares/errorHandler.ts`; do not leak stack traces or SQL details.

## Branch and release policy

- `main` is the shared integration branch. Pull before starting work.
- Small documentation and self-contained backend fixes may be committed directly to `main`.
- Larger or UI-breaking changes must use `feat/*` branches and be merged only after the owning developer validates them.
- Never commit `.env`, credentials, service-account JSON, or generated secrets. `.env.example` contains placeholders only.

## Remaining work

See [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md). In short: backend F1-F7 endpoints exist, but real-device validation, the ≥95% FCM campaign, backend freeze, and a few mobile adjustments are still open.
