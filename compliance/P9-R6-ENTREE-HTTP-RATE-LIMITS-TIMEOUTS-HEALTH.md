# P9-R6 — Protection de l'entrée HTTP : débit, délais, CORS et endpoint santé

**Baseline :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** inspection statique de `backend/src/app.js`, `backend/src/http.js` et `backend/src/server.js`. Aucun test de charge, fuzzing, scan réseau ou accès à une instance hébergée.
**Statut :** exigences de durcissement ; la présence éventuelle d'un proxy/WAF ou de limites de plateforme n'est pas connue.

## 1. CORS : utile pour le navigateur, pas une authentification

Le backend :
- construit la liste d'origines depuis `CORS_ALLOWED_ORIGINS` ;
- renvoie `Access-Control-Allow-Origin` uniquement pour une origine exactement autorisée ;
- limite les méthodes annoncées à GET/POST/PUT/OPTIONS ;
- limite les en-têtes annoncés à authorization, content-type et x-device-id ;
- répond 403 à une origine présente mais non autorisée ;
- ne déclare pas `Access-Control-Allow-Credentials`.

C'est une politique restrictive pour les navigateurs. Mais CORS n'empêche pas un client non navigateur d'appeler directement le serveur. Chaque route doit continuer à vérifier identité, appareil, famille et profil côté serveur. Les contrôles Auth existants sont donc essentiels et ne doivent jamais être remplacés par la seule liste d'origines.

Point à vérifier en hébergement : aucune valeur par défaut permissive n'est codée, mais si `CORS_ALLOWED_ORIGINS` est vide, aucun navigateur avec Origin ne pourra accéder aux routes ; la configuration de déploiement doit fournir la liste exacte des origines de production et de test.

## 2. Absence de limitation applicative de débit visible

Dans le périmètre inspecté, aucune limite par IP, session, appareil ou route n'est appliquée avant :
- les appels Supabase Auth `getUser` ;
- les lectures SQL d'identité/famille/appareil ;
- les routes d'enrôlement, bootstrap, conversion, PIN et lecture ;
- les tentatives de génération IA.

La limite `AI_MAX_CONCURRENT` borne la concurrence des générations dans le service IA, mais ce n'est pas une protection générale contre le flood HTTP ou l'épuisement des ressources Auth/SQL.

**Exigence :** définir des limites de débit par couches :
1. ingress/proxy : connexions, IP, taille, durée, concurrence et protection volumétrique ;
2. backend : limites par route et coûts (Auth/SQL, conversion, PIN, IA) ;
3. fournisseur IA : concurrence, budget et quotas déjà configurables, sans les confondre avec l'anti-abus global.

Les limites IP doivent rester prudentes pour ne pas pénaliser des familles partageant une connexion. Pour les actions sensibles, combiner fenêtre IP, identité/session, appareil, famille/profil et signaux d'abus, avec réponses 429 et temporisation appropriée. Les limites ne doivent pas empêcher logout, révocation ou effacement.

## 3. Délais et contrôle des corps HTTP

`readJson()` accumule le corps complet en mémoire jusqu'à une limite de taille. L'endpoint IA autorise 18 MiB et, comme documenté dans l'étude R6 de préautorisation, lit ce corps avant authentification et contrôle du profil.

Dans les fichiers inspectés :
- pas de limite de débit entrante explicite ;
- pas de délai applicatif de lecture du corps ;
- pas de limite explicite du nombre de requêtes simultanées ;
- `createServer(handle)` n'est accompagné d'aucune configuration explicite de `headersTimeout`, `requestTimeout`, `timeout` ou `keepAliveTimeout`.

Il est possible que le reverse proxy ou la plateforme d'hébergement impose ces limites ; cela n'a pas été démontré dans le dépôt.

