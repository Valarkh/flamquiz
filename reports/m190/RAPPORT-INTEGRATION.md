# M190 — Rapport d’intégration suppression parentale, hors-ligne et photo native

## Statut : PARTIEL

L’intégration technique est livrée sur `vibe/m190-integration-47ef92`. Les scénarios combinés ciblés, les suites L1, le Chromium L2 standard et les parcours intégrés M166/M168/M170-B2/M169/M184-M190 passent sur l’arbre de code testé.

M190 n’est **pas déclarée VALIDÉE** à la rédaction de ce rapport :

- le L3 complet reste rouge sur M159, P9-R3 et P9-R5 : 160 réussites, 6 échecs comptés et 1 skip sur 167 tests ;
- la CI du SHA final de la branche n’a pas encore été exécutée à ce stade ;
- les validations avec un fournisseur IA externe réel et Cloudflare sont hors périmètre M190 et ne sont pas revendiquées.

## 1. Identification Git

| Élément | SHA / état |
|---|---|
| Base commune | `6b1be45a22837bd2140772a947c9cbb13e3f2873` |
| Source M184, PR #70 inchangée | `87ed52879dab4edc2121f10996912b7b4eb89210` |
| Premier merge M184 | `8c734926fa7ff4533d2c1cfcea824aa6a5f6f8c6` |
| Source M185/M187, PR #71 inchangée | `47e6564fb827dc1a058824a86215f62289ac7bc6` |
| Merge M185/M187 | `ba8576f4ea373ce2cb1a5c14b064683afd65e330` |
| Code M190 testé localement | `a2b308a25f269baa16e371b2dfc637ef6bcaa1b4` |
| Branche livrée | `vibe/m190-integration-47ef92` |
| SHA final | Tête de branche au push, indiqué avec l’empreinte du diff dans la PR ; le commit qui suit `a2b308a` ajoute uniquement ce rapport et ses captures |

Les branches sources, `main`, `preserved/` et les PR #69, #70, #71, #72, #73, #74 et #75 n’ont pas été modifiés. Aucun merge de PR ni déploiement n’a été effectué.

## 2. Périmètre intégré

### 2.1 Fichiers provenant de M184

```text
.github/workflows/home-native-v1.yml
.github/workflows/progression-hardening-m171.yml
backend/package.json
backend/src/app.js
backend/src/auth.js
backend/src/profile-deletion.js
backend/supabase/migrations/20270101000000_m184_profile_deletion.sql
backend/test/profile-deletion.test.js
reports/m184/ARCHITECTURE.md
reports/m184/AUDIT-INITIAL.md
reports/m184/RAPPORT-FINAL.md
reports/m184/captures/m184-device-reconciliation-mobile.png
reports/m184/captures/m184-parent-after-deletion-mobile.png
reports/m184/captures/m184-parent-confirmation-mobile.png
reports/m184/captures/m184-parent-offline-error-mobile.png
runtime-app/src/main.js
runtime-app/test/integrated/m184.e2e.test.js
runtime/package.json
runtime/src/claude-compat.js
runtime/src/index.js
runtime/src/profile-deletion.js
runtime/src/runtime.js
runtime/test/profile-deletion.test.js
tests/l3/m184.test.js
```

### 2.2 Fichiers provenant de M185/M187

```text
.github/workflows/m169-offline-resilience.yml
backend/src/ai-generations.js
backend/src/ai.js
backend/test/ai-generations.test.js
backend/test/m171-adaptive.test.js
reports/m187/RAPPORT-AUDIT.md
runtime-app/app-shell-sw-template.js
runtime-app/index.html
runtime-app/public/legacy/image-sanitizer.js
runtime-app/public/legacy/index.html
runtime-app/public/legacy/revision-legacy-sw.js
runtime-app/public/shared/image-sanitizer.js
runtime-app/src/family-cache.js
runtime-app/src/main.js
runtime-app/src/native-photo.js
runtime-app/src/styles.css
runtime-app/test/home-native.e2e.test.js
runtime-app/test/integrated/m168.e2e.test.js
runtime-app/test/integrated/m169.e2e.test.js
runtime-app/test/integrated/m170b2.e2e.test.js
runtime-app/test/p9-r2-photo.e2e.test.js
runtime-app/test/runtime-app.e2e.test.js
runtime-app/test/unit/app-shell-sw.test.js
runtime-app/test/unit/family-cache.test.js
runtime-app/test/unit/native-photo.test.js
runtime-app/vite.config.js
runtime/src/claude-compat.js
runtime/src/index.js
runtime/src/runtime.js
runtime/src/supabase-auth.js
runtime/test/m168-ai-generation.test.js
runtime/test/offline-auth-storage.test.js
runtime/test/runtime.test.js
```

