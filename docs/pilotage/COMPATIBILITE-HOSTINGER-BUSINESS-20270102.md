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