**Exigences :**
- authentifier et vérifier l'appareil/profil avant de lire les corps coûteux, autant que le protocole le permet ;
- appliquer une limite streaming sur les octets reçus, et non seulement sur le Content-Length annoncé ;
- rejeter les transferts trop lents, incomplets, trop longs ou dépassant la taille maximale ;
- fixer explicitement les timeouts Node et les limites proxy, documenter leur cohérence ;
- plafonner les corps JSON par route au minimum nécessaire ;
- limiter la concurrence des traitements et protéger les pools SQL/Auth ;
- tester Content-Length absent/falsifié, chunked, corps tronqué, slowloris, client qui abandonne, connexions keep-alive et révocation pendant lecture.

## 4. Endpoint `GET /health`

La route santé est accessible sans bearer token et renvoie :
- `ok` ;
- un identifiant de service ;
- les compteurs cumulés en mémoire `requests`, `completions`, `errors`.

Les compteurs ne révèlent pas directement de données de profil, mais l'endpoint fournit une télémétrie de trafic et d'erreurs à tout appelant qui peut atteindre le backend. Les compteurs sont réinitialisés au redémarrage et ne sont pas un système de métriques durable.

**Recommandation :**
- endpoint public minimal : uniquement disponibilité/liveness, sans métriques ;
- endpoint readiness distinct si nécessaire, sans secrets ni détails internes ;
- métriques détaillées protégées par réseau/identité et exportées vers un système contrôlé ;
- ne jamais ajouter URL interne, versions de secrets, stack traces, requêtes, identifiants de profil ou contenu utilisateur à la réponse santé.

## 5. Contrôles de sécurité positifs observés

- Les réponses JSON posent `Cache-Control: no-store` et `X-Content-Type-Options: nosniff`.
- Les erreurs inattendues sont ramenées à `INTERNAL_ERROR` sans stack trace dans la réponse.
- Le serveur écoute sur `127.0.0.1`, ce qui suppose un proxy local ou une architecture de déploiement compatible ; l'exposition externe dépend du proxy réel.
- CORS n'autorise que les origines configurées ; les requêtes OPTIONS non autorisées sont rejetées.
- Les contrôles Auth/identité/appareil/profil sont côté backend, pas seulement côté client.

## 6. Tests requis avant hébergement et tests avec familles

- [ ] Matrice CORS avec origine exacte, origine inconnue, Origin absent, OPTIONS et en-têtes interdits.
- [ ] Vérifier qu'un appel direct sans navigateur échoue toujours sans bearer valide.
- [ ] Test de charge par route, IP, session, appareil et profil ; mesurer Auth, SQL et mémoire.
- [ ] Tests 429 et temporisation sans bloquer logout, révocation ou effacement.
- [ ] Tests de corps lent, chunked, tronqué, trop volumineux et sans Content-Length.
- [ ] Tests de timeout, keep-alive, concurrence et arrêt gracieux.
- [ ] Vérifier les limites effectives du reverse proxy/hébergeur et leurs journaux.
- [ ] Vérifier que /health ne révèle que l'information strictement nécessaire.
- [ ] Test d'épuisement contrôlé de pool SQL et panne Supabase Auth ; le service doit échouer fermé sans fuite de détails.
- [ ] Test que les limites anti-abus n'exposent ni ne pénalisent les familles derrière NAT partagé.

## 7. Conclusion et statut

- **Observé :** CORS exact et restrictif, authentification backend, taille JSON maximale, erreurs génériques, santé publique avec compteurs.
- **Écart visible :** aucune limitation générale de débit, de concurrence HTTP ou de timeout explicitement configurée dans les fichiers examinés.
- **À vérifier hors dépôt :** reverse proxy, WAF, ingress, règles réseau, timeouts et limites du fournisseur d'hébergement.
- **À concevoir :** budgets par route/couche et endpoints santé/métriques séparés.
- **Non démontré :** résistance au déni de service, capacité sous charge et protection ingress en production.

Aucun changement de code, de configuration d'hébergement ou de limite payante n'a été appliqué. Ce document ne constitue pas un test de pénétration.
