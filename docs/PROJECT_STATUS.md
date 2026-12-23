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

## Phase 3 — Déploiement HTTPS, FCM réel et validation terrain (23/12/2026)

### Infrastructure & déploiement
- **Dépôt GitHub** : `Souma-11/Dwaya`
- **API Node.js / Express (HTTPS)** : `https://dwaya.onrender.com` (Render)
- **Base PostgreSQL hébergée** : instance Render `dwaya_db` (schéma + seed exécutés ; rotation du mot de passe `DATABASE_URL` : [OK / À faire avant soutenance])
- **Firebase / FCM** : projet `dwaya-b4e22`, compte de service hors Git via `FIREBASE_SERVICE_ACCOUNT_PATH` (`/etc/secrets/dwaya-firebase-adminsdk.json`), module `src/services/firebaseAdmin.ts` (`messaging.send`, FCM HTTP v1)
- **Planificateur externe** : `cron-job.org` appelant `POST /api/internal/cron/rappels` avec l’en-tête `x-cron-secret` (`RAPPEL_SCHEDULER_ENABLED=false`) ; verrouillage atomique SQL `FOR UPDATE SKIP LOCKED` dans `src/services/rappelService.ts`
- **Application Android** : APK release `com.dwaya.app` pointant sur `PRODUCTION_API_URL`, installé sur **Xiaomi 15T** (`adb-QSAUY5ZPZ9W4AMEY-zNtNaU`)

### Validation technique FCM vérifiée (Xiaomi 15T)
- **Composants & permissions** : `POST_NOTIFICATIONS: granted=true`, plugin `com.google.gms.google-services` actif, `FirebaseInitProvider` / `ReactNativeFirebaseMessagingService` / `FirebaseMessagingService` présents
- **Canal Android haute importance** : `dwaya_rappels` (`mImportance=4`, son, vibration, LED) aligné entre `src/services/firebaseAdmin.ts` et `dwaya_app/src/fcm/channel.ts`
- **Enregistrement du jeton au Login** : vérifié en base dans `fcm_tokens` (`plateforme='android'`, index unique `fcm_tokens_fcm_token_key`) et `utilisateurs.fcm_token` (`2026-12-23T14:36:42.453Z`)
- **Envoi réel & affichage écran verrouillé** : prise `Metformine (50 mg)` prévue à `15:44:00` CET (`14:44:00Z`), `rappel_envoye_le` à `14:44:02.265Z` (écart serveur **2,3 s**), notification `Rappel de prise` confirmée via `dumpsys notification` (`channel=dwaya_rappels`, `importance=4`, `vis=PRIVATE`)
- **Dissociation au Logout** : suppression confirmée (`0 ligne` dans `fcm_tokens` et `utilisateurs.fcm_token`)

### Résultats campagne & tests terrain (Étape 10)
- **Campagne FCM nominale (~100 rappels, cible ≥ 95 % en moins de 2 min)** : `[X / 100]` reçus (`[XX %]`), délai médian `[X s]`
- **Doze ≥ 1 h** : `[OK / KO — délai observé]`
- **Force Stop** (mesuré séparément) : `[comportement observé — blocage Android attendu jusqu’à réouverture]`
- **Tests fonctionnels terrain** : GPS / OSM `[OK/KO]` · fenêtre 4 h `[OK/KO]` · ordonnance ≤ 2 Mo `[OK/KO]` · révocation aidant `[OK/KO]`
- **Sécurité (SEC-01..05)** : `[OK/KO par scénario]`

### Observations documentées pour la soutenance
- **Premier plan Android (FCM)** : les messages contenant un bloc `notification` ne déclenchent pas de bannière système tant que `com.dwaya.app` est ouverte au premier plan (réception déléguée au callback JS `onMessage`).
- **Confidentialité écran verrouillé** : la visibilité `vis=PRIVATE` masque le détail médical sensible tant que le téléphone n’est pas déverrouillé.
- **Spécificités HyperOS (Xiaomi)** : vérifier `Battery saver -> No restrictions` et `Autostart` sur les appareils de test pour éviter le différé des notifications.
- **Arbitrages fonctionnels** : ouverture d’une application de cartes externe (sans serveur OSRM auto-hébergé) et écrans simplifiés.