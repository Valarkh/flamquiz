# Architecture préparatoire — supervision, diagnostic et récupération des incidents

> Proposition technique non normative, à confronter par Vibe au code réel après M163. Elle ne choisit aucun hébergeur, fournisseur de monitoring ou service payant. Les journaux, métriques et alertes ne doivent jamais exposer le contenu pédagogique, les identifiants secrets ou les données personnelles des enfants.

## 1. Objectif

Permettre à Flam'Quiz de :
- détecter rapidement une panne ou une dégradation ;
- distinguer un problème réseau local, une session expirée, un appareil révoqué, un conflit de synchronisation, une erreur backend ou un fournisseur externe indisponible ;
- expliquer simplement à la famille ce qu'elle peut faire, sans code technique incompréhensible ;
- fournir au support un identifiant de diagnostic et des informations minimales ;
- éviter les pertes, doubles récompenses et reprises destructrices ;
- vérifier que les sauvegardes, migrations et jobs sensibles fonctionnent réellement.

La supervision doit être proportionnée au stade du projet : instrumentation locale et tests automatisés d'abord ; observabilité de production ensuite, lorsque l'hébergement sera choisi.

## 2. État de départ observé (à revalider)

Sources examinées sur `feature/m161-m136-baseline` :
- `backend/src/app.js`, blob `4e8bc935c2c2c1e38991fdf9eb16beb1a4235d5c` ;
- `backend/src/server.js`, blob `56a21eb6b4b93c8c6160ad60fa74957dbfe865b3` ;
- `backend/src/auth.js`, blob `c5b4201a7816a55df51d007afe45ee48af827f69` ;
- `runtime/src/api-client.js`, blob `23e4244c4d06e415afd14c2d5accb19c92d6cd61` ;
- `runtime/src/runtime.js`, blob `02c5d83533b2245a2317eb99d3195a9ea5ec6b7f`.

Constats :
- `/health` renvoie actuellement des compteurs simples `requests`, `completions`, `errors` conservés en mémoire par le processus ;
- le serveur écrit au démarrage une ligne JSON contenant l'adresse/port ;
- le client API distingue notamment `NETWORK_UNAVAILABLE`, `SESSION_REQUIRED`, `DEVICE_REQUIRED`, conserve le statut HTTP, code, retryable, détails et snapshot de conflit ;
- le backend dispose de codes d'erreur structurés et de quelques opérations transactionnelles/retryables ;
- aucune architecture complète de correlation ID, journal structuré, métriques persistantes, alertes, statut des jobs ou console parentale de diagnostic n'a été identifiée dans ces fichiers.

Ces constats ne prouvent pas l'absence de mécanismes dans un hébergeur ou des fichiers non examinés. Vibe devra inspecter les workflows, migrations, fonctions, hébergement éventuel et dépendances avant toute conclusion.

## 3. Principes de sécurité et confidentialité

1. **Minimisation** : collecter uniquement ce qui est utile au diagnostic.
2. **Pas de contenu enfant** : ne jamais journaliser questions, réponses, photos, texte de quiz, noms de leçons, scores détaillés, noms/prénoms, PIN ou documents de profil.
3. **Pas de secrets** : aucun mot de passe, access/refresh token, cookie, clé API, service_role, PIN brut/hash/pepper ou URL signée.
4. **Identifiants pseudonymisés** : ne pas mettre email, familyId, profileId ou deviceId brut dans les journaux généraux. Utiliser un identifiant d'incident aléatoire et, si indispensable, un HMAC serveur rotatif pour corrélation interne.
5. **Accès restreint** : les journaux détaillés sont réservés aux rôles techniques autorisés ; l'espace parent ne voit que des messages d'état sans données d'autres familles.
6. **Durée limitée** : politique de rétention documentée par catégorie, adaptée aux besoins de sécurité et obligations applicables. Ne pas inventer une durée avant choix hébergement et validation.
7. **Pas de surveillance individuelle** : les métriques ne servent pas à profiler les enfants ni à évaluer leur comportement.
8. **Pas de dépendance à un fournisseur** : définir une interface de télémétrie minimale afin de choisir plus tard une implémentation compatible avec l'hébergement.

## 4. Architecture logique

### 4.1 Côté client

Un petit `DiagnosticService` reçoit des événements techniques typés :
- réseau disponible/indisponible ;
- session expirée ou révocation confirmée ;
- synchronisation démarrée, réussie, en conflit, différée ou échouée ;
- file offline en attente (compteur seulement) ;
- stockage local indisponible/quota proche ;
- version application/runtime et état de mise à jour ;
- résultat de reprise d'une session quiz.

Le service :
- garde un tampon local borné ;
- ne conserve pas de payload sensible ;
- associe un `incidentId` aléatoire aux erreurs d'un même parcours ;
- masque les détails techniques dans l'interface enfant ;
- permet au parent de copier un code diagnostic non secret.

Ne pas envoyer automatiquement chaque événement de navigation. Émettre uniquement les transitions utiles et les erreurs significatives.

### 4.2 Côté backend

