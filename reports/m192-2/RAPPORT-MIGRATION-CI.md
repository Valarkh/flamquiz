# M192.2 — Migration progressive et sécurisation des workflows historiques CI

## 1. Identification et état

- Dépôt : `Valarkh/flamquiz`.
- Branche : `vibe/m192-2-ci-migration-47ef92`.
- Base réelle : `integration/progression-hardening-m171-20261229` à `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- Référence d’implémentation : M192.1, PR #85 à `368b48a7073ab66d73e31ab856590aa4bb2a6cfa`, sans modification de sa branche.
- SHA final : **EN COURS**.
- Verdict : **EN COURS — lot A migré et exécuté en CI, lots B à D à traiter**.

Aucune branche source, aucun historique et aucune PR #83/#84/#85 ne sont modifiés. Aucun merge ni déploiement n’est autorisé.

## 2. Inventaire réel avant migration

Mesures recalculées sur les 21 fichiers de `.github/workflows` de la base `6b1be45`, et non reprises des chiffres M192.1 :

| Mesure | Nombre |
|---|---:|
| Workflows avec `npx supabase start` | 11 |
| Workflows avec `npx supabase stack start` | 8 |
| **Total avec démarrage Supabase brut** | **19** |
| Workflows avec `$GITHUB_ENV` | 18 |
| Workflows avec upload d’artefacts | 13 |
| Uploads optionnels (`ignore` ou `warn`) | 13 |
| Workflows avec manifeste SHA-256 | 0 |
| Workflows avec rattachement explicite au SHA de tête | 0 |
| Workflows avec déclencheur `pull_request` | 0 |

Les 19 démarrages bruts comprennent 21 commandes classiques/natives au total, car M170-B1 et M170-B2 démarrent chacun deux stacks. Les variables `$GITHUB_ENV` identifiées sont les URLs et clés locales Supabase, leurs alias `SUPABASE_*`, `DATABASE_URL`, `MAILPIT_URL`, `API_BASE_URL`, `APP_ORIGIN`, et dans HOME la clé publique `REVISION_OFFLINE_PUBLIC_KEYRING`. Les valeurs ne sont pas reproduites ici.

Les 13 uploads sont potentiellement sensibles tant qu’ils copient des TAP/logs/JSON sans passe de sanitization commune : les journaux backend/Vite peuvent contenir des URLs avec identifiants ou des clés, et les preuves JSON peuvent contenir des données de test. Cette affirmation de risque ne prétend pas qu’une fuite a été observée dans chacun des 13 workflows.

## 3. Matrice avant/après et dépendances

Le lot A avance M169 en raison de son caractère critique hors-ligne et de sa validation PR. Les lots B à D ne seront commencés qu’après preuve de sécurité du lot précédent.

| Workflow | Lot | Risque initial | Correction nécessaire | Dépendances | Priorité | Statut initial | Validation attendue |
|---|---|---|---|---|---|---|---|
| `ai-hardening-m171-integration.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `home-native-v1.yml` | A | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | MIGRÉ — CI VERT | CI PR + artefacts + scan |
| `m159-l3-reconstruction.yml` | B | démarrage Supabase brut; artefacts à assainir et rendre obligatoires; pas de manifeste ni SHA de tête | lanceur expurgé; TAP/métadonnées/manifeste SHA-256 | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m160-pin-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m163-packaging-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m164-session-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m165-1-1-family-revision-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m165-1-fidelity-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m165-progression-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m166-e2e-integrated.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | e2e-integrated; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m167-visual.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | l1-l2, l3-e2e; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m168-ai-reliability.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | l1-l2, l3-e2e; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m169-offline-resilience.yml` | A | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | l1-l2, l3-e2e; aucun `needs` | P0 | MIGRÉ — CI ROUGE FONCTIONNELLE | CI PR + artefacts + scan |
| `m170b1-guest-identity.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m170b2-guest-quota.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m171-adaptive-quiz.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `p9-r2-photo-fail-closed.yml` | D | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `p9-r4-pre-auth-investigation.yml` | D | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `p9-r5-guest-erasure.yml` | D | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `progression-hardening-m171.yml` | A | pas de manifeste ni SHA de tête | TAP/métadonnées/manifeste SHA-256 | backend-boundaries, runtime-config; aucun `needs` | P1 | MIGRÉ — CI VERT | CI PR + artefacts + scan |
| `runtime-validation.yml` | D | pas de manifeste ni SHA de tête | preuves TAP et manifeste | runtime-and-app; aucun `needs` | P1 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |

## 4. Journal des lots

### Lot A — socle commun, HOME, M169 et Progression

**MIGRÉ — CI EXÉCUTÉE SUR `e09cda2e3446beb503cc5054edd955e12fbcc1ed`.** Périmètre : utilitaires partagés, sorties Supabase, suppression de `$GITHUB_ENV` sur ces trois workflows, preuves SHA/TAP et déclencheurs PR limités à ce lot.

#### Corrections réalisées

