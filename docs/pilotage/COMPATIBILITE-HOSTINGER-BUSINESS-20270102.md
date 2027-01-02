# Évaluation de compatibilité — Hostinger Business Web Hosting

> Date : 2 janvier 2027. Évaluation documentaire et lecture du code sur la branche `ops/linux-preprod-package-20270102`. Aucun accès au compte Hostinger, aucune création de site, aucun changement DNS, aucune connexion GitHub Hostinger et aucun déploiement n'ont été effectués.

## 1. Décision provisoire

**Hostinger Business Web Hosting devient la première cible à tester pour la préproduction Flam’Quiz**, avant tout achat de VPS supplémentaire.

Ressources communiquées par l'utilisateur dans son tableau de bord :

| Ressource affichée | Valeur |
|---|---:|
| Espace disque | 50 Go |
| RAM | 3 072 Mo |
| CPU | 2 cœurs |
| Inodes | 600 000 |
| Sites web / add-ons | 50 |
| Processus maximum | 120 |
| PHP Workers | 60 |
| Bande passante | Illimitée |

Ces valeurs sont celles affichées pour l'abonnement. Elles ne prouvent pas que toute la RAM/CPU est dédiée à Flam’Quiz ; les applications Node.js partagent les limites du plan et avec les autres sites.

La documentation Hostinger consultée indique que le plan Business/Unlimited est limité à 120 processus (NPROC) et 60 entry processes pour l'ensemble du plan. Le chiffre de 60 PHP Workers affiché par le tableau de bord est une métrique distincte de l'exécution Node.js ; ne pas les confondre.

## 2. Capacités Hostinger confirmées par documentation

- Les applications Node.js sont prises en charge sur les offres Web et Cloud, dont Business.
- Déploiement possible depuis GitHub.
- Versions Node.js sélectionnables : 18.x, 20.x, 22.x et 24.x.
- Frameworks front-end dont Vite ; frameworks backend dont Express, Fastify, NestJS et un mode « Other » avec fichier d'entrée configurable.
- Réglages de build, répertoire racine, fichier d'entrée et variables d'environnement disponibles dans le tableau de bord.
- Les applications Node.js peuvent utiliser Supabase.
- Les applications Node.js peuvent être déployées comme sites indépendants sur un sous-domaine.
- Le déploiement GitHub peut déclencher un redéploiement automatique à chaque push ; cette option peut être désactivée.
- Hostinger conserve la version active et jusqu'à deux versions antérieures réussies (sous réserve des seuils d'utilisation disque/inodes), avec possibilité de rollback instantané.

Sources officielles consultées le 2 janvier 2027 :
- https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
- https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/
- https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/
- https://www.hostinger.com/support/how-to-deploy-monorepos-with-npm-yarn-or-pnpm-on-hostinger/

## 3. Limites de l'hébergement mutualisé à intégrer

Hostinger précise pour ses applications Node.js Web/Cloud :
- une seule application Node.js standard par site ;
- limite de 120 secondes par requête ;
- pas de WebSocket entrant ;
- pas de worker permanent / processus d'arrière-plan toujours actif ;
- pas de ports personnalisés ni de services supplémentaires (Docker, Redis, Python, etc.) ;
- mémoire et limite de processus partagées entre les sites du plan ;
- les commandes npm s'exécutent pendant le build/déploiement, mais ne sont pas disponibles via SSH sur l'hébergement Web/Cloud.

Flam’Quiz n'utilise actuellement pas de WebSocket entrant ni de worker permanent dans le serveur principal. La génération IA est synchrone côté API et devra être vérifiée vis-à-vis du timeout de 120 secondes, avec contrôle des timeouts fournisseur, de l'annulation client et de l'absence de double facturation/réexécution.

## 4. Écart entre le paquet VPS actuel et Hostinger Web

Le paquet `ops/linux-preprod-package-20270102` a été conçu pour une VM Linux contrôlée :
- Nginx installé et configuré par le projet ;
- unité systemd et compte système non privilégié ;
- API Node liée à `127.0.0.1:43229` ;
- arborescence de releases et liens symboliques contrôlés par le runbook ;
- configuration des fichiers secrets sous `/etc/flamquiz/backend.env`.