Introduire des ports indépendants :
- `LoggerPort` : événements structurés ;
- `MetricsPort` : compteurs, jauges et histogrammes ;
- `ClockPort` : temps contrôlable pour tests ;
- `IncidentIdPort` : corrélation non prédictible ;
- `HealthCheckPort` : contrôles de dépendances ;
- `AlertSinkPort` : notification interne éventuelle, configurable.

Le code métier émet des événements sans connaître le fournisseur d'observabilité. L'adaptateur de production doit pouvoir être remplacé sans modifier les règles de quiz, PIN, récompenses ou sauvegardes.

### 4.3 Identifiant de requête

- accepter un identifiant de corrélation fourni seulement s'il respecte un format borné, ou en générer un côté serveur ;
- toujours renvoyer un `requestId` dans les réponses API, y compris les erreurs ;
- propager ce même identifiant dans les logs internes des opérations synchrones ;
- générer un `jobId` distinct pour les opérations asynchrones et conserver le lien requestId/jobId ;
- ne pas permettre au client d'imposer un identifiant qui contiendrait une donnée personnelle.

## 5. Taxonomie d'incidents et messages familiaux

| Catégorie technique | Message simple côté famille | Action automatique |
|---|---|---|
| Réseau indisponible | Connexion interrompue ; les éléments en attente seront synchronisés au retour du réseau. | Garder l'outbox durable, retry avec backoff |
| Session expirée | Reconnexion du parent nécessaire. | Suspendre les appels protégés, préserver données locales |
| Appareil révoqué | Cet appareil n'est plus autorisé ; reconnectez-vous ou demandez au parent de le réautoriser. | Bloquer mutations et synchronisation |
| Conflit de révision | Les données ont changé sur un autre appareil ; mise à jour en cours. | Rebase contrôlé/CAS, jamais écrasement silencieux |
| Fournisseur IA indisponible | La création du quiz est temporairement indisponible. | Retry limité, conserver les photos localement uniquement selon consentement/parcours |
| Stockage local indisponible | Impossible de garantir l'enregistrement sur cet appareil. | Ne pas annoncer une sauvegarde réussie, empêcher parcours à risque |
| Backend dégradé | Flam'Quiz rencontre un problème temporaire. | Retry contrôlé et circuit breaker si utile |
| Sauvegarde en échec | Les données sont encore disponibles, mais leur sauvegarde n'a pas été confirmée. | Retenter et alerter l'opérateur |

Les messages ne doivent pas promettre qu'une opération est enregistrée tant que le reçu serveur ou la persistance locale durable correspondante n'a pas été confirmé.

## 6. Métriques et indicateurs

### 6.1 Disponibilité
- requêtes par route/catégorie et classes de statut ;
- latence p50/p95/p99 ;
- taux d'erreurs 5xx et erreurs applicatives ;
- disponibilité DB/Auth et erreurs de dépendances ;
- taux d'indisponibilité du fournisseur IA, sans contenu ni prompt.

### 6.2 Synchronisation
- nombre et ancienneté des opérations pending ;
- durée entre création et confirmation serveur ;
- taux de conflits CAS et taux de résolution ;
- échecs de retry et opérations en quarantaine ;
- reçus idempotents rejoués, sans compter deux fois une complétion.

### 6.3 Intégrité pédagogique
- nombre de complétions acceptées/refusées par code ;
- écart entre agrégat et projection lors de contrôles ;
- échecs de reconstruction de projection ;
- tentatives dont la version de quiz est absente ;
- événements reward dont les contraintes d'unicité sont violées (doit rester nul).

Ne pas mesurer le classement, le niveau ou la performance des enfants à des fins d'observabilité. Les données de progression nécessaires à la fonctionnalité restent dans le domaine applicatif avec ses règles d'accès, pas dans les logs.

### 6.4 Sauvegarde et suppression
- dernière sauvegarde confirmée et âge ;
- taux d'échec, durée, taille, hash vérifié ;
- restaurations testées, résultats des contrôles d'intégrité ;
- jobs d'export/suppression en attente ou bloqués ;
- tombstones non propagés ou réapparition détectée (doit déclencher incident critique).

Les métriques doivent être agrégées et ne pas contenir d'identifiants de familles/profils.

## 7. Santé et readiness

Séparer :
- `/health/live` : le processus répond ;
- `/health/ready` : le service peut accepter du trafic métier, DB disponible et migrations compatibles ;
- contrôle interne détaillé : dépendances Auth/DB/IA/stockage avec délais courts, sans divulguer les détails au public.

Un endpoint public ne doit pas exposer les compteurs détaillés, versions sensibles, erreurs fournisseurs ou informations d'infrastructure. Prévoir un état synthétique et un contrôle authentifié/opérateur pour les détails.

Ne pas faire dépendre la liveness de tous les fournisseurs externes : une panne IA ne doit pas redémarrer en boucle un backend qui peut encore servir les quiz existants et la synchronisation.

## 8. Résilience et récupération

