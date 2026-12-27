# M152 — Évaluation technique ciblée de V6

- **Nature :** revue statique L0 et tests déterministes L1 sur le code préservé.
- **Périmètre :** schéma, authentification/appareils, synchronisation, persistance navigateur, résultats/progression et tests V6.
- **Hors périmètre :** audit général, données réelles, backend public, déploiement et modification des prototypes.
- **Conclusion courte :** V6 contient de vrais mécanismes de synchronisation récupérables, mais plusieurs défauts P0 sont reproduits ou visibles statiquement. Il n’est pas exploitable en l’état comme moteur de production.

## A. Base de données et modèle familial

### Éléments cohérents observés

La migration crée les relations attendues pour un prototype :

- profils et sessions : `v6/migrations/0001_init.sql:1-17` ;
- comptes adultes, sessions adultes et familles : lignes 176-215 ;
- appartenance d’un profil à une seule famille par `UNIQUE(profile_id)` : lignes 217-225 ;
- appareils liés au profil et à la famille : lignes 243-256 ;
- état global/profil/étoiles, quiz versionnés et opérations : lignes 258-301 ;
- événements d’étoiles et conflits conservés : lignes 303-330.

Les opérations ont une unicité `(profile_id, device_id, operation_key)` et les conflits conservent les charges base/opération/courante. Ces structures constituent une base utile pour un journal de synchronisation.

### Limites et écarts

1. **Un compte parent par famille n’est pas imposé par le schéma.** `v5_families.owner_adult_id` est indexé mais non unique (`0001_init.sql:207-215`). Un même adulte peut donc posséder plusieurs familles, contrairement au modèle M149/DEC-020 à arbitrer avant migration.
2. **Les jetons de session historique sont stockés directement dans `sessions.token` et `v5_adult_sessions.token`** (lignes 10 et 191). Le jeton d’appareil V6 est en revanche stocké sous forme SHA-256. Le stockage des sessions et les cookies hérités doivent être revus pour un backend réel.
3. **L’unicité globale des quiz peut coupler des profils.** L’index partiel `quizzes_quiz_id_unique` porte sur `quizzes(id)` (lignes 30-31). Le test M152 avec Alice et Bob dans la même famille produit 201 puis 409 `duplicate_quiz` : aucune donnée n’est écrasée, mais deux profils ne peuvent pas conserver des documents indépendants portant le même identifiant. La règle globale ou par profil doit être explicitement choisie.
4. **L’identifiant primary key `v6_operations.id` est fourni par le client.** L’unicité métier par appareil est utile, mais une collision d’`id` avec une autre opération produit une erreur brute au lieu d’un conflit typé ; voir la reproduction 5 du rapport de tests.
5. Les imports des validateurs et repositories V0–V5 sont absents. La cohérence complète des migrations avec leur code d’accès ne peut donc pas être certifiée depuis cette archive seule.

## B. Worker, authentification et autorisations

### Garanties partielles observées

- Le Worker refuse tout usage non loopback tant que `FLAMQUIZ_LOCAL_ONLY=true` (`v6/worker.js:22-29,49`). C’est une protection de prototype, pas une configuration de production.
- L’enrôlement exige une session enfant, une appartenance familiale et interdit une session adulte active (`v6/auth.js:37-49,79-80`).
- L’authentification d’appareil revérifie profil, statut, famille courante et hash du jeton (`v6/auth.js:122-135`).
- La révocation est contrôlée par le profil courant (`v6/auth.js:138-149`) et le service refuse ensuite l’appareil révoqué. Le contrôle L1 M152 confirme ce refus dans `applyOperation`.
- Le profil et la famille de l’opération sont dérivés du contexte authentifié, non du document client (`v6/sync.js:635-673`). Une cible de profil étrangère est refusée dans le test L1.
- Les routes parent/enfant restent séparées et une session adulte active interdit les routes V6 enfant.

### Limites bloquantes pour les contrats cibles

- Le modèle V6 attache les appareils à un **profil enfant**, tandis que DEC-025/M149 demandent des sessions multi-appareils du **compte parent** donnant accès aux profils autorisés. Une session adulte est même refusée sur les routes V6. Ce n’est pas encore l’architecture Identity cible.
- `v5/recovery.js` concerne la récupération du secret d’un profil enfant avec contrôle d’appartenance et opération idempotente. Il ne fournit pas la récupération du compte parent définie par M149/M151.
- Aucun port `EmailPasswordPort`, `OAuthPort`, `SessionPort`, `FamilyDirectory`, `RecoveryPort` ou `ReauthenticationPort` M149/M151 n’est intégré au Worker V6.
- Les modules réels de session et de validation V0–V5 étant absents, les flags de cookie, la rotation, les limitations de tentatives et la validation complète des entrées n’ont pas pu être évalués.
- `GET /api/v6/sync/pull` n’est pas une lecture sans effet : `pullProfileLocked()` appelle réconciliation et projection (`v6/sync.js:266-335`). Aucune route réelle ne doit être appelée sur des données de familles.