Ces mécanismes ne peuvent pas être installés tels quels sur l'offre mutualisée Hostinger : le fournisseur gère le processus Node, les ports, le frontal HTTP/TLS, les répertoires de déploiement et le cycle de vie.

**Ne pas modifier ni abandonner le paquet VPS existant.** Il reste la voie de repli si les contraintes Hostinger deviennent bloquantes. Créer un profil d'hébergement Hostinger distinct et documenté.

## 5. Compatibilité du backend Flam’Quiz observé dans le dépôt

Branche de code auditée : `ops/linux-preprod-package-20270102`.

- `backend/package.json` exige Node.js `>=22.12.0` ; Hostinger propose Node 22.x et 24.x. La version exacte disponible et le comportement de la version sélectionnée doivent être vérifiés au moment du test.
- `backend/src/server.js` démarre un serveur HTTP Node natif, initialise Supabase/PostgreSQL et termine la réconciliation des générations IA avant d'ouvrir le port.
- `backend/src/server-config.js` accepte `HOST` et `PORT`, avec défaut local `127.0.0.1:43229).
- Hostinger exige que l'application utilise le port/runtime géré par sa plateforme et n'autorise pas de ports personnalisés. Le mode de liaison exact attendu (variable de port, interface réseau) doit être confirmé dans le déploiement de test ; ne pas réutiliser aveuglément les valeurs VPS `127.0.0.1:43229`.
- `backend/src/db.js` configure un pool PostgreSQL de 12 connexions par processus. Cette valeur est à rendre configurable et à réduire/valider pour l'environnement mutualisé et le pooler Supabase, avant une vraie préproduction.
- `backend/src/shutdown.js` gère SIGTERM/SIGINT et ferme le serveur et le pool ; le cycle de vie exact doit être exercé sous le superviseur Hostinger.
- L'API est un serveur HTTP natif, pas Express. La documentation Hostinger prévoit un preset « Other » avec fichier d'entrée personnalisable ; il faudra valider ce chemin de déploiement, sans réécrire le backend pour adopter Express par simple convenance.
- Le backend exige `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et `DATABASE_URL`. Les valeurs devront être saisies comme variables serveur dans le tableau de bord Hostinger. Aucune clé service-role ou clé IA ne doit être intégrée au frontend ou au dépôt.
- Le serveur effectue une réconciliation IA au démarrage ; aucun worker permanent n'est requis pour cette opération.

## 6. Architecture Hostinger à étudier

Architecture candidate à valider, sans provisionnement :

1. **Site frontend** sur un sous-domaine dédié, par exemple `app.<domaine-existant>`, construit en Vite et publié comme sortie statique.
2. **Site API Node.js distinct** sur un sous-domaine API, par exemple `api.app.<domaine-existant>`, déployé depuis le même dépôt avec le répertoire racine backend sélectionné.
3. Supabase hébergé reste séparé (Auth + PostgreSQL), avec une région UE à choisir et les connexions configurées côté serveur.
4. Le frontend utilise une URL API configurable au build ; l'API autorise exclusivement l'origine frontend retenue via `CORS_ALLOWED_ORIGINS`.
5. Le domaine principal et le site e-commerce existant ne sont pas déplacés, supprimés ou reconfigurés.

Cette architecture suppose deux sites Hostinger supplémentaires ou deux emplacements de site disponibles. L'offre affiche 50 sites web, mais vérifier dans le compte le quota effectivement restant avant toute création.

Une alternative mono-site (backend Node servant également les assets Vite) pourrait éviter un deuxième site, mais elle nécessiterait d'étudier le routage SPA/API et la livraison du shell offline. Ne pas choisir cette variante sans audit du client HTTP et des routes du frontend.

## 7. Garde-fous GitHub et déploiement