- Port des utilitaires M192.1 `ci-command.mjs` et `ci-log-sanitizer.mjs`, avec leurs tests.
- Nouveau helper commun `ci-supabase-env.mjs` : capture expurgée, aliases, validation loopback, citation shell littérale, fichier `0600`, suppression du statut brut et refus de tout fichier brut/`.env` dans le répertoire uploadé.
- Correction d’un faux positif démontré sur une vraie sortie Supabase : l’état `auth · running · healthy · eager` reste lisible, tandis qu’une valeur `auth` sensible reste masquée.
- HOME et M169 utilisent le helper commun au lieu des parsers dupliqués. Progression produit deux preuves de jobs. Les uploads du lot A sont obligatoires et nommés par run/tentative.
- Les références de tests avant/après sont identiques : HOME 29, M169 10, Progression 2 références capturées par le comparateur, plus les 14 tests Backend Progression verrouillés par le test statique. Aucun test initial n’est retiré.
- Les motivations de skip B1 L3 sont documentées sans changer les scénarios.

#### Résultats locaux réellement exécutés

| Contrôle | Résultat |
|---|---:|
| Tests CI ciblés | **23/23, 0 skip** |
| Backend complet | **235/235, 0 skip** |
| Runtime avec test offline historique | **187/187, 0 skip** |
| Application unitaire | **64/64, 0 skip** |
| Build Vite sans puis avec configuration loopback | **84 modules** dans les deux cas |
| YAML / blocs Bash | **21 parsés / 236 vérifiés** |
| Chromium HOME applicable, hors `p9-r2-photo` | **88/88** |
| Chromium complet M169 | **94/97** : trois échecs legacy `p9-r2-photo` sur iframe absente, conservés |
| L3 HOME complet sur stack native jetable | **136 réussites, 1 skip, 0 échec sur 137**, avant ajout des motivations |
| B1 L3 après motivations | **3 réussites, 1 skip justifié sur 4** |
| Intégré M166 | **6/6** |
| Intégré M168 | **0/8**, ancienne iframe photo absente, conservé |
| Intégré M169 | **6/6** ; le diagnostic D confirme que le shell de cette base n’est pas rechargeable hors ligne |

Commandes principales réellement exécutées :

```bash
cd backend
npm ci --no-audit --no-fund
npm run check
npm run test:unit
node --test --test-concurrency=1   test/ci-log-sanitizer.test.js   test/ci-command.test.js   test/ci-supabase-env.test.js   test/ci-workflows.test.js

cd ../runtime
npm run check
node --test --test-concurrency=1   test/*.test.js   ../prototype-local/m153-quiz-completion/test/offline.test.js

cd ../runtime-app
npm install --no-audit --no-fund
npx playwright install chromium
node --test --test-concurrency=1 test/unit/*.test.js
npm run build
npm run test:e2e
```

Les commandes L3/intégrées utilisent les mêmes exécutables et fichiers de tests que les steps des workflows, avec `node backend/scripts/ci-command.mjs` ou `node backend/scripts/ci-supabase-env.mjs` devant elles. Docker est indisponible : le L3 classique n’a pas été exécuté localement. Une stack native jetable a été créée sur les ports `55321/55322/55320/55324`, avec `SUPABASE_HOME` dédié, puis réinitialisée, utilisée et détruite. Les ports `54321/54322` d’une autre mission n’ont pas été touchés.

#### Scan de sécurité local

- Le journal brut de démarrage contient **2 valeurs de clés Supabase** et une URL avec identifiants ; la version expurgée ne contient **0** de ces valeurs et **0** correspondance pour les motifs Supabase/JWT/GitHub/clé privée/URL avec identifiants/Bearer.
- Les **23 fichiers** de preuves locales ont un manifeste ; aucun hash divergent, aucune extension inconnue et aucune seconde passe non idempotente.
- Le manifeste local porte volontairement `LOCAL-M192-2-WORKTREE` : il ne prétend pas être une preuve CI ni un SHA final. Les preuves CI devront porter le SHA exact du commit poussé.
- Les échecs M168/P9-R2 et la limite de rechargement M169 sont fonctionnels et antérieurs aux changements CI. Ils ne sont ni masqués ni déclarés corrigés.

#### Résultats CI réellement obtenus sur le SHA `e09cda2e3446beb503cc5054edd955e12fbcc1ed`

