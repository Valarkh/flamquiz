# M183 — Environnement de test reproductible

## 1. Objectif et garanties

Cet environnement permet de rejouer les parcours M183 sans catalogue complet, sans données personnelles réelles et sans déploiement public :

- plusieurs familles et profils synthétiques ;
- Auth Supabase et PostgreSQL réels, jetables et locaux ;
- backend Node et application Vite uniquement sur `127.0.0.1` ;
- fixtures pédagogiques isolées du corpus de référence ;
- scénarios réseau, fournisseur IA simulé, conflits CAS, doubles activations et révocations ;
- résultats TAP et captures dans un répertoire temporaire ;
- reset complet entre les campagnes intégrées.

**Interdits :** véritable donnée d’enfant, secret de production, fournisseur IA réel, service exposé sur `0.0.0.0`, tunnel, déploiement ou publication de contenu.

## 2. Prérequis

- Node.js `>=22.12.0` et npm. L'exécution M183 a utilisé Node `v22.24.0`.
- Les dépendances déjà déclarées dans `backend/package.json` et `runtime-app/package.json`, sans ajout de dépendance.
- Chromium Playwright `1.66.1` et ses bibliothèques système.
- Supabase CLI `3.8.0`, installée par le lockfile backend. Le runtime **natif** ne nécessite pas Docker.

Depuis la racine du dépôt :

```sh
REPO="$PWD"
PROOF_DIR="$(mktemp -d)"

cd "$REPO/backend"
npm ci --no-audit --no-fund

cd "$REPO/runtime-app"
npm install --no-audit --no-fund --no-package-lock
npx playwright install chromium
# Sur une machine d'administration compatible avec le workflow CI :
# npx playwright install-deps chromium
```

Le répertoire `runtime/` n'a pas de dépendance npm à installer.

## 3. Démarrage de la stack native jetable

Les journaux sont redirigés pour éviter d'afficher des identifiants locaux. Ne partager un journal qu'après expurgation.

```sh
cd "$REPO/backend"
export SUPABASE_EXPERIMENTAL_STACK_ENABLED=1
export SUPABASE_HOME="$PROOF_DIR/supabase-home"
export SUPABASE_LOCAL_LISTEN_ADDRESS=127.0.0.1

npx supabase stack start \
  --runtime native \
  --stack m183-local \
  --workdir "$REPO/backend" \
  --preparation on-demand \
  --eager \
  --yes >"$PROOF_DIR/stack-start.log" 2>&1

npx supabase db reset \
  --local --no-seed --yes \
  --workdir "$REPO/backend" \
  --stack m183-local >"$PROOF_DIR/db-reset.log" 2>&1

npx supabase stack status \
  --env \
  --workdir "$REPO/backend" \
  --stack m183-local \
  --output-format text >"$PROOF_DIR/stack.env" 2>"$PROOF_DIR/stack-status.log"
chmod 600 "$PROOF_DIR/stack.env"
```

Charger les valeurs sans les afficher et vérifier que les URL Auth/PostgreSQL sont en loopback :

```sh
set -a
. "$PROOF_DIR/stack.env"
set +a

export SUPABASE_URL="$API_URL"
export DATABASE_URL="$DB_URL"
export SUPABASE_SERVICE_ROLE_KEY="${SECRET_KEY:-$SERVICE_ROLE_KEY}"
export SUPABASE_PUBLISHABLE_KEY="${PUBLISHABLE_KEY:-$ANON_KEY}"
export SUPABASE_ANON_KEY="$SUPABASE_PUBLISHABLE_KEY"
export API_BASE_URL=http://127.0.0.1:43229
export APP_ORIGIN=http://127.0.0.1:4173
export HOME_NATIVE_ARTIFACT_DIR="$PROOF_DIR/artifacts"
export PIN_PEPPER='valeur-jetable-uniquement-locale'
mkdir -p "$HOME_NATIVE_ARTIFACT_DIR"
```

Ne jamais écrire `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` ou `PIN_PEPPER` dans `runtime-app/public/runtime-config.json`, un rapport ou un artefact public.

## 4. Contrôles L1 et build

