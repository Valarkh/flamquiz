# M199 — Socle offline applicatif

## 1. Identité, périmètre et verdict

- Dépôt : `Valarkh/flamquiz`.
- Branche : `vibe/m199-offline-shell-47ef92`.
- Base exacte : `6b1be45a22837bd2140772a947c9cbb13e3f2873` sur `integration/progression-hardening-m171-20261229`.
- SHA du code et du workflow validés par CI : `e039407d75bdb9ff7dd86b6d18de4c4216e23dfd`.
- Run de référence : [M199 `53212814775`](https://github.com/Valarkh/flamquiz/actions/runs/53212814775), événement `push`, tentative `1`, SHA de tête vérifié par l’API GitHub.
- Commits de code : `3650012` (shell), `ca7719c` (isolation des secrets CI), `e039407` (pepper PIN aléatoire).
- Le présent commit ajoute uniquement ce rapport et les preuves assainies. Son SHA final et le run déclenché par `reports/m199/**` sont consignés dans la PR et le bilan de livraison : un fichier ne peut pas contenir le SHA de son propre commit.
- Aucun merge, aucun déploiement, aucune modification de `main`, de `preserved/` ou des branches sources.

**Verdict : VALIDÉE pour le périmètre « shell applicatif hors ligne » démontré dans Chromium et sur runners CI ; PARTIELLE pour la CI historique globale.**

Les critères M199 du shell sont démontrés : installation après une visite en ligne, DOM hors ligne, rechargement, fermeture/réouverture avec profil persistant, route interne, erreurs explicites, mise à jour, nettoyage et retour réseau. Les preuves sont rattachées au SHA de code ci-dessus.

Cela ne signifie pas **« offline complet »** : les données pédagogiques, les profils, les résultats, l’outbox et la synchronisation conservent leurs mécanismes et leurs missions propres. Quatre échecs de tests historiques restent visibles et ne sont pas transformés en succès.

## 2. Architecture livrée

### 2.1 Build et version

`runtime-app/offline-shell-plugin.js` s’exécute en `closeBundle` après le build Vite :

- il sélectionne `index.html`, les bundles JS/CSS et les illustrations locales ;
- il calcule une version déterministe SHA-256 tronquée à 24 caractères hexadécimaux à partir des noms, contenus, du worker et d’un sel de test ;
- il génère `dist/offline-shell-manifest.json` et `dist/sw.js` ;
- il exclut la configuration runtime, le legacy, les workers et les fichiers non statiques.

`runtime-app/vite.config.js` utilise désormais `base: "/"`. Cette modification est nécessaire pour que les bundles restent résolus depuis la racine sur une route interne comme `/quizzes/m199`.

Sur le SHA validé, le manifeste `657c582ab13b8461226523c3` contient 78 ressources ; le cache en contient 79 entrées avec le manifeste lui-même.

### 2.2 Caches et cycle de vie

`runtime-app/public/sw.js` utilise deux caches distincts :

| Cache | Contenu | Écriture |
|---|---|---|
| `flamquiz-shell-<version>` | Document, bundles, illustrations et manifeste publics | Installation versionnée uniquement |
| `flamquiz-public-config-v1` | Configuration publique normalisée | Message explicite de l’application après validation |

- Installation : validation du manifeste puis `cache.addAll` ; tout échec fait échouer l’installation.
- Pas de `skipWaiting` : une nouvelle version reste `installed` en attente et l’ancienne version reste active.
- Activation : `clients.claim()` et suppression des seuls anciens caches préfixés `flamquiz-shell-`.
- Navigations : réseau, puis repli sur `/index.html`, puis document 503 `shell-missing` si aucun shell n’est disponible.
- Ressources statiques : réseau puis cache, sans écriture runtime dans le cache versionné ; `ignoreVary: true` permet la correspondance malgré le `Vary: Origin` de Vite.
- Un document HTML renvoyé à la place d’un bundle n’est pas accepté comme ressource statique valide.
- Ressource absente : réponse 503 `resource-missing`.
- Exclusions du worker racine : origines étrangères, `/legacy/`, `/api/`, `/auth/` et `/rest/`.

### 2.3 Configuration publique et enregistrement

`runtime-app/src/offline-shell.js` enregistre `/sw.js` sur le scope `/` avec `updateViaCache: "none"`. L’état est publié dans `data-offline-shell` : `development`, `unsupported`, `installing`, `ready`, `update-available` ou `error`. Le code d’erreur est dans `data-offline-shell-error`.

La configuration est transmise par `MessageChannel` avec accusé de réception et timeout. Le worker :

- impose un schéma et une liste de champs publics ;
- accepte HTTPS, ou HTTP uniquement sur loopback ;
- refuse les identifiants dans l’URL, les query strings et fragments ;
- valide la clé anon et refuse les clés secrètes, privées, tokens et cookies, y compris dans les objets imbriqués ;
- conserve la configuration publique précédente si une nouvelle configuration est refusée.

`runtime-app/src/main.js` appelle cet enregistrement après `loadRuntimeConfig()`. Il n’y a aucun rechargement automatique lors d’une mise à jour.

Les trois liens Google Fonts ont été retirés de `runtime-app/index.html` pour ne pas rendre le shell natif dépendant d’un CDN. Le legacy conserve ses références existantes et reste hors périmètre.

### 2.4 Séparation des responsabilités

| Domaine | Traitement M199 |
|---|---|
| Shell HTML/JS/CSS/illustrations | Mis en cache et démontré hors ligne |
| Configuration publique | Cache séparé, normalisé et validé |
| Données pédagogiques | Aucun nouveau cache ni changement de contrat |
| Profils et résultats locaux | Aucun changement de stockage ou de règles métier |
| Outbox et synchronisation | Aucun changement ; M169 reste testé séparément |
| Résolution de conflits | Hors périmètre et inchangée |
| Legacy | Exclu du cache racine ; son worker `/legacy/` et son cache M180 sont préservés |

## 3. Matrice des scénarios Chromium

Les tests utilisent un vrai serveur HTTP loopback servant le `dist` réel et `context.setOffline(true)`. Ils ne simulent pas une coupure avec `page.route` et ne se contentent pas d’un DOM déjà chargé.

| Scénario | Résultat et preuve sur `e039407` |
|---|---|
| Première visite en ligne | **PASS** — worker activé, 78 ressources + manifeste, configuration publique cachée. [JSON](preuves/shell/01-first-online.json), [capture](preuves/shell/01-first-online.png). |
| DOM déjà ouvert puis coupure | **PASS** — interface toujours accessible, `navigatorOnLine=false`. [JSON](preuves/shell/02-offline-dom.json). |
| Rechargement hors ligne | **PASS** — `/`, JS, CSS, illustration et `/runtime-config.json` répondent 200 avec `fromServiceWorker=true`. [JSON](preuves/shell/03-offline-reload.json), [capture](preuves/shell/03-offline-reload.png). |
| Fermeture puis réouverture hors ligne | **PASS** — Chromium est fermé puis relancé avec profil persistant ; le shell et la configuration sont retrouvés hors ligne. [JSON](preuves/shell/04-browser-restart-offline.json), [capture](preuves/shell/04-browser-restart-offline.png). |
| Route interne hors ligne | **PASS** — `/quizzes/m199` reçoit le repli applicatif et devient `ready`. [JSON](preuves/shell/05-offline-internal-route.json). |
| Ressource absente | **PASS** — 503 explicite `resource-missing`, sans écran incohérent. [JSON](preuves/shell/06a-missing-resource.json). |
| Configuration publique absente | **PASS** — shell lisible et message « Configuration de connexion indisponible. » ; aucune donnée modifiée. [JSON](preuves/shell/06b-missing-public-config.json), [capture](preuves/shell/06b-missing-public-config.png). |
| Nouvelle version en ligne | **PASS** — état `update-available`, worker nouveau `installed` en attente, ancien cache toujours présent, pas de `skipWaiting`. [JSON](preuves/shell/07a-update-waiting.json). |
| Activation et ancien cache | **PASS** — seul l’ancien cache du préfixe shell est supprimé ; configuration publique, `flamquiz-legacy-m180-v1` et `other-application-cache` sont préservés. [JSON](preuves/shell/08a-old-caches-cleaned.json). |
| Nouvelle version hors ligne | **PASS** — rechargement sur la nouvelle version après activation. [JSON](preuves/shell/08b-updated-version-offline.json). |
| Retour du réseau | **PASS** — requêtes HTTP réelles observées pour la route, les bundles, l’illustration, la configuration et le keyring. [JSON](preuves/shell/09-network-restored.json). |
| Échec d’installation puis récupération | **PASS** — `data-offline-shell-error=INSTALL_FAILED`, puis installation en ligne et rechargement hors ligne `ready`. [Échec](preuves/shell/10a-install-failed.json), [récupération](preuves/shell/10b-install-recovered-offline.json). |
| Configuration contenant une clé secrète | **PASS** — `PUBLIC_CONFIG_REJECTED` et configuration publique précédente préservée. [JSON](preuves/shell/01b-private-config-rejected.json). |

La suite M199 compte **12/12 tests, 0 échec, 0 skip**. Les captures du rechargement et du redémarrage montrent un écran de connexion complet et lisible. La capture d’échec d’installation montre que l’application en ligne reste utilisable ; l’erreur est exposée dans le DOM de diagnostic, **pas dans un bandeau visuel dédié**.

## 4. Résultats CI sur le SHA de code

Run : [53212814775](https://github.com/Valarkh/flamquiz/actions/runs/53212814775), `headSha=e039407d75bdb9ff7dd86b6d18de4c4216e23dfd`, tentative `1`.

| Job | Conclusion | Résultats exacts |
|---|---|---|
| `shell` | **SUCCESS** | Application 70/70 ; M199 Chromium 12/12 ; build Vite 85 modules ; 0 skip. |
| `unit` | **SUCCESS** | Runtime 169/169 ; backend 212/212 ; checks Node inclus ; 0 skip. |
| `historical-l2` | **FAILURE conservé** | 94/97 ; trois échecs P9-R2 connus ; 0 skip. |
| `integrated` | **FAILURE conservé** | M169 6/6 ; M180 11/11 ; P9-R4 0/1 sur son ancien sélecteur d’iframe ; 0 skip. |

La conclusion globale du run est donc `failure`. Elle n’est pas présentée comme une CI verte. Les jobs propres au nouveau shell et les suites unitaires sont verts ; les échecs historiques sont détaillés ci-dessous.

### 4.1 Trois échecs P9-R2

Les seuls échecs L2 sont :

- `L2 toBlob null : le vrai parcours legacy n’appelle ni sample.json ni API` ;
- `L2 échec createImageBitmap : aucun original ni appel de génération` ;
- `L2 plusieurs photos avec une seule corrompue : aucun envoi partiel`.

Ils attendent toujours l’ancien point d’entrée `iframe.game-frame` puis `input[type=file]`. Leur arbitrage reste ouvert ; aucun test n’a été supprimé, skippé ou affaibli dans M199. Preuve : [TAP historique](preuves/historical-l2/m199-historical-l2.tap).

### 4.2 Échec P9-R4

Le diagnostic assaini donne un timeout de 40 s sur :

```text
locator('iframe.game-frame').contentFrame().getByText('Mes révisions')
```

Le test attend cette iframe immédiatement après l’ouverture de l’espace enfant. Or le test date de `466ff39dd34528416e50043f5f4f843d50f8606d`, antérieur à l’accueil natif `60ae63fbfb18e5ed6579d04895a28271ca09f8d7`. Sur la base comme sur M199, `ensureNativeIframe()` n’est appelé qu’au démarrage d’un quiz. Le rapport M180 section 4 consignait déjà cette limite.

Les modifications M199 de P9-R4 se limitent à distinguer le worker shell des autres workers et à attendre son état `ready`, ainsi qu’à vérifier l’absence de Google Fonts. Elles ne modifient pas son scénario offline. Preuves : [diagnostic assaini](preuves/integrated/integrated-diagnostics.txt), [résumé intégré](preuves/integrated/integrated-summary.json), [evidence navigateur](preuves/integrated/p9-r4-browser-evidence.json).

### 4.3 Apport intégré M169 et M180

- M169 **6/6** avec backend HTTP, Auth et PostgreSQL réels sur runner : le scénario D exige désormais un rechargement pendant que le réseau est coupé et au moins un écran applicatif. Le marqueur devient `reload-offline-shell`. La reprise des données après retour réseau reste testée séparément.
- M180 **11/11** : le worker racine n’est pas confondu avec le worker legacy ; l’invariant « pas de worker `/legacy/` avant l’espace enfant » est conservé.

Ces résultats démontrent la coexistence du shell racine avec les mécanismes offline existants. Ils ne valent pas validation d’un fournisseur IA externe, de Cloudflare ou d’un appareil physique.

## 5. Commandes et validations

### 5.1 Commandes décisives exécutées par la CI

```bash
cd runtime-app
npm run test:unit
npm run build
npm run test:m199
node --test --test-concurrency=1 test/*.test.js
node --test --test-concurrency=1 test/integrated/m169.e2e.test.js
node --test --test-concurrency=1 test/integrated/m180.e2e.test.js
node --test --test-concurrency=1 test/integrated/p9-r4.e2e.test.js

cd ../runtime
npm run check
npm test

cd ../backend
npm ci --no-audit --no-fund
npm run check
npm run test:unit
```

Le job intégré utilise une stack Supabase native jetable, PostgreSQL/GoTrue réels, le backend Node réel et Chromium. Les TAP intégrés bruts et les logs Supabase restent dans `/tmp/m199-private` et ne sont pas uploadés ; seuls les compteurs, noms de tests en échec et diagnostics assainis sont publiés.

### 5.2 Vérifications locales complémentaires

- Parsing YAML et `bash -n` de chaque bloc `run` : `yaml_and_bash_ok` pour `shell`, `unit`, `historical-l2`, `integrated`.
- Round-trip du fichier d’environnement privé avec valeurs synthétiques contenant tirets et caractères spéciaux : `private_env_roundtrip_ok`.
- `git diff --check` : succès.
- Vérification des quatre manifestes CI avec `sha256sum -c SHA256SUMS` : succès.
- Manifeste des 39 preuves jointes : succès ; SHA-256 du manifeste : `672e552008d0eabd9ea68222355b661555e6c213a836ade8c8cf19e3e39acc31`.
- SHA-256 du diff binaire de code entre la base et `e039407` : `67a522053597f198212821ea4c6597fd4c5e1dd992eb56e53ba946a6b5f90b51`.

Des exécutions locales exploratoires avaient obtenu M199 11/11 avant l’ajout du test de refus de clé, application 70/70 et un test authentifié ciblé 1/1. Elles ne sont pas utilisées comme preuve du SHA final. Les exécutions navigateur locales concurrentes ont ensuite rencontré `spawn npm EAGAIN`, `Target crashed` et `pthread_create: Resource temporarily unavailable (11)` avec la limite de processus du sandbox presque atteinte. Ces runs incomplets sont écartés ; les preuves retenues proviennent de runners CI neufs et séquentiels.

## 6. Sécurité des logs et artefacts

### 6.1 Incident détecté et corrigé

Le premier run [53211709323](https://github.com/Valarkh/flamquiz/actions/runs/53211709323) a révélé que le runner affichait des blocs `env` contenant des clés de la stack Supabase locale après leur écriture dans `$GITHUB_ENV`. Les valeurs ne sont reproduites ni ici ni dans les commentaires.

Ces identifiants appartiennent à une stack loopback jetable détruite pendant le cleanup du run. Aucun identifiant réutilisable sur un environnement distant n’a été identifié ; aucune rotation de compte externe n’a été effectuée.

Corrections :

- suppression de toute écriture secrète dans `$GITHUB_ENV` ;
- fichiers `/tmp/m199-private/stack.env` et `runtime.env` en chmod 600, sourcés uniquement dans les steps nécessaires ;
- `::add-mask::` en défense supplémentaire sans afficher les valeurs ;
- pepper PIN aléatoire généré dans le runner au lieu d’une valeur statique ;
- suppression des fichiers privés à la fin du cleanup ;
- diagnostics d’échec filtrés par valeurs d’environnement sensibles et motifs JWT/clés/URL avant publication.

### 6.2 Scan du run final

Périmètre effectivement examiné sur `53212814775` :

- 29 fichiers texte d’artefacts, manifestes inclus ;
- 50 fichiers texte de logs GitHub ;
- motifs JWT, clés Supabase secrètes/publishable, clés privées PEM, tokens GitHub, URL avec identifiants et URL PostgreSQL : **0 occurrence** ;
- blocs `env` du runner : **0 entrée sensible non vide en clair** ; seul `AI_API_KEY` vide apparaît ;
- quatre manifestes SHA-256 : toutes les empreintes et la liste des fichiers concordent ;
- chaque JSON de capture porte `headSha`, `runId` et `runAttempt` ; le résumé intégré porte les mêmes identifiants.

Les 14 PNG ont été inspectés visuellement : aucun champ rempli ni texte ressemblant à une clé ou à un token n’y est visible. Plusieurs états techniques (coupure, mise à jour en attente, échec d’installation) ne sont pas affichés dans l’interface ; ils sont établis par les JSON et le TAP, pas déduits des captures. Les logs et TAP bruts privés ne sont pas uploadés et ne font donc pas partie du scan des artefacts publics. Ce scan borné ne prétend pas prouver l’absence absolue de toute information sensible sous toute forme.

## 7. Fichiers modifiés

### Application et build

- `runtime-app/index.html`
- `runtime-app/vite.config.js`
- `runtime-app/offline-shell-plugin.js`
- `runtime-app/public/sw.js`
- `runtime-app/src/main.js`
- `runtime-app/src/offline-shell.js`
- `runtime-app/package.json`

### Tests

- `runtime-app/test/m199/helpers.js`
- `runtime-app/test/m199/offline-shell.e2e.test.js`
- `runtime-app/test/m199/offline-shell-update.e2e.test.js`
- `runtime-app/test/unit/offline-shell-plugin.test.js`
- `runtime-app/test/unit/offline-shell.test.js`
- `runtime-app/test/integrated/m169.e2e.test.js`
- `runtime-app/test/integrated/m180.e2e.test.js`
- `runtime-app/test/integrated/p9-r4.e2e.test.js`

### CI et preuves

- `.github/workflows/m199-offline-shell.yml`
- `reports/m199/RAPPORT-OFFLINE-SHELL.md`
- `reports/m199/preuves/` : 39 fichiers assainis et `SHA256SUMS`.

## 8. Limites et actions restantes

- **Pas « offline complet »** : seule la disponibilité du shell et de la configuration publique est revendiquée ici.
- Un tout premier lancement sans aucune visite en ligne préalable ne peut pas installer le shell ; ce scénario n’est pas présenté comme réussi.
- Le rechargement du shell parent est démontré. La réouverture directe de tout le parcours legacy après ce rechargement n’est pas démontrée : `/legacy/` reste volontairement hors du cache racine et dépend de son propre mécanisme M180.
- Une configuration absente laisse le shell lisible mais affiche « Configuration de connexion indisponible » ; les fonctions nécessitant le backend ne sont pas promises hors ligne.
- Les états `update-available` et `INSTALL_FAILED` sont exposés dans le DOM et par événement, sans bandeau visuel dédié ni rechargement automatique.
- Aucun test sur appareil physique Android/iOS, aucun déploiement, aucune validation Cloudflare et aucune génération avec fournisseur IA externe réel.
- P9-R2 et P9-R4 restent à arbitrer/corriger dans leurs missions propres. Le lot B CI, M168, le fournisseur externe et Cloudflare ne sont pas modifiés par M199.
- La CI globale reste rouge sur les quatre échecs historiques documentés ; obtenir un faux vert n’est pas un critère de cette livraison.

## 9. Conclusion

Le défaut M192.2.3 « application déjà ouverte hors ligne mais non rechargeable » est corrigé pour le shell natif : le document, les bundles, les illustrations et la configuration publique nécessaire sont réellement servis par le worker lors d’un rechargement et après un redémarrage complet de Chromium sans réseau.

La livraison est **VALIDÉE sur ce périmètre précis**, avec preuves CI rattachées à `e039407d75bdb9ff7dd86b6d18de4c4216e23dfd`. Elle reste **PARTIELLE pour l’ensemble historique de la CI** et ne doit pas être interprétée comme une validation de la synchronisation, du legacy complet, d’un appareil physique, de Cloudflare ou d’un fournisseur IA réel.
