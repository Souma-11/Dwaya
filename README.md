# Dwaya

Dwaya réunit dans une seule app la disponibilité locale des médicaments en pharmacie, le suivi des prises et les ordonnances sécurisées, avec partage aidant et mise à jour rapide côté officine. Fini les appels et trajets inutiles face aux ruptures : un parcours fluide, fiable et humain, bâti sur **React Native**, **Node.js**, **PostgreSQL** et **OpenStreetMap**.

## Principales fonctionnalités

* **Disponibilité locale des médicaments** : localisation GPS et carte OpenStreetMap des pharmacies à proximité, avec ouverture de l'itinéraire dans l'application de cartes externe du téléphone (sans serveur OSRM auto-hébergé).
* **Suivi des prises et rappels push** : planification des prises et envoi fiable de notifications via Firebase Cloud Messaging HTTP v1 (gestion de la concurrence, tentatives limitées et confidentialité écran verrouillé).
* **Ordonnances sécurisées** : dépôt et consultation d'ordonnances avec contrôle de taille côté application et serveur.
* **Partage aidant et révocation** : partage d'accès au suivi avec un proche aidant et révocation immédiate.
* **Espaces par profil** : parcours adaptés pour le **patient** (ex. compte démo Salma), l'**aidant** (Karim) et le **professionnel / médecin** (Dr Sami).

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

## Structure du dépôt

```text
Dwaya/
├── src/                    # Backend Node.js / Express (TypeScript)
│   ├── db/                 # Schéma PostgreSQL (schema.sql) et seed
│   ├── routes/             # Routes REST (/api/auth, métier F2-F5, cron interne)
│   └── services/           # Logique métier (rappelService.ts, firebaseAdmin.ts, fcmTokenService.ts)
├── dwaya_app/              # Application mobile React Native (Android)
│   └── src/                # Constantes API, écrans, module FCM (fcm/)
├── docs/                   # Contrat API (contrat-api-F2-F5.md) et documentation technique
├── package.json            # Scripts et dépendances backend
└── README.md
```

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

*(Sous Windows PowerShell, renseignez `DATABASE_URL` et `JWT_SECRET` dans un fichier `.env` local à la racine, puis lancez `npm install`, `npm run seed` et `npm run dev`.)*

`npm run seed` applique également `src/db/schema.sql` avant d'insérer les données de démonstration : l'exécution manuelle de `psql` ci-dessus est donc optionnelle.

Une fois le serveur démarré, vérifiez son bon fonctionnement sur `GET http://localhost:3000/health` (ou sur la production : `https://dwaya.onrender.com/health`).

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

## Installation et exécution du frontend (`dwaya_app`)

### Prérequis

* **Node.js** et **npm**
* **JDK** et **Android SDK / Platform Tools (`adb`)** pour compiler ou installer sur Android
* Un émulateur Android ou un smartphone Android physique avec le **débogage USB** activé

### 1. Installer les dépendances

```bash
cd dwaya_app
npm install
```

### 2. Configurer Firebase et l'URL de l'API

* **Configuration Firebase client** : placer le fichier `google-services.json` (hors Git) du projet `dwaya-b4e22` (package `com.dwaya.app`) dans `dwaya_app/android/app/google-services.json`. Le plugin `com.google.gms.google-services` est déjà appliqué dans `dwaya_app/android/app/build.gradle`.
* **URL de l'API** : vérifier `PRODUCTION_API_URL` dans `dwaya_app/src/constants/index.ts` (elle pointe vers `https://dwaya.onrender.com/api` pour la production ; l'adapter si vous ciblez un serveur backend local).
* **FCM côté mobile** (`dwaya_app/src/fcm/`) : API modulaire `@react-native-firebase/messaging`, demande de permission `POST_NOTIFICATIONS` sur Android 13+ (API ≥ 33) et création du canal natif haute importance `dwaya_rappels` (`mImportance=4`, son, vibration, LED).

### 3. Lancer en mode développement

Depuis `dwaya_app/` :

```bash
# Terminal 1 : serveur Metro
npm start

# Terminal 2 : compilation et lancement sur émulateur ou téléphone Android
npm run android
```

### 4. Compiler l'APK release

Depuis `dwaya_app/android/` :

```bash
# Linux / macOS
./gradlew assembleRelease

# Windows (PowerShell)
.\gradlew.bat assembleRelease
```

L'APK release autonome est généré dans `dwaya_app/android/app/build/outputs/apk/release/app-release.apk`.

### 5. Installer et tester l'APK fonctionnel

* **Téléchargement direct** : récupérer `app-release.apk` depuis les [Releases GitHub du dépôt](https://github.com/Souma-11/Dwaya/releases).
* **Installation via `adb`** :
  ```bash
  adb install -r <chemin>\app-release.apk
  ```
* **Premier lancement** : autoriser la **localisation GPS** et les **notifications** (Android 13+). Sur l'hébergement gratuit Render, le premier appel peut prendre quelques secondes si le service sort de veille : ouvrir `https://dwaya.onrender.com/health` permet de le réveiller immédiatement.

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