```sh
cd "$REPO/backend"
npm run check
npm run test:unit

cd "$REPO/runtime"
npm run check
node --test --test-concurrency=1 \
  test/*.test.js \
  ../prototype-local/m153-quiz-completion/test/offline.test.js

cd "$REPO/runtime-app"
node --test --test-concurrency=1 test/unit/*.test.js
npm run build
```

Résultats M183 : backend 212/212, runtime 187/187, application 64/64, build 84 modules. Les TAP sont dans `preuves/`.

## 5. Chromium L2

Depuis `runtime-app`, le preview reste strictement local :

```sh
cd "$REPO/runtime-app"
node node_modules/vite/bin/vite.js preview \
  --host 127.0.0.1 --port 4173 --strictPort \
  >"$PROOF_DIR/vite-l2.log" 2>&1 &
VITE_PID=$!
trap 'kill "$VITE_PID" 2>/dev/null || true' EXIT

files=$(find test -maxdepth 1 \
  -name '*.test.js' \
  ! -name 'p9-r2-photo.e2e.test.js' \
  -print | sort)

node --test --test-concurrency=1 $files \
  2>&1 | tee "$PROOF_DIR/chromium-l2.tap"
```

`p9-r2-photo.e2e.test.js` reste dans son workflow spécialisé, comme dans la CI existante ; il n'est pas silencieusement intégré à cette campagne générale. Résultat M183 : **90/90**, dont les deux nouvelles régressions.

Pour rejouer uniquement les régressions M183 :

```sh
node --test --test-concurrency=1 \
  --test-name-pattern='double activation|corrections restent consultables' \
  test/m164-session.e2e.test.js
```

## 6. Auth et PostgreSQL réels — L3

Avec les variables de la section 3 toujours chargées, depuis la racine :

```sh
cd "$REPO"
node --test --test-concurrency=1 \
  tests/l3/m160.test.js \
  tests/l3/m163.test.js \
  tests/l3/m164.test.js \
  tests/l3/m165.test.js \
  tests/l3/m165_1.test.js \
  tests/l3/m165_1_1.test.js \
  tests/l3/m168.test.js \
  tests/l3/m170b1.test.js \
  tests/l3/m172.test.js \
  tests/l3/m173.test.js \
  tests/l3/m174.test.js \
  tests/l3/m175.test.js \
  tests/l3/m176.test.js \
  tests/l3/m177.test.js \
  tests/l3/m178.test.js \
  tests/l3/m178-catalogue.test.js \
  tests/l3/m179.test.js \
  tests/l3/m180.test.js \
  tests/l3/m181.test.js \
  tests/l3/m182.test.js \
  2>&1 | tee "$PROOF_DIR/l3.tap"
```

Résultat M183 : **136 réussites, 0 échec, 1 skip préexistant M170-B1** sur 137 tests. Ce skip n'est pas transformé en succès.

## 7. Parcours intégrés navigateur + backend

La procédure canonique et versionnée est le job `validate` de `.github/workflows/home-native-v1.yml`. Pour une exécution locale intégrée, reprendre ses étapes sans les simplifier :

