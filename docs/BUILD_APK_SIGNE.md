# Build APK signé — Dwaya (Dev 2, Phase 3)

Ce guide produit l'**APK release signé** exigé par le jalon de la Phase 3 du plan
(« APK release signé installé sur appareils réels »). Il a été préparé pour que la commande
fonctionne telle quelle sur le poste de n'importe quel membre de l'équipe.

## Ce qui est déjà en place dans le dépôt

| Élément | Rôle |
|---|---|
| `android/app/dwaya-release.keystore` | Keystore de l'équipe (alias `dwaya-release`, RSA 2048, validité 10 000 jours) |
| `android/keystore.properties` | Secrets lus par Gradle : `storeFile`, `storePassword`, `keyAlias`, `keyPassword` |
| `android/app/build.gradle` | `signingConfigs.release` + `buildTypes.release.signingConfig`, `manifestPlaceholders` (`usesCleartextTraffic` : `true` en debug, `false` en release) |

Mot de passe du keystore de démonstration : `DwayaRelease2026` (alias `dwaya-release`).
Il est volontairement versionné pour que **toute l'équipe signe avec la même clé** : c'est ce qui
permet de réinstaller l'APK sans désinstaller et de garder un `fcmToken` stable pendant la campagne
de mesure FCM de Dev 4. Voir §5 pour la vraie production.

## 1. Prérequis du poste

1. Node.js ≥ 22.11 et JDK 17 (`java -version`).
2. Android SDK (platform 36, build-tools) et variables d'environnement
   `ANDROID_HOME` (ou `ANDROID_SDK_ROOT`) configurées.
3. Un téléphone Android branché en USB avec le débogage USB activé.

## 2. Compiler l'APK signé

```bash
cd dwaya_app
npm install                      # une seule fois
cd android
./gradlew assembleRelease        # APK signé
```

Sortie : `android/app/build/outputs/apk/release/app-release.apk`.

Variante utile pour la soutenance : `./gradlew bundleRelease` produit un AAB signé
(`app-release.aab`) si l'équipe devait publier sur le Play Store.

## 3. Vérifier la signature (ne pas sauter cette étape)

```bash
# Le certificat doit afficher CN=Dwaya, alias dwaya-release — PAS "androiddebugkey"
keytool -printcert -jarfile android/app/build/outputs/apk/release/app-release.apk

# Vérification complète (SDK Android) :
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs \
  android/app/build/outputs/apk/release/app-release.apk
```

Si le certificat affiché est le debug (`CN=Android Debug`), le fichier
`android/keystore.properties` était absent au moment du build : reposez-le et relancez.

## 4. Installer sur un appareil réel et tester

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Checklist avant de livrer l'APK (revue QA visuelle Dev 2) :

1. Splash bleu nuit, puis Écran 1 ; connexion Salma (PATIENT), Karim (AIDANT), Dr Sami (PHARMACIEN)
   → chacun arrive sur SON écran (9 / 8 / 7-accueil).
2. Écran 7 : invitation `karim@dwaya.tn`, statut « Invitation envoyée », révocation immédiate.
3. Écran 9 : carte d'acceptation, planning en lecture seule, aucun bouton « Marquer pris ».
4. Écran 8 : mise à jour du statut en une touche, « il y a … », déconnexion.
5. Déconnexion sur chaque profil : retour à l'Écran 1, données effacées (stock + partage).

## 5. Passage en production (après le MVP)

Le keystore de démonstration est dans le dépôt **par commodité académique**. Pour une vraie
publication : générer un keystore privé, le sortir du dépôt, fournir un
`keystore.properties.example` et les secrets via un gestionnaire (variables CI chiffrées) :

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore dwaya-release.keystore -alias dwaya-release \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Dwaya, OU=SupCom Groupe 4, O=Dwaya, L=Tunis, C=TN"
```

Puis ajouter au `.gitignore` : `android/app/dwaya-release.keystore`, `android/keystore.properties`.
Conserver le keystore **précieusement** : le perdre rend impossible toute mise à jour de l'app
publiée (Android exige la même signature).

## 6. Points de configuration release à retenir

- `API_BASE_URL` (release) : mettre l'URL **HTTPS** déployée par Dev 1 dans
  `src/constants/index.ts` — en release, le cleartext HTTP est désormais **interdit**
  (`usesCleartextTraffic: false` dans `buildTypes.release`).
- `versionCode` / `versionName` (`android/app/build.gradle`) : incrémenter `versionCode`
  à chaque nouvelle version installée sur les téléphones de l'équipe.
- La déconnexion dissocie le `fcmToken` du compte : toujours se déconnecter avant de
  changer de compte de démonstration sur un même téléphone (sinon les rappels FCM
  continuent d'arriver pour l'ancien compte).

## 7. Dépannage rapide

| Symptôme | Cause probable | Correctif |
|---|---|---|
| `Keystore file ... not found for signing config 'release'` | `keystore.properties` absent ou chemin `storeFile` faux | Vérifier `android/keystore.properties` (`storeFile=dwaya-release.keystore` = fichier dans `android/app/`) |
| APK installable mais refuse de parler au serveur en release | URL API en `http://` | Passer à HTTPS dans `API_BASE_URL` (cleartext bloqué en release) |
| `Manifest merger failed ... placeholder usesCleartextTraffic` | build.gradle modifié sans `manifestPlaceholders` | Garder les deux `manifestPlaceholders = [usesCleartextTraffic: ...]` (debug et release) |
| `SDK location not found` | `ANDROID_HOME` non défini | Créer/renseigner `android/local.properties` (`sdk.dir=/chemin/vers/Android/sdk`) |
| Signature différente entre deux postes → réinstallation impossible | keystore local régénéré | Utiliser le `dwaya-release.keystore` versionné (ou partager le keystore privé via le canal de l'équipe) |