## C. Synchronisation serveur

### Mécanismes confirmés au niveau L1

1. **Hash recalculé côté service.** `operationHash()` couvre identifiant, clé, type, cible, révision de base et charges (`v6/sync.js:72-82`). `applyLocked()` calcule `operation.requestHash` lui-même (ligne 674). Les valeurs `requestHash`/`payloadHash` forgées par le client n’ont pas été acceptées comme preuve dans le test 1.
2. **Retry idempotent par profil/appareil/clé.** `existingOperation()` compare le hash recalculé et retourne la réponse enregistrée avec `duplicate:true` (`v6/sync.js:350-362`). Le test confirme un seul effet et le refus d’une même clé avec un contenu différent.
3. **Conflit quiz obsolète.** Les révisions de base sont comparées dans `applyQuiz()` (`v6/sync.js:364-421`). Le test confirme 201/409, conservation de la version acceptée et rejeu du même `conflictId`.
4. **Conflits persistés.** `conflictResult()` écrit conflit et opération dans un `db.batch` (`v6/sync.js:339-348`).
5. **Révocation et cible étrangère.** Les contrôles L1 correspondants sont passés, sans valider pour autant toute la chaîne d’authentification réelle.

### Défauts et risques P0

1. **Revision claim séparé de l’application.** `claimRevision()` effectue un CAS (`v6/sync.js:626-633`), puis `applyLocked()` l’appelle à la ligne 693 avant les batches métier. En cas d’échec, la révision reste consommée. La collision reproduite laisse un trou de révision et une erreur SQLite brute.
2. **Sérialisation seulement locale au processus.** `withLock()` utilise une `Map` en mémoire (`v6/sync.js:699-711`). Le CAS initial ne suffit pas à prouver la sérialisation entre isolates : les mises à jour métier suivantes ne sont pas toutes conditionnées par la révision revendiquée. Aucun test multi-worker n’a été exécuté ; c’est un risque statique bloquant pour un backend distribué.
3. **Identifiant client non borné au contexte authentifié.** `const id = body.id` est accepté à la ligne 638. Le navigateur construit `${deviceId}:${operationKey}`, mais le serveur ne l’impose pas. La collision reproduite montre que le chemin d’erreur doit être corrigé et que l’identifiant devrait être dérivé ou validé côté serveur.
4. **Lectures avec écritures.** `ensureProfile()`, `reconcileLegacy()` et `projectStars()` peuvent initialiser ou projeter des données pendant un pull. Les niveaux de preuve et les tests doivent le prendre en compte.

## D. Synchronisation et persistance navigateur

### Mécanismes utiles

- Outbox et documents ont des stores IndexedDB distincts (`browser-adapters.cjs:107-145`).
- La restauration IndexedDB utilise une transaction sur les deux stores (lignes 185-218).
- L’écriture locale précède l’envoi dans `doc.set()` (lignes 725-742).
- En mono-instance, un ACK retire l’opération confirmée ; le test avec erreur retryable sur l’opération suivante confirme que celle-ci reste présente (lignes 501-530).

### Défauts reproduits

1. **P0-SYNC-04 — régression de snapshot.** `updateFromData()` fusionne les révisions sans comparaison monotone (`browser-adapters.cjs:1028-1030`) et les documents distants sont écrits sans garde de révision (lignes 646-657, 745-750). Le scénario 12 puis 10 remet la révision à 10 et remplace le document récent par l’ancien.
2. **P0-RESTORE-02 — ancienne outbox avant récupération.** `runtime.sync()` appelle `flushOutbox()` avant `pull()` (lignes 1215-1218). Le test observe l’envoi d’une ancienne opération avec `baseRevision:0` avant le GET serveur, contraire à la récupération serveur d’abord définie par M149/DEC-026.
3. **P0-SYNC-02 — conflit local effacé.** Les erreurs définitives incluant `sync_conflict` suppriment l’opération et restaurent l’ancien document (lignes 489-490, 518-525). Le conflit reste stocké côté serveur dans le cas réel, mais la copie locale et sa consultabilité immédiat sont perdues ; aucune UI de résolution n’est présente.
4. **P0-LOCAL-02 — perte multi-onglets localStorage.** `writeOperation()` et `removeOperation()` font des lectures-modifications-écritures non verrouillées (lignes 263-290). Deux instances partageant le stockage ne laissent qu’une des deux opérations concurrentes. `flushing` est propre à chaque runtime (ligne 401) et aucun Web Lock/BroadcastChannel/verrou inter-onglets n’est présent.
5. **Restauration localStorage non atomique.** `restoreProfile()` écrit successivement outbox puis documents (lignes 356-375), sans transaction commune ni rollback. Le chemin IndexedDB est meilleur statiquement, mais aucun crash réel n’a été testé.

## E. Résultats, étoiles, récompenses et progression

### Points positifs