| Workflow / run | Jobs | Résultat | Preuves TAP |
|---|---|---|---|
| [HOME-NATIVE-V1 — 53177753057](https://github.com/Valarkh/flamquiz/actions/runs/53177753057) | `validate` | **SUCCESS** | Backend 235/235 ; Runtime 187/187 ; App 64/64 ; Chromium applicable 88/88 ; L3 136 réussites + 1 skip justifié sur 137 ; M166 6/6 ; M169 6/6 ; M174 7/7 ; M175 6/6 ; M177 9/9 ; M178 6/6 ; M180 11/11 ; child-path 5/5 |
| [Progression — 53177753065](https://github.com/Valarkh/flamquiz/actions/runs/53177753065) | `backend-boundaries`, `runtime-config` | **SUCCESS** | Backend boundaries 55/55 ; runtime-config 15/15 ; Runtime 169/169 |
| [M169 — 53177753083](https://github.com/Valarkh/flamquiz/actions/runs/53177753083) | `l1-l2`, `l3-e2e` | **FAILURE fonctionnelle conservée** | L1 Runtime 169/169 et Backend 235/235 ; Chromium 94/97 (3 échecs `p9-r2-photo` sur `iframe.game-frame`) ; L3 41/41 ; M166 6/6 ; M168 0/8 (ancienne iframe absente) ; M169 6/6, avec diagnostic de shell non rechargeable hors ligne toujours visible |

Les cinq manifestes téléchargés portent tous `headSha=e09cda2e3446beb503cc5054edd955e12fbcc1ed`, le bon `runId`, `runAttempt=1`, et séparent le SHA de merge `74dfbcee93806f245158d20027c6a989eedd9315`. Les **109 fichiers de charge utile** ont été revérifiés : tailles et SHA-256 conformes, aucun fichier manquant. Les artefacts ont bien été produits y compris sur les jobs M169 en échec.

Le scan porte sur **124 fichiers** (logs de jobs bruts conservés localement en `0600`, logs assainis, artefacts texte et chaînes des binaires) : aucune clé Supabase, JWT, clé privée, URL avec identifiants ou valeur secrète confirmée. Six alertes génériques `sensitiveAssignment` ont été examinées sans reproduire leurs valeurs : horodatage, clé de cache npm, fragments du script de génération de clé HOME et clé factice de test M168 documentée dans le workflow. Ce scan n’est pas présenté comme une preuve formelle d’absence de tout secret ; les artefacts binaires restent marqués `binary-copied-review-required` par le sanitizer.

**Critère pour ouvrir le lot B : runs CI obtenus, artefacts téléchargés et aucune fuite non maîtrisée. Les échecs fonctionnels documentés restent visibles.**

### Lot B — M159, M160 et M163 à M168

**MIGRÉ LOCAL — CI REQUISE.** M169 est déjà traité dans le lot A. Les déclencheurs `push` historiques et `workflow_dispatch` sont conservés ; aucun déclencheur `pull_request` n’a été ajouté à ces workflows historiques.

#### Corrections réalisées

- Les dix workflows utilisent `ci-command.mjs` pour les démarrages, migrations, arrêts et commandes de tests, et `ci-supabase-env.mjs` pour les alias loopback. Les anciens mappings `strip_quotes` et les écritures `$GITHUB_ENV` sont supprimés.
- Les six workflows L3 simples conservent exactement leurs sélections de tests et leur `PIN_PEPPER`. M159 conserve le L1 M153, les deux exécutions Chromium L2 et le vrai runner L3 ; `M159_SKIP_STATUS=1` évite une seconde lecture brute du statut après la capture protégée.
- M166 conserve son unique scénario intégré et son `PIN_PEPPER` E2E. M167 et M168 conservent leurs jobs L1/L2 et L3/E2E, leurs sélections L3 et leurs scénarios intégrés. Les commandes M168 M166 puis M168 sont agrégées sans masquer un échec.
- Les sorties backend/Vite sont assainies avant affichage en cas d’échec. Chaque job possède des répertoires raw/artifacts/safe protégés, un upload `if: always()`, `if-no-files-found: error`, un nom contenant run/tentative et un manifeste SHA-256 lié au SHA de tête.
- Les vérifications statiques ajoutées contrôlent les dix workflows, les six sélections L3, les deux répétitions M159 et les scénarios M166/M167/M168. Les `env:` vides détectés pendant la génération ont été supprimés avant validation.

#### Résultats locaux réellement exécutés sur ce lot

| Contrôle | Résultat |
|---|---:|
| Tests CI ciblés | **27/27, 0 skip** |
| Backend complet | **239/239, 0 skip** |
| Runtime avec test offline historique | **187/187, 0 skip** |
| Application unitaire | **64/64, 0 skip** |
| Build Vite | **84 modules** |
| YAML / blocs Bash | **21 parsés / 253 vérifiés avec `bash -n`** |
| `git diff --check` | **Réussi** |
| Revue des références de tests avant/après | **Aucune référence de test supprimée** |

Les suites Chromium et intégrées n’ont pas été relancées après ces modifications exclusivement CI/documentaires ; leurs résultats du lot A restent distingués et ne sont pas présentés comme de nouvelles exécutions du lot B. Docker reste indisponible localement. La validation des workflows migrés doit maintenant être obtenue par `workflow_dispatch` sur le SHA poussé, avec téléchargement et scan des artefacts.

### Lot C — M170, M171 et AI hardening

**NON COMMENCÉ.**

### Lot D — P9 et runtime-validation

**NON COMMENCÉ.**

## 5. Résultats, preuves et limites

**EN COURS.** Les sections finales contiendront les commandes, résultats locaux, runs CI par SHA, scans des artefacts, workflows non migrés/non validés, risques résiduels, arbitrages et recommandations M193/M194/M195/M196.
