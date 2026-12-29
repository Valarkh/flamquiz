# P9-R6-C — Completion : activation standard et saga transactionnelle

**Date : 2026-12-29**
**Dépôt : `Valarkh/flamquiz`**
**Branche : `vibe/p9-r6-c-completion-634a74`**
**Statut : activation du serveur standard et saga des routes R6-C implémentées et prouvées ; limites Auth, produit et juridiques conservées. Aucune conformité P9 n’est déclarée.**

## 1. Base, commits et critère d’activation

- Base obligatoire vérifiée : `vibe/p9-r6-c-auth-session-offline-634a74`.
- HEAD de départ exact : `2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336`.
- Commit applicatif, de tests et de CI : `721ccda5d369acb742d4fc6b540949404b7fc9ff` (`feat: activer les contrôles P9 R6-C standard`).
- Parent de ce commit : `2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336`.
- Commits documentaires : changements séparés après le commit applicatif, dont le présent HEAD. Les SHA et le run CI du HEAD final sont consignés dans la réponse de clôture, car ils ne peuvent pas être connus avant sa création.
- CI du commit applicatif : [run `52565994556` — success](https://github.com/Valarkh/flamquiz/actions/runs/52565994556), HEAD `721ccda5d369acb742d4fc6b540949404b7fc9ff`.

Le critère demandé est rempli au niveau du code livrable : `backend/src/server.js` instancie désormais systématiquement le repository PostgreSQL, le moteur et le service P9 ; `backend/supabase/config.jsonc` déclare le hook `before_user_created` ; les routes du périmètre R6-C utilisent la saga transactionnelle. Cela ne signifie ni activation d’un projet hébergé, ni déploiement, ni configuration de règles réelles.

Aucun commit sur `main`, aucune PR, aucune fusion et aucun déploiement.

## 2. Vérification initiale et écarts résolus

Les constats de la livraison R6-C initiale ont été revérifiés sur la base `2c4c879` :

| Constat initial | État sur la base | Résultat de cette completion |
|---|---|---|
| `server.js` n’instanciait pas P9 | Confirmé | Corrigé : injection systématique dans le serveur standard |
| `config.jsonc` ne déclarait pas le hook Auth | Confirmé | Corrigé : hook activé avec secret par environnement |
| Gardes optionnelles seulement dans les harnais `createApp` | Confirmé | Le chemin standard est activé ; l’ancien chemin custom sans service reste historique et n’est pas présenté comme protégé |
| Décision puis mutation métier dans des transactions distinctes | Confirmé | Corrigé pour les routes R6-C mappées par une transaction PostgreSQL commune |
| Hook HTTP et insertion dans `auth.users` non atomiques | Confirmé | **Toujours ouvert** : `authInsertionAtomicWithDecision` reste `false` |
| Réconciliation automatique des intentions Auth orphelines absente | Confirmé | **Toujours ouverte**, aucun mécanisme artificiel ajouté |

### Erreurs de harnais rencontrées pendant la vérification R5

Ces échecs sont conservés dans le rapport et ne sont pas comptés comme des réussites :

1. Premier run R5 sans serveur sur `43229` : les six scénarios de premier niveau ont échoué avec `Failed to reach hook after maximum retries` ; l’inventaire attendait aussi à tort `54` tables alors que PostgreSQL en contenait `57`.
2. Un lancement shell chaîné avec `&& ... &` a produit `HOOK_SERVER_READINESS_FAILED_LOGS_WITHHELD`. Ce run n’est pas un résultat applicatif. La stack et les processus ont été nettoyés, puis le script a été corrigé pour séparer le lancement et installer un `trap`.
3. Avec le vrai serveur de hook et la fixture jetable, seul l’inventaire échouait encore : `57 !== 54` ; les cinq autres scénarios passaient.
4. Après correction du nombre de tables, seul le compte des triggers échouait : `16 !== 15`. L’inventaire réel compte 16 lignes `information_schema.triggers`, car le trigger immuable R6-B.1 apparaît pour `UPDATE` et `DELETE`.
5. Après alignement sur l’inventaire réel, le run final est vert : 6 scénarios de premier niveau, 7 contrôles TAP, 0 échec et 0 skip.

Aucune assertion de résidu n’a été supprimée : le balayage couvre toujours les 57 tables et les colonnes JSON examinées.

## 3. Fichiers livrés

### Application et configuration

- `backend/src/server.js` : activation P9 obligatoire au démarrage standard et validation du format du secret de hook.
- `backend/supabase/config.jsonc` : déclaration unique de `auth.hook.before_user_created`, URI loopback `127.0.0.1:43229`, secret `env(P9_AUTH_HOOK_SECRET)`.
- `backend/src/app.js` : saga sur les routes R6-C, statut `/health` non sensible et en-têtes CORS P9.
- `backend/src/p9-authorization.js` : `authorizeAuthenticatedInTransaction`, `runAuthenticatedTransaction`, vérification du scope dans `tx`, exposition non sensible de `configured`.
- `backend/src/p9-decision-engine.js` : `authorizeInTransaction` ; contexte mémoire enrichi sans changer les API existantes.
- `backend/src/p9-postgres-repository.js` : transmission du vrai `tx` au callback de transaction.
- `backend/src/auth.js` : `enrollInTransaction` et `bootstrapInTransaction` ; les anciennes méthodes restent des enveloppes.
- `backend/src/documents.js` : écriture de document dans un `tx` externe optionnel.
- `backend/src/completions.js` : complétion dans un `tx` externe optionnel ; retry interne désactivé lorsque la transaction externe possède le retry.
- `backend/src/ai-generations.js` : lecture du quota dans un `tx` externe optionnel ; aucune génération/provider intégrée.

### Tests et CI

- `backend/test/p9-authorization.test.js` : trois tests de saga ajoutés.
- `tests/l3/p9_r6_c.test.js` : injection du repository transactionnel dans le harnais existant.
- `tests/l3/p9_r6_c_standard.test.js` : nouveau test L3 du vrai `server.js`, du hook GoTrue, de l’idempotence device et des deux ordres de concurrence.
- `tests/l3/p9_r6_c_r5_fixture.mjs` : fixture synthetic jetable `required=false` pour `auth.user.create`, uniquement pour rejouer R5 avec le hook réel.
- `tests/l3/p9_r5.test.js` : inventaire aligné sur les objets R6-B.1 réellement présents, sans retrait du balayage des résidus.
- `.github/workflows/p9-r6-c-completion.yml` : CI dédiée de 16 steps, filtre exact sur la branche de completion.
- `reports/P9-R6-C-COMPLETION-RAPPORT-20261229.md` : présent rapport.

**Aucune migration SQL, aucun schéma et aucune donnée de règle réelle n’ont été ajoutés ou modifiés.**

## 4. Architecture de la saga transactionnelle

Pour une route métier mappée, la séquence est :

1. AuthN/AuthZ historique et lecture de la requête ;
2. ouverture de `repository.transaction` en isolation `serializable` ;
3. verrou transactionnel PostgreSQL associé à `operationId` ;
4. reconstruction et vérification du principal avec le même `tx` ;
5. lecture des règles, des preuves et de l’intention existante via le store transactionnel ;
6. calcul de l’empreinte côté serveur et vérification du hash client éventuel ;
7. appel du callback métier avec ce même `tx` uniquement si la décision est autorisée et le hash cohérent ;
8. commit commun ou rollback commun.

| Issue | Callback métier | Intention de décision | Mutation métier |
|---|---|---|---|
| Décision refusée (`not_configured`, `required`, `denied`, `withdrawn`, `stale`, `unknown`, etc.) | Jamais appelée | Refus durable selon le contrat R6-B | Aucune |
| Hash client incohérent | Jamais appelée | Décision déjà évaluée conservée, sans effet métier | Aucune ; HTTP `P9_OPERATION_CONFLICT_CONTENT` |
| `granted` et callback réussi | Une fois | Commit | Commit dans le même `tx` |
| Erreur du callback | Interruption | Rollback | Rollback |
| Erreur SQL/repository ou résultat ambigu | Pas de grant exploitable | Fail-closed `unknown`/refus selon le cas | Aucune autorisation déduite |

Le retry serializable borné du repository R6-B.1 englobe toute la saga. Le retry interne historique de `completeQuiz` est désactivé lorsqu’un `tx` externe est fourni afin de ne pas créer de transactions imbriquées.

Preuves de rollback distinguées :

- L1 mémoire : succès commun, refus/hash sans callback et rollback du grant sur erreur métier ;
- L3 PostgreSQL R6-B.1 : panne injectée après insertion de l’intention, rollback complet réel ;
- L3 standard : concurrence réelle décision/mutation/retrait détaillée ci-dessous.

## 5. Matrice des routes

### 5.1 Décision et effet métier dans la même transaction

| Route | Type d’opération | Effet dans le callback |
|---|---|---|
| `POST /devices/enroll` | `device.enroll` | Enrôlement device |
| `POST /guest/bootstrap` | `guest.bootstrap` | Bootstrap invité |
| `GET /family/snapshot` | `family.read` | Lecture du snapshot |
| `GET /profiles/:profileId/documents` | `documents.read` | Lecture des documents |
| `PUT /profiles/:profileId/documents/:documentId` | `documents.write` | Écriture document |
| `PUT /profiles/:profileId/documents/session-quiz` | `quiz.session.resume` | Reprise de session quiz |
| `GET /profiles/:profileId/ai/quota` | `ai.quota.read` | Lecture du quota uniquement |
| `GET /profiles/:profileId/snapshot` | `profile.read` | Lecture du snapshot profil |
| `POST /profiles/:profileId/completions/status` | `quiz.completion.replay` | Lecture statut/reçu avant rejeu |
| `POST /profiles/:profileId/completions` | `quiz.completion.replay` | Complétion et reçu |

La reconstruction du snapshot de réponse après `guest/bootstrap` conserve le comportement historique ; la mutation de bootstrap elle-même est dans la saga.

### 5.2 Préflight ou hook sans mutation métier dans le callback

| Route | Autorité et limite |
|---|---|
| `POST /p9/signup/preflight` | Décision `auth.user.create.intent` seulement ; ne crée pas l’identité |
| `POST /p9/preflight` | Décision de session seulement ; ne remplace pas la saga de la route métier |
| `POST /auth/hooks/before-user-created` | Vrai hook GoTrue signé pour `auth.user.create` ; transaction de décision distincte de l’insertion Auth |
| `GET /health` | Statut public non sensible `p9: { active, hookConfigured, transactional }` |

### 5.3 Réduction de sécurité volontairement disponible

`POST /sessions/logout`, `POST /sessions/revoke-all` et `POST /devices/:deviceId/revoke` ne reçoivent pas de garde P9. Leurs contrôles AuthN/AuthZ historiques restent applicables ; `not_configured` ne doit pas empêcher la déconnexion ou la révocation.

### 5.4 Hors périmètre R6-C — aucune protection P9 revendiquée

- provision adulte et conversion : `/account/adult/provision`, `/account/conversion/start`, `/account/conversion/status`, `/account/complete-registration` ;
- administration famille/profil : `POST /family`, `POST /profiles`, `POST /profiles/:profileId/level` ;
- publication et métadonnées de quiz, résultats d’attempt ;
- routes PIN ;
- `POST /profiles/:profileId/ai/quiz` et `GET /profiles/:profileId/ai/quiz/:generationId` : génération, reprise provider et dispatch non intégrés ;
- effacement R5 : non intégré et toujours sans route publique ;
- toute autre route non listée dans les sections 5.1 à 5.3.

Les appels `createApp` custom sans `p9Authorization` conservent le chemin historique pour les anciens harnais. **Ce chemin n’est pas protégé par P9.** Seul le démarrage standard livre dans ce commit injecte systématiquement le service.

## 6. Preuves d’activation standard et du vrai hook

Le test `tests/l3/p9_r6_c_standard.test.js` lance le vrai `backend/src/server.js` sur `127.0.0.1:43229`, avec la configuration Supabase standard, GoTrue et PostgreSQL réels.

Preuves assertées :

- `/health` retourne exactement `p9: { active: true, hookConfigured: true, transactional: true }` ;
- ni le secret de hook ni la clé service-role n’apparaissent dans cette réponse ;
- un signup anonyme direct avec règles vides est refusé et le nombre de lignes `auth.users` reste inchangé ;
- avec règles et preuves synthétiques explicites, le preflight puis le signup réel réussissent ;
- `POST /devices/enroll` sans métadonnées retourne `403 P9_AUTHORIZATION_REQUIRED` et ne crée aucun device ;
- avec une preuve synthétique, le premier enrôlement retourne `201`, `duplicate:false` ; le rejeu retourne le même `deviceId`, `duplicate:true`, avec un seul device et une intention durable ;
- les deux ordres de concurrence sont réels, avec deux connexions PostgreSQL indépendantes :
  - retrait commité avant la décision : état `withdrawn`, zéro callback, zéro device ;
  - mutation commise pendant que le retrait est bloqué : état `granted`, un callback, un device ; après commit du retrait, une nouvelle opération est refusée sans callback et le nombre de devices reste à un.

La configuration active le hook dans la stack jetable locale/CI. Aucun projet hébergé n’a été modifié. Le secret est généré à l’exécution et jamais affiché ou commité.

## 7. Concurrence, sessions et outbox

Les mécanismes R6-C existants sont conservés :

- indice client distinct de la décision serveur ;
- préflight avant restauration/usage métier et refresh manuel contrôlé ;
- `BroadcastChannel` comme invalidation UX seulement, jamais comme autorité ;
- reprise outbox `préflight → statut/reçu → scope/hash → nouvelle décision → rejeu éventuel` ;
- entrée legacy ou issue incertaine conservée sans POST aveugle ;
- logout/révocation disponibles sous `not_configured`.

La completion n’a pas modifié le runtime. Ses suites L1 et Chromium L2 ont été rejouées. Le endpoint public de refresh Auth reste appelable directement par un client qui ignore le runtime ; cela ne constitue pas une autorisation métier.

## 8. Résultats L1, L2 et L3

### 8.1 L1

| Suite | Résultat local final | Artefact CI `52565994556` |
|---|---:|---:|
| `backend/test/p9-authorization.test.js` | 14/14 | Inclus dans les 111 backend |
| Backend complet `npm run test:unit` | 111/111 | 111 tests, 111 pass, 0 fail, 0 skip |
| Runtime complet | 103/103 | 103 tests, 103 pass, 0 fail, 0 skip |

`npm run check`, les contrôles syntaxiques des nouveaux modules/tests et `git diff --check` réussissent.

### 8.2 L2 Chromium

`runtime-app/test/p9-r6-c.e2e.test.js` : **6 contrôles TAP réussis** — un test parent et cinq scénarios : démarrage initial, session/refresh, deux onglets, outbox hors ligne/perte de réponse, entrée legacy. 0 échec, 0 skip.

Chromium, IndexedDB et BroadcastChannel sont réels. **Le serveur de décision de ce test isolé est synthétique : ce résultat est uniquement L2, jamais présenté comme L3.**

Build `runtime-app` : succès, 71 modules transformés.

### 8.3 L3 réel

| Suite | Résultat local combiné final | Artefact CI |
|---|---:|---:|
| `p9_r6_c.test.js` + `p9_r6_b1.test.js` | 15/15 | 15 tests, 15 pass, 0 fail, 0 skip |
| `p9_r6_c_standard.test.js` | 4/4 | 4 tests, 4 pass, 0 fail, 0 skip |
| `p9_r5.test.js` avec vrai hook | 6 scénarios, 7/7 TAP | 7 tests, 7 pass, 0 fail, 0 skip |

Total L3 final : **26 contrôles TAP réussis, 0 échec, 0 skip**. GoTrue, PostgreSQL, le repository R6-B.1 et les connexions/instances indépendants sont réels. Aucun mock n’est présenté comme preuve L3.

### 8.4 L4 et suites non rejouées

- L4, appareils physiques et navigateurs autres que Chromium : **non exécutés**.
- La suite L2 complète et les parcours intégrés M166/M168/M169/M170/P9-R2/R3/R4 n’ont pas été rejoués sur ce HEAD de completion ; aucun résultat nouveau n’est revendiqué pour eux.
- Aucun vrai fournisseur IA, secret réel, dépense ou donnée réelle d’enfant.

## 9. Non-régression R5 et R6-B.1

### R6-B.1

Les 9 tests L3 restent verts : défaut `not_configured`, persistance après redémarrage, unicité concurrente, conflits de hash, changement de règle, preuves contradictoires, rollback injecté, PostgreSQL indisponible et isolation des scopes. Les API R6-B/R6-B.1 sont étendues additivement, sans réécriture de leur migration.

### R5

Les 6 scénarios restent verts avec le vrai hook standard :

- inventaire et absence d’exposition client/admin ;
- invité vide ;
- invité peuplé, rollback à chaque étape, isolation et ancien rejeu ;
- refus adulte/converti/conversion pendante/scope ambigu ;
- opération provider simulée en cours ;
- concurrence, double exécution et nouvel invité.

Inventaire réel final : 57 tables, 52 clés étrangères, 16 lignes de triggers, fonctions `p9_reject_decision_operation_mutation`, `reject_immutable_mutation`, `touch_updated_at`, 20 colonnes JSON examinées et aucun résidu cible. Le témoin reste inchangé.

Pour ce run uniquement, `p9_r6_c_r5_fixture.mjs` retire les versions de la règle technique `auth.user.create` et insère une version synthetic `required=false`. Ce n’est ni une règle par défaut, ni une règle de production, ni un choix juridique. L’application métier R5 conserve son harnais custom historique ; le serveur standard sur `43229` fournit le vrai hook. Cette distinction ne transforme pas le harnais custom en parcours standard protégé.

## 10. Artefacts CI inspectés

Le run [`52565994556`](https://github.com/Valarkh/flamquiz/actions/runs/52565994556) est `completed/success`. L’artefact `p9-r6-c-completion-tap` a été téléchargé et les six fichiers inspectés :

- `p9r6c-completion-backend-l1.tap` : 111/111 ;
- `p9r6c-completion-runtime-l1.tap` : 103/103 ;
- `p9r6c-completion-l2.tap` : 6/6 ;
- `p9r6c-completion-l3.tap` : 15/15 ;
- `p9r6c-completion-standard-l3.tap` : 4/4 ;
- `p9r6c-completion-r5-l3.tap` : 7/7.

Tous indiquent 0 échec et 0 skip. Seuls les TAP sont uploadés : aucun log de démarrage, fichier d’environnement, secret ou corps de données. Le workflow YAML a été validé avec PyYAML `BaseLoader` : 16 steps, filtre de branche exact ; chaque script `run` passe `bash -n`.

GitHub signale seulement l’annotation non bloquante de dépréciation Node.js 20 des actions `checkout@v4`, `setup-node@v4` et `upload-artifact@v4`, forcées sur Node.js 24 par le runner. Aucun step de test n’est en échec.

## 11. Limites et décisions encore nécessaires

1. **Atomicité Auth ouverte** : le hook HTTP et l’insertion dans `auth.users` ne partagent pas de transaction. Un grant peut rester orphelin après un échec d’insertion. Le test R6-C existant le démontre ; l’intention n’est pas réutilisable pour un autre `user.id`.
2. **Réconciliation Auth ouverte** : aucune réconciliation automatique ni suppression locale sur simple `already_absent` n’est implémentée. Ce sujet reste à arbitrer séparément.
3. **Routes hors R6-C** : conversion, génération IA/provider, publication et effacement R5 ne sont pas protégés par cette livraison.
4. **Rafraîchissement Auth direct** : hors runtime, il n’est pas intercepté ; l’autorité des routes métier demeure nécessaire.
5. **Anti-abus** : rate limiting des preflights publics et croissance des intentions refusées ne sont pas couverts. Aucun tracking IP persistant, fingerprinting ou identifiant anti-reset n’a été ajouté.
6. **Outbox legacy** : les entrées sans métadonnées restent bloquées et conservées ; aucune migration automatique n’est revendiquée.
7. **Juridique/produit** : finalités, bases légales, notices, consentements, règles d’âge, durées de conservation et preuves réelles restent à décider par le propriétaire. Rien n’a été inventé.
8. **Exploitation** : activation sur un projet hébergé, distribution des versions, rotation des secrets et supervision restent hors périmètre ; aucun déploiement n’a eu lieu.
9. **Preuve** : L4 et les autres navigateurs/appareils ne sont pas couverts ; les tests non rejoués listés en section 8.4 ne sont pas masqués.

## 12. Comparaison avec R6-B.1 et intégrité des périmètres

R6-B.1 garantissait déjà une intention de décision durable et transactionnelle. Cette completion ajoute l’activation standard, le hook configuré et l’extension du même `tx` aux effets métier des routes R6-C. Elle ne prétend pas rendre atomique un effet externe Auth ou provider.

Références revérifiées inchangées :

- `main` : `7c66278daa1d6be77b0b0ef79eaebc4660657147` ;
- R5 : `08df85c36545fa3aeea0a17e5a79b44fe066d678` ;
- R6-A : `ebe92048b099b31d93ce72902260a609af79acd7` ;
- R6-B : `b060a21eecc32e18bdf627e909c295bb2bc0a394` ;
- R6-B.1 : `7c15712a4d3ffd031c0b46281d7e0376909cb454` ;
- R6-C initial : `2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336` ;
- M171 : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` ;
- revue lexicale : `a1b53ece5b708da080eb9b30b1fe8a085b206a41`.

`git diff --name-only 2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336..HEAD -- preserved` est vide. Aucune source applicative R5, aucun fichier M171 ou du détecteur lexical n’est modifié. Le seul ajustement R5 est l’inventaire de test documenté aux sections 2 et 9 ; la branche R5 de référence n’a pas été réécrite. Le HEAD local/distant final et l’arbre propre sont revérifiés après le push documentaire et consignés dans la réponse de clôture.

## 13. Nettoyage et conclusion

Après les runs locaux combinés :

- stack Supabase jetable arrêtée et détruite ;
- serveur standard, preview et processus de test arrêtés ;
- fichiers d’environnement temporaires et verrous supprimés ;
- aucun listener sur `4173`, `43229`, `43230`, `43330`, `54321`, `54322`, `54324` ;
- aucun processus actif de test restant ; seuls d’anciens processus Supabase `defunct` orphelins peuvent apparaître dans `ps`, sans listener ni exécution.

**Conclusion : le raccordement P9 au démarrage standard et aux routes R6-C mappées est effectivement livré et prouvé, avec une saga PostgreSQL pour la décision et les effets métier. L’atomicité hook/insertion Auth, la réconciliation des orphelins, les routes hors_scope et les arbitrages juridique/produit restent explicitement ouverts. Cette livraison ne déclare ni une protection universelle de Flam’Quiz, ni R6-D commencée, ni P9 conforme.**