- Les suppressions d’entrées de log et de badges détectées par le diff sont refusées (`v6/sync.js:508-511`).
- Résultat, événements, étoiles, projection quiz, progression, récompenses et opération sont regroupés dans un même `db.batch` (`v6/sync.js:558-624`). L’atomicité repose sur la garantie transactionnelle de D1.
- Dans la simulation transactionnelle, la collision forcée n’a laissé ni résultat ni progression partiellement écrit. Ce résultat est L1, pas une preuve D1.
- Les conflits de champs scalaires peuvent être conservés avec avertissements sans supprimer les événements compatibles.

### Défauts et garanties non démontrées

1. **Dédoublonnage par égalité JSON complète, pas par identité stable de tentative.** `diffEntries()` compare tous les champs (lignes 43-52) et `addedLog` filtre seulement les entrées profondément identiques (ligne 518). Le même `attemptId` avec une métadonnée différente est compté deux fois dans le test 3, avec deux résultats et un double total. Cela viole DEC-010/011 et le critère anti-doublon.
2. **Résultat client non validé métier.** Le test 4 accepte un score 999 pour un quiz inexistant. Le serveur vérifie l’arithmétique du total déclaré, mais ne valide ni existence du quiz, ni tentative, ni barème, ni état terminé. Les règles DEC-012 et l’autorité serveur sur les résultats ne sont donc pas établies.
3. **Moyenne par chapitre absente du périmètre exécuté.** `score()` et le total additionnent `entry.s` (lignes 39-41,544). Aucun calcul de moyenne à poids égal entre quiz, meilleur résultat de référence par quiz ou exclusion des tentatives incomplètes n’apparaît dans `sync.js`. Cela peut relever d’un futur ReportService, mais ne doit pas être attribué à V6 sans code et tests.
4. **Récompenses non immuables dans la projection.** La boucle de `rewards` utilise `ON CONFLICT ... DO UPDATE SET payload=excluded.payload` (`v6/sync.js:605-613`). Une correction ou un conflit de même clé peut donc écraser la charge projetée ; aucune règle de correction adulte auditée n’est implémentée ici.
5. **Atomicité globale incomplète.** Le batch métier est groupé, mais le claim de révision est antérieur et séparé. Le test réel D1 avec échec injecté entre résultat et progression reste à faire.

## F. Matrice P0 et produit

| Critère | Statut M152 | Preuve et limite |
|---|---|---|
| P0-SYNC-01 | **Partiel, bloquant pour distribution** | Stale quiz refusé en L1 ; CAS inter-instances et transaction complète non démontrés. |
| P0-SYNC-02 | **Non satisfait** | ACK ciblé positif en mono-instance, mais conflit local supprimé ; IndexedDB natif non testé. |
| P0-SYNC-03 | **Partiel L1** | Retry direct idempotent et hash serveur confirmés ; perte réseau réelle et suite historique non rejouées. |
| P0-SYNC-04 | **Échec reproduit** | Révision et cache régressent de 12 à 10. |
| P0-SYNC-05 | **Partiel, non validé** | Batch métier et rollback simulé ; claim séparé, erreur brute et vrai test transactionnel D1 manquant. |
| P0-ID-01 | **Partiel L0/L1** | Contrôles statiques et cible étrangère refusée ; backend complet absent et non testé. |
| P0-ID-02 | **Limite reproduite à arbitrer** | Même ID quiz entre profils : conflit global sans écrasement, pas d’isolation par exemplaire. |
| P0-ID-03 | **Partiel / écart DEC-025** | Révocation d’appareil enfant confirmée en L1 ; sessions parent multi-appareils et backend réel non validés. |
| P0-LOCAL-01 | **Non prouvé** | Code de persistance présent ; aucun IndexedDB natif ou crash réel. |
| P0-LOCAL-02 | **Échec reproduit en localStorage** | Perte d’une opération concurrente ; comportement IndexedDB multi-onglets inconnu. |
| P0-RESTORE-01 | **Non prouvé** | Transaction IndexedDB statique, localStorage non atomique, aucun crash/rejeu réel. |
| P0-RESTORE-02 | **Non satisfait pour ancien cache** | Cache vide reconstruit en L1, mais ancienne outbox envoyée avant pull ; purge/suppression absente. |
| DEC-010/011/012 | **Non satisfait / non démontré** | Double comptage reproduit ; moyenne, meilleur score et tentatives incomplètes non implémentés dans le périmètre lu. |
| DEC-013/014 | **Partiel et bloquant** | Suppressions refusées et batch présent, mais récompenses upsertées, résultats forgés acceptés et atomicité réelle non prouvée. |

## G. Conclusion technique

Les structures V6 de révisions, opérations, conflits, appareils et outbox sont suffisamment substantielles pour servir de **référence de conception**. En revanche, les reproductions M152 empêchent de déclarer satisfaits les critères P0 de monotonicité, multi-onglets, restauration, dédoublonnage et atomicité distribuée. La première décision doit donc être une correction contractuelle et testée du noyau, pas une intégration au HTML ni une migration.
