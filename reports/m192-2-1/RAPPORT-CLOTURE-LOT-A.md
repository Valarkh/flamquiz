# M192.2.1 — Clôture du lot A, diagnostic P9-R2 et préparation de la reprise M192.2

## 1. Identification et verdict

- Dépôt : `Valarkh/flamquiz`.
- Branche conservée : `vibe/m192-2-ci-migration-47ef92`.
- PR conservée : [PR #86, draft](https://github.com/Valarkh/flamquiz/pull/86).
- SHA analysé : `db4d048f044898924be3cafa6a8fe424f12f1feb`.
- Base de la branche : `integration/progression-hardening-m171-20261229` à `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- Lot A : **PARTIELLEMENT VALIDÉ**.
- Lot B : **BLOQUÉ pour sa validation CI**, le code étant commité et poussé mais aucun run du lot B n’ayant été exécuté sur ce SHA.
- Lots C et D : **NON COMMENCÉS**, conformément à la mission.

Le lot A n’est pas déclaré VALIDÉ : HOME et Progression sont verts, mais M169 est exécuté et reste rouge, le rechargement complet du shell hors ligne n’est pas démontré et les anciens scénarios photo échouent. Le verdict PARTIELLEMENT VALIDÉ porte sur la migration CI et les preuves obtenues, pas sur une validation fonctionnelle globale.

Aucune correction applicative ou de test n’a été nécessaire pour établir ce constat. Aucun fichier de `main`, de `preserved/`, des branches sources ou des PR #83/#84/#85 n’a été modifié. Aucun merge, déploiement, suppression de branche ou réécriture d’historique n’a été effectué.

## 2. État définitif des trois runs

Les trois runs sont `completed`, en tentative `1`, et leur `headSha` est exactement `db4d048f044898924be3cafa6a8fe424f12f1feb`. Le SHA de merge enregistré séparément dans les manifestes est `c21c0f496bbaeec25ec5d836ed4c96fbd4f65848`.

| Workflow | Run et état définitif | Jobs | Preuves téléchargées |
|---|---|---|---|
| M169 résilience hors ligne | [53179519152](https://github.com/Valarkh/flamquiz/actions/runs/53179519152) — **FAILURE** | `l1-l2` (`164679794835`) **FAILURE** ; `l3-e2e` (`164679794210`) **FAILURE** | 2 artefacts, 29 fichiers de charge utile |
| Progression / Runtime | [53179519168](https://github.com/Valarkh/flamquiz/actions/runs/53179519168) — **SUCCESS** | `backend-boundaries` (`164679794075`) **SUCCESS** ; `runtime-config` (`164679793644`) **SUCCESS** | 2 artefacts, 6 fichiers de charge utile |
| HOME-NATIVE-V1 | [53179519172](https://github.com/Valarkh/flamquiz/actions/runs/53179519172) — **SUCCESS** | `validate` (`164679794419`) **SUCCESS** | 1 artefact, 74 fichiers de charge utile |

Les cinq journaux de jobs ont été récupérés par l’API GitHub, conservés localement en mode `0600`, puis assainis avec `backend/scripts/ci-log-sanitizer.mjs`. Les steps de nettoyage et d’upload des deux jobs M169 ont réussi malgré l’échec des tests : les preuves d’échec sont donc disponibles et ont été examinées.

Le premier téléchargement HOME a rencontré une réinitialisation TCP (`read: connection reset by peer`). Les téléchargements ont été repris individuellement, sans relancer les jobs ; les trois téléchargements finaux ont réussi. Aucun artefact des trois runs n’est resté inaccessible au terme de cette reprise.

Le check supplémentaire `Workers Builds: flamquiz` visible sur la PR est rouge. Il est externe aux trois runs du lot A et n’a pas été investigué dans cette mission ; il ne doit pas être confondu avec les résultats ci-dessus ni avec une validation Cloudflare.

## 3. Résultats détaillés des suites sur le SHA analysé

### 3.1 HOME-NATIVE-V1 — run 53179519172

| Contrôle | Résultat observé |
|---|---:|
| Backend L1 | **239/239**, 0 échec, 0 skip |
| Runtime L1 | **187/187**, 0 échec, 0 skip |
| Application unitaire | **64/64**, 0 échec, 0 skip |
| Chromium L2 applicable | **88/88**, 0 échec, 0 skip |
| Build Vite L2 et build intégré | **84 modules** dans chaque log, steps réussis |
| L3 réelle | **136 réussites, 1 skip justifié, 0 échec sur 137** |
| M166 intégré | **6/6** |
| M169 intégré | **6/6**, avec la limite de diagnostic D décrite plus bas |
| M174 intégré | **7/7** |
| M175 intégré | **6/6** |
| M177 intégré | **9/9** |
| child-path intégré | **5/5** |
| M178 intégré | **6/6** |
| M180 intégré | **11/11** |

Le skip L3 est explicitement : `M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP requires B1_AUTOCONFIRM=1 and disabled email confirmations`. Il ne s’agit pas d’un skip ajouté pour masquer un échec. Les autres suites HOME ci-dessus n’ont aucun skip TAP.

### 3.2 Progression / Runtime — run 53179519168

| Contrôle | Résultat observé |
|---|---:|
| Backend boundaries | **55/55**, 0 échec, 0 skip |
| Runtime config generator | **15/15**, 0 échec, 0 skip |
| Runtime L1 complet | **169/169**, 0 échec, 0 skip |

### 3.3 M169 — run 53179519152

| Contrôle | Résultat observé | Lecture |
|---|---:|---|
| Runtime L1 | **169/169** | Succès |
| Backend L1 | **239/239** | Succès |
| Build Vite | **84 modules** | Succès |
| Chromium L2 complet | **94/97**, 3 échecs, 0 skip | Échec P9-R2 analysé en section 4 |
| L3 réelle M160/M163/M164/M165/M165.1/M165.1.1/M168 | **41/41**, 0 skip | Succès |
| M166 intégré | **6/6**, 0 skip | Succès |
| M168 intégré | **0/8**, 0 skip | Échec ; 7 sous-tests et leur parent sont en échec |
| M169 intégré | **6/6**, 0 skip | Succès des assertions, mais diagnostic D non concluant pour le shell hors ligne |

Dans M168, les erreurs sont des attentes sur `iframe.game-frame` / `getByText('Mes révisions')` et des `Cannot read properties of null (reading 'getByText')`. Les erreurs console 404/403/`ERR_FAILED` sont consignées dans le TAP, mais elles ne démontrent pas une panne d’environnement : le sélecteur legacy attendu est déjà incompatible avec l’accueil natif courant.

Dans M169, le scenario D produit dans HOME et dans le run M169 :

- `m169Diagnostic: reload-still-offline` ;
- `reloadError: page.reload: net::ERR_INTERNET_DISCONNECTED` ;
- `appScreensAvailableOffline: 0` ;
- `conclusion: shell non rechargeable hors ligne : limite consignée, copie locale préservée`.

Le code de `runtime-app/test/integrated/m169.e2e.test.js:540-578` confirme que D est un **diagnostic mesuré**, pas une assertion bloquante de réussite du rechargement. Le test vérifie ensuite la survie de la copie locale après rétablissement du réseau. Ainsi, **6/6 ne signifie pas que le shell complet est rechargeable hors ligne**.

## 4. Diagnostic P0 des trois échecs Chromium P9-R2

### 4.1 Fait de test commun

Les trois échecs sont dans `runtime-app/test/p9-r2-photo.e2e.test.js` :

1. `L2 toBlob null : le vrai parcours legacy n’appelle ni sample.json ni API` ;
2. `L2 échec createImageBitmap : aucun original ni appel de génération` ;
3. `L2 plusieurs photos avec une seule corrompue : aucun envoi partiel`.

Leur point commun est `openLegacyFlow()` : après `[data-screen=child-space]`, le test attend immédiatement `iframe.game-frame` puis `input[type=file]` aux lignes 218-220. Les trois scénarios n’appellent `submitPhotos()` qu’ensuite, aux lignes 254-277. Ils échouent donc **avant** la sélection des fichiers, avant `toBlob`, avant `createImageBitmap` et avant toute assertion sur une image corrompue ou un envoi partiel.

### 4.2 DOM réel reproduit dans Chromium

Une reproduction locale sur le build du SHA, avec les mêmes routes synthétiques que le test, a mesuré après l’ouverture de l’espace enfant :

- `childSpace: true` ;
- `gameFrameCount: 0` ;
- `gameHost: <div class="game-host" data-game-host hidden></div>` ;
- aucune frame legacy dans `page.frames()` ;
- carte native : `Création par photo — En attente de revue et de l’intégration de P9-R6-D-B` ;
- compteurs instrumentés : `toBlob: 0`, `createImageBitmap: 0` ;
- aucune `pageError`.

Une iframe de contrôle créée avec l’URL réelle `/legacy/index.html?profileId=...&native=1` a ensuite produit :

- texte : `Lecteur prêt. Choisis un quiz dans l’accueil natif.` ;
- `fileInputs: 0` ;
- aucun bouton `Lancer la création` dans ce document.

Les captures CI desktop et mobile du run M169 montrent également la carte d’indisponibilité, sans iframe ni champ fichier visibles. Une trace Playwright avec snapshots et screencast a été enregistrée pendant la reproduction ; les sources n’étaient pas incluses. Les captures et la trace sont des artefacts temporaires de session, non commités. Leurs empreintes sont :

| Preuve locale inspectée | SHA-256 |
|---|---|
| Capture de l’espace enfant | `484b921628ce050d3eff8e54edeb649f890130bea29e81a7aa767398912cfeeb` |
| Capture avec iframe native de contrôle | `e0c28f9706622c54fe746a65154d772c022cc5c5610652236dd95fd7f9d656de` |
| Trace Playwright | `dd25c9fe90f6cdcf9276c210a278352763d5bd544996d1efa103830c8eff3016` |
| JSON de diagnostic assaini | `e96556bf735c32e477971139c6f55efe274b1af60d07b533b97dac13aee67c1a` |

Les erreurs réseau de la reproduction locale concernaient des ressources secondaires (`/css2` bloqué hors loopback et `/revision-keyring` sans service local). Elles ne sont pas la cause du timeout : le DOM attendu est absent indépendamment de ces ressources.

### 4.3 Cause démontrée dans le code et dans l’historique

- `runtime-app/public/legacy/index.html:1787-1798` définit `NATIVE_HOST` et, lorsque `native=1` dans une iframe, `home()` affiche `Lecteur prêt...` puis retourne **avant** la création du champ fichier.
- Le champ fichier n’est créé que dans la branche non native, à `runtime-app/public/legacy/index.html:1816-1817`.
- `runtime-app/src/main.js:1405-1419` crée l’iframe dans `ensureNativeIframe()` ; cette fonction est appelée par `postNativeCommand()` à la ligne 1431.
- `startNativeQuiz()` ne passe en vue `game` qu’à `runtime-app/src/main.js:1693`, puis envoie `START`/`RESUME` aux lignes 1705-1715. L’accueil enfant initial ne crée donc pas l’iframe attendue par le test.
- `runtime-app/src/main.js:1095` affiche explicitement que la création photo native est en attente de revue et d’intégration de P9-R6-D-B.

L’historique confirme qu’il s’agit d’une ancienne hypothèse DOM, pas d’une régression introduite par les migrations CI :

- `fe0cc425bb6d299abff6d530830971b83dd7c7c1` (`2026-12-29T10:30:43Z`) a introduit le test P9-R2 ;
- `60ae63fbfb18e5ed6579d04895a28271ca09f8d7` (`2026-12-29T21:56:49Z`), ancêtre de `HEAD`, a introduit l’accueil natif et le court-circuit `NATIVE_HOST` ;
- `fe0cc42` est bien un ancêtre de `60ae63f`, et `60ae63f` est un ancêtre du SHA analysé.

**Conclusion :** le champ fichier n’est pas temporairement invisible à cause d’un timing ; il n’existe pas dans le document native attendu. Le test attend en outre une iframe qui n’est pas créée sur l’accueil initial. Les trois échecs sont donc causés par une hypothèse de test obsolète par rapport au comportement produit actuel. Ils ne démontrent ni un échec réel de `toBlob`, ni un échec réel de `createImageBitmap`, ni une fuite d’envoi partiel.

### 4.4 Correction proposée, sans arbitrage unilatéral

Aucune correction n’a été appliquée dans M192.2.1. Si le contrat produit actuel est bien « création photo indisponible dans l’accueil natif », une correction de test fidèle devrait :

- exécuter les scénarios de rejet d’image sur le vrai document legacy autonome (sans `native=1`) ou sur la frontière réelle du sanitizer, en conservant les assertions `toBlob`, `createImageBitmap`, image corrompue et absence d’envoi partiel ;
- conserver séparément un contrôle natif explicite de non-génération, sans transformer les trois scénarios en simples checks du message d’indisponibilité ;
- faire valider ce choix de contrat et d’architecture de test par le responsable produit.

Si la création photo native est au contraire attendue, il faut d’abord restaurer le parcours produit concerné ; réintroduire artificiellement l’ancienne iframe pour satisfaire le test serait incorrect. Ce point reste donc **BLOQUÉ sur arbitrage produit**, tandis que les échecs restent visibles et non skippés.

## 5. Inventaire et intégrité des artefacts

| Artefact | Fichiers de charge utile | Texte assaini | Binaires copiés à revoir |
|---|---:|---:|---:|
| `home-native-v1-proof-53179519172-1` | 74 | 40 | 34 |
| `m169-offline-l1-l2-logs-53179519152-1` | 11 | 9 | 2 |
| `m169-offline-logs-53179519152-1` | 18 | 18 | 0 |
| `progression-backend-proof-53179519168-1` | 2 | 2 | 0 |
| `progression-runtime-proof-53179519168-1` | 4 | 4 | 0 |
| **Total** | **109** | **73** | **36** |

Cinq fichiers `proof-manifest.json` accompagnent ces 109 fichiers, soit **114 fichiers téléchargés**. Les contrôles ont établi :

- `headSha`, `runId`, `runAttempt=1`, `eventName=pull_request` et `ref=refs/pull/86/merge` cohérents pour chaque manifeste ;
- SHA de merge distinct du SHA de tête et identique dans les cinq manifestes ;
- **0 fichier manquant**, **0 divergence de taille**, **0 divergence SHA-256** sur les 109 charges utiles ;
- aucune extension inconnue lors de la seconde passe du sanitizer ;
- seconde passe sur les seuls fichiers de charge utile : contenus et manifestes identiques pour les cinq artefacts (idempotence confirmée).

Les 36 binaires sont marqués `binary-copied-review-required` par le sanitizer. Leurs chaînes ont été scannées, et quatre captures pertinentes ont été inspectées visuellement, mais les 36 images n’ont pas toutes fait l’objet d’une revue visuelle humaine. Il ne faut donc pas transformer le scan technique en garantie visuelle universelle.

## 6. Périmètre et résultats des scans de sécurité

Le scan final porte sur **127 fichiers originaux** : 114 artefacts téléchargés, 10 journaux de jobs (5 bruts + 5 assainis) et 3 métadonnées de runs. Il comprend **91 fichiers texte** et **36 fichiers binaires** inspectés via leurs chaînes extractibles. Les fichiers d’audit générés pendant l’analyse ne sont pas comptés dans ce périmètre.

Motifs recherchés dans les logs bruts, les logs assainis et les artefacts :

- clés Supabase `sb_secret_...` et `sb_publishable_...` ;
- JWT ;
- blocs de clés privées ;
- tokens GitHub, Google, Stripe, OpenAI et Slack ;
- URL contenant des identifiants ;
- en-têtes Bearer/Basic et cookies ;
- affectations de noms sensibles, avec revue des faux positifs.

Résultats :

- **0 correspondance** pour les motifs de clés/JWT/tokens/URL sensibles ci-dessus ;
- revue des affectations sensibles : **69 valeurs masquées**, **1 clé factice de test**, **3 faux positifs code/cache**, **33 valeurs numériques ou paramètres d’action non sensibles**, **0 valeur non classée** ;
- les noms `ANON_KEY`, `PUBLISHABLE_KEY`, `SECRET_KEY` et `SERVICE_ROLE_KEY` apparaissent uniquement avec des valeurs `<redacted>` dans les preuves examinées, ou comme noms de variables dans les métadonnées ;
- les cinq journaux bruts ont des différences avec leur version assainie, ce qui confirme que la passe de sanitization est bien appliquée ; aucune valeur secrète n’a été reproduite dans ce rapport.

Ce résultat est limité au périmètre listé. Il ne prouve pas l’absence globale de fuite dans les autres workflows, dans Cloudflare, dans les secrets externes ou dans le contenu visuel de chaque binaire.

## 7. Tests de non-régression et éléments non validés

Les résultats de la section 3 sont les tests de non-régression exécutés par GitHub sur le SHA exact. Ils confirment notamment les suites L3 réelles HOME et M169, M166, M174, M175, M177, child-path, M178 et M180 dans HOME, ainsi que M166 et M169 dans le run M169.

Ne sont **pas** validés par ces runs :

- les dix workflows du lot B dans leurs nouvelles versions migrées ;
- les lots C et D ;
- le rechargement complet du shell hors ligne ;
- un fournisseur IA externe réel (le fournisseur M168 est simulé en loopback) ;
- le build de production Cloudflare ;
- une validation visuelle exhaustive des 36 binaires ;
- les scénarios photo natifs réels, puisque le parcours attendu n’existe pas dans le DOM courant.

Aucun test n’a été supprimé, skippé ou affaibli pendant cette mission. Aucun timeout n’a été augmenté et aucune assertion n’a été désactivée.

## 8. Blocage HTTP 403 et permissions nécessaires

Le dispatch M160 tenté dans la mission précédente a été refusé avec :

```text
could not create workflow dispatch event: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/Valarkh/flamquiz/actions/workflows/471611695/dispatches)
```

La consultation read-only de `GET /repos/Valarkh/flamquiz/actions/permissions` a également répondu `403 Resource not accessible by integration`. En revanche, la lecture des métadonnées du dépôt et du workflow M160 est possible. L’API repo annonce des droits `push`/`maintain`/`admin` pour le contexte courant, mais cela ne démontre pas que le jeton d’intégration possède la permission Actions requise pour l’endpoint de dispatch.

Pour un dispatch manuel via l’API, il faut une identité autorisée avec la permission repository **Actions: write** (GitHub App/fine-grained token), ou un utilisateur autorisé à lancer les workflows dans l’interface GitHub Actions. Un simple droit de lecture du code ou un push Git ne suffit pas à garantir ce droit. L’événement concerné est **`workflow_dispatch`**, pas un nouveau `pull_request` et pas une modification de branche source.

Options légitimes, sans contournement :

1. un utilisateur autorisé ouvre **Actions → workflow → Run workflow**, choisit la branche `vibe/m192-2-ci-migration-47ef92`, puis enregistre le run et son attempt ;
2. une intégration disposant explicitement d’**Actions: write** exécute `gh workflow run <workflow> --ref vibe/m192-2-ci-migration-47ef92` ;
3. après revue séparée, un déclencheur `pull_request` peut être envisagé pour les workflows concernés, mais ce n’est pas une solution appliquée dans cette mission et ne doit pas servir à contourner le refus.

Aucun dispatch, changement de déclencheur ou contournement n’a été tenté après le refus. Il faut vérifier que le run manuel porte bien `headSha=db4d048f044898924be3cafa6a8fe424f12f1feb`, et non le SHA d’une autre branche.

## 9. Préparation exacte de la reprise du lot B

Les fichiers ci-dessous conservent leurs déclencheurs historiques `push` et `workflow_dispatch` ; ils n’ont pas de déclencheur `pull_request` dans cette branche. Les identifiants numériques sont ceux observés dans l’inventaire GitHub, mais le **nom de fichier et le SHA du run** restent les références à contrôler lors de l’exécution manuelle.

| Ordre | Workflow / identifiant observé | Jobs et artefact attendu |
|---:|---|---|
| 1 | `m159-l3-reconstruction.yml` — `471399473` | job `l3` ; `m159-l3-evidence-<run>-<attempt>` ; TAP backend/M153, deux TAP L2, TAP L3, logs Supabase et manifeste |
| 2 | `m160-pin-l3.yml` — `471611695` | job `l3` ; `m160_pin-l3-proof-<run>-<attempt>` ; TAP M160 et manifeste |
| 3 | `m163-packaging-l3.yml` — `471651117` | job `l3` ; `m163_packaging-l3-proof-<run>-<attempt>` ; TAP M160+M163 et manifeste |
| 4 | `m164-session-l3.yml` — `471683571` | job `l3` ; `m164_session-l3-proof-<run>-<attempt>` ; TAP M160+M163+M164 et manifeste |
| 5 | `m165-progression-l3.yml` — `471700970` | job `l3` ; `m165_progression-l3-proof-<run>-<attempt>` ; TAP M160+M163+M164+M165 et manifeste |
| 6 | `m165-1-fidelity-l3.yml` — `471726867` | job `l3` ; `m165_1_fidelity-l3-proof-<run>-<attempt>` ; TAP M160→M165.1 et manifeste |
| 7 | `m165-1-1-family-revision-l3.yml` — `471749637` | job `l3` ; `m165_1_1_family_revision-l3-proof-<run>-<attempt>` ; TAP M160→M165.1.1 et manifeste |
| 8 | `m166-e2e-integrated.yml` — `471769245` | job `e2e-integrated` ; `m166-e2e-integrated-proof-<run>-<attempt>` ; TAP M166 et manifeste |
| 9 | `m167-visual.yml` — `472091871` | jobs `l1-l2` et `l3-e2e` ; deux artefacts `m167-l1-l2-proof-<run>-<attempt>` et `m167-l3-e2e-proof-<run>-<attempt>` ; TAP L1/L2/L3/M166 et manifestes |
| 10 | `m168-ai-reliability.yml` — `472122053` | jobs `l1-l2` et `l3-e2e` ; deux artefacts `m168-l1-l2-proof-<run>-<attempt>` et `m168-l3-e2e-proof-<run>-<attempt>` ; TAP L1/L2/L3/M166/M168 et manifestes |

Pour chaque run manuel, les preuves attendues sont : statut et conclusion définitifs, `headSha`, `runId`, `runAttempt`, SHA de merge distinct, journaux complets, artefacts même en cas d’échec, TAP et skips explicites, manifeste SHA-256, tailles et hashes revérifiés, puis scan des logs et artefacts. Les résultats doivent être rattachés au SHA exact avant de passer au lot suivant. Une exécution verte sans artefact ou avec un scénario ignoré ne suffira pas.

## 10. Commandes et méthodes de vérification

Commandes principales réellement utilisées (les fichiers `/tmp` sont des artefacts de session, pas des livrables du dépôt) :

```bash
gh run view 53179519152 --repo Valarkh/flamquiz --json databaseId,headSha,status,conclusion,url,attempt,event,jobs
gh run view 53179519168 --repo Valarkh/flamquiz --json databaseId,headSha,status,conclusion,url,attempt,event,jobs
gh run view 53179519172 --repo Valarkh/flamquiz --json databaseId,headSha,status,conclusion,url,attempt,event,jobs