- Ne jamais connecter Hostinger à `main` ni activer un déploiement automatique sur les branches de travail.
- Préparer une branche de déploiement dédiée, contenant uniquement un SHA explicitement validé.
- Lors du premier raccordement GitHub, limiter l'accès Hostinger au dépôt Flam’Quiz si l'interface le permet ; ne pas accorder de permissions d'écriture inutiles.
- Désactiver l'auto-déploiement jusqu'à ce qu'une procédure de release manuelle soit validée.
- Vérifier le SHA, la branche, le répertoire racine, le fichier d'entrée, les commandes de build et les variables avant tout déploiement.
- Tester d'abord sur un domaine temporaire ou sous-domaine dédié, sans données personnelles et sans toucher au site marchand.
- Ne pas saisir de vrais secrets tant que la destination et le déploiement n'ont pas été approuvés.
- Ne jamais lancer un déploiement Hostinger automatiquement depuis une CI GitHub sans décision explicite distincte.

## 8. Plan de validation sans coût supplémentaire

### H0 — Audit statique (en cours)
- [x] Confirmer les ressources déclarées par l'utilisateur.
- [x] Vérifier la prise en charge Node.js Business, GitHub, Vite, versions Node et variables d'environnement dans la documentation Hostinger.
- [x] Comparer les contraintes Hostinger au paquet systemd/Nginx actuel.
- [x] Repérer le pool PostgreSQL fixe à 12 connexions.
- [ ] Auditer le client frontend : URL API, CORS, routes SPA, service worker et configuration build-time.
- [ ] Déterminer le nombre de sites Hostinger requis et les paramètres précis du sous-domaine, sans le créer.

### H1 — Adaptation de compatibilité sur branche dédiée
- [ ] Rendre le pool PostgreSQL configurable avec une valeur par défaut conservatrice, tout en préservant les tests et la configuration VPS.
- [ ] Ajouter un mode de démarrage Hostinger utilisant exclusivement les variables de port fournies par la plateforme ; conserver le mode local et VPS.
- [ ] Définir les réglages build/deploy du backend et du frontend dans une note reproductible.
- [ ] Vérifier les timeouts de génération IA et les comportements d'arrêt/restart.
- [ ] Ajouter des tests de contrat pour les variables manquantes, le port plateforme et les chemins statiques/API.
- [ ] CI complète sur le SHA exact de la branche Hostinger.

### H2 — Essai de déploiement contrôlé
À effectuer seulement après accord explicite de l'utilisateur :
- [ ] Créer le sous-domaine / site Hostinger Flam’Quiz, sans toucher au site marchand.
- [ ] Désactiver l'auto-déploiement GitHub.
- [ ] Déployer d'abord une version technique non reliée à des comptes réels.
- [ ] Tester health check, frontend, API, CORS, Supabase de test, limites de temps, logs, restart et rollback.
- [ ] Vérifier les ressources Hostinger consommées avec le site e-commerce actif.
- [ ] Nettoyer le site de test si l'essai échoue, uniquement après confirmation explicite.

## 9. Critères d'acceptation ou de repli

Hostinger peut être retenu pour une préproduction / bêta contrôlée si :
- le backend démarre sur le port et l'interface attendus par Hostinger ;
- le frontend Vite et le shell offline fonctionnent sans réécriture risquée ;
- l'API, Supabase, CORS et les opérations transactionnelles passent les suites L1/L2/L3 ciblées ;
- aucun traitement essentiel ne dépend d'un worker permanent, d'un WebSocket entrant ou d'une requête >120 s ;
- le pool de connexions et les ressources restent maîtrisés avec le site marchand actif ;
- les secrets, journaux, sauvegardes, rollback et accès sont correctement isolés.

Si l'une de ces conditions échoue, garder Supabase séparé et basculer le backend sur une VM/VPS contrôlée. Le frontend peut rester sur Hostinger si cela reste sûr et simple.

## 10. Sources officielles Hostinger

- Limites Node.js Web/Cloud : https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/
- Déployer une application Node.js : https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
- Versions Node.js : https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/
- Monorepos : https://www.hostinger.com/support/how-to-deploy-monorepos-with-npm-yarn-or-pnpm-on-hostinger/
- Variables d'environnement : https://www.hostinger.com/support/how-to-edit-or-add-environment-variables-after-deployment/


