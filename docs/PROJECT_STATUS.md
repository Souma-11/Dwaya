# Dwaya — project status (Dev 1 / backend view)

Date: 2026-12-07

This document translates `dev1.md` into the current state of the repository.
It is the entry point for deciding what to work on next. Scope and roles stay
in [`dev1.md`](../dev1.md); exact security evidence is in
[`verification-sec-dev1.md`](verification-sec-dev1.md).

## Phase status

| Phase | Goal from `dev1.md` | Current state |
| :--- | :--- | :--- |
| Phase 0 | F1 auth + FCM locked-screen push on a real phone | Backend F1 delivered: register/login/logout, JWT, RGPD consent, FCM token registration/dissociation. Schema and dynamic seed delivered. Locked-screen FCM proof is only planned in the repo; Dev 4 must record it. |
| Phase 1 | F6 stock API + one-touch pharmacist screen; F2 4 h freshness; F3 OSM map | F6 API delivered and secured; its negative access checks are automated. F2/F3 mobile exists. The 4 h `DISPONIBLE`/`RUPTURE` → `A_CONFIRMER` rule is still computed on the mobile client, not by `GET /api/recherche` (Dev 3). |
| Phase 2 | F4 planning/cron, F5 private prescriptions, F7 caregiver sharing, functional freeze | All seven endpoints exist. F4 atomic SQL cron and F5 private photo route are implemented. F7 consent model was corrected: only a patient invitation can be accepted by an aidant. Real-device freeze is not yet signed off. |
| Phase 3 | SEC-01..05 evidence, FCM ≥95 %, field tests, signed APK, frozen server | SEC-01..SEC-05 are now executable and documented. FCM campaign, deployed-server log review, stability soak and release APK remain open. |

## Feature ownership

| Feature | Owner | Backend | Mobile | Note |
| :--- | :--- | :--- | :--- | :--- |
| F1 Account/profile | Dev 1 API, Dev 2 screens | Done | Done | FCM token lifecycle unified in `src/services/fcmTokenService.ts`. |
| F2 Search | Dev 3 | Partial | Done | Server does not yet apply the 4 h freshness bascule. |
| F3 Map/itinerary | Dev 3 | N/A | Done | OSM, GPS and external map app are wired. |
| F4 Planning/reminders | Dev 4 | Done | Done | Cron uses SQL reservation, 3 attempts, 30 min max delay, `priority: HIGH`. Needs production config and real measurement. |
| F5 Prescriptions | Dev 3 | Done | Done | `BYTEA`, ≤2 Mo, MIME + binary-signature check, owner-only photo route. |
| F6 Pharmacist stock | Dev 1 API, Dev 2 screen | Done | Done | Role + attached-pharmacy checks return `403`. |
| F7 Caregiver sharing | Dev 1 API, Dev 2 screens | Done | Partial | Aidant-initiated link stays pending; patient-side accept endpoint exists but has no button in the patient UI yet. |

## Dev 1 deliverables

| Deliverable | Status | Evidence / location |
| :--- | :--- | :--- |
| PostgreSQL schema, enums, constraints, dynamic demo seed | Done | `src/db/schema.sql`, `src/db/seed.ts` |
| F1 register/login/logout/JWT/consent/FCM | Done | `src/controllers/authController.ts`, `src/routes/authRoutes.ts` |
| F6 stock API, pharmacist role + pharmacy attachment | Done | `src/routes/stockRoutes.ts`, `src/controllers/stockController.ts`, `src/middlewares/auth.ts` |
| F7 invite/accept/revoke/read-only planning | Done | `src/routes/partageRoutes.ts`, `src/routes/aidantRoutes.ts` |
| Security `403` / `404` matrix | Done | `tests/security.test.js`, `docs/verification-sec-dev1.md` |
| Cron support: atomic lock, internal route, clean shutdown | Done in code | `src/services/cronService.ts`, `src/app.ts`, `src/server.ts` |
| API/README/agent documentation | Done | `README.md`, `AGENTS.md`, this file |
| Deployed-DB verification, cron/FCM log review, backend freeze | Open | Requires deployed server and credentials |
| ≥95 % FCM delivery campaign | Open (Dev 4) | Requires configured service account and physical devices |

## Backend API map

| Prefix | Routes |
| :--- | :--- |
| `/health` | `GET /` |
| `/api/auth` | `POST /register`, `POST /login`, `PUT /fcm-token`, `POST /logout` |
| `/api/fcm` | `POST /token`, `DELETE /token`, `POST /test` |
| `/api/stock` | `GET /:pharmId`, `PUT /:pharmId/:medId` |
| `/api/recherche` | `GET /` |
| `/api/ordonnances` | `GET /`, `POST /`, `GET /:id/photo`, `DELETE /:id` |
| `/api/prises` | `GET /`, `POST /`, `PATCH /:id`, `DELETE /serie/:serieId`, `DELETE /:id` |
| `/api/partage` | `GET /`, `POST /inviter`, `POST /:lienId/accepter`, `DELETE /:lienId` |
| `/api/aidant` | `GET /lien`, `POST /lien`, `POST /lien/:lienId/accepter`, `DELETE /lien/:lienId`, `GET /planning`, `POST /rappel` |
| `/api/internal/cron/rappels` | `POST /` (header `x-cron-secret`) |

## Security matrix

| Case | Attempt | Expected | Automated test |
| :--- | :--- | :--- | :--- |
| SEC-01 | Patient updates a pharmacy stock | `403` | `SEC-01` |
| SEC-02 | Pharmacist updates another pharmacy | `403` | `SEC-02` + allowed-owner check |
| SEC-03 | Aidant creates or marks a patient dose | `403` | `SEC-03` |
| SEC-04 | Aidant with pending/revoked link reads planning | `403` / `404` | `SEC-04` + revoked case |
| SEC-05 | Authenticated user reads another user's prescription photo | `403` | `SEC-05` + owner case |
| F7 | Aidant self-accepts a link | `403` | `F7` |

## FCM and cron operations

- `src/services/fcmTokenService.ts` is the only place that writes tokens. Both
  `utilisateurs.fcm_token` and `fcm_tokens` are updated in one transaction;
  logout removes all tokens of the account.
- `POST /api/fcm/test` only pushes to tokens already registered for the JWT
  owner, so a client cannot send an arbitrary token.
- `CRON_SECRET` is mandatory in production. The in-process interval is a
  fallback; an external scheduler should call
  `POST /api/internal/cron/rappels` so hosting sleep does not block reminders.
- Without a Firebase service account the backend logs pushes in simulation
  mode. Those `envoyes` counters are **not** real deliveries and must be
  excluded from the ≥95 % measurement.

## Verification

```sh
npm install
npm run build
npm run test:security
```

Last run: `tsc` clean, 6 tests passed, 0 failed. Run `npm run seed` only against
a development database; it resets demo data.

## Open items by owner

- **Dev 1:** repeat SEC tests against the deployed server with the real
  database, review cron/FCM logs, freeze backend after Dev 4 validation.
- **Dev 2:** add a patient-side accept action for aidant-initiated links in
  `PartageAidantScreen`, complete visual QA, sign the release APK.
- **Dev 3:** move the 4 h freshness bascule into `GET /api/recherche`, run GPS
  and prescription field tests.
- **Dev 4:** configure the Firebase service account and external scheduler,
  run the ≥95 % FCM campaign, record the locked-screen push proof.
