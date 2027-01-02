# M198 — Implémentation du contrat IA adaptatif 1–8 questions

## 1. Statut, verdict et gouvernance

- **Branche :** `vibe/m198-generation-contract-47ef92`.
- **Base M201 :** `33650d4bf8bc5c468004249655f0e5a5e6a1a24e`.
- **Investigation approuvée :** `65e2b52a93157533ada73ca3daa0282546328979`.
- **Candidat d’implémentation documenté ici :** `3254107b175357367ad7696d4ba9458fca7f6d2e`.
- **Décision appliquée :** option B et D1–D9 approuvées.
- **Verdict du candidat pour le périmètre M198 : TECHNIQUEMENT LIVRÉE.** Les preuves fonctionnelles et les non-régressions applicables sont vertes sur les workflows dédiés listés ci-dessous.
- **Tests M198 : PASSÉS.** Les tests historiques hors périmètre et les aléas de runner ne sont pas masqués : ils sont détaillés en section 12.
- **CI globale : NON VERTE.** Cloudflare reste rouge, les inventaires historiques P9-R3/P9-R5 échouent dans M171 et un run HOME PR a rencontré une assertion Child Path transitoire. Aucun de ces résultats n’est présenté comme un succès.
- **Validation fonctionnelle finale, fournisseur réel, appareil physique et production : NON DÉCLARÉE.**