Les seuls chevauchements de chemins entre les deux sources sont :

```text
runtime-app/src/main.js
runtime/src/claude-compat.js
runtime/src/index.js
runtime/src/runtime.js
```

### 2.3 Corrections et tests propres à M190

```text
.github/workflows/m169-offline-resilience.yml
runtime-app/public/legacy/index.html
runtime-app/src/family-cache.js
runtime-app/src/main.js
runtime-app/src/native-photo.js
runtime-app/test/integrated/m184.e2e.test.js
runtime-app/test/unit/family-cache.test.js
runtime-app/test/unit/native-photo.test.js
runtime/src/claude-compat.js
runtime/src/index.js
runtime/src/profile-deletion.js
runtime/src/quiz-session.js
runtime/test/profile-deletion.test.js
runtime/test/quiz-session.test.js
tests/l3/m168.test.js
reports/m190/RAPPORT-INTEGRATION.md
reports/m190/captures/m190-offline-restart-mobile.png
reports/m190/captures/m190-reconnected-mobile.png
```

Aucun fichier `dist/`, `node_modules/`, `runtime-config.json`, verrou Supabase ou fichier `.env` n’est inclus.

## 3. Conflits et arbitrages techniques

1. **Conflit de contenu** : seul `runtime-app/src/main.js` a présenté un conflit de merge. Les trois autres chemins chevauchants ont été intégrés sans conflit de contenu.
2. **Suppression prioritaire** : un tombstone local versionné est écrit avant le callback et le purge. Les valeurs brutes existantes, y compris malformées ou conflictuelles, ne sont jamais écrasées. Une clé ciblée malformée fait échouer la lecture/écriture du cache familial concerné.
3. **Révision serveur non promue** : le filtrage d’un snapshot conserve sa révision d’origine. Le plancher de suppression est appliqué séparément ; aucun `Math.max(snapshot.revision, deletion.familyRevision)` ne transforme une ancienne réponse en réponse à la révision de suppression.
4. **Cache familial** : les profils supprimés sont filtrés aux frontières de lecture et d’écriture, puis le SHA-256 est recalculé. Un ancien cache hors-ligne peut être purgé pour préserver les profils frères sans être accepté comme une réponse serveur fraîche.
5. **État en mémoire** : `setFamilySnapshot()` est désormais asynchrone et sanitize le snapshot avant de l’affecter à `state.familySnapshot`. Les six appelants attendent cette opération.
6. **Réactualisation sans interruption** : la réconciliation des suppressions précède la décision de révision. Un refresh ordinaire ne rappelle plus `renderFamily()` ; seuls les nœuds du profil supprimé sont retirés. Un rendu complet du sélecteur n’a lieu que si le profil enfant actif est supprimé.
7. **Réponses tardives** : les stores de session, le contrôleur photo natif, le pont de compatibilité et le lecteur historique existant vérifient le tombstone avant et après les attentes réseau critiques. Aucune deuxième IA ni deuxième lecteur historique n’a été introduit.
8. **Workflow applicable** : `.github/workflows/m169-offline-resilience.yml` cible aussi la branche M190 et exécute M184 L3/E2E. Les valeurs Supabase locales passent par un fichier temporaire mode 0600, sans écriture dans `$GITHUB_ENV` ni affichage du bloc `env`.

## 4. Matrice des scénarios combinés

| Exigence | Preuve locale | Statut |
|---|---|---|
| Quiz terminé hors-ligne conservé dans l’outbox, suppression sur un second appareil, reconnexion et purge ciblée | E2E Chromium M184/M190 multi-contextes, 1/1 | RÉUSSI |
| Aucun quiz, document, résultat, reward ou profil supprimé ne réapparaît après reconnexion/rechargement | Assertions UI, Web Storage, IndexedDB et SQL dans le même E2E | RÉUSSI |
| Profil frère, identité d’appareil et session conservés | Mêmes assertions E2E et tests de tombstone | RÉUSSI |
| Même `deletionId` idempotent ; nouvel ID refusé ; révisions obsolètes refusées | E2E M184/M190, L3 M184 et tests de cache familial | RÉUSSI |
| Génération running bloque la suppression | Test L3 M190 ajouté à `tests/l3/m168.test.js` et test M184 existant | RÉUSSI |
| Réponse photo/GET tardive ne recrée aucune donnée | Tests unitaires photo/session et guards compat/legacy | RÉUSSI |
| Reconnexion sans nouveau POST de génération automatique | Test de récupération photo : GET seul, pending purgé, aucun POST | RÉUSSI |
| Retry idempotent sans double débit de quota | Test L3 M190 : même requête dupliquée, un débit, aucun nouvel appel fournisseur simulé | RÉUSSI |
| Panne avant commit, rollback complet et nouvelle tentative sûre | `M184 L3 injected server error rolls back every deletion and same request can retry` | RÉUSSI |
| Absence de doublon de tentative/récompense après le parcours combiné | Comptes SQL dans E2E et suites M169/M184 | RÉUSSI |
| L3 complet transversal | M159, P9-R3 et P9-R5 restent rouges | ÉCHOUÉ |
| CI sur le SHA final | Pas encore exécutée à la rédaction | NON COMMENCÉ |
| Fournisseur IA externe réel | Hors périmètre ; seul un fournisseur simulé loopback a été utilisé | NON APPLICABLE |
| Build/déploiement Cloudflare | Hors périmètre ; aucun déploiement | NON APPLICABLE |