## 11. Audit frontend approfondi — URL API, configuration publique et offline shell

Audit effectué sur la branche `ops/linux-preprod-package-20270102` (HEAD paquet documenté : `12cebc6c4373057e711b02e47d064d53620fc280`).

### Configuration d'API et de Supabase

- `runtime/src/config.js` valide une configuration runtime JSON chargée par `loadRuntimeConfig()` depuis `/runtime-config.json`.
- `runtime/src/runtime.js` passe `config.api.baseUrl` au client HTTP ; les chemins API sont relatifs à cette base. Les appels Supabase navigateur utilisent séparément `config.supabase.url` et la clé anon/publishable publique.
- Le navigateur n'a pas besoin de connaître la clé service-role, la connexion PostgreSQL ou la clé IA ; elles sont des secrets serveur.
- `runtime-app/src/main.js` charge cette configuration avant de créer le runtime, puis demande au service worker de mettre en cache uniquement la configuration publique validée.
- `runtime-app/.gitignore` exclut intentionnellement `public/runtime-config.json`. Le fichier réel n'est donc pas présent dans Git ; le dépôt fournit `public/runtime-config.example.json`.

### Blocage trouvé : générateur de configuration limité au loopback

Le script existant `runtime-app/scripts/write-runtime-config.mjs` est explicitement conçu pour les parcours E2E locaux : il impose HTTP et une URL loopback pour l'API et Supabase. Il refuse donc légitimement les URLs HTTPS Hostinger/Supabase distantes. Il ne faut pas le réutiliser tel quel pour la préproduction.

**Action requise :** créer un générateur de configuration publique de déploiement, séparé du script E2E, qui :
- exige HTTPS pour les origines distantes ;
- accepte l'URL API Hostinger et l'URL Supabase ;
- accepte uniquement la clé Supabase anon/publishable ;
- conserve `ai.provider` à `unconfigured` tant qu'aucune décision IA n'est activée ;
- valide et ne sérialise jamais `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `AI_API_KEY`, `PIN_PEPPER` ou clés privées ;
- écrit `runtime-app/public/runtime-config.json` uniquement pendant le build, fichier toujours ignoré par Git ;
- ajoute des tests positifs et négatifs (HTTP distant refusé, secret refusé, anon key invalide, HTTPS valide).

### Service worker et API sur origines séparées

- Le service worker est enregistré avec scope `/` et met en cache le shell statique, le manifeste et la configuration publique.
- Il ignore explicitement les chemins API/auth/rest et n'intercepte pas les requêtes vers une autre origine.
- Une API sur `https://api.<domaine>` est donc compatible en principe : le navigateur la contacte directement, avec CORS côté backend ; les opérations API ne sont pas mises en cache par le service worker.
- Le cache offline conserve l'URL API et la configuration Supabase publiques ; en cas de perte réseau, les données familiales locales et le shell restent distincts des appels serveur.
- Les routes SPA sont des navigations same-origin ; elles devront être testées avec le routage Vite/Hostinger et la réécriture automatique `.htaccess` de Hostinger.

### Monorepo, répertoires racine et lockfiles

- `runtime-app/package.json` importe de nombreux modules par chemins relatifs situés sous `../runtime/src/`. Le backend est dans `backend/`.
- La documentation Hostinger permet de choisir le répertoire racine d'une application dans un monorepo et déploie chaque application choisie comme un site Node.js distinct. Il faut vérifier que le processus de build conserve l'accès aux modules partagés hors de `runtime-app/`. Ne pas supposer que le simple réglage Root directory suffit.
- `backend/package-lock.json` est présent ; `runtime-app/package.json` est présent mais aucun `runtime-app/package-lock.json` n'a été trouvé dans le dépôt audité. Pour des builds reproductibles, ajouter/valider un lockfile frontend ou définir explicitement une stratégie npm reproductible.
- Le script `write-runtime-config.mjs` existe mais le `build` de `runtime-app/package.json` ne l'appelle pas automatiquement. La commande de build de préproduction devra exécuter le générateur distant avant `vite build`.
- Hostinger documente la possibilité de déployer chaque app d'un monorepo séparément et de renseigner la commande de build, le répertoire de sortie et le fichier d'entrée.