1. Réinitialiser la stack avec `db reset` après avoir arrêté l'ancien backend.
2. Générer un trousseau Ed25519 **jetable** selon l'étape `Integrated backend and application` du workflow. Conserver la clé privée uniquement dans `PROOF_DIR`, en mode `600`.
3. Démarrer `backend/src/server.js` avec les variables locales, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`, `PORT=43229`, le trousseau privé jetable et `REVISION_OFFLINE_TTL_MS=3600000`.
4. Laisser `AI_PROVIDER`, `AI_API_KEY` et `AI_MODEL` vides. Utiliser uniquement le fournisseur simulé prévu par les tests.
5. Retirer la clé privée de l'environnement du build, fournir seulement `REVISION_OFFLINE_PUBLIC_KEYRING`, puis exécuter :

```sh
cd "$REPO/runtime-app"
node scripts/write-runtime-config.mjs
npm run build
```

6. Rechercher la canarie privée dans `public/runtime-config.json` et `dist/` et échouer si elle apparaît. Ne jamais publier cette canarie.
7. Démarrer le preview sur `127.0.0.1:4173`, vérifier `/health` sur `127.0.0.1:43229`, puis exécuter séquentiellement :

```sh
node --test --test-concurrency=1 test/integrated/m166.e2e.test.js
node --test --test-concurrency=1 test/integrated/m169.e2e.test.js
node --test --test-concurrency=1 test/integrated/m174-curator.e2e.test.js
node --test --test-concurrency=1 test/integrated/m175.e2e.test.js
node --test --test-concurrency=1 test/integrated/m177.e2e.test.js
node --test --test-concurrency=1 test/integrated/child-path.e2e.test.js
node --test --test-concurrency=1 test/integrated/m178.e2e.test.js
node --test --test-concurrency=1 test/integrated/m180.e2e.test.js
```

Transmettre `REVISION_OFFLINE_PUBLIC_KEYRING` au processus M180 : sans lui, le test refuse de démarrer pour environnement incomplet. Résultat M183 : **56/56**.

## 8. Données de test et scénarios d'erreur

- Fixtures : `tests/fixtures/`, fixtures propres aux suites L2/L3 et comptes `@example.test`.
- Les contenus portent des marqueurs tels que `TEST SYNTHÉTIQUE — NE PAS PUBLIER`.
- Les familles et profils sont créés par les tests, puis révoqués ou détruits avec la stack.
- Ne jamais réutiliser ces fixtures comme leçons officielles et ne jamais y ajouter de données réelles.

| Scénario | Moyen de reproduction |
|---|---|
| Quiz hors ligne puis retour réseau | Coupure réseau Chromium M169 ; vérifier outbox, zéro SQL, reprise et unicité. |
| Échec IA sans débit | Fournisseur HTTP simulé M168 : source invalide, 429, 5xx, timeout, JSON tronqué ou image falsifiée. |
| Concurrence et rejeu | Mêmes `operationId`/`attemptId`, completions concurrentes et perte de réponse. |
| Ancienne copie locale | Snapshots de révisions différentes et conflits CAS ; le serveur récent ne doit jamais être écrasé. |
| Double activation | Deux `click()` sur le même bouton « Question suivante » dans le test M183. |
| Catalogue vide/erreur | Réponses HOME-NATIVE vides ou en échec, avec et sans cache. |
| Révocation | Publier une fixture synthétique puis la révoquer ; vérifier le refus sans effacer l'historique. |

## 9. Reset et nettoyage

Arrêter les processus backend/Vite, puis :

```sh
cd "$REPO/backend"
npx supabase stack stop \
  --workdir "$REPO/backend" \
  --stack m183-local >"$PROOF_DIR/stack-stop.log" 2>&1

npx supabase stack destroy \
  --workdir "$REPO/backend" \
  --stack m183-local \
  --yes >"$PROOF_DIR/stack-destroy.log" 2>&1

cd "$REPO"
rm -f runtime-app/public/runtime-config.json
rm -f backend/supabase/supabase.lock
rm -rf "$PROOF_DIR"
```

La CLI peut créer un lockfile ou modifier `backend/supabase/.gitignore`. Examiner `git status` et ne retirer que les artefacts générés par cette campagne, sans écraser un changement utilisateur. Ne jamais committer `node_modules/`, `dist/`, `runtime-config.json`, les lockfiles locaux ou le contenu de `PROOF_DIR`.

## 10. Résultats automatiques et CI

- Les commandes `tee` produisent des TAP dans `PROOF_DIR`.
- Les preuves M183 minimisées et expurgées sont dans `reports/m183/preuves/`.
- Le workflow `HOME-NATIVE-V1` publie l'artefact `home-native-v1-proof`.
- Les deux workflows existants sont maintenant déclenchés sur les PR vers `integration/progression-hardening-m171-20261229`.

## 11. Limites connues

- Le rechargement complet du shell hors ligne échoue encore ; seuls les quiz et données déjà disponibles sont couverts.
- Aucun fournisseur IA réel, coût réel ou temps de réponse réel n'est mesuré.
- Aucun appareil physique, backup hébergé ou restauration de production n'est testé.
- Les contenus éditoriaux réels restent draft et ne sont pas utilisés comme contenus disponibles.
- Le skip M170-B1 et le check Cloudflare rouge restent ouverts.
- Les captures prouvent un rendu à un instant donné, pas à elles seules l'accessibilité ou l'utilisabilité complète.
