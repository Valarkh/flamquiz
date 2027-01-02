# Architecture cible de préproduction — Flam’Quiz

> État : cadrage technique préparatoire, 2 janvier 2027. Aucun fournisseur d'hébergement, projet Supabase hébergé, compte IA, domaine ou service payant n'est sélectionné ou configuré par ce document.

## 1. Décision d'architecture proposée

Séparer les quatre responsabilités suivantes, tout en les gardant dans une même région européenne autant que possible :

1. **Application web** : hébergement statique du build Vite de `runtime-app`, distribution HTTPS, domaine personnalisé et règles de cache compatibles avec le service worker.
2. **API Flam’Quiz** : processus Node.js 22+ hébergé sur un service applicatif classique, avec port injecté par la plateforme, variables secrètes et contrôle de santé.
3. **Données et authentification** : Supabase hébergé (PostgreSQL, Auth, RLS et Storage seulement si le besoin produit est confirmé), région UE.
4. **Génération IA** : fournisseur appelé exclusivement depuis l'API Flam’Quiz ; aucune clé fournisseur ni clé service-role dans le navigateur.

Ce découpage évite de confondre l'hébergement statique du site, le serveur métier et la base de données. Le frontend reste distribuable par CDN, alors que le backend garde ses secrets et son accès PostgreSQL privé.

**Préférence de résidence :** région UE pour l'application, l'API, la base et le traitement IA si l'offre le permet. La localisation d'une région ne suffit pas à elle seule : vérifier DPA, sous-traitants, transferts, rétention, sauvegardes et accès de support.

## 2. État observé dans le dépôt — branche consolidation-ready

Référence inspectée : `integration/consolidation-ready-20270102` @ `c9bb922bb1a50e355f1ffe60ff715522a75253de`.

### Application web

- `runtime-app/package.json` expose `vite build` et `vite preview`.
- `runtime-app/vite.config.js` produit `dist/`, utilise `public/` et branche le plugin offline-shell.
- Le build est donc compatible avec un hébergement statique, sous réserve de tester le fallback des routes, les en-têtes HTTP et les règles de cache du service worker.
- Le déploiement doit publier le contenu de `runtime-app/dist/`, et non les sources ni le dossier de développement.

### API