gh run download 53179519152 --repo Valarkh/flamquiz --dir /tmp/m192-2-1-lot-a-db4d048/m169
gh run download 53179519168 --repo Valarkh/flamquiz --dir /tmp/m192-2-1-lot-a-db4d048/progression
gh run download 53179519172 --repo Valarkh/flamquiz --dir /tmp/m192-2-1-lot-a-db4d048/home

gh api --allow-escape-sequences repos/Valarkh/flamquiz/actions/jobs/164679794210/logs > <raw-file>
node backend/scripts/ci-log-sanitizer.mjs <raw-file> <safe-file>

node /tmp/m192-2-1-audit-proofs.mjs
node /tmp/m192-2-1-security-scan.mjs
node /tmp/m192-2-1-sensitive-review.mjs
node /tmp/m192-2-1-idempotence-payloads.mjs

cd runtime-app
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
node /tmp/m192-2-1-p9r2-diagnostic.mjs
```

Le preview de diagnostic était limité à `127.0.0.1` et a été arrêté après la capture. Aucun service public, tunnel ou déploiement n’a été créé.

## 11. Risques résiduels et recommandation

- **Fonctionnel :** M169 reste rouge ; M168 et les trois scénarios P9-R2 attendent une ancienne architecture DOM. Le shell hors ligne complet reste non démontré.
- **Preuves :** les artefacts des trois runs sont intègres et liés au bon SHA, mais les binaires nécessitent une revue visuelle complémentaire si leur contenu doit être certifié.
- **Lot B :** code poussé, validation CI non exécutée à cause du HTTP 403 ; ne pas le déclarer validé.
- **Hors périmètre :** Cloudflare, fournisseur IA externe réel, lots C/D et arbitrage du contrat photo natif restent ouverts.
- **Recommandation :** faire exécuter manuellement les dix workflows du tableau par une identité Actions autorisée, analyser chaque run et ses artefacts avant toute reprise des lots C/D, et faire arbitrer séparément la correction des tests P9-R2/M168.

**Verdict final du lot A : PARTIELLEMENT VALIDÉ.**

**Verdict de préparation M192.2.1 : rapport et diagnostic terminés ; reprise du lot B BLOQUÉE en attendant une exécution manuelle autorisée.**
