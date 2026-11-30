# Dwaya — squelette Android temporaire pour valider la Phase 0/FCM

Projet React Native Android **jetable**, separate de `mobile/` (aucun conflit Git avec
la vraie app de Dev 2). Package Android : `com.dwaya.app` (identique au
`google-services.json` fourni).

## Ce qui est deja integre

- `@react-native-firebase/app` + `@react-native-firebase/messaging` **v27.2.0** (API modulaire)
- `google-services.json` dans `android/app/`, plugin Gradle `com.google.gms.google-services`
- permission `POST_NOTIFICATIONS` (Android 13+) + `usesCleartextTraffic=true` (debug)
- canal Android `dwaya_rappels` en **IMPORTANCE_HIGH**, son + vibration + `VISIBILITY_PUBLIC`
  (`FcmNotificationChannelModule.java`, enregistre dans `MainApplication.kt`)
- `getToken`, `onTokenRefresh`, handlers foreground / background / app quittee
- ecran minimal : lecture + copie du token, enregistrement API, push de test, dissociation

## Prérequis de compilation

JDK 17+ (21 recommandé) et Android SDK Platform 37 / Build Tools 37.0.0 avec
`platform-tools` (adb). Le wrapper Gradle téléchargera Gradle 9.4.1 tout seul.
Sur cette machine de travail, ni `java` ni `adb` n'étaient présents dans le PATH :
la compilation devra se faire depuis une machine/IDE Android Studio équipé, ou
après installation du JDK et du SDK Android.

## Demarrage

1. **Backend** (depuis la racine du depot) :

   ```bash
   cp .env.example .env
   npm start
   ```

   Notez l'IP LAN du PC (`ipconfig`), ex. `192.168.1.10`. Le telephone et le PC
   doivent etre sur le meme WiFi et le port 3000 doit etre ouvert au firewall.

2. **Remplacer `API_DEFAUT`** dans `App.tsx` par `http://<IP_DU_PC>:3000`.

3. **Installer l'app** sur le telephone USB :

   ```bash
   cd mobile-fcm-test
   npx react-native run-android
   ```

   (Metro demarre automatiquement ; sinon `npm start` dans un autre terminal.)

4. Dans l'app : accepter la permission notifications, puis bouton **1. Relire le token**.

5. Bouton **2. Enregistrer sur l'API** ( ou copier le token et le poster depuis le PC ) :

   ```bash
   curl -X POST http://localhost:3000/api/fcm/token \
     -H 'Content-Type: application/json' \
     -d '{"userId":"test_phone_1","fcmToken":"<TOKEN_COPIE>","plateforme":"android"}'
   ```

6. Bouton **3. Envoyer le push de test**, puis **verrouiller l'ecran immediatement**.

## Jalon valide

La notification « Rappel Dwaya / Push de test — verrouillez l'ecran pour verifier »
doit apparaitre sur l'ecran verrouille avec son + vibration.

Verification cote Android : Paramètres > Notifications > Dwaya FCM Test >
catégorie « Rappels de prise » doit etre en **Urgente / Importance haute**.

## Depannage

- `adb logcat | findstr /i "fcm firebase"` : erreurs de reception.
- Aucune notification : verifier l'importance du canal et la permission Android 13+.
- `HTTP 401/404` sur les boutons 2/3 : backend arrete ou IP incorrecte.
- Push accepte mais rien a l'ecran : le telephone est en mode Ne pas deranger,
  ou le canal a ete desactive par l'utilisateur.
- Le token change apres reinstallation : re-enregistrer (le `onTokenRefresh` le fait
  automatiquement quand l'app est ouverte).

## Integration dans la vraie app (Dev 2)

Ne pas copier ce projet. Recuperer uniquement :

- `src/fcm/*` → `src/fcm/` de la vraie app
- `android/app/src/main/java/com/dwaya/app/FcmNotificationChannel*.java`
- les 3 patchs Gradle/manifest decrits dans `../README.md` (section Mobile).