- `backend/package.json` cible Node `>=22.12.0`.
- `backend/src/server.js` exige `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et `DATABASE_URL`.
- Le processus initialise la réconciliation des générations IA avant d'accepter du trafic.
- Le port est lu depuis `PORT` (défaut 43229), mais le serveur écoute actuellement explicitement sur `127.0.0.1`.

**Bloquant de déploiement identifié :** l'écoute sur `127.0.0.1` rend le processus inaccessible depuis le proxy réseau standard d'un hébergeur. Avant tout déploiement, prévoir une modification minimale et testée pour écouter sur l'interface attendue par la plateforme (généralement `0.0.0.0` dans un conteneur), tout en conservant une écoute locale restrictive dans les tests si nécessaire. Ne pas modifier ce comportement sans test de non-régression.

### Supabase

- `backend/supabase/config.jsonc` est une configuration de développement local ; elle désactive Google OAuth, Storage, Realtime, Studio, Edge Runtime et Analytics.
- Le schéma métier `flamquiz` est utilisé directement par le backend Node via PostgreSQL ; il ne faut pas l'exposer automatiquement via PostgREST.
- Le backend utilise la clé service-role pour les opérations Auth administratives et une connexion PostgreSQL directe. Les deux secrets doivent rester côté serveur.
- Le fichier local ne constitue pas une configuration de projet hébergé. Les migrations doivent être relues et appliquées explicitement dans le projet de préproduction, après sauvegarde et vérification de la cible.

### Incohérence documentaire à résoudre avant configuration Auth

Le README backend décrit les confirmations email locales comme désactivées, alors que `backend/supabase/config.jsonc` indique `enable_confirmations: true`. Il faut décider de la valeur voulue pour chaque environnement et corriger la documentation/configuration locale ensemble. Ne pas déduire le comportement de préproduction de cette configuration de test.

## 3. Exigences de sélection des fournisseurs

### A. Hébergement du frontend

Critères obligatoires :
- région de distribution et conditions de traitement compatibles avec la politique UE ;
- déploiement reproductible depuis le dépôt, build Vite et rollback ;
- domaine personnalisé, HTTPS automatique et en-têtes HTTP configurables ;
- fallback SPA pour les routes internes ;
- contrôle fin des caches : HTML d'entrée, manifeste et service worker revalidables ; assets hashés immuables ;
- possibilité de désactiver ou protéger les previews publiques ;
- coût faible au démarrage, sans engagement disproportionné.

À tester avant validation : installation initiale, mise à jour du service worker, mise à jour interrompue, cache ancien, navigation directe sur une route et ouverture hors ligne après une première visite.

### B. Hébergement du backend Node

Critères obligatoires :
- Node.js 22.12+ pris en charge ;
- processus HTTP persistant, pas une fonction edge imposant un modèle d'exécution incompatible ;
- écoute sur port fourni par la plateforme et interface réseau accessible ;
- variables secrètes, logs sans secrets, redémarrage, arrêt SIGTERM et rollback ;
- région UE disponible ;
- health check HTTP et limites mémoire/CPU observables ;
- connexion sortante TLS vers Supabase et le fournisseur IA ;
- réseau/egress et pool de connexions PostgreSQL documentés.

À vérifier avec le code actuel : le pool PostgreSQL est configuré à 12 connexions par processus. Dimensionner le nombre d'instances et le pooler Supabase ensemble. Tester le mode de connexion retenu avec la bibliothèque `postgres` et ses options de préparation ; ne pas supposer qu'un pooler transactionnel est interchangeable avec une connexion directe.

### C. Supabase hébergé

Critères obligatoires :
- région UE sélectionnable et région confirmée avant création ;
- PostgreSQL/Auth disponibles dans la même région ;
- sauvegardes automatiques et restauration documentée ; PITR si nécessaire au risque retenu ;
- politique de rétention, export complet et restauration dans un projet isolé ;
- RLS et séparation stricte des familles ;
- clés anon/public et service-role distinguées ; service-role jamais exposée au client ;
- limites de connexions compatibles avec le pool backend ;
- DPA, sous-traitants, transferts et support documentés.

À vérifier avant migration : état exact des migrations, extensions et versions PostgreSQL, paramètres Auth, URLs de callback, politiques RLS, schémas exposés et absence de données réelles dans les fixtures.

### D. Google OAuth

- OAuth est une connexion du parent, jamais un compte enfant indépendant.
- Créer un projet OAuth séparé des essais locaux et limiter les domaines/redirect URI à ceux des environnements autorisés.
- Configurer le fournisseur Google dans Supabase hébergé et les callbacks exacts fournis par Supabase.
- Garder le lien manuel/silencieux de comptes désactivé ; tester les cas d'adresse déjà utilisée, annulation, refus, session expirée et récupération.
- Tester sur navigateur mobile réel et ordinateur.
- Ne pas déclarer OAuth validé sur la seule base d'un test local ou d'une configuration de console.

### E. Fournisseur IA

- Appel uniquement depuis le backend ; clé API en secret serveur.
- Choisir un fournisseur/modèle après test comparatif de qualité, coût par génération, latence, disponibilité et capacité image.
- Vérifier localisation du traitement, DPA, sous-traitants, conservation des prompts/images et engagement de non-entraînement.
- Minimiser les données envoyées : pas de nom de famille, date de naissance, école, adresse ou autre donnée identifiante d'enfant.
- Prévoir limites de taille, types MIME, retrait des métadonnées EXIF, timeout, limites de concurrence, erreurs, retries idempotents et plafonds budgétaires.
- Valider les règles M198/M201 : génération adaptative, GET quota en lecture seule, débit uniquement après génération réussie, pas de double débit en cas de timeout/retry.
- La génération doit échouer proprement sans consommer le quota si le fournisseur échoue.

## 4. Environnements et secrets

Prévoir au minimum trois environnements logiquement séparés :

| Environnement | Usage | Données |
|---|---|---|
| Local | Développement et tests | Fixtures synthétiques |
| Préproduction | Acceptation de bout en bout | Comptes et données synthétiques dédiés |
| Production/bêta | Seulement après décision distincte | Données familiales réelles minimisées |

Ne jamais partager base, clés, OAuth clients ou secrets entre préproduction et production.

Variables repérées dans `backend/src/server.js` :
- obligatoires : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` ;
- réseau : `PORT`, `CORS_ALLOWED_ORIGINS` ;
- sécurité : `PIN_PEPPER`, `REVISION_OFFLINE_PRIVATE_KEY`, `REVISION_OFFLINE_KEYRING` ;
- IA : `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `AI_QUOTA_LIMIT`, `AI_QUOTA_PERIOD`, `AI_MAX_CONCURRENT` ;
- autres : `REWARD_TIME_ZONE`, `REVISION_OFFLINE_TTL_MS`.

La plateforme doit injecter les secrets ; aucun fichier `.env` contenant des valeurs réelles ne doit être committé. Les clés de signature/révision et le pepper PIN nécessitent une procédure de génération, sauvegarde sécurisée et rotation documentée.

## 5. Sauvegarde, restauration et exploitation

Avant acceptation préproduction :
1. activer la sauvegarde gérée et consigner fréquence/rétention ;
2. décider si PITR est requis et vérifier le coût ;
3. exporter un jeu de données synthétiques et documenter la procédure ;
4. restaurer dans un projet isolé, jamais directement sur la base active ;
5. appliquer/contrôler les migrations et vérifier les invariants de famille, profils, révisions et suppressions ;
6. exécuter un sous-ensemble des suites L3/E2E sur la base restaurée ;
7. consigner durée de restauration et perte maximale de données (RPO/RTO) observées ;
8. définir les alertes : indisponibilité API, erreurs 5xx, échec génération IA, saturation DB, échec backup et expiration de certificats.

Les logs ne doivent pas contenir tokens, mots de passe, clés, images brutes ou données personnelles inutiles. Le endpoint `/health` actuel expose des compteurs internes ; décider s'il reste interne, ou fournir une sonde publique minimale sans métriques sensibles.

## 6. Ordre de réalisation recommandé

| Étape | Travail | Condition de passage |
|---|---|---|
| P0 | Décision hébergement/runtime/API et région UE | Fournisseurs, régions, coûts et DPA documentés |
| P1 | Adaptation du bind réseau, health check, arrêt et configuration de déploiement | Tests unitaires + intégration + smoke test réseau |
| P2 | Projet Supabase préproduction et secrets | Région, Auth, DB, RLS et migrations validés |
| P3 | Déploiement frontend/API préproduction | HTTPS, CORS, routes, cache et service worker validés |
| P4 | Google OAuth parent | Parcours réels mobile/desktop validés, sans liaison silencieuse |
| P5 | IA réelle | Qualité, quota, erreurs, coûts, privacy et non-double-débit validés |
| P6 | Sauvegarde/restauration | Restauration isolée et tests d'invariants réussis |
| P7 | Acceptation appareils | Protocole T2 passé sur au moins deux appareils physiques |

## 7. Décisions qui nécessitent le propriétaire du projet

Aucun choix commercial n'est arrêté ici. Les décisions à confirmer avant création de ressources :
- hébergeur frontend et domaine ;
- hébergeur du processus Node et région ;
- plan/région Supabase hébergé ;
- fournisseur et modèle IA ;
- budget mensuel maximal et seuil d'alerte ;
- niveau de sauvegarde (rétention/PITR) et objectifs RPO/RTO.

**Recommandation provisoire :** conserver Supabase comme socle Auth/PostgreSQL, héberger le frontend en statique et le backend Node sur un runtime applicatif UE distinct, puis comparer les fournisseurs sur le coût total et les garanties contractuelles. Ne pas engager de service payant tant que les choix ci-dessus ne sont pas confirmés.

## 8. Hors périmètre de ce document

- Aucun compte fournisseur créé ou modifié.
- Aucune ressource cloud, base hébergée, domaine, secret ou OAuth client créé.
- Aucune migration appliquée à un service distant.
- Aucun déploiement, merge ou changement de `main`/ `preserved/`.
- Aucun test sur données familiales réelles.

## 9. Préparation technique du bind réseau — branche isolée

Une première correction préparatoire a été poussée sur `feat/preprod-runtime-bind-20270102`, basée sur la branche de consolidation propre `integration/consolidation-ready-20270102` @ `c9bb922…`.

- HEAD actuel : `3b2cf8c2510dc605c3c9d6aece7490319c6e400f`.
- Fichiers modifiés : `backend/src/server.js`, `backend/src/server-config.js` (nouveau), `backend/test/server-config.test.js` (nouveau), `backend/package.json`, `backend/README.md`.
- `HOST` et `PORT` sont désormais résolus dans un module testable ; le défaut local reste `127.0.0.1:43229`, et le déploiement peut configurer `HOST=0.0.0.0` avec le port injecté.
- Le contrôle de configuration couvre le défaut local, l'interface/port de plateforme, les espaces autour de l'hôte, le port éphémère et les ports invalides.
- Le README décrit maintenant la valeur effective `enable_confirmations: true` de la configuration locale au lieu d'annoncer l'inverse.

**Vérification disponible :** les 5 tests ciblés du module de configuration ont été exécutés localement sur les contenus ajoutés et réussissent (5/5). Aucun run GitHub Actions n'est associé au SHA `3b2cf8c…` ; ne pas déclarer la branche validée par CI. La modification du workflow utilisée pour tenter un déclenchement a été annulée : aucun changement de workflow ne reste dans le diff final.

Cette branche reste séparée de la candidate et de la branche de consolidation ; aucune PR, intégration ou mise en production n'a été effectuée. Étape suivante : obtenir une exécution CI sur le SHA exact, puis ajouter un smoke test réel du bind réseau avant de proposer l'intégration.

## 10. Vérification CI du bind HTTP — campagne en cours

- SHA testé : `2b7cb49304b67214fb8fa4b213a0ab1c39e0d6a3` sur `feat/preprod-runtime-bind-20270102`.
- Workflow M171 : run `53297470260` — [suivre la campagne](https://github.com/Valarkh/flamquiz/actions/runs/53297470260).
- Backend L1 : **SUCCESS**, incluant syntaxe et suite de tests unitaires (les nouveaux tests de bind HTTP sont exécutés dans `test/*.test.js`).
- Runtime L1 : **SUCCESS**.
- Installation app/Chromium et étapes L2/L3 : encore en cours au moment de cette mise à jour ; aucune conclusion globale ne doit être annoncée avant la fin.
- Run précédent `53297364550` sur SHA `7b529a5…` : échec limité à une assertion du nouveau test de port invalide (le validateur lance une exception synchrone). Les tests HTTP réels et d'interface avaient réussi. Correction faite dans `2b7cb49…` en utilisant `assert.throws`; le Backend L1 repasse ensuite.

La branche de fonctionnalité conserve provisoirement le filtre push du workflow M171 afin de permettre cette campagne ciblée. Après la fin du run, retirer ce filtre temporaire dans un commit dédié et ne pas confondre le SHA de campagne avec le HEAD final documentaire.

## 11. Durcissement de l'arrêt — état du 2 janvier 2027

Branche `feat/preprod-runtime-bind-20270102`, HEAD `d020187b9e4f7a92653038844898e1744d088bbe`.

- Ajout de `backend/src/shutdown.js` : fermeture HTTP puis pool PostgreSQL, promesse partagée/idempotente, remontée des erreurs.
- `backend/src/server.js` branche `SIGTERM` et `SIGINT` sur cet arrêt contrôlé ; le code de sortie est fixé selon le résultat, sans `process.exit(0)` prématuré.
- `backend/test/shutdown.test.js` couvre fermeture idempotente, erreur de fermeture HTTP et erreur de fermeture PostgreSQL.
- Le README décrit désormais la séquence d'arrêt et signale que `/health` expose encore des compteurs internes ; il faudra réduire/protéger cette réponse avant une exposition Internet.
- Le check syntaxe inclut `src/shutdown.js` ; la suite `test/*.test.js` inclut automatiquement les trois tests.

### CI sur les nouveaux commits

- Run `53297470260` sur `2b7cb49…` : **CANCELLED** au niveau du run. Les étapes Backend L1, Runtime L1, L2 Chromium, backend L3, backend/app intégrés et nettoyage sont toutes marquées SUCCESS, mais l'annulation empêche de le compter comme campagne complète validée.
- Run `53297844455` sur le HEAD `d020187…` : **en cours**. Backend L1 SUCCESS (y compris les nouveaux tests shutdown), Runtime L1 SUCCESS ; installation application/Chromium encore en cours lors du relevé. Aucun résultat final L2/L3 n'est encore revendiqué.
- Les runs antérieurs ont été annulés par les commits successifs poussés pendant leur exécution. Ne plus pousser de commit sur cette branche tant que le run courant n'est pas terminé, pour ne pas déclencher une nouvelle annulation par concurrence.

Le filtre push temporaire de `m171-adaptive-quiz.yml` est toujours présent sur cette branche et devra être retiré après la campagne finale. Aucun workflow ne doit rester modifié dans le diff fonctionnel final.


## 12. Diagnostic CI Supabase et correction du port — 2 janvier 2027

Le run `53297844455` sur le SHA `d020187b9e4f7a92653038844898e1744d088bbe` est terminé en **FAILURE**. Les logs identifient précisément le blocage :

- Backend L1 : SUCCESS (113 tests, 0 échec).
- Runtime L1 : SUCCESS.
- Installation application/Chromium : SUCCESS.
- Syntaxe/module photo L1 : SUCCESS.
- Build et suite L2 Chromium : SUCCESS.
- Le démarrage de la stack Supabase native échoue car le port PostgreSQL `127.0.0.1:54322` ne peut pas être réservé (« Cannot bind TCP listener »).
- Les étapes alias loopback, L3 backend et E2E intégrés sont donc SKIPPED. Ce run ne valide pas L3.

Ce défaut est un conflit de port de l'environnement CI, pas un échec des tests de bind HTTP ni des tests d'arrêt. Le message CLI indique explicitement que `SUPABASE_DB_PORT` peut remplacer le port par défaut.

**Correction isolée poussée :** commit `bbc930559e98dd448ae01c0e7a1a6eae656bfef4` sur `feat/preprod-runtime-bind-20270102`. Le step « Stack Supabase native jetable » définit désormais `SUPABASE_DB_PORT=55432` pour éviter le port occupé. Aucun code applicatif, test métier, migration ou configuration Supabase locale n'a été modifié par ce correctif.

**État de preuve :** le run GitHub Actions `53298268891` a été déclenché sur le SHA exact `bbc930559e98dd448ae01c0e7a1a6eae656bfef4`. Au dernier relevé, Backend L1, Runtime L1, installation Chromium et syntaxe/photo L1 sont SUCCESS ; L2 Chromium est en cours ; les étapes Supabase et L3 sont encore en attente. Le port alternatif reste à confirmer par la réussite du démarrage Supabase dans ce run.

Le filtre push temporaire M171 est conservé provisoirement sur cette branche jusqu'à obtention d'une exécution sur le commit corrigé. Après validation, le retirer dans un commit dédié et vérifier que le diff final ne contient plus de modification de workflow. Aucun PR, merge, déploiement, ni changement de `main`/`preserved/` n'a été effectué.


## 13. Clôture de la campagne runtime et retour du déclenchement CI normal — 2 janvier 2027

Le run [53298748869](https://github.com/Valarkh/flamquiz/actions/runs/53298748869) est **SUCCESS** sur le SHA exact `c2a09635ab1765b1347e1d91bb8aaae3f63821cd`. Les 16 étapes du job `validate` sont SUCCESS : Backend L1, Runtime L1, installation Chromium, syntaxe/photo L1, build et suite L2 Chromium, arrêt preview, stack Supabase native jetable, alias loopback, L3 backend M160 à B2 et P9-R3/R4/R5, backend/application intégrés, parcours E2E M166/M168/M169/B1/B2/P9-R3/R4/R5, nettoyage et upload des artefacts.

Le même SHA valide le correctif de confidentialité `/health` : réponse publique limitée à `{ ok: true, service: 'flamquiz-m159-reconstruction' }`, sans compteurs internes ; un test dédié vérifie aussi que les compteurs restent opérationnels côté serveur.

Le filtre push temporaire a été retiré dans le commit distinct `d69bd5becc419dbd674484524045a3073781b38a` sur `feat/preprod-runtime-bind-20270102`. Le workflow a désormais `push:` sans liste de branches. Le filtre `pull_request.branches` est inchangé. Au premier contrôle après push, le nouveau commit était bien HEAD de la branche, mais aucun run n'était encore listé ; la validation CI de `d69bd5b…` reste donc à confirmer séparément. Les résultats du run `53298748869` ne doivent pas être transférés à ce nouveau SHA.

Cette clôture CI ne vaut pas validation préproduction hébergée : aucun compte ou service cloud n'a été créé, aucun OAuth Google ni fournisseur IA réel n'a été testé, aucune sauvegarde/restauration hébergée ni aucun parcours sur appareil physique n'est certifié. Aucun PR, merge ou déploiement n'a été effectué.


## 14. Comparatif préliminaire d'hébergement — 2 janvier 2027

### Besoins retenus

- Frontend Vite statique, servi en HTTPS ; backend Node persistant, secrets exclusivement côté serveur.
- Supabase managé pour PostgreSQL/Auth (et Storage seulement si le besoin est confirmé), avec localisation UE explicite.
- France privilégiée pour les services applicatifs ; budget de départ réduit ; pas d'exploitation d'une base PostgreSQL auto-hébergée dans cette première étape.

### Options observées

| Option | Localisation vérifiée | Prix public observé | Lecture pour Flam'Quiz |
|---|---|---:|---|
| OVHcloud VPS-1 | France | 4,57 € TTC/mois ; 2 vCores, 4 Go RAM, 40 Go NVMe, sauvegarde hebdomadaire annoncée | Meilleur coût d'infrastructure fixe observé ; contrôle complet, mais administration Linux, mises à jour, reverse proxy, pare-feu, supervision et sauvegardes applicatives à notre charge. |
| Scaleway DEV1-S | Paris (PAR-1) | environ 6,55 €/mois ; 2 vCPU, 2 Go RAM | Alternative française cloud ; prix hors stockage et IPv4 publique, donc coût final à recalculer. |
| Render | Francfort | 7 USD/mois pour 512 MB ; 25 USD/mois pour 1 CPU/2 GB | PaaS plus simple à exploiter, mais pas de région France dans la liste actuelle ; Francfort reste UE. |
| Koyeb | Paris et Francfort listés dans la documentation régionale | Offre Pro affichée à 29 USD/mois + calcul | Région Paris disponible, mais coût plancher et conditions de service à clarifier ; pas retenu pour l'instant face au VPS français économique. |

### Socle de données

Supabase liste explicitement Paris `eu-west-3`, Francfort `eu-central-1` et Irlande `eu-west-1`. La base primaire, Auth et les objets Storage d'origine restent dans la région choisie ; les caches CDN Storage sont globaux et les Edge Functions sont globales sauf invocation régionale. Choisir Paris dès la création, et ne pas assimiler le seul choix de région à une conformité RGPD automatique.

Le plan Supabase Pro est affiché à 25 USD/mois avant dépassements ; la documentation tarifaire indique 8 Go disque, 250 Go d'egress, sauvegardes quotidiennes conservées 7 jours et un crédit de calcul couvrant le palier Micro. À vérifier à nouveau au moment de souscrire, notamment les limites Auth, Storage, egress et les options de restauration.

### Orientation recommandée — non approuvée / non provisionnée

Pour une première préproduction/bêta technique à faible trafic, retenir comme scénario de chiffrage : **OVHcloud VPS-1 localisé en France + Supabase Pro Paris**. Ordre de grandeur initial : 4,57 € TTC/mois pour le VPS + 25 USD/mois pour Supabase Pro, hors domaine, éventuels dépassements/options et coûts du fournisseur IA. Le frontend statique peut être servi par le même VPS derrière un reverse proxy HTTPS au début, ou séparé ultérieurement si le besoin de CDN apparaît.

Ce scénario est économique mais non managé : prévoir durcissement SSH, pare-feu, mises à jour automatiques contrôlées, reverse proxy TLS, service Node sous utilisateur dédié, secrets hors dépôt, journaux assainis, alertes disponibilité/disque/mémoire, export PostgreSQL indépendant et exercice de restauration. La sauvegarde hebdomadaire du VPS ne remplace pas une sauvegarde applicative cohérente de la base Supabase.

**Aucune décision d'achat n'est prise.** Le fournisseur, la région de l'instance, le plan Supabase, les contrats de traitement, les sous-traitants, les règles de sauvegarde et le budget récurrent doivent être confirmés avant toute création de compte ou ressource.

### Sources officielles consultées

- Supabase régions : https://supabase.com/regions
- Supabase régions et résidence des données : https://supabase.com/docs/guides/platform/regions
- Supabase coût d'un projet Pro : https://supabase.com/kb/faqs/platform/database-only-cost
- OVHcloud VPS France : https://www.ovhcloud.com/fr/vps/vps-france/
- Scaleway Virtual Instances : https://www.scaleway.com/fr/tarifs/virtual-instances/
- Render régions : https://render.com/docs/regions ; tarifs : https://render.com/pricing
- Koyeb régions : https://www.koyeb.com/docs/reference/regions ; tarifs : https://www.koyeb.com/pricing


### Inventaire des éléments de déploiement — avant provisionnement

Inspection du code sur `feat/preprod-runtime-bind-20270102` : les dépendances et builds sont séparés entre `backend/package.json` (API Node) et `runtime-app/package.json` (Vite). Le frontend se construit depuis `runtime-app` avec `npm ci` puis `npm run build` ; le backend démarre via `backend/src/server.js` et exige `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et `DATABASE_URL`, plus les variables optionnelles documentées dans le code. Aucun `Dockerfile`, `.dockerignore`, unité `systemd` ou configuration Nginx dédiée n'a été trouvé à la racine ni dans `backend/` lors de l'inventaire.

Conséquence : la CI complète valide le code et les parcours, mais il n'existe pas encore de paquet de déploiement reproductible pour un VPS. Avant toute mise en service, il faudra livrer un runbook d'installation et de mise à jour, un service Node non privilégié avec arrêt propre, un reverse proxy HTTPS, le service statique Vite, la gestion sûre des secrets et une procédure de retour arrière. Ces livrables peuvent être préparés sans créer de serveur ; ils restent distincts de toute mise en production.

Le README backend a aussi été corrigé sur `feat/preprod-runtime-bind-20270102` (commit `46960d8f8ea906e2c76b1d431844777c2f944694`) pour retirer deux informations devenues obsolètes : l'ancienne branche de reconstruction et l'affirmation que `/health` expose encore les métriques. Son run CI `53300039110` est en cours au moment de cette note ; aucune validation n'est revendiquée avant son verdict.