- retries exponentiels avec jitter, nombre maximal et budget temporel ;
- pas de retry automatique des erreurs permanentes (validation, autorisation, appareil révoqué) ;
- idempotency key obligatoire pour jobs et mutations rejouables ;
- circuit breaker uniquement pour dépendances réellement instables, avec fermeture progressive ;
- outbox locale durable et reçus serveur idempotents restent les mécanismes de référence pour complétions offline ;
- file des jobs backend avec états persistés, reprise après crash et dead-letter/quarantaine pour erreurs non résolues ;
- les opérateurs peuvent relancer un job sûr, jamais réexécuter une suppression ou récompense sans contrôle d'idempotence ;
- toute opération destructive doit avoir un reçu et une transition d'état vérifiable.

## 9. Alertes internes et seuils

Les seuils définitifs dépendent de la charge et du service d'hébergement. Préparer les catégories, puis calibrer après mesures réelles :
- critique : perte d'intégrité, récompense dupliquée, isolation famille rompue, tombstone ignoré, sauvegarde/restauration corrompue ;
- haute : API indisponible, base indisponible, authentification impossible, backlog qui augmente continuellement ;
- moyenne : hausse de latence, erreurs IA, conflit ou retry au-dessus de la ligne de base ;
- faible : anomalie isolée récupérée automatiquement.

Aucune alerte ne doit inclure contenu de quiz, photo, nom enfant, token ou données de profil. Éviter les notifications en rafale : déduplication, regroupement par cause et résolution automatique quand l'état redevient sain.

## 10. Console parentale de diagnostic

Dans l'espace parent, prévoir une page simple « Aide et état de Flam'Quiz » :
- état du service : opérationnel / incident temporaire ;
- état de synchronisation de cet appareil : à jour / en attente / nécessite reconnexion ;
- date de dernière synchronisation confirmée ;
- nombre d'éléments en attente (pas leur contenu) ;
- état de sauvegarde si cette information est fiable et pertinente ;
- bouton « Copier le code de diagnostic » ;
- consignes compréhensibles et non alarmistes.

Ne pas montrer de traces réseau, IDs internes, adresses IP, noms de tables, SQL, stack traces ou informations d'autres appareils. Ne pas proposer au parent un bouton « réparer » qui effacerait cache/données. Toute réparation destructive exige une procédure guidée, confirmation et sauvegarde préalable.

## 11. Tests d'acceptation

### Sécurité des logs
- aucun secret/token/cookie/PIN dans logs, métriques, traces ou réponses ;
- payload de quiz/photos/réponses exclu ;
- IDs familiaux/profils non exposés dans métriques agrégées ;
- injection de caractères/newlines dans messages client neutralisée ;
- requestId borné, aléatoire, renvoyé pour succès et erreur.

### Résilience
- réseau coupé puis rétabli ;
- session expirée et appareil révoqué ;
- DB lente/indisponible ;
- fournisseur IA indisponible ;
- timeout après commit serveur mais avant réponse client : retry ne double pas la complétion/récompense ;
- redémarrage backend avec jobs pending ;
- saturation stockage local ;
- conflit CAS et rebase ;
- endpoint readiness ne provoque pas de boucle de redémarrage.

### Sauvegarde et données
- alerte si sauvegarde attendue absente ;
- hash invalide bloque restauration ;
- job de suppression repris après crash sans ressusciter données ;
- métriques ne révèlent aucune activité identifiable d'un enfant.

### UX
- enfant voit un message court et adapté ;
- parent reçoit une action claire ;
- code diagnostic copiable ne permet pas d'accéder au compte ;
- aucune donnée pending n'est présentée comme sauvegardée/confirmée.

## 12. Déploiement progressif

1. Introduire les interfaces et tests unitaires avec adaptateur mémoire/no-op.
2. Ajouter requestId et logs structurés redacted dans backend et runtime.
3. Séparer live/ready et supprimer l'exposition publique de compteurs internes.
4. Ajouter métriques agrégées sur sync, conflits, récompenses, sauvegardes et jobs.
5. Construire page parentale de statut sans données sensibles.
6. Ajouter alertes internes après choix d'hébergement et calibration.
7. Tester incidents simulés puis staging contrôlé avant production.

Ne pas installer un stack lourd de monitoring dans le prototype si cela impose déjà un fournisseur, des coûts ou de la maintenance inutile.

## 13. Questions à trancher plus tard

- choix d'hébergement et de collecte métriques/logs ;
- rôles autorisés à consulter les diagnostics détaillés ;
- durées de rétention par type de télémétrie ;
- seuils d'alerte calibrés après usage réel ;
- éventuelle collecte volontaire d'un rapport diagnostic par le parent, avec aperçu et consentement.

## 14. Consignes de reprise Vibe

- Revalider le code et les hashes sur le HEAD après M163.
- Ne pas modifier le scope M163 en cours.
- Ne pas logger le body des requêtes ni les messages d'erreur bruts des fournisseurs.
- Commencer par requestId, redaction et health/readiness ; métriques/alertes ensuite.
- Garder les ports indépendants du fournisseur ; aucune dépendance payante sans validation.
- Fournir tests L1/L2/L3 et preuves ; pas de PR, merge, déploiement ou secrets sans autorisation.
