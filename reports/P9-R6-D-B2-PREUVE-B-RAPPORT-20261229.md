# P9-R6-D-B.2 — Correction ciblée de la preuve L3 du scénario B

- **Date :** 2026-12-29
- **Dépôt :** `Valarkh/flamquiz`
- **Branche réutilisée :** `vibe/p9-r6-d-b-ai-generation-634a74`
- **HEAD de référence :** `496cc3774a599b9f5925c52c09346c3ec6683dd1`
- **Implémentation B.2 inchangée :** `cd52157c7f4c7463802b7c745c53e80257ea542f`
- **Commit de correction de la preuve :** `7ad807b1c8117477435699ece611569deb8294f1` — `test: identifier la finalisation dans la preuve B`
- **CI de correction :** [run 52637654825 — success](https://github.com/Valarkh/flamquiz/actions/runs/52637654825)
- **Rapport :** commit documentaire séparé ; son SHA, le HEAD final et la CI du HEAD final sont consignés dans la livraison finale.
- **Statut :** ambiguïté de la preuve levée sans modification du code applicatif. La finalisation est identifiée par son verrou consultatif P9 exact, pas par une hypothèse temporelle. **Les validations navigateur locales ont été bloquées par l’épuisement des PID du sandbox ; ces échecs sont documentés ci-dessous et ne sont pas présentés comme des réussites. La CI complète sur runner neuf est verte. Aucune conformité P9 globale n’est déclarée.**

## 1. Objectif et périmètre

La revue avait identifié que `waitForLockWait()` pouvait observer le heartbeat au lieu de la finalisation, car les deux exécutent un `SELECT … FOR UPDATE` sur `flamquiz.ai_generations`.

La correction est limitée à :

- `tests/l3/p9_r6_d_b_process.test.js` : **66 insertions, 8 suppressions** ;
- le présent rapport documentaire.

**Aucun fichier applicatif, aucune migration, aucun workflow, aucun quota et aucun autre test A à E n’ont été modifiés.** Aucune branche ou PR n’a été créée, aucune fusion ou déploiement n’a été effectué.

## 2. Identification non ambiguë de la finalisation

La finalisation HTTP utilise `runP9`, donc `runAuthenticatedTransaction` et le repository PostgreSQL R6-B.1. Cette transaction :

1. exécute `pg_advisory_xact_lock(hashtextextended(operationId, 1936943411))` ;
2. lit les règles et preuves P9 avec verrous ;
3. appelle ensuite `completeGeneration()` dans le même `tx`.

Le heartbeat utilise au contraire `sql.begin()` directement, sans opération P9 ni verrou consultatif.

Le nouveau helper `waitForFinalizationLockWait(operationId)` :

- calcule la même clé `hashtextextended(operationId, 1936943411)` ;
- croise `pg_stat_activity` et `pg_locks` sur le backend PID ;
- compare les bits `classid`/`objid` du verrou consultatif à cette clé exacte ;
- exige une attente `Lock` sur une requête `FOR UPDATE` de `flamquiz.ai_generations` ;
- compte aussi les verrous sur `flamquiz.p9_decision_rules` comme second signal P9.

Ainsi, même si un heartbeat est également en attente, il ne peut pas être sélectionné comme finalisation.

## 3. Preuve vérifiable du scénario B

Extrait exact de `p9r6db-process-l3.tap` dans l’artefact du run CI `52637654825` :

```text
ok 1 - finalization waiting beyond expiry cannot publish or debit
# finalization-lock {"pid":7238,"xact_start":"2026-12-29 23:35:05.76348+00","lease_expires_at":"2026-12-29T23:35:07.741Z","xact_start_before_lease":true,"lock_relation":"flamquiz.ai_generations","lock_mode":"FOR UPDATE","operation_advisory_lock_match":true,"advisory_locks":2,"p9_rule_locks":3}
ok 2 - heartbeat waiting beyond expiry cannot renew the old lease
# heartbeat-lock {"pid":7267,"xact_start":"2026-12-29 23:35:08.763345+00","lease_expires_at":"2026-12-29T23:35:10.218Z","xact_start_before_lease":true,"lock_relation":"flamquiz.ai_generations","lock_mode":"FOR UPDATE","advisory_locks":0}
ok 10 - P9-R6-D-B.2 L3 scenario B lock waits use the real PostgreSQL clock
```

Pour la finalisation, `2026-12-29 23:35:05.76348+00` est antérieur à `2026-12-29T23:35:07.741Z`. Le test assert cette comparaison, la présence du verrou consultatif exact et celle des verrous de règles P9 avant de poursuivre.

### Déroulement asserté

1. Une connexion parente indépendante acquiert le verrou de la ligne `ai_generations` et le conserve.
2. Le fournisseur simulé libère une réponse valide et la finalisation commence.
3. Le helper identifie la transaction P9 de finalisation en attente du verrou, avec `xact_start` antérieur à l’échéance.
4. Le worker est suspendu et le test attend l’expiration effective évaluée avec `clock_timestamp()` PostgreSQL.
5. Le verrou parent est libéré seulement après cette expiration, puis le worker est repris.
6. La finalisation reçoit `409 AI_GENERATION_STATE_CONFLICT`.
7. L’instantané de la génération est inchangé : statut, propriétaire, jeton, lease, document et règlement. La réservation reste à `1`, le débit à `0`, la publication à `0` et les appels fournisseur à `1`.

### Absence d’interférence du heartbeat

Trois éléments rendent cette preuve indépendante du heartbeat :

- le waiter observé possède la clé consultative exacte de l’opération de finalisation et des verrous de règles P9 ; un heartbeat ne possède pas ces verrous ;
- le verrou parent sur `ai_generations` reste acquis pendant toute la fenêtre jusqu’après expiration, donc aucun heartbeat ne peut renouveler la ligne pendant cette fenêtre, même s’il attend également ;
- le test heartbeat indépendant conserve son propre scénario et assert `advisory_locks = 0`. Après expiration, son `lease_expires_at` reste strictement inchangé.

La preuve ne repose donc pas sur un intervalle heartbeat supposé suffisamment long.

## 4. Résultats de la CI de correction

Run [52637654825](https://github.com/Valarkh/flamquiz/actions/runs/52637654825), HEAD `7ad807b1c8117477435699ece611569deb8294f1`, job `validate` `162891281626`, conclusion `success`, durée **2 min 55 s**. Les 13 TAP de l’artefact `p9-r6-d-b-tap` ont été téléchargés et inspectés.

| Suite | Résultat CI |
|---|---:|
| Backend L1 | **124/124**, 0 skip |
| Runtime L1 | **106/106**, 0 skip |
| Chromium L2 complet | **47/47**, 0 skip |
| Multiprocessus D-B/B.1/B.2 | **18/18**, 0 skip |
| D-B principal | **7/7**, 0 skip |
| R6-C + R6-B.1 | **15/15**, 0 skip |
| R6-C standard | **4/4**, 0 skip |
| D-A | **7/7**, 0 skip |
| R5 | **7/7**, 0 skip |
| Legacy M160/M163/M164/M165/M165.1/M165.1.1/M168/M170 | **28 réussites, 0 échec, 1 skip** |
| M166 intégré | **6/6**, 0 skip |
| M168 intégré | **7/7**, 0 skip |
| M170 intégré | **3 réussites, 0 échec, 1 skip** |

Les scenarios A, B, C, D et E sont tous présents et verts dans `p9r6db-process-l3.tap`.

Skips existants, non masqués :

```text
M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP
M170-B1 Chromium+backend réel : autoconfirmation sans preuve OTP reste invitée # SKIP
```

## 5. Résultats locaux et limite d’infrastructure

### Réussites locales

- Multiprocessus complet : **18/18**, avec les mêmes diagnostics `finalization-lock` et `heartbeat-lock`.
- Backend L1 : **124/124**.
- Runtime L1 : **106/106**.
- R6-C/R6-B.1 : **15/15** ; R6-C standard : **4/4**.
- D-B principal : **7/7** ; D-A : **7/7** ; R5 : **7/7**.
- Groupe legacy : **28 réussites, 0 échec, 1 skip**.

### Échecs locaux non masqués

Les parcours intégrés locaux ont d’abord produit une erreur de protocole PostgreSQL, puis des `Target crashed` Chromium. M166 n’a pas initialisé ses fixtures et M168/M170 n’ont pas été atteints dans ces tentatives locales.

La suite Chromium locale complète a ensuite produit **26 réussites et 15 échecs sur 41 contrôles TAP**, avec notamment :

```text
pthread_create: Resource temporarily unavailable (11)
browserContext.newPage: Target crashed
```

Le cgroup était proche de sa limite : **2275/2357 PID** pendant la stack, soit 82 slots disponibles. Le sandbox contenait **2155 zombies**, dont **1617 `chrome-headless`**, que PID 1 ne réape pas. Aucun processus tiers n’a été tué, aucune limite n’a été modifiée et aucun signal n’a été envoyé à PID 1.

Ces échecs sont une limite de ressources du sandbox, pas une réussite ni une preuve de non-régression locale. Les résultats Chromium et intégrés valides pour cette livraison sont ceux de la CI sur runner neuf, détaillés en section 4. **L4 reste non exécuté.**

## 6. Intégrité et clôture

Le diff de correction ne contient que le test multiprocessus et le présent rapport. `main`, `preserved/`, M171, HOME-NATIVE-V1, les migrations et les autres missions sont inchangés.

Références vérifiées :

| Référence | SHA |
|---|---|
| `main` | `7c66278daa1d6be77b0b0ef79eaebc4660657147` |
| M171 | `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` |
| HOME-NATIVE-V1 | `79fc061867e549433151399e183ac817c0acf9c4` |
| R5 | `08df85c36545fa3aeea0a17e5a79b44fe066d678` |
| R6-B.1 | `7c15712a4d3ffd031c0b46281d7e0376909cb454` |
| R6-C completion | `497fe379876fd90743b6c36e6bfb39ea47100406` |
| D-A | `85bf097fc7b0544c24d405184fba103e9af8a2c5` |

Le HEAD documentaire final, l’arbre propre, les références après push et l’absence de processus actifs/ports de test sont revérifiés pour la livraison finale.
