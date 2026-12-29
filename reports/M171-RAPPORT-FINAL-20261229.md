# M171 — Génération IA adaptative selon le contenu exploitable

Date de référence : 2026-12-29
Dépôt : `Valarkh/flamquiz`
Branche livrée : `vibe/m171-adaptive-quiz-634a74`

## 1. Statut et périmètre

M171 corrige le contrat de génération pour permettre **1 à 8 questions publiables**, selon le contenu réellement exploitable, au lieu d’imposer artificiellement huit questions.

- Une petite leçon peut produire un quiz court.
- `questions: []` reste la sortie convenue pour une source inexploitable et est traduite par la route en `AI_SOURCE_UNUSABLE`.
- Plus de huit questions reste refusé avec `AI_QUIZ_INVALID`.
- Les validations de structure, de réponses, de choix équivalents, de doublons et de champs obligatoires sont conservées.
- Aucun score de confiance arbitraire ni indicateur prétendant mesurer objectivement la qualité pédagogique n’a été ajouté.

Aucun vrai fournisseur IA, secret réel, dépense ou déploiement n’a été utilisé. Le fournisseur est simulé uniquement à sa frontière HTTP/injectée, avec des données synthétiques. Aucun merge et aucune PR n’ont été créés. `main` et `preserved/` n’ont pas été modifiés.

## 2. Base et commits

Base de travail vérifiée :

- branche source : `vibe/p9-r5-guest-erasure-634a74` ;
- HEAD source : `08df85c36545fa3aeea0a17e5a79b44fe066d678` ;
- `git merge-base` avec la branche M171 : ce même commit.

Commits livrés :

1. **`1e6dc3aa1c2dcc376b66c0f91888c76ab07999a0`** — `feat: adapter le nombre de questions au contenu`
   13 fichiers, 456 insertions, 19 suppressions : application, tests, documentation et workflow initial.
2. **`bba08a5881914b0c4e7ff81d67806b3679d15d0b`** — `ci: isoler les parcours intégrés M171`
   Correctif limité au workflow : chaque fichier intégré est exécuté dans son propre processus Node afin de libérer le port du provider simulé entre les fichiers.

Le présent rapport fait l’objet d’un commit documentaire séparé. Son SHA et le run CI qu’il déclenche sont consignés dans le message final de livraison plutôt que dans une auto-référence impossible à figer dans le fichier.

## 3. Fichiers modifiés

### Application

- `backend/src/ai.js`
- `runtime-app/public/legacy/index.html`

### Tests

- `backend/test/ai.test.js`
- `backend/test/m168-corpus-validation.test.js`
- `backend/test/m171-adaptive.test.js` — nouveau
- `tests/l3/m168.test.js`
- `runtime-app/test/integrated/m168.e2e.test.js`

### Documentation et fixture pédagogique

- `backend/test/fixtures/M168-CORPUS-PEDAGOGIQUE.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/FONCTIONNALITES.md`
- `runtime-app/README.md`

### CI

- `.github/workflows/m171-adaptive-quiz.yml` — nouveau

### Présent rapport

- `reports/M171-RAPPORT-FINAL-20261229.md`

Aucune migration SQL, aucun changement de schéma, Auth, synchronisation, quota ou effacement R5 n’a été effectué. Le module lexical séparé n’a pas été intégré. Les sources historiques conservées hors de l’application exécutée, notamment `FlamQuiz-vivante.html` et `preserved/`, n’ont pas été modifiées ; le jeu historique réellement exercé est la copie dérivée `runtime-app/public/legacy/index.html`.

## 4. Changement de contrat

Dans `backend/src/ai.js` :

- l’assertion `value.questions.length === 8` est remplacée par une plage de **1 à 8** ;
- le retour anticipé existant pour `questions.length === 0` est inchangé ;
- les validations suivantes restent appliquées à chaque question : objet valide, `q`, 3 ou 4 choix distincts y compris leur équivalence normalisée, index `answer` valide, `why`, `tip`, et absence de question dupliquée ;
- la sortie de plus de huit questions lève toujours `AI_QUIZ_INVALID`.

Les instructions système communes aux adaptateurs OpenAI et Anthropic demandent désormais :

- d’adapter le nombre de questions au contenu exploitable ;
- de ne jamais compléter artificiellement pour atteindre huit ;
- d’écarter toute question dont la réponse ne peut pas être justifiée par la source ;
- de renvoyer `questions: []` si aucune question fiable n’est possible.

Le prompt du jeu historique exécuté dans `runtime-app/public/legacy/index.html` est aligné sur ce contrat. Aucun autre parcours utilisateur n’a été changé.