### Backend Node.js et connexion PostgreSQL

- `backend/src/server.js` utilise `listenServer(server, process.env)` et accepte `HOST`/`PORT`. Le port par défaut 43229 et l'hôte 127.0.0.1 sont des valeurs locales/VPS, pas une configuration Hostinger validée.
- Hostinger gère le port et le cycle de vie de l'app. Le futur adaptateur devra écouter sur le port plateforme et une interface acceptée par Hostinger, sans supposer qu'un port fixe ou une adresse loopback est exposé au frontal Hostinger.
- `backend/src/db.js` fixe `max: 12` connexions par processus. Rendre ce paramètre configurable avec validation stricte et valeur de préproduction basse avant d'exposer le backend.
- `backend/package.json` ne déclare pas de script `start`, mais Hostinger propose un mode `Other` avec fichier d'entrée manuel. Il faudra valider le démarrage via le fichier `src/server.js` ou ajouter un script start explicite pour rendre le contrat de déploiement clair.
- Le backend HTTP natif ne requiert pas Express ; ne pas réécrire le serveur simplement pour correspondre à un preset Hostinger.

## 12. Conclusion de compatibilité après audit frontend

**Verdict : faisable en principe, mais pas prêt à déployer.** Le frontend possède déjà une séparation propre entre configuration publique, API et secrets serveur, ainsi qu'un service worker qui évite de mettre en cache les appels API. C'est un bon point.

Les bloqueurs à traiter avant tout déploiement :
1. générateur runtime-config distant HTTPS (sans élargir le script E2E loopback) ;
2. accès monorepo aux imports partagés `runtime/src` lors du build Hostinger ;
3. lockfile reproductible du frontend ;
4. port/runtime Node géré par Hostinger et script de démarrage backend explicite ;
5. pool PostgreSQL configurable et conservateur ;
6. tests CORS, routes SPA, service worker, mise à jour offline et requêtes cross-origin.

Aucune modification de code applicatif n'a été effectuée pendant cet audit. Aucun accès au compte Hostinger, aucun site, sous-domaine, connexion GitHub, DNS, secret ou déploiement n'a été créé. Le site marchand reste intact.


### Précision sur le générateur existant

Le script `runtime-app/scripts/write-runtime-config.mjs` écrit bien le fichier exclu de Git `runtime-app/public/runtime-config.json`, et il vérifie aussi le type de clé Supabase, les clés publiques Ed25519 et l'absence de secrets dans le schéma. Son verrouillage loopback est volontaire pour l'E2E et doit rester en place. Il ne faut donc pas le modifier en affaiblissant ses validations : créer un mode de génération distant explicitement distinct, avec tests dédiés, ou un script Hostinger séparé partageant les validateurs sûrs.


## 13. Première adaptation technique livrée — 2 janvier 2027

Branche technique dédiée : `feat/hostinger-business-runtime-20270102`.

SHA exact validé par la CI dédiée : `e79e8a85d7104a446db2012aa36e2ad64909d21a`.

Changements livrés :
- `backend/src/db.js` : nouveau paramètre `DATABASE_POOL_MAX`, entier de 1 à 12, valeur historique 12 par défaut pour préserver les déploiements VPS.
- `backend/src/server.js` : applique cette valeur au pool PostgreSQL.
- `backend/src/server-config.js` : si la plateforme injecte `PORT` sans `HOST`, écoute sur `0.0.0.0) ; sans `PORT`, conserve le défaut local loopback. `HOST` explicite reste prioritaire.
- `backend/package.json` : script `start` standard `node src/server.js`.
- Tests dédiés pool et binding plateforme.
- `runtime-app/scripts/hostinger-runtime-config.js) : validateurs d'origines HTTPS et refus de présence de secrets serveur dans l'environnement de build frontend.
- `runtime-app/scripts/write-hostinger-runtime-config.mjs) : générateur séparé du générateur E2E loopback ; accepte API/Supabase HTTPS et clé anon publique uniquement, conserve la configuration IA à `unconfigured` par défaut, ne traite que les clés publiques de révision.
- `runtime-app/package.json) : commande `build:hostinger) qui génère la configuration publique puis lance Vite.
- Tests unitaires de validation HTTPS et d'exclusion des secrets.
- Workflow dédié `.github/workflows/hostinger-business-runtime.yml).

