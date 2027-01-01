# M192.2 — Migration progressive et sécurisation des workflows historiques CI

## 1. Identification et état

- Dépôt : `Valarkh/flamquiz`.
- Branche : `vibe/m192-2-ci-migration-47ef92`.
- Base réelle : `integration/progression-hardening-m171-20261229` à `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- Référence d’implémentation : M192.1, PR #85 à `368b48a7073ab66d73e31ab856590aa4bb2a6cfa`, sans modification de sa branche.
- SHA final : **EN COURS**.
- Verdict : **EN COURS — lot A migré et validé localement, CI requise**.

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
| `home-native-v1.yml` | A | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | CI PR + artefacts + scan |
| `m159-l3-reconstruction.yml` | B | démarrage Supabase brut; artefacts à assainir et rendre obligatoires; pas de manifeste ni SHA de tête | lanceur expurgé; TAP/métadonnées/manifeste SHA-256 | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m160-pin-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m163-packaging-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m164-session-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m165-1-1-family-revision-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m165-1-fidelity-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m165-progression-l3.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé | l3; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m166-e2e-integrated.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | e2e-integrated; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m167-visual.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | l1-l2, l3-e2e; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m168-ai-reliability.yml` | B | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | l1-l2, l3-e2e; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m169-offline-resilience.yml` | A | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | l1-l2, l3-e2e; aucun `needs` | P0 | MIGRÉ LOCAL — CI REQUISE | CI PR + artefacts + scan |
| `m170b1-guest-identity.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m170b2-guest-quota.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `m171-adaptive-quiz.yml` | C | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `p9-r2-photo-fail-closed.yml` | D | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `p9-r4-pre-auth-investigation.yml` | D | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `p9-r5-guest-erasure.yml` | D | démarrage Supabase brut; secrets/alias via `$GITHUB_ENV`; artefacts à assainir et rendre obligatoires; `tee` brut; pas de manifeste ni SHA de tête | lanceur expurgé; fichier d’environnement protégé; TAP/métadonnées/manifeste SHA-256 | validate; aucun `needs` | P0 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |
| `progression-hardening-m171.yml` | A | pas de manifeste ni SHA de tête | TAP/métadonnées/manifeste SHA-256 | backend-boundaries, runtime-config; aucun `needs` | P1 | MIGRÉ LOCAL — CI REQUISE | CI PR + artefacts + scan |
| `runtime-validation.yml` | D | pas de manifeste ni SHA de tête | preuves TAP et manifeste | runtime-and-app; aucun `needs` | P1 | NON MIGRÉ | Statique/local puis workflow_dispatch si sûr; sinon NON VALIDÉ |

## 4. Journal des lots

### Lot A — socle commun, HOME, M169 et Progression

**MIGRÉ LOCAL — CI REQUISE.** Périmètre : utilitaires partagés, sorties Supabase, suppression de `$GITHUB_ENV` sur ces trois workflows, preuves SHA/TAP et déclencheurs PR limités à ce lot.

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

**Critère pour ouvrir le lot B : obtenir les runs CI du lot A, télécharger les artefacts et ne détecter aucune fuite non maîtrisée. Les échecs fonctionnels documentés devront rester visibles.**

### Lot B — M159, M160 et M163 à M168

**NON COMMENCÉ.** M169 est déjà traité dans le lot A.

### Lot C — M170, M171 et AI hardening

**NON COMMENCÉ.**

### Lot D — P9 et runtime-validation

**NON COMMENCÉ.**

## 5. Résultats, preuves et limites

**EN COURS.** Les sections finales contiendront les commandes, résultats locaux, runs CI par SHA, scans des artefacts, workflows non migrés/non validés, risques résiduels, arbitrages et recommandations M193/M194/M195/M196.