## 5. Chaîne complète vérifiée

L’inspection et les tests réels ont confirmé que les consommateurs utilisaient déjà le nombre effectif de questions :

- `backend/src/ai-generations.js` transmet le quiz validé sans imposer huit questions ;
- `publishQuizVersion` et `backend/src/quizzes.js` acceptent déjà un nombre variable et publient les questions fournies ;
- `flamquiz.quiz_versions` conserve la version immuable avec son nombre réel ;
- `flamquiz.profile_documents` conserve le document affichable avec ce même nombre ;
- le mélange des choix conserve la cohérence entre `choiceIds`, `answer` et `correctChoiceId` ;
- le calcul de complétion utilise les questions réellement publiées pour `maxScore` et exige une réponse par question réelle ;
- `runtime/src/session-protocol.js` et `runtime/src/claude-compat.js` valident les réponses contre `questions.length` ;
- le jeu historique utilise `quiz.questions.length` pour l’affichage, le jeu, le score et l’écran de résultat ;
- `getAiGeneration` reconstruit le document avec le nombre réel, et le rejeu idempotent ne rappelle pas le provider.

Aucun changement de production n’était donc nécessaire dans `ai-generations.js`, `quizzes.js`, `completions.js`, les sessions runtime ou les fichiers R5.

## 6. Couverture des scénarios demandés

| Scénario | Preuve |
|---|---|
| 1, 2, 5, 7 et 8 questions valides | L1 `m171-adaptive.test.js` et L3 réel pour chaque nombre |
| Source pauvre ne permettant que peu de questions | Payload simulé de deux questions en L1 ; instructions de non-complétion vérifiées pour OpenAI et Anthropic |
| 0 question | L1 et L3 : `AI_SOURCE_UNUSABLE`, statut `unusable_source`, aucune version publiée, débit et réservation à zéro |
| 9 questions | L1 et L3 : `AI_QUIZ_INVALID`, statut `failed_final`, aucune publication ni débit |
| Question incomplète | `why` vide et `tip` absent refusés en L1 |
| Réponse invalide | Index hors plage refusé en L1 |
| Choix équivalents | `10`, `10.0`, `12` refusés en L1 |
| Doublon exact de question | Question normalisée dupliquée refusée en L1 |
| Erreur provider et génération interrompue | 500 puis vrai timeout du fetch simulé en L3, états retryable et absence de débit vérifiés |
| Réponse perdue | Récupération GET après création, puis rejeu POST ; quatre questions conservées, aucun nouvel appel provider |
| Idempotence et double débit | Rejeu pour chaque nombre 1/2/5/7/8 et après reprise : un seul appel et `debited_units = 1`, `reserved_units = 0` |
| Quiz court jouable et scoré | Deux questions dans Chromium et dans l’API réelle : `2 / 2`, `earnedPoints = 2`, `maxScore = 2`, `percent = 100`, une seule tentative après rejeu |
| Nombre conservé | Vérifié dans la réponse, `quiz_versions`, `profile_documents`, la reprise runtime et le parcours Chromium |

La simulation d’une source pauvre vérifie le contrat et la transmission du nombre de questions. Elle ne prétend pas mesurer objectivement la qualité pédagogique d’un vrai modèle.

## 7. Résultats L1, L2 et L3

### 7.1 Preuves locales ciblées

- L1 ciblé `ai.test.js` + corpus M168 + M171 : **26 tests de premier niveau, 31 contrôles TAP, 31 réussites, 0 échec**.
- L3 réel `tests/l3/m168.test.js` après ajout du timeout et de la réponse perdue : **18/18 contrôles TAP**, dont les trois sous-scénarios M171.
- Chromium intégré M168 : **8/8 contrôles TAP**, incluant le quiz M171 de deux questions.
- Série intégrée locale isolée par fichier : **28 contrôles TAP, 27 réussites, 0 échec, 1 skip**.

### 7.2 CI applicative verte

Run : **52525200676**
URL : https://github.com/Valarkh/flamquiz/actions/runs/52525200676
HEAD validé : `bba08a5881914b0c4e7ff81d67806b3679d15d0b`
Conclusion : **success**, job `validate` en 3 min 10 s.

| Niveau | Résultat CI inspecté dans les artefacts TAP |
|---|---:|
| Backend L1 | 71 tests de premier niveau ; 76/76 contrôles TAP |
| Runtime L1 | 88/88 |
| Application/photo L1 | 19 tests de premier niveau ; 23/23 contrôles TAP |
| Suite L2 Chromium complète | 28 tests de premier niveau ; 33/33 contrôles TAP |
| L3 backend M160→B2 + M171 + R3/R4/R5 | 20 tests de premier niveau ; 49 contrôles : 48 réussites, 0 échec, 1 skip |
| Parcours intégrés M166/M168/M169/B1/B2/R3/R4/R5 | 28 contrôles : 27 réussites, 0 échec, 1 skip |
| Builds Vite L2 et intégré | Succès |