### Résultats CI

Run GitHub Actions `53308298679`, conclusion **SUCCESS**, SHA exact `e79e8a85d7104a446db2012aa36e2ad64909d21a` :
- backend : dépendances, vérifications syntaxiques, tests unitaires, vérification du script `npm start) — succès ;
- frontend/runtime : installation dépendances, tests runtime, tests unitaires frontend, syntaxe des scripts Hostinger, build Vite offline-capable — succès.

Run : https://github.com/Valarkh/flamquiz/actions/runs/53308298679

### Limites restantes

Cette validation s'est déroulée sur GitHub Actions, pas sur l'infrastructure Hostinger. Elle ne prouve pas encore :
- que Hostinger fournit les variables et l'interface réseau attendues dans le runtime réel ;
- que le monorepo et les imports partagés sont correctement compilés par son processus de build ;
- que les requêtes cross-origin passent la politique CORS sur le domaine réel ;
- que le service worker, les routes SPA et les redémarrages fonctionnent derrière son frontal ;
- que le pool PostgreSQL dimensionné à 3 connexions est adapté en situation réelle ;
- que les timeouts IA restent sous 120 secondes.

Le générateur Hostinger n'a pas encore été exécuté avec des valeurs réelles et aucun déploiement n'a été tenté. Aucun secret n'a été créé ou communiqué. Le site e-commerce reste intact.


## 14. Fournisseur Google Gemini ajouté au backend — 2 janvier 2027

À la suite de la création d'une clé Google AI Studio par l'utilisateur, un adaptateur Gemini natif a été ajouté dans la branche technique `feat/hostinger-business-runtime-20270102`.

- `backend/src/ai.js) prend maintenant en charge `AI_PROVIDER=gemini`.
- Appel REST `generateContent) sur l'API Gemini, authentification via en-tête `x-goog-api-key` (jamais dans l'URL).
- Images transmises en `inlineData) et génération structurée demandée avec `responseMimeType=application/json`.
- Extraction de texte et normalisation des compteurs de tokens Gemini.
- Réponses bloquées par les contrôles de sécurité et réponses incomplètes traitées comme réponses invalides.
- `AI_MODEL) reste configurable ; aucun modèle ni tarif n'est imposé par le code.
- La clé est une variable secrète du backend uniquement. Elle n'est ni demandée dans le chat, ni ajoutée à Git, ni intégrée à la configuration frontend.
- Documentation et exemple de variables backend mis à jour.

Tests ajoutés : payload multimodal, en-tête secret, absence de clé dans l'URL, réponse JSON, comptage des tokens, réponse bloquée, base URL personnalisée.

CI dédiée Hostinger #16 : SUCCESS sur SHA exact `e0129aba62ecbc213f0efc68d93c3ea4cc3a3a41`, run `53308621333` :
https://github.com/Valarkh/flamquiz/actions/runs/53308621333

La validation est faite avec un faux client HTTP en tests automatisés ; aucune requête réelle n'a été envoyée à Google, aucune clé réelle n'a été utilisée et aucune dépense IA n'a été engagée. La prochaine étape est de choisir/valider le modèle et les quotas, puis de configurer la clé dans un secret backend uniquement lorsque l'utilisateur autorisera la configuration de la plateforme.


Complément sécurité après revue : le garde-fou de compilation frontend refuse également les variables `GEMINI_API_KEY` et `GOOGLE_API_KEY`, avec tests dédiés. Validation finale de ce durcissement : SHA `1a86859c7dbf87d7b7ee943cc7555f204bca16e5`, CI Hostinger #18 SUCCESS (backend et frontend) :
https://github.com/Valarkh/flamquiz/actions/runs/53308735084
