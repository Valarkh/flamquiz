# P9-R6-D-B — Raccordement complet de la génération IA au moteur P9

- **Date :** 2026-12-29
- **Dépôt :** `Valarkh/flamquiz`
- **Branche :** `vibe/p9-r6-d-b-ai-generation-634a74`
- **Base obligatoire vérifiée :** `vibe/p9-r6-d-a-conversion-family-634a74` @ `85bf097fc7b0544c24d405184fba103e9af8a2c5`
- **HEAD applicatif :** `e1710c20ce28c14ea5456d7806fdb47f71024a8b`
- **CI applicative :** [run 52614920783 — success](https://github.com/Valarkh/flamquiz/actions/runs/52614920783)
- **Rapport :** commit documentaire séparé ; son SHA, le HEAD final et le run CI du HEAD documentaire sont consignés dans la livraison finale.
- **Statut :** raccord technique implémenté et preuves L1/L2/L3 vertes dans le périmètre décrit. **Aucune conformité P9 globale n’est déclarée. Aucune PR n’a été créée, aucune fusion ni aucun déploiement n’a été effectué.**

## 1. Résumé exécutif

Les opérations de génération IA sont raccordées au moteur transactionnel P9 dans le démarrage backend standard :

- `POST /profiles/:id/ai/quiz` utilise `ai.generation.start` et la règle serveur `p9-ai-generation-start` ;
- `GET /profiles/:id/ai/quiz/:generationId` utilise `ai.generation.read` et `p9-ai-generation-read` ;
- `GET /profiles/:id/ai/quota` conserve son raccordement existant `ai.quota.read` / `p9-ai-quota-read`.

Le client ne choisit ni le `ruleId`, ni le scope autoritaire, ni la décision. Le serveur authentifie la session, revérifie le device, la famille et le profil, recalcule le contenu canonique et son empreinte, puis exécute la décision et le callback métier dans le repository transactionnel R6-B.1. Une décision absente, refusée, obsolète, inconnue ou incohérente ne rejoint jamais le callback métier.

La génération conserve son registre durable, ses empreintes, ses réservations de quota, sa publication atomique et sa réconciliation. Les frontières sont les suivantes : intention et réservation dans une transaction P9, passage à `running` dans une seconde transaction P9, appel fournisseur **hors transaction PostgreSQL**, puis publication/document/débit dans une troisième transaction P9. La même intention P9 `ai.generation.start` est réévaluée à chacune de ces frontières.

Le contrat de la base D-A est préservé : les validations M168, la classification des erreurs et les **huit questions** restent inchangés. M171 n’est pas un ancêtre de la base D-A et n’a pas été intégré.

## 2. Commits et fichiers livrés

### 2.1 Commits applicatifs et d’orchestration

| Commit | Objet |
|---|---|
| `25debfd51459d3d9d0a9ea00fde5039911b95b46` | `feat: raccorder la génération IA à P9` — implémentation et tests, 19 fichiers, 2034 insertions, 56 suppressions. |
| `ef7ae5639d251e70dc76c08b58e0cd25054cf732` | `ci: fiabiliser les previews intégrés R6-D-B` — arrêt et vérification des previews, 2 fichiers. |
| `eb38b352a5eedacf2e99172a1f0397dac9062ff1` | `ci: autoriser origine loopback tests intégrés` — CORS du harnais Chromium. |
| `e1710c20ce28c14ea5456d7806fdb47f71024a8b` | `ci: configurer le fournisseur simulé intégré` — configuration IA synthétique explicite du serveur legacy de test. |

Le diff final entre la base D-A et le HEAD applicatif contient **19 fichiers, 2050 insertions et 56 suppressions**. Le présent rapport est le seul fichier du commit documentaire.

### 2.2 Liste précise des 19 fichiers

| Fichier | Évolution |
|---|---|
| `backend/src/ai-generations.js` | Préparation et validation avant écriture, contenu canonique P9, transactions injectables pour début/`running`/finalisation/lecture, contrôle du niveau autoritaire. |
| `backend/src/app.js` | Raccord des routes de démarrage et de lecture IA à `runP9` dans le serveur standard. |
| `backend/src/p9-authorization.js` | Deux mappings serveur immuables pour `ai.generation.start` et `ai.generation.read`. |
| `backend/test/p9-r6-d-b.test.js` | Quatre tests L1 ciblant mappings, contenu, scopes, conflits, refus et niveau autoritaire. |
| `runtime/src/p9-gate.js` | Descripteurs IA asynchrones, SHA-256 des octets image, scopes de rejeu profil/device et génération d’identifiants. |
| `runtime/src/runtime.js` | Création d’un `generationId` P9 lorsque le runtime est configuré P9 et qu’aucun identifiant n’est fourni. |
| `runtime/test/p9-gate.test.js` | Tests L1 des descripteurs, empreintes, rejeux, isolations et refus avant route métier. |
| `runtime-app/test/p9-r6-d-b.e2e.test.js` | Parcours Chromium de génération, quota, lecture, rejeu, refus, réponse perdue et isolation. |
| `runtime-app/test/p9-r6-c.e2e.test.js` | Versions synthétiques des nouvelles règles dans le harnais R6-C. |
| `runtime-app/test/p9-r6-d-a.e2e.test.js` | Versions synthétiques des nouvelles règles dans le harnais D-A. |
| `tests/l3/p9_r6_d_b.test.js` | Cinq scénarios L3 GoTrue/PostgreSQL/P9 avec fournisseur simulé. |
| `tests/l3/p9_r6_d_b_process.test.js` | Quatre scénarios L3 multi-processus, concurrence, redémarrage et serveur standard réel. |
| `tests/l3/p9_r6_d_b_helpers.mjs` | Fixtures synthétiques, vrai repository P9, clients HTTP et fournisseur loopback contrôlé. |
| `tests/l3/p9_r6_d_b_child.mjs` | Processus Node indépendant avec son pool PostgreSQL, son repository P9 et sa réconciliation de démarrage. |
| `tests/l3/p9_r6_d_b_legacy_server.mjs` | Serveur legacy réel explicitement sans service P9 pour les anciens clients intégrés. |
| `tests/l3/p9_r6_d_b_integrated.sh` | Build, previews, configuration synthétique, exécution M166/M168/M170 et nettoyage. |
| `tests/l3/p9_r6_d_a_helpers.mjs` | Adaptation du harnais D-A aux nouvelles versions de règles synthétiques. |
| `tests/l3/m168.test.js` | Délégation des URL hors simulateur au vrai `fetch`, afin de ne pas intercepter GoTrue. |
| `.github/workflows/p9-r6-d-b-ai-generation.yml` | CI dédiée L1/L2/L3, non-régressions et artefacts TAP uniquement. |

**Aucune migration SQL n’a été ajoutée ou modifiée.** Aucun schéma, quota commercial, règle juridique ou fichier de `preserved/` n’a changé.

## 3. Architecture réalisée

### 3.1 Matrice des routes

| Route | Type P9 | Règle fixée côté serveur | Contenu et autorité |
|---|---|---|---|
| `POST /profiles/:id/ai/quiz` | `ai.generation.start` | `p9-ai-generation-start` | `{generationId, prompt, images, level, chapterId}` ; images réduites à `{mediaType, bytes, sha256}`. |
| `GET /profiles/:id/ai/quiz/:generationId` | `ai.generation.read` | `p9-ai-generation-read` | `{method: "GET", generationId}` ; lecture scopée famille/profil dans le `tx`. |
| `GET /profiles/:id/ai/quota` | `ai.quota.read` | `p9-ai-quota-read` | Raccordement D-A conservé, sans second mécanisme d’autorisation. |

Les mappings sont dans `backend/src/p9-authorization.js`. `runAuthenticatedTransaction` revérifie le principal dans le `tx`, appelle `authorizeInTransaction`, compare l’empreinte attendue et n’exécute le callback que si la décision est `granted` et le hash conforme. Les identifiants de compte, session, device, famille et profil ne sont pas acceptés comme preuve sur la seule foi du navigateur.

Les anciens harnais qui instancient volontairement `createApp` **sans** `p9Authorization` conservent le chemin legacy. Ils ne sont pas présentés comme protégés par P9.

### 3.2 Contenu canonique et confidentialité

Le contenu de démarrage est construit côté serveur après validation du prompt, des images et de la configuration fournisseur :

```text
{
  generationId,
  prompt,
  images: [{ mediaType, bytes, sha256 }],
  level,
  chapterId
}
```

Les data URLs et les octets image ne sont pas inclus dans cette structure P9. Le runtime hash les octets décodés avec Web Crypto ; le backend recalcule les métadonnées à partir des images parsées. Une modification du prompt, d’une image, du niveau, du chapitre ou de l’identifiant de génération change donc le contenu et provoque un conflit plutôt qu’un rejeu silencieux.

Le niveau client est comparé au niveau lu sur le profil autoritaire avant réservation. S’il diffère, la requête échoue avec `AI_LEVEL_CONFLICT`. Si le niveau change pendant l’appel fournisseur, la finalisation refuse également `AI_LEVEL_CONFLICT`, sans publication ni débit.

### 3.3 Frontières transactionnelles et appel fournisseur

La séquence du démarrage standard est :

1. AuthN/AuthZ historique, validation du prompt/des images et de la configuration fournisseur.
2. Transaction P9 n° 1 : réévaluation de la règle/preuve, vérification du scope et du hash, verrouillage du profil, intention durable ou reprise, réservation atomique du quota.
3. Transaction P9 n° 2 : réévaluation P9 et passage de `accepted` à `running`.
4. Appel fournisseur simulé ou réel hors de toute transaction PostgreSQL ouverte par cette orchestration.
5. Transaction P9 n° 3 : réévaluation P9, revérification du niveau, publication immuable, document affichable, statut `completed` et débit du quota dans le même `tx`.
6. Lecture du quota dans une transaction pour construire la réponse.

Une erreur dans un callback métier provoque le rollback commun de la décision/intention et de la mutation concernée. Une réponse réseau perdue n’est pas assimilée à un échec certain.

### 3.4 Runtime et idempotence

`runtime/src/p9-gate.js` fournit les descripteurs de démarrage et de lecture. Les identifiants d’opération IA incluent le compte, la session et, pour ces opérations, le profil et le device : une même `generationId` ne réutilise pas l’autorisation d’un autre profil ou appareil.

Lorsque P9 est activé et qu’aucun `generationId` n’est fourni, `runtime/src/runtime.js` en crée un avec le préfixe `gen-`. Les mécanismes de pending intent existants restent responsables de la stabilité des rejeux. Le runtime n’est pas une autorité : le backend refait toute la décision dans chaque transaction.

### 3.5 États, erreurs et réconciliation

Les états métier existants sont conservés, notamment `accepted`, `running`, `completed`, `failed_retryable`, `failed_final`, `unusable_source` et `outcome_unknown`.

- Même clé et même empreinte après `completed` : restitution `duplicate: true`, sans nouvel appel fournisseur, publication ou débit.
- Même clé avec contenu ou scope différent : conflit explicite.
- Échec fournisseur retryable certain : enregistrement existant et réservation libérée selon l’ancien contrat.
- Abandon client ou issue incertaine : `outcome_unknown`, réservation conservée et refus de relance aveugle.
- Redémarrage : `reconcileAiGenerations()` réévalue les générations actives ; une issue non confirmée peut devenir `failed_retryable`, puis un rejeu explicite utilise la même intention.
- Retrait d’une preuve avant finalisation : refus P9, aucune publication et aucun débit.

La classification M168 existante n’a pas été réécrite. Notamment, un abandon client peut laisser une réservation jusqu’à réconciliation : c’est une limite conservée, pas une nouvelle garantie de libération immédiate.

## 4. Preuves et résultats

### 4.1 L1 — tests unitaires et syntaxe

Résultats du run applicatif `52614920783` et tests ciblés locaux :

| Suite | Résultat |
|---|---:|
| Backend complet `npm run test:unit` | **124 tests, 124 réussites, 0 échec, 0 skip** |
| Nouveau `backend/test/p9-r6-d-b.test.js` | **4/4**, inclus dans les 124 |
| Runtime complet | **106 tests, 106 réussites, 0 échec, 0 skip** |
| `runtime/test/p9-gate.test.js` | **18/18**, inclus dans les 106 |
| `npm run check` backend et runtime, `node --check` des nouveaux harnais | Succès |

Les tests couvrent les mappings, le contenu canonique sans data URL, les décisions absentes/refusées/obsolètes/mal formées, les hashs et scopes incohérents, la révocation, les conflits de rejeu, le niveau autoritaire, les descripteurs runtime et l’absence d’appel à la route métier après refus.

### 4.2 L2 — Chromium

La suite complète de premier niveau avec build et preview Vite donne **47 tests TAP, 47 réussites, 0 échec, 0 skip**.

Le nouveau `runtime-app/test/p9-r6-d-b.e2e.test.js` compte **5 contrôles TAP** — un test parent et quatre sous-tests — tous verts :

1. génération autorisée, quota, résultat et rejeu idempotent ;
2. refus P9 avant toute génération ;
3. réponse perdue puis reprise sans second appel fournisseur ;
4. changement de profil, scopes distincts et isolation du résultat.

Ce harnais utilise Chromium headless et un serveur de fixture synthétique. C’est une preuve L2 runtime/API, **pas une preuve L3** ni une validation visuelle exhaustive. Aucune capture d’écran utile n’a été produite.

### 4.3 L3 réel — génération P9

Environnement : stack Supabase native jetable, GoTrue et PostgreSQL réels, vrai repository transactionnel R6-B.1, vraies requêtes HTTP et fournisseur IA simulé uniquement sur loopback. Aucune clé réelle ni dépense.

| Suite | Résultat CI |
|---|---:|
| `tests/l3/p9_r6_d_b.test.js` | **5/5** |
| `tests/l3/p9_r6_d_b_process.test.js` | **4/4** |

Les cinq scénarios principaux vérifient :

- génération accordée, huit questions, un appel fournisseur, une publication, débit `1`, réservation `0`, rejeu sans double effet, lecture et quota ;
- refus `not_configured`, isolation entre profils ;
- échec fournisseur, issue incertaine, conservation de la réservation puis réconciliation et rejeu contrôlé ;
- retrait d’une preuve pendant l’appel fournisseur : aucune publication ni débit ;
- changement de niveau pendant la génération, mauvais hash, règle obsolète et device révoqué : aucun appel fournisseur dans les cas de refus préliminaire.

Les quatre scénarios multi-processus utilisent des processus Node indépendants et de vraies connexions PostgreSQL :

- deux processus sur la même génération : un appel fournisseur, une publication, débit `1`, une intention P9 ;
- quota limité à `1` avec deux générations concurrentes : statuts triés `[200, 429]`, un seul appel fournisseur et aucun dépassement ;
- arrêt réel d’un processus pendant l’appel fournisseur puis pendant une finalisation bloquée : reprise par réconciliation, sans double publication/débit ;
- démarrage du vrai `backend/src/server.js` standard : démarrage, rejeu et lecture appliquer le vrai P9.

### 4.4 Non-régressions L3 et parcours intégrés

| Suite | Résultat CI |
|---|---:|
| R6-C + R6-B.1 | **15/15** |
| Démarrage standard R6-C | **4/4** |
| Groupe legacy M160/M163/M164/M165/M165.1/M165.1.1/M168/M170 | **29 tests : 28 réussites, 0 échec, 1 skip** |
| R6-D-A | **7/7** |
| R5 avec le vrai hook | **7/7** |
| M167 visuel, inclus dans la suite L2 complète | **4/4** |
| M166 intégré Chromium/backend réel | **6/6** |
| M168 intégré Chromium/backend réel | **7 contrôles TAP, 7 réussites** |
| M170-B1/B2 intégré | **4 tests : 3 réussites, 0 échec, 1 skip** |

Les deux skips sont existants et visibles :

```text
M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP
M170-B1 Chromium+backend réel : autoconfirmation sans preuve OTP reste invitée # SKIP
```

Les parcours intégrés M166/M168/M170 utilisent le vrai mode legacy **sans P9**, car leurs anciens clients ne possèdent pas la configuration et les descripteurs P9 globaux. Ils prouvent la non-régression historique, pas le fonctionnement standard P9. Celui-ci est démontré séparément par les suites R6-C standard, R6-D-B et le vrai serveur standard.

### 4.5 L4

**L4 n’a pas été exécuté.** Aucun appareil physique, autre navigateur ou parcours hors Chromium n’est revendiqué.

## 5. CI et artefacts

Workflow : `.github/workflows/p9-r6-d-b-ai-generation.yml`, filtré sur la seule branche R6-D-B et `workflow_dispatch`.

Run applicatif final : [52614920783](https://github.com/Valarkh/flamquiz/actions/runs/52614920783), HEAD `e1710c20ce28c14ea5456d7806fdb47f71024a8b`, conclusion `success`. Les 13 fichiers de l’artefact `p9-r6-d-b-tap` ont été téléchargés et inspectés :

- `p9r6db-backend-l1.tap` ;
- `p9r6db-runtime-l1.tap` ;
- `p9r6db-l2-full.tap` ;
- `p9r6db-r6c-r6b1-l3.tap` ;
- `p9r6db-r6c-standard-l3.tap` ;
- `p9r6db-main-l3.tap` ;
- `p9r6db-process-l3.tap` ;
- `p9r6db-legacy-group-l3.tap` ;
- `p9r6db-da-l3.tap` ;
- `p9r6db-r5-l3.tap` ;
- `p9r6db-m166-integrated.tap` ;
- `p9r6db-m168-integrated.tap` ;
- `p9r6db-m170-integrated.tap`.

Les runs intermédiaires `52610792173`, `52611686487` et `52612615562` ont échoué sur le dernier step intégré ; ils ne sont pas masqués. Les corrections ont successivement traité l’arrêt des previews, l’origine CORS loopback puis la configuration IA synthétique absente du serveur legacy CI. Le dernier défaut était masqué localement par des variables exportées par le helper ; le reproducteur avec `AI_PROVIDER`, `AI_API_KEY` et `AI_MODEL` initialement absents est vert après correction : M166 `6/6`, M168 `7/7`, M170 `3` réussites + `1` skip.

Seuls les TAP sont uploadés. Les environnements Supabase, secrets de hook, logs de démarrage et corps sensibles ne sont pas des artefacts. L’annotation GitHub sur les actions Node.js 20 forcées sur Node.js 24 est non bloquante ; les tests utilisent Node.js 22.

## 6. Limites et risques restants

1. **Fournisseur simulé.** Les preuves L3 vérifient les vrais appels HTTP du backend vers un simulateur loopback, pas le comportement d’un fournisseur IA réel, sa facturation ou sa sémantique de reprise.
2. **Legacy sans P9.** Les anciens parcours intégrés ne démontrent aucune protection P9 ; ils sont exécutés dans leur mode historique réel pour vérifier la non-régression.
3. **Issues externes incertaines.** PostgreSQL ne peut pas annuler un appel fournisseur déjà accepté. La conservation de `outcome_unknown`, la réservation et la réconciliation évitent les rejeux aveugles mais ne suppriment pas cette limite fondamentale.
4. **Classification M168 conservée.** Un abandon client peut conserver une réservation jusqu’à réconciliation ; aucune classification nouvelle n’a été inventée pendant cette mission.
5. **Preuve structurelle du réseau hors transaction.** L’appel fournisseur est placé après le commit de `running` et avant la transaction de finalisation ; aucune mesure indépendante `pg_stat_activity` n’est fournie.
6. **L2 limité.** Chromium headless avec fixture synthétique ne vaut ni L3 ni validation de tous les écrans. Aucune capture d’écran probante n’est fournie.
7. **L4 non exécuté.** Aucun appareil physique ou autre navigateur n’est couvert.
8. **Aucune activation juridique.** Aucune finalité, base légale, notice, règle d’âge, durée de conservation ou preuve réelle de consentement n’a été créée. Les règles et preuves des tests sont synthétiques et jetables.

## 7. Intégrité des références et périmètre

Les références suivantes étaient inchangées lors de la revue applicative :

| Référence | SHA |
|---|---|
| `main` | `7c66278daa1d6be77b0b0ef79eaebc4660657147` |
| R5 `vibe/p9-r5-guest-erasure-634a74` | `08df85c36545fa3aeea0a17e5a79b44fe066d678` |
| R6-B `vibe/p9-r6-b-decision-engine-634a74` | `b060a21eecc32e18bdf627e909c295bb2bc0a394` |
| R6-B.1 `vibe/p9-r6-b1-postgres-repository-634a74` | `7c15712a4d3ffd031c0b46281d7e0376909cb454` |
| R6-C initial | `2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336` |
| R6-C completion `vibe/p9-r6-c-completion-634a74` | `497fe379876fd90743b6c36e6bfb39ea47100406` |
| D-A `vibe/p9-r6-d-a-conversion-family-634a74` | `85bf097fc7b0544c24d405184fba103e9af8a2c5` |
| M171 `vibe/m171-adaptive-quiz-634a74` | `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` — **non ancêtre de D-A**, non intégré |

Le diff entre la base D-A et le HEAD applicatif est vide pour `preserved/`, les migrations, `backend/src/ai.js`, les modules d’effacement R5 et les moteurs R6-B/R6-B.1. Le contrat exact de huit questions de la base D-A est donc conservé. Les vérifications du HEAD documentaire final, de l’arbre propre, des processus/ports et de l’absence de PR sont répétées après le push documentaire et consignées dans la livraison finale.

## 8. Conclusion

Dans le périmètre effectivement testé, la génération IA du serveur standard est raccordée au moteur P9 : décision serveur, scopes et empreintes vérifiés, réservation atomique, appel fournisseur hors transaction, publication/débit atomiques, rejeux sûrs et réconciliation après interruption. Les preuves L1/L2/L3 et les non-régressions choisies sont vertes, avec les skips existants explicitement conservés.

Cette livraison ne vaut ni validation d’un fournisseur IA réel, ni activation de règles juridiques, ni validation L4, ni autorisation de fusion ou de déploiement, ni **conformité P9 globale**. Aucune autre mission P9 ne doit être commencée avant la revue de cette livraison.