Le skip est le test préexistant M170-B1 « autoconfirmation sans preuve OTP reste invitée ». Il apparaît dans les suites L3 et intégrées, n’est ni masqué ni compté comme une réussite.

Les artefacts TAP L1/L2/L3 et les huit TAP intégrés du run vert ont été téléchargés et leurs comptes inspectés.

## 8. Incident CI et correction

Le premier run **52524144739**, sur `1e6dc3aa1c2dcc376b66c0f91888c76ab07999a0`, a réussi les L1, L2 et L3 backend mais a échoué à l’étape intégrée :

- `EADDRINUSE` sur `127.0.0.1:43330` entre plusieurs fichiers qui démarrent leur provider simulé ;
- six tests annulés en cascade, sans échec applicatif M171 démontré.

Le correctif `bba08a5` exécute les huit fichiers dans des invocations Node séparées et séquentielles, sur le modèle du workflow M168 existant. Aucune assertion n’a été supprimée ou affaiblie. La même série isolée a été rejouée localement avant le run CI vert.

## 9. Compatibilité R5 et non-régression

La base M171 est exactement le HEAD final R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`.

- Aucun fichier `backend/src/guest-erasure.js`, `runtime/src/guest-erasure.js`, `tests/l3/p9_r5.test.js` ou `runtime-app/test/integrated/p9-r5.e2e.test.js` n’a été modifié.
- Les scénarios R5 serveur et Chromium ont été rejoués dans les suites combinées CI : inventaire, effacement vide/populé, rollback, refus, opérations actives, concurrence, ancien token/outbox et nettoyage scopé restent verts.
- Les suites R2/R3/R4, M168/M170 et les parcours M166/M169 restent verts dans le périmètre exécuté.
- La branche R5 locale et distante demeure sur `08df85c36545fa3aeea0a17e5a79b44fe066d678`.

## 10. Limites et risques restants

1. **L4 non exécuté** : aucun appareil physique, autre navigateur ou campagne multi-appareils réels n’est revendiqué. Les preuves navigateur sont Chromium headless sur environnement local/CI.
2. **Aucun vrai provider** : le comportement réel d’OpenAI ou Anthropic en production n’est pas mesuré. Les tests prouvent le contrat, les instructions et la chaîne technique avec un provider simulé.
3. **Qualité pédagogique** : les contrôles structurels et les consignes de justification par la source ne garantissent pas objectivement la justesse ou la pertinence de chaque question produite par un modèle réel.
4. **Interruption incertaine** : les mécanismes génériques M168 de récupération et d'idempotence restent nécessaires ; M171 ne change pas la sémantique `outcome_unknown` ni la réconciliation après crash.
5. **Historique conservé** : seule la copie legacy exécutée par `runtime-app` a été alignée. Les sources historiques volontairement conservées ailleurs n’ont pas été réécrites.
6. **Portée CI** : le skip M170-B1 préexistant demeure une limite de couverture, distincte de M171.

## 11. Vérifications de clôture

Au commit applicatif `bba08a5` :

- HEAD local et distant identiques ;
- arbre de travail propre ;
- `main` local et distant : `7c66278daa1d6be77b0b0ef79eaebc4660657147`, inchangé ;
- branche R5 locale et distante : `08df85c36545fa3aeea0a17e5a79b44fe066d678`, inchangée ;
- aucun diff sur `preserved/` depuis la base M171 ;
- aucun fichier Supabase généré, lock, `runtime-config.json`, secret réel ou log de clés dans les commits ;
- stack locale `m171-dev` arrêtée et détruite, répertoire Supabase temporaire supprimé ;
- ports `4173`, `43229`, `43330`, `54321`, `54322` et `54324` libres ;
- aucun processus backend, Vite, Chromium ou stack M171 résiduel ;
- aucune PR, aucun merge et aucun déploiement.

Le SHA du commit documentaire, son run CI final, l’égalité HEAD local/distant et l’arbre propre après rapport sont vérifiés après poussée et rapportés dans le message de livraison.

---

**Conclusion : M171 est implémenté et prouvé dans le périmètre L1/L2/L3 décrit, avec compatibilité R5 vérifiée. Les limites de qualité pédagogique, de provider réel et de L4 restent explicitement ouvertes.**
