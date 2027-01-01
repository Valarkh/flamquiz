# Préparation M196 — réconciliation M159 / P9-R3 / P9-R5

## Statut et limites

- Document préparatoire produit pendant M192.1, sans modification des tests M159/P9 ni de leurs seuils.
- Les exécutions utilisent les vrais services Auth et PostgreSQL d’une stack Supabase native jetable, sur loopback.
- Aucun fournisseur IA externe réel n’a été appelé. Les générateurs injectés ou simulés ne constituent pas une validation fournisseur.
- Les copies de diagnostic M159 sont hors du dépôt. Elles servent uniquement à atteindre les incompatibilités suivantes ; elles ne sont ni une correction livrée ni une validation de M159.
- Références de base : M192 `5e98303e783e5ba8717c425a2fd782646b51a0ba`, branche de travail `vibe/m192-1-ci-security-47ef92`.

## 1. M159 — résultats réels et incompatibilités

### 1.1 Exécution du test inchangé

Commande principale, après chargement protégé des variables loopback :

```bash
node --test --test-concurrency=1 tests/l3/m159.test.js
```

La commande a été encapsulée par `backend/scripts/ci-command.mjs` afin de conserver la sortie brute en privé et de ne publier que sa version expurgée.

Résultat : **1 test, 0 réussite, 1 échec, 0 skip**, code de sortie 1.

Premier échec, `tests/l3/m159.test.js:212` :

```text
400 !== 200
code=AI_IMAGE_INVALID
message=image format is not supported
```

Cause primaire démontrée :

- la fixture envoie `images: ['test-image']` à `tests/l3/m159.test.js:210` ;
- le contrat courant de `backend/src/ai.js` exige une à trois data URLs canoniques JPEG/PNG/WebP, avec base64 canonique, octets magiques et dimensions bornées ;
- il ne faut pas affaiblir cette validation pour restaurer l’ancienne fixture.

### 1.2 Diagnostic hors dépôt pas à pas

Une copie temporaire de M159 a été modifiée une seule incompatibilité à la fois. Les modifications suivantes sont des constats de diagnostic, **pas des changements appliqués au test du dépôt**.

| Étape temporaire | Résultat observé | Enseignement |
|---|---|---|
| Remplacer seulement `'test-image'` par la petite data URL JPEG déjà acceptée dans le même test | `503 AI_PROVIDER_NOT_CONFIGURED` | `assertProviderConfigured(providerConfig)` est appelé avant le générateur injecté (`backend/src/ai-generations.js:729`). M159 ne fournit aucun `aiConfig`, même synthétique. |
| Ajouter une configuration fournisseur synthétique à l’application de test | `502 AI_QUIZ_INVALID`, « generated quiz does not satisfy the production contract » | Le document publié porte `contentProductionVersion` (`backend/src/ai-generations.js:435,442`) et chaque question doit alors avoir une `contentClassification` (`runtime/src/content-classification.js:74-76`). La fixture n’en fournit pas. |
| Ajouter la classification SIMPLE par défaut aux questions injectées | Échec sur l’ordre de `choiceIds` à `tests/l3/m159.test.js:215` | L’affichage mélange les choix (`shuffleDisplayQuestions`, `backend/src/ai-generations.js:412`). L’ordre observé était `q1-c1, q1-c3, q1-c2`, alors que le test impose `q1-c1, q1-c2, q1-c3`. L’assertion est dépendante du hasard. |
| Rendre seulement cette assertion temporaire indépendante de l’ordre | `409 QUIZ_CHAPTER_IMMUTABLE` à `tests/l3/m159.test.js:302` | Le test attend un changement de chapitre avec HTTP 201, alors que `backend/src/quizzes.js:127-136` impose l’immutabilité du chapitre entre versions. |

Autres points à réconcilier statiquement, sans les déclarer exécutés :

- `tests/l3/m159.test.js:340-341` attend 14 tables et 14 tables avec RLS, alors l’inventaire réel contient 32 tables `flamquiz`. Il faut examiner les politiques de chaque nouvelle table avant de changer cette attente.
- Le générateur historique retourne huit questions. Le contrat courant accepte une à huit questions lorsque `expectedQuestionCount` est absent et exactement huit lorsqu’il vaut `8`. M159 ne démontre donc pas, à lui seul, si son attente historique de huit questions doit devenir universelle ou rester compatible avec le contrat adaptatif M171.
- Les assertions situées après le changement de chapitre n’ont pas été atteintes dans le diagnostic. Elles restent « non exécutées », pas « réussies ».

### 1.3 Arbitrage M196 recommandé pour M159

1. Conserver la validation fail-closed des images et remplacer la fixture par une image valide de test.
2. Fournir une configuration synthétique explicite pour le générateur injecté, sans appel externe.
3. Aligner la fixture sur les classifications de production requises.
4. Tester les identifiants de choix comme un ensemble et vérifier séparément la correction serveur, sans imposer l’ordre d’affichage mélangé.
5. Réécrire le scénario de métadonnées pour respecter l’identité de chapitre immuable, ou obtenir un arbitrage produit avant tout assouplissement.
6. Réconcilier les compteurs RLS table par table.
7. Trancher explicitement le contrat du nombre de questions avec M171 avant de modifier une assertion.

## 2. P9-R3 — inventaire, badges et suppression

### 2.1 Résultat réel

```bash
node --test --test-concurrency=1 tests/l3/p9_r3.test.js
```

Résultat : **5 tests, 1 réussite, 4 échecs, 0 skip**, code de sortie 1.

### 2.2 Erreurs primaires et cascades

