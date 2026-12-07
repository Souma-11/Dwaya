# SUP'COM GROUPE 4 — PROJET DÉVELOPPEMENT MOBILE
## Plan de développement et répartition : Dwaya (MVP)

> Feuille de route technique par étapes, arbitrages d'architecture, responsabilités de l'équipe et protocole de validation (indépendamment des dates et des périodes).

| Élément | Détail |
| :--- | :--- |
| **Équipe projet (4)** | 4 développeurs (Dev 1, Dev 2, Dev 3, Dev 4) |
| **Encadrante** | Dr Nesrine Zaghdoud |
| **Stack retenue** | React Native + TypeScript (Android), API Node.js (Express) + PostgreSQL, FCM, OpenStreetMap |
| **Personas du MVP** | Salma (patiente chronique), Karim (aidant à distance), Dr Sami (pharmacien titulaire à l'Ariana) |

---

## 1. Les 4 phases du plan de développement

Le développement du MVP **Dwaya** s'articule en quatre phases séquentielles, indépendantes de tout calendrier ou durée fixe. L'équipe ne passe à la phase suivante qu'une fois le critère de passage validé concrètement sur au moins un smartphone Android réel.

| Phase | Objectif principal | Travaux majeurs | Critère de passage (Jalon) |
| :--- | :--- | :--- | :--- |
| **Phase 0**<br>Cadrage & Fondations | Verrouiller les contrats communs et lever le risque technique majeur dès le départ. | Installation des postes (6 étapes), dépôt Git (`main`, `dev`, `feat/*`), contrat d'API figé, mise à jour UML, schéma SQL déployé, socle mobile et configuration FCM. | Un utilisateur s'inscrit et se connecte (**F1**) sur un téléphone réel et reçoit une notification push **FCM** écran verrouillé. |
| **Phase 1**<br>Stock, Recherche & Carte | Rendre opérationnel le cœur de valeur « Chercher & Localiser » de bout en bout. | Finalisation de **F6** (API + Écran 8), de **F2** (fraîcheur 4 h + Écran 3) et de **F3** (carte OSM, GPS réel, lancement app cartes externe) ; construction de l'API et de l'écran **F4**. | Dr Sami modifie le statut d'un médicament en une touche : Salma constate la mise à jour horodatée dans sa recherche et lance l'itinéraire. |
| **Phase 2**<br>Suivi, Ordonnances & Partage | Achever les trois dernières fonctions du MVP et connecter les trois profils. | Finalisation de **F4** (cron atomique + Écran 5), réalisation complète de **F5** (ordonnances privées `BYTEA` + Écran 6) et de **F7** (API + Écrans 7 et 9 avec révocation). | **Gel fonctionnel** : les sept fonctions (**F1** à **F7**) fonctionnent toutes de bout en bout sur appareil réel ; aucune nouvelle fonction n'est ajoutée ensuite. |
| **Phase 3**<br>Validation, Sécurité & Livraison | Prouver la fiabilité, la sécurité et la stabilité de l'application avant la soutenance. | Exécution des 5 tests d'accès interdits (`403`), campagne de mesure FCM, tests terrain GPS/UI/photos, corrections bloquantes avec re-test ciblé, build APK signé et répétition. | APK release signé installé sur appareils réels, 5 tests négatifs validés, objectif $\ge 95\%$ de rappels atteint et scénario de démo fluide. |

---

## 2. Répartition du travail entre les 4 membres

L'équipe est structurée en deux profils **« Socles »** (*Backend Core* et *Mobile UI Core*) et deux **« Feature Owners »** responsables de bout en bout de leurs fonctionnalités. Cette répartition évite les temps d'attente entre backend et mobile et garantit un responsable unique pour chaque objectif critique.

> **Attribution des rôles au sein du groupe :** répartissez les quatre rôles ci-dessous (Dev 1 à Dev 4) lors du kick-off selon vos affinités techniques, à condition de confier impérativement le rôle **Dev 4 (F4 FCM & Cron)** au membre le plus à l'aise en Node.js et PostgreSQL, avec un appui immédiat de Dev 1 au moindre blocage.

| Profil | Rôle technique | Fonctions & Écrans | Responsabilité clé |
| :--- | :--- | :--- | :--- |
| **Dev 1**<br>*Socle Backend* | Lead Backend, Base de données & Sécurité | **F1** (API), **F6** (API), **F7** (API) | Schéma SQL, déploiement serveur, JWT/rôles, sécurité `403` et renfort technique sur le cron **F4**. |
| **Dev 2**<br>*Socle Mobile* | Lead Mobile UI/UX, Navigation & Parcours | **F1** (Écrans 1-2), **F6** (Écran 8), **F7** (Écrans 7 & 9) | Design System harmonisé, navigation 3 profils, écrans Auth/Pharmacien/Aidant et build APK signé. |
| **Dev 3**<br>*Feature Owner* | Feature Owner « Chercher, Carte & Ordonnances » | **F2** (API + Écran 3), **F3** (Écran 4), **F5** (API + Écran 6) | Moteur de recherche (fraîcheur 4 h), carte OSM + GPS + app cartes, stockage privé `BYTEA` des ordonnances. |
| **Dev 4**<br>*Feature Owner* | Feature Owner « Planning & Rappels » | **F4** de bout en bout (FCM + API + Cron + Écran 5) | Configuration FCM Android, cron atomique de rappels, planning sur 7 jours et objectif $\ge 95\%$. |

### Répartition détaillée par phase

#### Phase 0 : Cadrage & Fondations
| Profil & Rôle | Tâches à réaliser | Livrable de fin de phase |
| :--- | :--- | :--- |
| **Dev 1**<br>*Backend Core* | Créer le dépôt Git, écrire le schéma SQL PostgreSQL (tables, enums, contraintes, seed dynamique Salma/Karim/Dr Sami et 3-5 pharmacies), déployer l'API de base et livrer **F1** (inscription, login JWT, consentement, gestion `fcmToken`). | Base déployée + API Auth (**F1**) accessible en ligne. |
| **Dev 2**<br>*Mobile UI Core* | Initialiser React Native + TypeScript, figer la charte graphique (couleurs, typo, boutons $\ge 48\text{ px}$, badges), coder la navigation (Splash + routage par rôle) et brancher les Écrans 1 (Connexion) et 2 (Inscription + consentement). | Application lançable sur Android avec connexion fonctionnelle. |
| **Dev 3**<br>*F2, F3 & F5* | Co-rédiger le contrat d'API (routes F2 et F5), reporter les arbitrages techniques dans les diagrammes UML (classes + séquences) et préparer le socle carte OpenStreetMap + permissions GPS sur mobile. | Contrat d'API figé, UML à jour et vue OSM de test. |
| **Dev 4**<br>*F4 (FCM + Cron)* | Configurer Firebase Cloud Messaging (projet Firebase, permissions Android, canal `IMPORTANCE_HIGH`, remontée et mise à jour du `fcmToken`) et envoyer un premier push de test sur téléphone physique verrouillé. | Réception confirmée d'une notification push écran verrouillé. |

#### Phase 1 : Stock, Recherche & Carte
| Profil & Rôle | Tâches à réaliser | Livrable de fin de phase |
| :--- | :--- | :--- |
| **Dev 1**<br>*Backend Core* | Développer l'API **F6** (`PUT /stock/{pharmId}/{medId}`) avec contrôle strict du rôle `PHARMACIEN` et du rattachement à l'officine, mise à jour de `verifieLe` et vérification des droits d'accès. | API Stock (**F6**) sécurisée et testée. |
| **Dev 2**<br>*Mobile UI Core* | Développer et connecter l'Écran 8 (Espace Pharmacien) : liste des médicaments, mise à jour en une touche (*Disponible*, *Rupture*, *À confirmer*), affichage de la dernière mise à jour et déconnexion dissociant le `fcmToken`. | Parcours complet de Dr Sami opérationnel sur mobile. |
| **Dev 3**<br>*F2, F3 & F5* | Livrer **F2** (API `GET /recherche`, bascule fraîcheur 4 h sur `DISPONIBLE` et `RUPTURE`, Écran 3 avec mode dégradé sans GPS) et **F3** (Écran 4 : carte OSM, marqueurs, GPS réel, ouverture directe de l'app de cartes). | Parcours complet de recherche et d'itinéraire pour Salma. |
| **Dev 4**<br>*F4 (FCM + Cron)* | Développer l'API **F4** (génération des prises sur 7 jours avec `serie_id`, `PATCH /prises/:id` pour « Marquer Pris », suppression unitaire ou de série) et monter la structure de l'Écran 5 (Planning Patient). | API **F4** prête et écran Planning connecté en lecture/ajout. |

#### Phase 2 : Suivi, Ordonnances & Partage
| Profil & Rôle | Tâches à réaliser | Livrable de fin de phase |
| :--- | :--- | :--- |
| **Dev 1**<br>*Backend Core* | Développer l'API **F7** (invitation par e-mail, acceptation, révocation par `DELETE`, `GET` planning en lecture seule stricte), durcir les middlewares `403` et assister Dev 4 sur le cron atomique et l'hébergement sans veille. | API Partage Aidant (**F7**) + sécurité transversale en place. |
| **Dev 2**<br>*Mobile UI Core* | Développer l'Écran 7 (Profil Patient : invitation et révocation aidant) et l'Écran 9 (Planning partagé en lecture seule + carte d'acceptation du lien), puis intégrer tout le parcours **F7** avec les textes harmonisés Salma/Karim. | Parcours complet Patient $\rightarrow$ Aidant fonctionnel. |
| **Dev 3**<br>*F2, F3 & F5* | Livrer **F5** de bout en bout : API d'upload (`BYTEA` $\le 2\text{ Mo}$, validation type MIME, liste sans binaire, route photo authentifiée propriétaire), compression mobile, capture caméra/galerie et Écran 6 (Ordonnances + détail). | Gestion privée complète des ordonnances et notes. |
| **Dev 4**<br>*F4 (FCM + Cron)* | Finaliser l'Écran 5 (heure de Tunis, affichage de la date de fin de série, « Marquer Pris », suppression) et mettre en production le cron atomique (verrou SQL avec expiration, max 3 tentatives, retard max, passage à `A_PRENDRE`, FCM `priority: 'high'`). | Rappels push automatiques et suivi des prises bout en bout. |

#### Phase 3 : Validation, Sécurité & Livraison
| Profil & Rôle | Tâches à réaliser | Livrable de fin de phase |
| :--- | :--- | :--- |
| **Dev 1**<br>*Backend Core* | Exécuter et documenter les 5 tests d'accès interdits (`SEC-01` à `SEC-05`), vérifier les logs cron/FCM, valider la stabilité du serveur et geler le backend pour la démonstration. | Procès-verbal des 5 tests `403` + serveur gelé et stable. |
| **Dev 2**<br>*Mobile UI Core* | Effectuer la revue QA visuelle complète des écrans par rapport aux maquettes, corriger les écarts UI, compiler et signer l'APK release et préparer le scénario de démo sur les 3 comptes. | APK release signé installé + conducteur de démonstration. |
| **Dev 3**<br>*F2, F3 & F5* | Mener les tests terrain sur téléphones Android réels (GPS activé et refusé, tuiles OSM, bascule app cartes, fraîcheur stock 4 h, capture et affichage authentifié des ordonnances) et corriger les anomalies. | Validation complète des parcours Recherche, Carte et Ordonnances. |
| **Dev 4**<br>*F4 (FCM + Cron)* | Conduire la campagne de mesure FCM $\ge 95\%$ (rappels rapprochés + essais après $\ge 1\text{ h}$ d'inactivité + test arrêt forcé séparé), corriger les défauts de synchronisation et re-tester les correctifs. | Rapport de mesure FCM validant le seuil $\ge 95\%$. |

---

## 3. Périmètre fonctionnel figé du MVP

Le développement couvre strictement les sept fonctions indispensables (**F1** à **F7**) dans une version simple, testable de bout en bout sur appareils Android réels.

| Code | Fonction | Acteurs / Écrans | Version MVP retenue |
| :--- | :--- | :--- | :--- |
| **F1** | Compte et profil | Tous les rôles<br>*Écrans 1 et 2* | Inscription avec choix du rôle et consentement explicite, connexion JWT, routage par rôle, enregistrement et dissociation du `fcmToken` à la déconnexion. |
| **F2** | Recherche de médicament | Patient<br>*Écran 3* | Recherche par nom, liste des pharmacies concernées triée, affichage du statut effectif et de l'horodatage de fraîcheur calculés côté serveur. |
| **F3** | Carte et itinéraire | Patient, OSM<br>*Écran 4* | Pharmacies proches sur OpenStreetMap avec marqueurs et géolocalisation GPS réelle, puis ouverture directe de l'application de cartes native (tracé OSRM en bonus). |
| **F4** | Planning et rappels | Patient, FCM<br>*Écran 5* | Création de prises à l'avance sur une fenêtre de 7 jours (`serie_id`), rappels push FCM, validation « Marquer Pris », suppression unitaire ou de toute la série. |
| **F5** | Ordonnances et notes | Patient<br>*Écran 6* | Ajout (photo caméra/galerie, médecin, date, note), liste et consultation du détail avec accès authentifié et strictement privé aux images. |
| **F6** | Espace pharmacien | Pharmacien<br>*Écran 8* | Mise à jour du stock en une touche (`DISPONIBLE`, `RUPTURE`, `A_CONFIRMER`) sans gestion de quantités, restreinte à la pharmacie rattachée côté serveur. |
| **F7** | Partage aidant | Patient, Aidant<br>*Écrans 7 et 9* | Invitation par e-mail d'un aidant déjà inscrit, acceptation sur l'écran 9, consultation du planning en lecture seule stricte, révocation immédiate par le patient. |

### Périmètre volontairement écarté du MVP
* **Fonctions *Should have* reportées :** réservation de médicament, interface bilingue arabe (RTL), mode lisible dédié aux seniors et alerte push envoyée à l'aidant.
* **Fonctions *Could have* et *Won't have* :** historique long terme des prises, alerte de retour en stock, pharmacies de garde, lecture optique d'ordonnance, paiement, livraison, téléconsultation et connexion aux logiciels d'officine.
* **Parcours simplifiés :** retrait du lien « Mot de passe oublié » sur l'écran de connexion ; suppression des pages dédiées « Détail pharmacie » (les horaires deviennent facultatifs) et « Détail d'une prise » côté aidant. La modification d'une prise s'effectue par suppression puis recréation.

---

## 4. Arbitrages techniques, modèle de données et cohérence

Les règles ci-dessous comblent les zones d'ombre des livrables initiaux. Elles sont figées dès la Phase 0 dans le contrat d'API et le schéma SQL, puis reportées dans le diagramme de classes et les trois diagrammes de séquence UML.

### Sécurité du rôle pharmacien (F6)
Sélectionner le rôle `PHARMACIEN` à l'inscription ne confère aucun droit de modification sur un stock. Le rattachement d'un pharmacien (tel que Dr Sami) à son officine s'effectue exclusivement par les données initiales de démonstration ou par validation côté serveur, jamais par choix libre dans l'application mobile.

### Modèle des prises, séries et statuts UML (F4)
Les énumérations de l'UML sont conservées à l'identique : `PREVU`, `A_PRENDRE` et `PRIS`. Lors de l'ajout d'un traitement, les occurrences sont générées à l'avance sur 7 jours et reliées par un identifiant de série (`serie_id`) permettant au patient de supprimer soit une prise isolée, soit l'ensemble du traitement. L'écran affiche explicitement la date de fin de la série et propose de la recréer à son terme.

### Fiabilité du cron, fuseau horaire et cycle de vie FCM (F4)
* **Dates et fuseau :** stockage en `TIMESTAMPTZ` ; l'API reçoit des horodatages incluant le décalage horaire et l'application mobile affiche toutes les heures à l'heure de Tunis (`Africa/Tunis`).
* **Réservation atomique en base :** un simple indicateur mémoire ne protège pas contre plusieurs processus. Le cron exécute une réservation atomique SQL (`rappel_verrouille_le` avec expiration automatique d'un verrou bloqué, `rappel_envoye_le`, compteur `rappel_tentatives` plafonné à 3). Un doublon marginal reste théoriquement possible uniquement en cas de panne serveur entre l'envoi FCM et l'écriture en base.
* **Transition d'état et retard maximal :** le cron fait systématiquement passer la prise à `A_PRENDRE` même si l'envoi FCM échoue ou si le rappel est désactivé. Au-delà d'un retard maximal fixé (par exemple 30 minutes), aucun rappel obsolète n'est plus émis.
* **Priorité Android et hébergement :** les notifications sont envoyées avec `android.priority = 'high'` vers un canal Android configuré en `IMPORTANCE_HIGH`. Si l'hébergeur met le serveur en veille lors d'inactivité, le cron interne ne suffit pas : il faut déclencher le traitement via une route interne protégée par secret appelée par un planificateur externe.
* **Cycle de vie du `fcmToken` :** le jeton est actualisé dès qu'il change et impérativement dissocié du compte lors de la déconnexion afin d'éviter qu'un même appareil utilisé en démonstration ne reçoive les rappels d'un autre compte.

### Fraîcheur du stock et résilience GPS (F2 et F3)
La règle de fraîcheur s'applique exclusivement côté serveur avec un seuil unique de **4 heures** : au-delà de ce délai sans nouvelle vérification, les statuts `DISPONIBLE` et `RUPTURE` basculent tous deux vers `A_CONFIRMER`. Les horodatages du jeu de données de démonstration sont générés dynamiquement par rapport à l'instant courant (`NOW()`). Si l'utilisateur refuse la géolocalisation ou si le GPS est indisponible, la recherche continue de fonctionner normalement sans afficher de distance inventée.

### Stockage privé des ordonnances (F5)
Les photos d'ordonnances compressées côté mobile sont stockées dans une colonne `BYTEA` en PostgreSQL afin d'éviter toute perte sur disque serveur éphémère. L'API impose une taille maximale ($2\text{ Mo}$) et vérifie le type d'image accepté. La requête de liste (`GET /ordonnances`) ne charge jamais les données binaires ; l'image n'est transmise que sur une route dédiée authentifiée vérifiant que l'utilisateur connecté est bien le propriétaire du document.

### Partage aidant et révocation immédiate (F7)
La table `LienAidant` utilise deux statuts (`EN_ATTENTE` et `ACCEPTE`). Dans le MVP, un aidant ne suit qu'un seul patient (garanti par une contrainte d'unicité `UNIQUE (aidant_id)`). L'invitation s'effectue par e-mail vers un aidant déjà inscrit et apparaît sous forme de carte d'acceptation sur l'écran 9 tant qu'aucun lien n'est actif. Un refus de l'aidant ou une révocation par le patient supprime immédiatement la ligne en base, coupant l'accès sans délai.

### Cohérence de la démonstration et charte graphique
Pour lever l'incohérence entre l'écran 7 (Salma liée à Karim) et l'écran 9 (« Planning de Papa »), l'équipe harmonise le scénario en faisant de Salma la mère de Karim (et en adaptant les textes du persona et de l'écran 9) ou en ajoutant un second patient dédié.

Avant la création des composants mobiles, les valeurs exactes de la charte sont figées avec vérification du contraste :
* **Palette :** Bleu nuit `#18304D`, Turquoise `#07808C`, Menthe `#43C6AC`, Fond `#F8FAFC`.
* **Statuts :** `#2E9E6B` / `#E8A23A` / `#D64545` (toujours doublés d'un libellé texte).
* **Typographie & Ergonomie :** Police Montserrat Bold / DM Sans, taille de base $\ge 16\text{ px}$, zones tactiles des boutons $\ge 48\text{ px}$.

---

## 5. Protocole de validation, sécurité et gouvernance

### Tests d'accès interdits (vérification de sécurité obligatoire)
La validation ne se limite pas aux scénarios nominaux. Les cinq tentatives non autorisées ci-dessous doivent être testées explicitement avant la livraison et renvoyer un refus côté serveur (statut HTTP `403` ou `404` sans fuite de données).

| Cas | Tentative non autorisée testée | Résultat attendu |
| :--- | :--- | :--- |
| **SEC-01** | Un compte au rôle `PATIENT` tente de modifier le stock d'une pharmacie. | Refus (`403`) |
| **SEC-02** | Dr Sami (`PHARMACIEN`) tente de modifier le stock d'une autre pharmacie que la sienne. | Refus (`403`) |
| **SEC-03** | Un compte au rôle `AIDANT` tente de créer, modifier ou marquer « Pris » une prise d'un patient. | Refus (`403`) |
| **SEC-04** | Un aidant dont le lien est `EN_ATTENTE` ou vient d'être révoqué tente de lire le planning partagé. | Refus (`403`) |
| **SEC-05** | Un utilisateur authentifié tente d'accéder à la photo d'ordonnance appartenant à un autre compte. | Refus (`403`) |

> **Précision réglementaire (loi 2004-63) :** ces contrôles d'accès, combinés au consentement explicite, à la minimisation des données et au stockage privé des ordonnances, traduisent les principes de protection des données de santé. En soutenance, l'équipe présente ces dispositifs comme des mesures techniques d'alignement, sans revendiquer une conformité juridique complète qui nécessiterait un audit dédié.

### Protocole de mesure des rappels push (objectif $\ge 95\%$)
* **Règle de comptage rigoureuse :** le dénominateur inclut la totalité des rappels planifiés, y compris ceux que le serveur n'aurait jamais réussi à émettre. Le délai est mesuré entre l'heure prévue de la prise et l'heure effective de réception sur l'appareil (critère de réussite : réception en moins de 2 minutes).
* **Conditions d'essai :** plusieurs smartphones Android physiques, application fermée en arrière-plan, écran verrouillé et optimisation/économie de batterie désactivée pour Dwaya.
* **Deux régimes de test :** une campagne principale d'environ 100 rappels rapprochés (espacés de quelques minutes) complétée par des essais après au moins 1 heure d'inactivité complète afin d'éprouver le mode veille prolongée (*Doze*). Le comportement après un arrêt forcé (*Force Stop*) est mesuré séparément pour documenter cette limite système.

### Discipline d'équipe et alignement académique
* **Intégration continue sur matériel réel :** branches dédiées par fonction (`feat/F1-auth`, etc.), revue croisée obligatoire avant fusion sur `dev`, synchronisations courtes et régulières pour lever les blocages API/mobile, et tests systématiques sur téléphone réel dès la première étape.
* **Communication avec l'encadrante :** informer Dr Nesrine Zaghdoud en amont du passage direct à l'application de cartographie externe (Plan B sans tracé OSRM intégré), de la suppression des écrans secondaires et de la mise à jour des diagrammes UML afin que le dossier technique corresponde exactement à l'APK livré.