## 5. Commandes et résultats sur le code `a2b308a25f269baa16e371b2dfc637ef6bcaa1b4`

Les journaux cités sont des preuves locales de session, non des fichiers livrés dans le dépôt.

### 5.1 L1 et build

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m190/runtime
npm run check
node --test --test-concurrency=1 test/*.test.js \
  ../prototype-local/m153-quiz-completion/test/offline.test.js

cd /workspace/github__Valarkh__flamquiz/.worktrees/m190/backend
npm run check
npm run test:unit

cd /workspace/github__Valarkh__flamquiz/.worktrees/m190/runtime-app
node --test --test-concurrency=1 test/unit/*.test.js
npm run build
```

| Contrôle | Résultat | Journal local |
|---|---:|---|
| Runtime L1 | 203/203 | `/tmp/m190-runtime-l1-final.tap` |
| Backend L1 | 219/219 | `/tmp/m190-backend-l1-final.tap` |
| Application unitaire | 95/95 | `/tmp/m190-app-unit-final.tap` |
| Build Vite standard | 88 modules | `/tmp/m190-vite-l2-standard-final.log` |
| Build Vite intégré | 88 modules | `/tmp/m190-vite-regression-final.log` |

Le build conserve l’avertissement Vite existant sur un chunk supérieur à 500 kB ; il ne s’agit pas d’un échec.

### 5.2 Chromium L2 standard

Le build standard est fait sans `public/runtime-config.json`, puis le preview loopback est démarré :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m190/runtime-app
npm run build
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort
node --test --test-concurrency=1 test/*.test.js
```

Résultat final : **99/99**, journal `/tmp/m190-chromium-l2-standard-final.tap`.

Deux tentatives préliminaires ont été écartées comme erreurs d’environnement, sans modifier les tests :

- sans preview : 42 réussites/52 échecs, avec `ERR_CONNECTION_REFUSED` sur le port 4173 ;
- avec le `dist` intégré et son service worker/configuration : 89/99, dix timeouts ; le rebuild standard sans configuration intégrée suivi du même preview a produit le résultat final 99/99.

### 5.3 Auth/PostgreSQL réels et fournisseur simulé

La stack Supabase native loopback `m190-ci` fournit les vrais services Auth et PostgreSQL. Docker n’est pas utilisé. Le fournisseur IA est un serveur HTTP simulé sur loopback ; ces résultats ne sont pas une validation d’un fournisseur externe réel.

```bash
node --test --test-concurrency=1 \
  tests/l3/m168.test.js tests/l3/m184.test.js
```

Résultat ciblé final : **36/36**, journal `/tmp/m190-l3-targeted-final.tap`.

Les parcours navigateur intégrés ont été exécutés avec backend et Vite preview réels sur loopback, après réinitialisation des migrations pour chaque campagne isolée :

```bash
AI_PROVIDER_SIM_PORT=43331 node --test --test-concurrency=1 test/integrated/m166.e2e.test.js
AI_PROVIDER_SIM_PORT=43331 node --test --test-concurrency=1 test/integrated/m168.e2e.test.js
AI_PROVIDER_SIM_PORT=43332 node --test --test-concurrency=1 test/integrated/m170b2.e2e.test.js
node --test --test-concurrency=1 test/integrated/m169.e2e.test.js
node --test --test-concurrency=1 test/integrated/m184.e2e.test.js
```

| Suite | Résultat | Journal local |
|---|---:|---|
| M166 | 6/6 | `/tmp/m190-e2e-m166-final.tap` |
| M168, fournisseur simulé | 8/8 | `/tmp/m190-e2e-m168-final.tap` |
| M170-B2, fournisseur simulé | 2/2 | `/tmp/m190-e2e-m170b2-final.tap` |
| M169/M185 hors-ligne | 8/8 | `/tmp/m190-e2e-m169-final.tap` |
| M184/M190 combiné | 1/1 | `/tmp/m190-e2e-m184-final.tap` |

### 5.4 L3 complet — échecs conservés visibles

Après `npx supabase db reset --local --no-seed --yes` sur la stack jetable :

```bash
node --test --test-concurrency=1 tests/l3/*.test.js
```

Résultat final : **167 tests, 160 réussites, 6 échecs comptés, 1 skip**, journal `/tmp/m190-l3-full-final.tap`.

- **M159** : échec initial `AI_IMAGE_INVALID`, `400 !== 200` à `tests/l3/m159.test.js:212`. Le fixture de la base envoie `images: ['test-image']`, alors que le `parseImage` de la base exige déjà une data URL JPEG/PNG/WebP valide. Des essais locaux de fixture ont aussi rencontré les contrats de classification, de mélange des choix et d’immuabilité du chapitre ; ils ont été annulés et ne sont pas livrés.
- **P9-R3** : l’inventaire attend une liste qui omet huit tables `catalogue_*` déjà présentes dans les migrations de la base commune, ainsi que `profile_deletions` ajoutées par M184. Le contrôle attend aussi au moins un `profile_badges` pour le guest cible mais en observe zéro. L’erreur ultérieure `Cannot set properties of undefined (setting 'after')` est une conséquence en cascade. La suppression Admin Auth rapporte `Database error deleting user`, la suppression SQL directe rencontre la FK `attempts_family_id_profile_id_operation_id_fkey`, tandis que la purge ordonnée de test rapporte `ok: true`.
- **P9-R5** : `tables.length` vaut 63 au lieu des 54 attendus à `tests/l3/p9_r5.test.js:282`.

Les migrations M173/M174 de la base commune créent déjà les tables catalogue concernées ; M184 ajoute `profile_deletions`. Aucune exécution isolée de ces trois tests sur un second clone de la base n’a été faite : il n’est donc pas affirmé que chaque échec est préexistant. Aucun inventaire, seuil de badges ou compteur P9 n’a été modifié. Ces tests transversaux nécessitent un arbitrage séparé.

### 5.5 Workflow et hygiène

- Parsing YAML du workflow applicable : réussi.
- `bash -n` sur les 21 blocs `run` extraits du YAML : réussi.
- `git diff --check` et `git diff --cached --check` : réussis.
- Scan des lignes ajoutées pour clés privées, tokens GitHub, `sb_secret_*`, valeurs service-role, URLs PostgreSQL avec identifiants et Bearer tokens : aucune détection dans les diffs staged, unstaged et combiné.
- Les deux captures ont été inspectées : uniquement des profils synthétiques de test, aucune donnée réelle identifiée.

## 6. Captures livrées

| Capture | Preuve visible | SHA-256 |
|---|---|---|
| `reports/m190/captures/m190-offline-restart-mobile.png` | Rechargement hors-ligne, bandeau hors-ligne visible, seul le profil frère synthétique reste | `2ba2d4ef131878f9ffc50b3b308192ac0607411365c81e033cc3d1a66af1bbf6` |
| `reports/m190/captures/m190-reconnected-mobile.png` | Rechargement après rétablissement du réseau, bandeau hors-ligne absent, profil supprimé toujours absent | `cb7eb75db73e4dd3eac293eb7458034b4c29d8c4c0ecc06f7947429d7ae468e0` |

La capture reconnectée est prise après un rechargement en ligne afin de ne pas confondre l’absence de reconstruction volontaire du refresh avec une preuve visuelle de reconnexion. Le GET `/family/deletions` et les assertions de non-résurrection sont également vérifiés dans le test TAP.

## 7. Limites restantes

1. La CI du SHA final doit encore être observée ; aucun résultat CI vert n’est revendiqué dans ce rapport.
2. M159, P9-R3 et P9-R5 empêchent un L3 complet vert et nécessitent une décision distincte sur leurs fixtures/inventaires.
3. Les gardes compat/legacy sont testées sur les chemins ciblés et intégrés, mais ne constituent pas une preuve exhaustive de tous les entrelacements tardifs possibles.
4. Le fournisseur IA simulé ne prouve ni la disponibilité, ni le format, ni les quotas d’un fournisseur externe réel.
5. Cloudflare et le build de production distant ne sont pas validés dans M190.

## Conclusion

**PARTIEL** : le code d’intégration et les preuves combinées ciblées sont livrés, mais M190 reste non validée tant que les échecs L3 transversaux ne sont pas arbitrés et que la CI du SHA final n’est pas verte. La livraison reste une PR draft soumise à validation humaine, sans merge ni déploiement.