La PR [#91](https://github.com/Valarkh/flamquiz/pull/91) reste en draft et cible `vibe/m201-ai-quota-contract-47ef92`. Aucun merge, déploiement, dispatch manuel, skip nouveau, suppression de branche/fichier ou réécriture d’historique n’a été effectué. `main`, `preserved/` et les PR #87 à #90 ne sont pas modifiés.

> **Contrainte d’auto-référence :** ce rapport et ses preuves sont commités après la validation du candidat `3254107…`. Le SHA de cet addendum, son diff hash et les runs sur ce SHA final sont consignés dans la description de la PR #91, comme pour M200/M201. Le présent fichier ne prétend pas contenir son propre SHA de commit.

Le rapport d’investigation et ses preuves historiques restent conservés dans [RAPPORT-ARBITRAGE-GENERATION-IA.md](RAPPORT-ARBITRAGE-GENERATION-IA.md).

## 2. SHA, fichiers modifiés et empreinte

### 2.1 Identité du candidat

| Élément | Valeur |
|---|---|
| Base | `33650d4bf8bc5c468004249655f0e5a5e6a1a24e` |
| Investigation | `65e2b52a93157533ada73ca3daa0282546328979` |
| Candidat | `3254107b175357367ad7696d4ba9458fca7f6d2e` |
| Diff binaire base..candidat, SHA-256 | `6878847492c078a1d1ed6c97fa2f1cbf4e11630f7e5cc24245cd537be91f00ef` |
| Commits de phase E | `257a163`, `e69af98`, `0728b5f`, `45ca40d`, `282b4f3`, `3254107` |

Au candidat, la différence depuis la base M201 comprend 37 fichiers, 2135 insertions et 191 suppressions, investigation comprise. La phase E elle-même modifie les 29 fichiers suivants, auxquels s’ajoutent ce rapport et ses preuves.

### 2.2 Backend et contrat partagé

- `backend/src/ai.js`
- `backend/src/ai-generations.js`
- `backend/test/ai-generations.test.js`
- `backend/test/m171-adaptive.test.js`
- `runtime/src/ai-generation-contract.js` — nouveau
- `runtime/package.json`
- `runtime/test/ai-generation-contract.test.js` — nouveau

### 2.3 Runtime, photo native et récupération

- `runtime/src/runtime.js`
- `runtime/src/claude-compat.js`
- `runtime/test/m168-ai-generation.test.js`
- `runtime/test/runtime.test.js`
- `runtime-app/src/native-photo.js`
- `runtime-app/src/main.js`
- `runtime-app/test/unit/native-photo.test.js`
- `runtime-app/test/integrated/m168.e2e.test.js`
- `tests/l3/m168.test.js`
- `tests/l3/m178.test.js`

### 2.4 Fallback legacy et métadonnées

- `runtime-app/public/legacy/index.html`
- `runtime-app/test/unit/legacy-ai-contract.test.js` — nouveau
- `runtime-app/test/p9-r2-legacy-photo.e2e.test.js`

### 2.5 Preuves de non-régression et workflows

- `runtime-app/test/home-native.e2e.test.js`
- `runtime-app/test/integrated/m177.e2e.test.js`
- `runtime-app/test/integrated/m178.e2e.test.js`
- `.github/workflows/home-native-v1.yml`
- `.github/workflows/m171-adaptive-quiz.yml`
- `.github/workflows/m197-p9-r2-photo.yml`
- `.github/workflows/m199-offline-shell.yml`
- `.github/workflows/m200-p9-r4-revisions.yml`
- `.github/workflows/m201-ai-quota-contract.yml`

Aucun corpus pédagogique 5e/6e, contenu M175/M177, migration SQL, règle M201 de quota ou fichier `preserved/` n’a été modifié. Les seuls changements M177/M178 sont des assertions de preuve : le `GET /ai/quota` en lecture seule est distingué d’une génération, sans relaxer les interdictions POST/autres routes.

## 3. Décisions D1–D9 effectivement implémentées

| Décision | Implémentation livrée | Preuve principale |
|---|---|---|
| **D1 — 1–8 pour toute nouvelle génération first-party** | Constantes et validateur partagés `adaptive-1-8-v1` ; backend, runtime, photo native, enveloppe legacy et fallback acceptent le nombre réel de 1 à 8 sans remplissage ni truncation de questions valides. | Matrice locale backend 26/26, runtime 50/50, application 53/53 ; L3 M168 34/34 dans les deux événements M197. |
| **D2 — retrait de l’exact-8 natif** | Prompt natif « entre 1 et 8 », suppression du champ dans l’appel, validation génération/récupération 1–8 et libellés singulier/pluriel sur le nombre réel. | Tests natifs génération et récupération 0/1/2/4/8/9 ; E2E M168 scénario 7 avec quiz de 2 questions publié, joué 2/2 et récupéré sans nouvel appel. |
| **D3 — refus explicite d’`expectedQuestionCount`** | Toute propriété propre du champ est refusée avec HTTP 400 / `AI_QUESTION_COUNT_INVALID` dans le générateur, le service, le runtime et la compat, avant registre/réservation/fournisseur ou réseau selon la couche. | Test L3 HTTP authentifié direct : aucune ligne, aucune réservation, aucun appel provider ; tests runtime sans requête sortante. |
| **D4 — fallback legacy maintenu et aligné** | Bare quiz et enveloppe publiée appliquent 1–8, champs requis, 3–4 choix, index valide, doublons et choix équivalents refusés, limites backend et absence de troncature. | Tests directs des fonctions inline réelles et 4 nouveaux parcours Chromium : bare 2 questions, enveloppe 2 questions sans republication, doublons refusés, enveloppe 9 refusée. Legacy CI 10/10 dans les deux événements. |
| **D5 — contrats généraux distincts** | Démarrage général 1–50 et publication générale 1–100 inchangés ; le validateur IA refuse 9 tandis que le démarrage général accepte un quiz éditorial de 9. | Test explicite du module de contrat et suites backend/runtime/application. |
| **D6 — quota M201 inchangé** | Une unité par génération réussie, quel que soit son nombre de questions ; échec/refus sans débit ; répétitions idempotentes sans débit supplémentaire ; GET quota toujours read-only. | L3 M168 34/34, L3 M170-B2 7/7, M180 11/11, Child Path 5/5 et M175 6/6 dans M201 push et pull_request. |
| **D7 — ancienne intention et idempotence** | Nouveaux hash/pending v2 ; vecteurs v1 conservés ; anciennes lignes non réécrites ; completed ancien restitué par GET à l’identique ; réutilisation conflictuelle d’un ancien échec refusée ; nouvel identifiant explicite requis ; aucun POST automatique. | Scénarios L3 v1/v2 et M178 : conflit 409 sans provider, hash/ligne v1 intacts, nouvelle intention v2 idempotente, métriques legacy toujours exclues. |
| **D8 — révisions et enrichissements préservés** | M179 reste adaptatif, M180 déterministe sans IA ; classification, feedback, transfert, sources et provenance conservés ; le mélange désactive les positions indexées lorsque nécessaire. | M180 11/11, M177 9/9, M178 6/6, L3 HOME 148 tests sans échec ; tests de correspondance choix/bonne réponse/choiceId. |
| **D9 — contenus pédagogiques inchangés** | Aucun contenu 5e/6e ou M175/M177 modifié ; les documents générés conservent leurs métadonnées et leur nombre réel. | M175 6/6, M177 9/9, application 137/137 et tests legacy de conservation des métadonnées. |

## 4. Comportement avant/après

| Sujet | Avant M198 | Après M198 |
|---|---|---|
| Backend standard | 1–8 par défaut, mais champ exact-8 encore accepté | 1–8 uniforme ; champ hérité explicitement refusé |
| Photo native | Prompt, fingerprint, génération et récupération imposaient 8 | 1–8 partout ; UI sur le nombre réel |
| Runtime bare/enveloppe | Contrat général pouvant laisser passer 9 dans une réponse IA | Réponse IA limitée à 1–8 ; contrat général séparé |
| Fallback bare legacy | Exact-8, doublons et dépassements de longueur acceptés, métadonnées perdues | 1–8 et validations structurelles alignées ; métadonnées conservées |
| Enveloppe legacy publiée | Contrôle client général jusqu’à 50 | Contrôle IA 1–8 ; aucune republication ni second stockage |
| Empreinte serveur | Version 1 avec `expectedQuestionCount` | Version 2 avec `questionContract: adaptive-1-8-v1` ; helper v1 conservé pour les anciens vecteurs |
| Pending runtime | Fingerprint exact-8 ou adaptatif non versionné | `contractVersion: 2` et suffixe `contractVersion:2/contract:adaptive-1-8-v1` |
| Ancien échec | Réutilisation possible du même identifiant | Conflit si l’ancien hash diffère ; nouvelle intention explicite, jamais de POST automatique |
| Quota | Une unité par génération réussie | Inchangé ; aucun débit par question |

## 5. Matrice de contrat 0/1/2/4/8/9

| Couche | 0 | 1, 2, 4, 8 | 9 | Protections associées |
|---|---|---|---|---|
| Générateur backend | `questions: []`, puis `AI_SOURCE_UNUSABLE` au service, sans débit | Accepté si structure et qualité valides | `AI_QUIZ_INVALID`, sans débit | JSON, longueurs, doublons, choix équivalents et erreurs distinctes conservés |
| Runtime bare et enveloppe | `SERVER_RESPONSE_INVALID`, pending conservé | Accepté et pending nettoyé après succès | Refusé, pending conservé | Aucun POST de récupération ; fingerprint v2 |
| Photo native, génération et GET | Refusé sans publication locale | Accepté avec libellé au nombre réel | Refusé sans publication locale | Anti-double-clic, images, suppression parentale et récupération sans POST |
| Fallback legacy bare | Refusé sans stockage | Accepté avec métadonnées | Refusé sans stockage | Mêmes limites et contrôles structurels que le backend |
| Enveloppe legacy publiée | Refusée | Acceptée sans `store()` ni republication | Refusée sans stockage | Transport `documentRevision`/`generationStatus` retiré seulement de la projection locale |
| L3 publication/récupération/quota | Source inutilisable sans débit | Matrice étendue à 1, 2, 4, 5, 7 et 8 | Refus sans publication ni débit | Document, version, session, résultat et idempotence conservés |

Le démarrage général reste volontairement capable d’accepter 9 questions dans la limite 1–50 : ce cas est testé pour empêcher toute fusion accidentelle des deux contrats.

## 6. Tests exécutés et résultats

### 6.1 Tests ciblés sur le working tree du candidat

| Suite | Résultat | Preuve |
|---|---:|---|
| Backend adaptatif, corpus et hash/shuffle | **26/26**, 0 échec, 0 skip | `preuves/implementation-3254107/local-unit/backend-contract.tap` |
| Runtime contrat, génération et transport | **50/50**, 0 échec, 0 skip | `preuves/implementation-3254107/local-unit/runtime-contract.tap` |
| Legacy inline et photo native | **53/53**, 0 échec, 0 skip | `preuves/implementation-3254107/local-unit/app-contract.tap` |

### 6.2 Résultats CI sur le SHA `3254107b175357367ad7696d4ba9458fca7f6d2e`

| Suite | Résultat vérifié |
|---|---:|
| Backend L1 | **221/221**, 0 échec, 0 skip |
| Runtime L1 M197/M199/M171 | **201/201**, 0 échec, 0 skip |
| Runtime L1 HOME avec test offline supplémentaire | **219/219**, 0 échec, 0 skip |
| Application L1 | **137/137**, 0 échec, 0 skip |
| Chromium complet M171/M199 | **113/113** dans les deux événements, 0 skip |
| Chromium applicable HOME push | **100/100**, 0 skip |
| L3 M168 M197 push et PR | **34/34** dans chaque événement, 0 skip |
| E2E M168 M197 push et PR | **8/8** dans chaque événement, 0 skip |
| L3 M170-B2 quota M201 push et PR | **7/7** dans chaque événement, 0 skip |
| E2E M170-B2 M197 push et PR | **2/2** dans chaque événement, 0 skip |
| M180 | **11/11** dans M199/M201 et HOME push |
| Child Path | **5/5** dans M200/M201 push et PR, et HOME push |
| M175 | **6/6** dans M201 push et PR, et HOME push |
| P9-R2 photo native / legacy | **13/13 et 10/10** dans M197 push et PR |
| P9-R4 / M166 | **1/1 et 6/6** dans M200 push et PR |
| M169 / M174 / M177 / M178 / M184 | **8/8, 7/7, 9/9, 6/6, 1/1** sur HOME push |
| M199 shell | **12/12** dans les deux événements |
| L3 HOME push | **148 tests : 147 réussites, 0 échec, 1 skip conditionnel historique** |
| Build Vite | Succès dans M197, M199, M171 et HOME |

Le skip HOME/M171 est le test M170-B1 `autoconfirmation never grants adult rights without OTP proof`, conditionné par `{ skip: !AUTOCONFIRM }` parce que l’autoconfirmation n’est pas activée dans ce runner. Il est antérieur à M198 ; aucun test M198 n’est skippé.

### 6.3 Runs du candidat

| Événement | Workflow | Run | Conclusion |
|---|---|---:|---|
| push | M197 | [53283933538](https://github.com/Valarkh/flamquiz/actions/runs/53283933538) | Succès |
| push | M199 | [53283933545](https://github.com/Valarkh/flamquiz/actions/runs/53283933545) | Succès |
| push | HOME-NATIVE-V1 | [53283933555](https://github.com/Valarkh/flamquiz/actions/runs/53283933555) | Succès |
| push | M201 | [53283933595](https://github.com/Valarkh/flamquiz/actions/runs/53283933595) | Succès |
| push | M200 | [53283933610](https://github.com/Valarkh/flamquiz/actions/runs/53283933610) | Succès |
| push | M171 | [53283933525](https://github.com/Valarkh/flamquiz/actions/runs/53283933525) | **Échec historique P9-R3/P9-R5** |
| pull_request | M197 | [53283938450](https://github.com/Valarkh/flamquiz/actions/runs/53283938450) | Succès |
| pull_request | M199 | [53283938456](https://github.com/Valarkh/flamquiz/actions/runs/53283938456) | Succès |
| pull_request | M201 | [53283938500](https://github.com/Valarkh/flamquiz/actions/runs/53283938500) | Succès |
| pull_request | M200 | [53283938492](https://github.com/Valarkh/flamquiz/actions/runs/53283938492) | Succès |
| pull_request | HOME-NATIVE-V1 | [53283938479](https://github.com/Valarkh/flamquiz/actions/runs/53283938479) | **Échec Child Path transitoire** |
| pull_request | M171 | [53283938445](https://github.com/Valarkh/flamquiz/actions/runs/53283938445) | **Échec historique P9-R3/P9-R5** |

Les métadonnées lisibles par machine sont dans `preuves/implementation-3254107/runs.json` et `counts.json`.

## 7. Preuves de quota et d’absence de débit indu

- La matrice L3 publie et récupère des générations de 1, 2, 4, 5, 7 et 8 questions ; chaque succès débite **une** unité, pas une unité par question.
- Une répétition avec le même `generationId` et la même empreinte restitue le résultat sans appel fournisseur et sans second débit.
- Les réponses invalides, sources inutilisables et échecs certains ne débitent rien ; le comportement de réservation en cas de résultat incertain reste celui de M201.
- Le refus d’`expectedQuestionCount` est prouvé par une requête HTTP directe authentifiée : aucune insertion `ai_generations`, aucune réservation et aucun appel provider.
- Le quiz natif de 2 questions est publié et débité une fois, joué 2/2, puis récupéré par GET sans appel provider supplémentaire.
- M201 reste vert : L3 M170-B2 7/7, M180 11/11, Child Path 5/5 et M175 6/6 dans les deux événements. Le GET quota reste une consultation read-only.

## 8. Compatibilité des anciennes intentions

1. `hashGenerationRequest()` conserve le défaut v1 pour les vecteurs historiques ; les nouveaux services utilisent explicitement v2 et `adaptive-1-8-v1`.
2. Les nouvelles lignes stockent `hash_version = 2`. Aucune ancienne ligne n’est réécrite par la migration logicielle.
3. Un ancien `completed` est restitué par GET avec un document canonique identique, sans appel provider ni débit ; une tentative de POST avec le nouvel hash sur le même identifiant produit `AI_GENERATION_KEY_CONFLICT`.
4. Un ancien `failed_retryable` ne peut pas être transformé silencieusement en intention adaptative. Sa réutilisation produit un conflit 409 ; un nouvel identifiant v2 explicite réussit ensuite de façon idempotente.
5. Les pending v2 portent `contractVersion: 2`. Un pending v1 dont le fingerprint diffère impose une récupération explicite ; les échecs v1 sont clos dans le parcours natif avant une nouvelle action, sans POST automatique.
6. M178 vérifie que la ligne v1 conserve son hash, son statut et ses compteurs nuls, et reste exclue des mesures M178 après la nouvelle génération v2.

## 9. Conservation des métadonnées pédagogiques

Le fallback legacy conserve désormais :

- `contentClassification`, `questionId`, `questionVersion` ;
- `sourceRefs`, `provenance`, `lessonId`, `chapterId` et `chapitre` ;
- `feedbackByChoice`, `transferCheck`, `hasTransferCheck`, `transferCheckId` et `interaction` ;
- `choiceIds`, index de bonne réponse et correspondances après mélange ;
- `contentProductionVersion: 1` et, lorsque applicable, `pedagogicalContractVersion: 1`.

Les questions avec feedback indexé ou transfert ne sont pas mélangées. `quizPourJeu()` projette le transfert sans muter le document stocké. Les enveloppes publiées conservent leurs métadonnées en ne retirant que les champs de transport `documentRevision` et `generationStatus` de la projection locale.

## 10. Résultats de sécurité, identités et manifestes

- **179 fichiers texte** des artefacts CI candidats scannés : **0 finding**.
- **185 fichiers** des preuves copiées avant le fichier de vérification : **0 finding**.
- **16 manifestes SHA-256 d’origine**, **198/198 entrées valides** avec `sha256sum -c`.
- **8 résumés intégrés** et **2 fichiers `run-identity.txt`** vérifiés contre le SHA `3254107…`, les run IDs et `runAttempt = 1`.
- Manifeste des preuves copiées : **186/186 entrées valides** dans [`preuves/implementation-3254107/SHA256SUMS`](preuves/implementation-3254107/SHA256SUMS).
- Manifeste global du rapport et des preuves : **188/188 entrées valides** dans [`preuves/SHA256SUMS-IMPLEMENTATION`](preuves/SHA256SUMS-IMPLEMENTATION).
- Scan final du rapport, des preuves et du manifeste global : **189 fichiers, 0 finding**.
- Résultats détaillés : [`verification.json`](preuves/implementation-3254107/verification.json).
- Scanner utilisé : `reports/m197/preuves/outils/scanner-secrets.py` ; aucune valeur secrète n’est affichée.

Les preuves ne contiennent que des fixtures synthétiques et des simulations loopback. Elles ne constituent pas une preuve avec un fournisseur IA externe réel.

## 11. Risques résiduels et validations non effectuées

- **Fournisseur IA externe réel : non validé.** Tous les providers L3/E2E sont des simulateurs loopback.
- **Appareils physiques : non validés.** Chromium sur runners GitHub ne remplace pas un test sur device réel.
- **Production : non validée et non déployée.** Aucun merge ni déploiement volontaire.
- **Cloudflare : rouge.** Le [build `ed6425e5-28b3-4a60-b913-0d502fec2a66`](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/ed6425e5-28b3-4a60-b913-0d502fec2a66) est en échec ; la CI globale n’est donc pas verte.
- **Concurrence et reprise réelles sur device :** les verrous, hash et machines à états sont testés, mais pas toutes les interruptions matérielles possibles.
- **Accessibilité et rendu sur toutes les tailles d’écran :** les suites existantes restent vertes, sans nouvel audit exhaustif M198.

## 12. Échecs restants, hors contrat M198

### 12.1 M171 push et pull_request

Les runs [53283933525](https://github.com/Valarkh/flamquiz/actions/runs/53283933525) et [53283938445](https://github.com/Valarkh/flamquiz/actions/runs/53283938445) exécutent bien les L1/L2 M198 avec succès : backend 221/221, runtime 201/201, application 137/137 et Chromium 113/113. Leur étape L3 historique termine à **73 tests, 67 réussites, 5 échecs et 1 skip conditionnel** à cause de P9-R3/P9-R5 :

- P9-R3 attend un inventaire de tables et un badge de fixture qui ne correspondent plus au schéma/comportement actuel ;
- P9-R5 attend **54 tables**, alors que le schéma courant en expose **63**, avec des attentes FK/triggers historiques également à revoir.

Ces tests couvrent l’effacement de comptes et des missions postérieures à leur rédaction. M198 ne modifie ni schéma ni effacement de compte. Les réécrire pour faire passer M198 élargirait indûment la mission et pourrait affaiblir leurs preuves de purge. Ils restent donc **ÉCHOUÉS et à traiter dans une mission dédiée**. Les suites M171/M198 applicables sont vertes dans M197 et HOME push.

### 12.2 HOME pull_request

Le run [53283938479](https://github.com/Valarkh/flamquiz/actions/runs/53283938479) rencontre, juste après révocation et réouverture du catalogue, `0 !== 1` pour la présence du quiz officiel B. Le même SHA obtient Child Path **5/5** dans M201 push/PR, M200 push/PR et HOME push [53283933555](https://github.com/Valarkh/flamquiz/actions/runs/53283933555). Ce run PR reste marqué **ÉCHOUÉ** ; il est traité comme une instabilité de synchronisation à surveiller, pas comme une preuve verte ni comme une régression démontrée du contrat 1–8.

### 12.3 Aléas de runner rencontrés pendant la mise au point

Des collisions de port Supabase et une interférence du service worker M199 ont été rencontrées sur des SHA intermédiaires. La suite HOME bloque désormais le service worker dans son contexte de test, tandis que les tests M199 dédiés continuent de l’exercer. Ces corrections de harnais ne suppriment aucune assertion fonctionnelle.

## 13. Verdict final du candidat et points à arbitrer

- **TECHNIQUEMENT LIVRÉE : OUI pour le périmètre fonctionnel M198 sur le candidat `3254107…`.**
- **TESTS M198 : PASSÉS.** Les matrices, quotas, anciennes intentions, métadonnées, L3/E2E et non-régressions applicables sont documentés sur le SHA exact.
- **TESTS HISTORIQUES : ÉCHOUÉS** pour P9-R3/P9-R5 dans M171 ; **HOME PR : ÉCHOUÉ** sur l’assertion Child Path transitoire ; **Cloudflare : ÉCHOUÉ**.
- **VALIDATIONS NON EFFECTUÉES :** fournisseur externe réel, appareils physiques, production et déploiement.
- **POINTS RESTANT À ARBITRER :** aucun sur D1–D9. Une mission séparée doit arbitrer la modernisation des preuves P9-R3/P9-R5, l’investigation de l’instabilité Child Path et la correction Cloudflare.

La livraison technique ne vaut ni validation fonctionnelle finale ni feu vert de mise en production. Le SHA de l’addendum, ses runs push/pull_request, son diff hash et le verdict actualisé sont à lire dans la [PR #91](https://github.com/Valarkh/flamquiz/pull/91).
