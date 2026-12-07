# Conducteur de démonstration & Checklist QA — Phase 3 (Dev 2)

## 1. Pré-requis avant la démo

- Installer l'APK release signé : `adb install -r android/app/build/outputs/apk/release/app-release.apk`
- Vérifier la signature : `keytool -printcert -jarfile android/app/build/outputs/apk/release/app-release.apk` (doit afficher `CN=Dwaya` et non `Android Debug`).
- Vérifier `API_BASE_URL` en HTTPS dans `src/constants/index.ts` (cleartext HTTP désactivé en release).
- Comptes prêts : `salma@dwaya.tn` (Patient), `karim@dwaya.tn` (Aidant), `sami.benali@dwaya.tn` (Pharmacien).

## 2. Scénario de soutenance (3 profils)

1. **Splash & Connexion (Écran 1)** : ouverture sur le Splash bleu nuit (`#18304D`), arrivée sur l'Écran 1 (sans « Mot de passe oublié »).
2. **Parcours Dr Sami (Écran 8 — Stock Pharmacien)** :
   - Connexion `sami.benali@dwaya.tn`.
   - Filtrage par puce (« Rupture »), recherche par nom/DCI, passage de *Doliprane 1000 mg* en *Rupture* en 1 touche → snackbar de confirmation + horodatage « il y a quelques secondes ».
   - Déconnexion (avec confirmation) → retour Écran 1, stock vidé du store.
3. **Parcours Salma (Accueil + Écran 7 — Partage Aidant)** :
   - Connexion `salma@dwaya.tn` → clic sur *Mon profil & partage*.
   - Invitation de `karim@dwaya.tn` → carte *Invitation envoyée* (`EN_ATTENTE`).
   - Déconnexion.
4. **Parcours Karim (Écran 9 — Lecture seule stricte)** :
   - Connexion `karim@dwaya.tn` → carte d'acceptation de l'invitation de Salma.
   - Clic sur *Accepter l'invitation* → affichage du planning groupé par jour en **lecture seule** (aucun bouton *Marquer pris* ni suppression — SEC-03/SEC-04).
   - Déconnexion.
5. **Révocation immédiate** :
   - Reconnexion Salma → Écran 7 → *Révoquer l'accès* → confirmation → accès coupé immédiatement.
   - Reconnexion Karim → retour à l'état « Aucun lien avec un patient ».

## 3. Checklist QA visuelle & accessibilité

- Contrastes WCAG AA ≥ 4,5:1 vérifiés (`npm test` → `theme.test.ts` vert).
- Hauteur minimale des cibles tactiles ≥ 48 px (`SIZES.boutonMin`).
- Statuts jamais communiqués par la couleur seule (libellé texte systématique).
- Déconnexion avec confirmation sur les 3 profils et purge complète Redux + AsyncStorage + en-tête Authorization.
- Aucune mention interne (`Dev 2`, `Dev 3`, `F7`, `Écran 7`) visible sur l'interface utilisateur.