**Inventaire.** Le test échoue d’abord sur son inventaire (`tests/l3/p9_r3.test.js:288,522`). `FLAMQUIZ_TABLES` contient 23 entrées, contre 32 tables réelles/migrées. Les neuf tables absentes de l’ancien inventaire sont :

```text
catalogue_audit_events
catalogue_contributions
catalogue_question_validations
catalogue_quiz_authorizations
catalogue_registrar_permissions
catalogue_registrars
catalogue_submission_reviews
catalogue_submissions
profile_deletions
```

Aucune entrée obsolète n’a été trouvée dans les 23 anciennes entrées. `TABLE_SCOPES` contient 29 entrées et doit être réconcilié séparément.

**Badge `e3`.** L’assertion à `tests/l3/p9_r3.test.js:572` attend une cible `flamquiz.profile_badges`, sans ligne produite. La cause est établie dans le code :

- le quiz fabriqué par le test porte `chapterId: 'p9-r3'` mais aucun `lessonId` ;
- `backend/src/progression.js:11-13` exclut les tentatives sans `lessonId` explicite de la progression de leçon ;
- `runtime/src/reward-policy.js:12-17` attribue `e3` lorsque au moins trois leçons ont été explorées.

La fixture ne peut donc pas produire le badge attendu. Il faut soit construire un parcours valide avec trois leçons explorées, soit faire arbitrer une autre politique de badge. Baisser simplement l’assertion masquerait le désaccord.

**Cascade.** L’échec ultérieur à `tests/l3/p9_r3.test.js:652`, `Cannot set properties of undefined (setting 'after')`, est consécutif à l’état non créé par les étapes précédentes. Il ne faut pas le traiter comme une cause primaire indépendante sans nouvelle reproduction isolée.

**Suppression.** Deux diagnostics différents ont été observés :

- Admin Auth : `AuthRetryableFetchError`, « Database error deleting user » ; cause générique, ne pas lui attribuer sans preuve la même origine que l’erreur SQL ;
- SQL direct : erreur PostgreSQL `23503` sur `attempts_family_id_profile_id_operation_id_fkey`, car `flamquiz.attempts` référence `flamquiz.operations` sans action `ON DELETE`.

`orderedPurge.ok=true` et les contrôles de rollback Admin/SQL ont été vérifiés. Les clés suivantes référencent aussi `auth.users` sans action `ON DELETE` et nécessitent une revue de politique de suppression :

```text
catalogue_audit_events_account_id_fkey
catalogue_contributions_contributor_account_id_fkey
catalogue_registrars_account_id_fkey
catalogue_submissions_contributor_account_id_fkey
```

## 3. P9-R5 — inventaire structurel réel

### 3.1 Résultat réel

```bash
node --test --test-concurrency=1 tests/l3/p9_r5.test.js
```

Résultat : **7 tests, 6 réussites, 1 échec, 0 skip**, code de sortie 1.

Seul le test d’inventaire échoue, à `tests/l3/p9_r5.test.js:282` :

```text
63 !== 54
```

Les six autres tests passent. Les compteurs suivants dans le même inventaire historique n’ont pas été validés par cette exécution et ne doivent pas être déduits comme réussis.

### 3.2 Inventaire PostgreSQL mesuré

| Catégorie | Mesure réelle |
|---|---:|
| Tables totales | 63 |
| Tables `auth` | 27 |
| Tables `flamquiz` | 32 |
| Tables `supabase_functions` | 2 |
| Tables `supabase_migrations` | 1 |
| Tables `vault` | 1 |
| Clés étrangères totales | 68 |
| FK dont la table enfant est dans `auth` | 24 |
| FK dont la table enfant est dans `flamquiz` | 44 |
| Lignes de triggers `information_schema` | 33, toutes `flamquiz` |
| Fonctions inventoriées | 8 |
| Objets Storage | 0 |

Fonctions mesurées :

```text
catalogue_permission_identity_immutable
catalogue_registrar_revocation_only
catalogue_submission_workflow_only
reject_catalogue_authorization_content_mutation
reject_catalogue_history_mutation
reject_immutable_mutation
touch_updated_at
validate_attempt_quiz_reference
```

L’ancien test attend 54 tables, 52 FK, 14 triggers et 2 fonctions. Ces valeurs ne doivent pas être remplacées mécaniquement par `63/68/33/8` :

- les 33 lignes `information_schema` décrivent des événements de triggers, pas nécessairement 33 définitions distinctes ;
- les migrations statiques contiennent 19 instructions `CREATE TRIGGER` ;
- il faut d’abord définir si le test compte les tables système, les schémas, les événements, les définitions ou les fonctions utilitaires.

## 4. Commandes et preuves

Les sorties TAP et métadonnées expurgées ont été produites avec :

```bash
node backend/scripts/ci-command.mjs \
  --raw /tmp/m192-1-stack-raw/<scenario>.log \
  --safe /tmp/m192-1-stack-safe/<scenario>.tap \
  --metadata /tmp/m192-1-stack-safe/<scenario>.json \
  -- node --test --test-concurrency=1 <test>
```

L’inventaire a été obtenu par des requêtes en lecture seule sur la base jetable. Les valeurs de connexion et les clés sont restées dans des fichiers mode `0600` ; elles ne sont pas reproduites ici.

## 5. Sortie attendue de M196

M196 devra livrer des commits distincts pour :

1. la réconciliation des fixtures et contrats M159 ;
2. l’inventaire P9-R3, la politique de badges et la politique de suppression ;
3. la sémantique structurelle P9-R5 ;
4. l’exécution L3 complète sur le SHA final, avec séparation des erreurs primaires et des cascades.

Aucun de ces changements fonctionnels n’est inclus dans M192.1.
