# Dwaya

Dwaya réunit dans une seule app la disponibilité locale des médicaments en pharmacie, le suivi des prises et les ordonnances sécurisées, avec partage aidant et mise à jour rapide côté officine. Fini les appels et trajets inutiles face aux ruptures : un parcours fluide, fiable et humain, bâti sur **React Native**, **Node.js**, **PostgreSQL** et **OpenStreetMap**.

## Architecture et pile technique

| Composant | Technologie / Service |
| :--- | :--- |
| **Application mobile** | React Native (`dwaya_app/`, package Android `com.dwaya.app`) |
| **API Backend** | Node.js / Express (TypeScript) |
| **Base de données** | PostgreSQL (`src/db/schema.sql`, table multi-appareils `fcm_tokens` + `utilisateurs.fcm_token`) |
| **Notifications push** | Firebase Cloud Messaging HTTP v1 (projet `dwaya-b4e22`, SDK `@react-native-firebase/messaging` + `firebase-admin`) |
| **Cartographie** | GPS / OpenStreetMap + ouverture de l'itinéraire dans l'app de cartes externe (sans serveur OSRM auto-hébergé) |
| **Hébergement production** | Render — API HTTPS (`https://dwaya.onrender.com`) et PostgreSQL (`dwaya_db`) |
| **Planificateur externe** | `cron-job.org` → `POST /api/internal/cron/rappels` (en-tête `x-cron-secret`) |

## Prérequis et démarrage backend en local

Le backend nécessite **Node.js** et **PostgreSQL** avec une base nommée `dwaya`. Démarrez PostgreSQL puis vérifiez que votre rôle local peut créer une base de données.

```bash
createdb dwaya
export DATABASE_URL=postgresql:///dwaya
export JWT_SECRET="$(openssl rand -hex 32)"
npm install
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f src/db/schema.sql
npm run seed
npm run dev
```

`npm run seed` applique également `src/db/schema.sql` avant d'insérer les données de démonstration : l'exécution manuelle de `psql` ci-dessus est donc optionnelle.

> **Attention :** le seed crée des comptes locaux de démonstration (Salma, Karim, Dr Sami) et réinitialise le planning de prises du patient de démo. N'utilisez jamais ces comptes ni un secret de développement en production.

## Variables d'environnement

Les variables peuvent être définies dans un fichier `.env` local (ignoré par Git) ou dans la configuration de l'hébergeur :

| Variable | Obligatoire | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Oui | URL de connexion PostgreSQL |
| `JWT_SECRET` | Oui | Secret de signature JWT (**32 caractères minimum**) |
| `PORT` | Non | Port HTTP d'écoute (défaut : `3000`) |
| `CRON_SECRET` | Production | Secret exigé dans l'en-tête `x-cron-secret` sur `POST /api/internal/cron/rappels` |
| `RAPPEL_SCHEDULER_ENABLED` | Non | Mettre à `false` si les rappels sont déclenchés par un cron externe |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Pour FCM | Chemin vers la clé privée JSON Firebase Admin (hors Git). Si absent ou invalide, le backend démarre normalement avec les notifications désactivées (`GOOGLE_APPLICATION_CREDENTIALS` est accepté en repli) |

## Endpoints principaux et base de données

* **Santé** : `GET /health`
* **Authentification (`/api/auth`)** : `POST /register`, `POST /login`, `PUT /fcm-token`, `POST /logout`
* **Rappels (cron interne protégé)** : `POST /api/internal/cron/rappels` (protégé par `x-cron-secret`)
* **Schéma SQL** : `src/db/schema.sql`
* **Contrat API complet et colonnes exactes** : `docs/contrat-api-F2-F5.md`

### Fonctionnement des rappels push FCM

* Le traitement (`src/services/rappelService.ts`) passe les prises dues de `PREVU` à `A_PRENDRE`, puis réserve atomiquement un lot (max. 50 prises) via `FOR UPDATE SKIP LOCKED` afin d'éviter tout double envoi.
* Garde-fous : maximum **3 tentatives** par prise, fenêtre de retard maximale de **30 minutes**, expiration de verrou orphelin après **5 minutes**, et suppression automatique des jetons invalides retournés par Firebase.
* Envoi via `src/services/firebaseAdmin.ts` avec priorité Android `high`, TTL de 30 minutes et canal `dwaya_rappels` (`IMPORTANCE_HIGH`).
* Au Logout, le jeton FCM est dissocié via `fcmTokenService.ts` (suppression dans `fcm_tokens` et remise à `NULL` de `utilisateurs.fcm_token` si correspondant).

## Déploiement en production (Render)

* **Build / Start** : `npm run build` puis `npm start`
* **Service web HTTPS** : `https://dwaya.onrender.com`
* **Clé Firebase Admin** : montée comme fichier secret hors dépôt (ex. `/etc/secrets/dwaya-firebase-adminsdk.json`), référencée par `FIREBASE_SERVICE_ACCOUNT_PATH`
* **Planification** : `RAPPEL_SCHEDULER_ENABLED=false` sur Render + appel régulier par `cron-job.org` sur `POST /api/internal/cron/rappels` avec l'en-tête `x-cron-secret`

## Application mobile Android (`dwaya_app`)

* **URL de l'API** : configurée dans `dwaya_app/src/constants/index.ts` (`PRODUCTION_API_URL`)
* **FCM côté mobile** (`dwaya_app/src/fcm/`) : API modulaire `@react-native-firebase/messaging`, demande de permission `POST_NOTIFICATIONS` sur Android 13+ (API ≥ 33) et création du canal natif haute importance `dwaya_rappels` (`mImportance=4`, son, vibration, LED)
* **Plugin Android** : `com.google.gms.google-services` appliqué dans `dwaya_app/android/app/build.gradle`
* **Installation de l'APK release** : `adb install -r <chemin>\app-release.apk`

### Comportements attendus à connaître

* **Application au premier plan** : avec un message FCM contenant un bloc `notification`, Android n'affiche pas de bannière système tant que `com.dwaya.app` est ouverte à l'écran (réception transmise au callback JS `onMessage`).
* **Confidentialité écran verrouillé** : les notifications sont émises avec la visibilité `PRIVATE` afin de masquer les informations médicales sensibles tant que l'appareil est verrouillé.
* **Appareils Xiaomi / HyperOS** : autoriser les notifications sur écran verrouillé, régler l'économiseur de batterie sur *Aucune restriction* (`No restrictions`) et activer le démarrage automatique (`Autostart`) pour éviter la mise en veille des alertes.

## Sécurité et gestion des secrets

* Ne jamais commiter `.env`, les clés privées Firebase Admin (`*firebase-adminsdk*.json`), les identifiants PostgreSQL ni les keystores de signature.
* Le fichier client `google-services.json` ne contient pas de clé Admin serveur, mais sa clé API Android doit être restreinte dans Google Cloud Console (nom de package `com.dwaya.app`, empreinte SHA-1 et API autorisées).

## Documentation et suivi de projet

* **État d'avancement, tests terrain et arbitrages de soutenance** : `PROJECT_STATUS.md`
* **Contrat API et schéma détaillé** : `docs/contrat-api-F2-F5.md`
* **Schéma PostgreSQL** : `src/db/schema.sql`