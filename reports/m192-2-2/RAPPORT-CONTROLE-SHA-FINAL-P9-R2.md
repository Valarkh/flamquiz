# M192.2.2 — Vérification CI du SHA final et stratégie de validation P9-R2

## 1. Identification, branche et SHA

- Dépôt : `Valarkh/flamquiz`.
- Branche conservée : `vibe/m192-2-ci-migration-47ef92`.
- PR conservée, ouverte en draft et non fusionnée : [PR #86](https://github.com/Valarkh/flamquiz/pull/86).
- Base : `integration/progression-hardening-m171-20261229` à `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- SHA de tête analysé dans cette mission : `bf562575561f0fe2338bf8cb749845685c9e0598`.
- SHA de merge analysé : `f79b16b27d064b5d9dcdfce424df5bc1445f4254`.
- SHA final du code testé : `bf562575561f0fe2338bf8cb749845685c9e0598`.
- Le présent fichier est un commit de documentation ultérieur. Son SHA ne peut pas être inscrit dans son propre contenu sans auto-référence ; le SHA réel du commit de livraison est donc publié dans le corps de la PR #86 et dans le compte rendu de livraison, séparément du SHA de code ci-dessus.
- Fichier ajouté dans cette livraison : `reports/m192-2-2/RAPPORT-CONTROLE-SHA-FINAL-P9-R2.md`. Aucun autre fichier n'est modifié par ce commit.

Historique conservé :

| Commit | Objet |
|---|---|
| `e09cda2e3446beb503cc5054edd955e12fbcc1ed` | migration du lot A |
| `db4d048f044898924be3cafa6a8fe424f12f1feb` | migration du lot B et premier rapport de clôture analysé |
| `bf562575561f0fe2338bf8cb749845685c9e0598` | rapport M192.2.1, tête testée par les trois nouveaux runs |

Le commit M187 `47e6564fb827dc1a058824a86215f62289ac7bc6` n'est pas un ancêtre de cette branche. Les constats photo ci-dessous décrivent donc le code réellement présent sur le SHA M192.2.2, sans importer ni présumer le parcours livré sur une autre branche.

Aucune modification applicative, aucun changement de test P9-R2, aucun merge et aucun déploiement n'ont été effectués dans M192.2.2. `main`, `preserved/`, les branches sources et les PR #83/#84/#85 n'ont pas été modifiés.

## 2. État définitif des trois nouveaux runs

Les trois runs sont terminés (`completed`), en tentative `1`, déclenchés par `pull_request`, et leur `headSha` est exactement `bf562575561f0fe2338bf8cb749845685c9e0598`.

| Workflow | Run et conclusion | Jobs observés |
|---|---|---|
| Progression / Runtime | [53181407862](https://github.com/Valarkh/flamquiz/actions/runs/53181407862) — **SUCCESS** | `runtime-config` (`164685760290`) **SUCCESS** ; `backend-boundaries` (`164685760615`) **SUCCESS** |
| HOME-NATIVE-V1 | [53181407836](https://github.com/Valarkh/flamquiz/actions/runs/53181407836) — **SUCCESS** | `validate` (`164685761733`) **SUCCESS** |
| M169 résilience hors ligne | [53181407849](https://github.com/Valarkh/flamquiz/actions/runs/53181407849) — **FAILURE** | `l1-l2` (`164685760691`) **FAILURE** ; `l3-e2e` (`164685761033`) **FAILURE** |

Les runs HOME et M169 ont été suivis jusqu'à leur fin avec `gh run watch`. Le code de sortie de `watch` était `0` pour HOME et `1` pour M169, conformément aux conclusions GitHub. Les steps de nettoyage et d'upload des deux jobs M169 ont réussi malgré les échecs de tests : les artefacts d'échec sont donc disponibles.

Le check externe `Workers Builds: flamquiz` n'est pas l'un de ces trois runs. Il reste hors périmètre de M192.2.2 et ne constitue pas une validation Cloudflare.

## 3. Vérification des SHA de tête, de merge et des tentatives

Les cinq manifestes des nouveaux artefacts portent tous :

- `headSha = bf562575561f0fe2338bf8cb749845685c9e0598` ;
- `mergeSha = f79b16b27d064b5d9dcdfce424df5bc1445f4254` ;
- le bon `runId` (`53181407836`, `53181407849` ou `53181407862`) ;
- `runAttempt = "1"` ;
- `eventName = "pull_request"` ;
- `ref = "refs/pull/86/merge"`.

La confirmation ne repose pas uniquement sur les manifestes. Les lectures API suivantes ont été exécutées :

```bash
gh api repos/Valarkh/flamquiz/pulls/86 \
  --jq '{headSha:.head.sha,baseSha:.base.sha,mergeCommitSha:.merge_commit_sha,state:.state,draft:.draft}'
gh api repos/Valarkh/flamquiz/commits/f79b16b27d064b5d9dcdfce424df5bc1445f4254 \
  --jq '{sha:.sha,parents:[.parents[].sha],message:.commit.message}'
```

Résultats :

- PR #86 : `state=open`, `draft=true`, tête `bf56257…`, base `6b1be45…`, `merge_commit_sha=f79b16b…` ;
- le commit `f79b16b…` existe et a exactement pour parents `6b1be45a22837bd2140772a947c9cbb13e3f2873` et `bf562575561f0fe2338bf8cb749845685c9e0598` ;
- son message est `Merge bf562575561f0fe2338bf8cb749845685c9e0598 into 6b1be45a22837bd2140772a947c9cbb13e3f2873`.

Le SHA de merge est donc distinct du SHA de tête et rattaché aux deux parents attendus. Les journaux de checkout HOME montrent également le fetch de `f79b16b…` dans `refs/pull/86/merge`.

## 4. Résultats détaillés des jobs et suites sur `bf56257`

### 4.1 HOME-NATIVE-V1 — run 53181407836

| Contrôle | Résultat exact | Statut |
|---|---:|---|
| Backend L1 | 239/239, 0 échec, 0 skip | PASS |
| Runtime L1 | 187/187, 0 échec, 0 skip | PASS |
| Application unitaire | 64/64, 0 échec, 0 skip | PASS |
| Chromium L2 applicable à HOME | 88/88, 0 échec, 0 skip | PASS |
| Build Vite L2 | 84 modules, step réussi | PASS |
| Build Vite intégré | 84 modules, step réussi | PASS |
| L3 réelle | 137 tests : 136 pass, 0 fail, 1 skipped | PASS avec skip explicite |
| child-path intégré | 5/5 | PASS |
| M166 intégré | 6/6 | PASS |
| M169 intégré | 6/6, avec diagnostic D non concluant décrit plus bas | PASS des assertions, limite ouverte |
| M174 intégré | 7/7 | PASS |
| M175 intégré | 6/6 | PASS |
| M177 intégré | 9/9 | PASS |
| M178 intégré | 6/6 | PASS |
| M180 intégré | 11/11 | PASS |

Le skip L3 est exactement :

```text
M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP requires B1_AUTOCONFIRM=1 and disabled email confirmations
```

Ce scénario d'autoconfirmation n'a donc pas été exécuté dans ce run. Il n'est ni compté comme une réussite ni masqué. Les autres suites TAP listées ci-dessus ont `skipped 0`.

Les captures desktop et mobile du nouvel artefact HOME ont été inspectées visuellement : elles montrent l'accueil natif d'Alice et la carte `Création par photo` indiquant une capacité en attente, sans champ fichier ni parcours d'upload visible.

### 4.2 Progression / Runtime — run 53181407862

| Contrôle | Résultat exact | Statut |
|---|---:|---|
| Backend boundaries | 55/55, 0 échec, 0 skip | PASS |
| Runtime config generator | 15/15, 0 échec, 0 skip | PASS |
| Runtime L1 | 169/169, 0 échec, 0 skip | PASS |

### 4.3 M169 — run 53181407849

| Contrôle | Résultat exact | Statut / lecture |
|---|---:|---|
| Runtime L1 | 169/169, 0 échec, 0 skip | PASS |
| Backend L1 | 239/239, 0 échec, 0 skip | PASS |
| Build Vite du job L1/L2 | 84 modules | PASS |
| Build Vite du job L3/E2E | 84 modules | PASS |
| Chromium L2 complet | 97 tests : 94 pass, 3 fail, 0 skip | **FAIL** — trois scénarios P9-R2 |
| L3 réelle | 41/41, 0 échec, 0 skip | PASS |
| M166 intégré | 6/6, 0 skip | PASS |
| M168 intégré | 8 tests : 0 pass, 8 fail, 0 skip | **FAIL** — 7 sous-tests et leur parent |
| M169 intégré | 6/6, 0 skip | PASS des assertions, mais diagnostic D ouvert |

Les trois échecs Chromium sont exactement :

```text
not ok 84 - L2 toBlob null : le vrai parcours legacy n’appelle ni sample.json ni API
not ok 85 - L2 échec createImageBitmap : aucun original ni appel de génération
not ok 86 - L2 plusieurs photos avec une seule corrompue : aucun envoi partiel
```

Chacun expire sur :

```text
waiting for locator('iframe.game-frame').contentFrame().locator('input[type=file]') to be visible
```

Dans M168, les sous-tests 1, 2 et 6 attendent `iframe.game-frame` puis `getByText('Mes révisions')` ; les sous-tests 3, 4, 5 et 7 produisent `Cannot read properties of null (reading 'getByText')`. Le parent indique `7 subtests failed`. Les erreurs console 404/403/`ERR_FAILED` sont consignées dans le TAP, mais ne sont pas présentées comme la cause démontrée : le sélecteur attendu est déjà absent dans l'accueil natif.

Le diagnostic M169 D est présent dans les nouveaux TAP HOME et M169 :

```text
m169Diagnostic: reload-still-offline
reloadError: page.reload: net::ERR_INTERNET_DISCONNECTED
appScreensAvailableOffline: 0
conclusion: shell non rechargeable hors ligne : limite consignée, copie locale préservée
```

`runtime-app/test/integrated/m169.e2e.test.js:540-578` fait de D un diagnostic mesuré, pas une assertion bloquante de réussite du rechargement. En conséquence, **M169 6/6 ne démontre pas le rechargement complet du shell hors ligne**.

Les captures desktop et mobile du nouvel artefact M169 L1/L2 ont également été inspectées : la carte de création photo y est visible comme indisponible, sans iframe ni champ fichier. Ces quatre captures nouvelles sont un échantillon visuel, pas une revue exhaustive des 36 binaires.

## 5. Inventaire des artefacts téléchargés

Les téléchargements `gh run download` des trois runs ont réussi. Cinq artefacts ont été récupérés :

| Artefact | Run | Charges utiles | Manifeste |
|---|---|---:|---|
| [home-native-v1-proof-53181407836-1](https://github.com/Valarkh/flamquiz/actions/runs/53181407836/artifacts/18419255308) | 53181407836 | 74 | présent |
| [m169-offline-l1-l2-logs-53181407849-1](https://github.com/Valarkh/flamquiz/actions/runs/53181407849/artifacts/18416969462) | 53181407849 | 11 | présent |
| [m169-offline-logs-53181407849-1](https://github.com/Valarkh/flamquiz/actions/runs/53181407849/artifacts/18418940531) | 53181407849 | 18 | présent |
| [progression-backend-proof-53181407862-1](https://github.com/Valarkh/flamquiz/actions/runs/53181407862/artifacts/18418472675) | 53181407862 | 2 | présent |
| [progression-runtime-proof-53181407862-1](https://github.com/Valarkh/flamquiz/actions/runs/53181407862/artifacts/18417698600) | 53181407862 | 4 | présent |
| **Total** | | **109** | **5** |

Soit **114 fichiers téléchargés** en comptant les cinq `proof-manifest.json`. Les artefacts contiennent les TAP, JSON de résultats, logs assainis, builds, captures et journaux de stack attendus. Les artefacts M169 sont bien produits même lorsque les jobs sont en échec.

Les fichiers temporaires de session et les scripts d'audit ne sont pas des livrables du dépôt et ne sont pas commités.

## 6. Vérification des manifestes, tailles, SHA-256 et idempotence

Commandes d'audit exécutées :

```bash
node /tmp/m192-2-2-audit-proofs.mjs
node /tmp/m192-2-2-idempotence-payloads.mjs
```

Résultats :

- `errors: []` ;
- pour chacun des cinq manifestes : `hashErrors: 0`, `sizeErrors: 0`, `missing: 0` ;
- les 109 charges utiles correspondent aux tailles et empreintes SHA-256 déclarées ;
- les identifiants de run, de tentative, de tête et de merge sont cohérents, comme détaillé en section 3 ;
- seconde passe du sanitizer sur les **charges utiles seules** :
  - HOME : 74/74 fichiers identiques ;
  - M169 L1/L2 : 11/11 ;
  - M169 L3/E2E : 18/18 ;
  - Progression backend : 2/2 ;
  - Progression runtime : 4/4 ;
  - `differences: []`, `error: null`, `manifestEqual: true` pour les cinq artefacts.

La méthode payload-only est importante : inclure le manifeste dans le répertoire d'entrée ajouterait une entrée artificielle et fausserait la comparaison. Aucun fichier manquant ou divergence de hash n'a été trouvé dans le périmètre téléchargé.

## 7. Scans de sécurité et limites

Commandes exécutées :

```bash
node /tmp/m192-2-2-security-scan.mjs
node /tmp/m192-2-2-sensitive-review.mjs
```

Le périmètre final nettoyé comprend **127 fichiers originaux** :

- 114 fichiers d'artefacts téléchargés ;
- 10 journaux de jobs (5 bruts conservés localement en `0600` et 5 versions assainies) ;
- 3 métadonnées de runs.

Il comprend **91 fichiers texte** et **36 fichiers binaires**. Les fichiers d'audit et inventaires générés pendant l'analyse sont exclus. Un premier passage comptait à tort un inventaire généré et affichait 128 fichiers ; ce fichier a été exclu et seul le résultat final à 127 fichiers est retenu.

Motifs recherchés dans les logs bruts, logs assainis, artefacts texte et chaînes extractibles des binaires :

- clés Supabase secrètes et publishable ;
- JWT et blocs de clés privées ;
- tokens GitHub, Google, Stripe, OpenAI et Slack ;
- URL contenant des identifiants ;
- en-têtes Bearer/Basic et cookies ;
- affectations de noms sensibles, avec revue des faux positifs.

Résultats :

- **0 correspondance** pour les motifs de clés/JWT/tokens/URL sensibles listés ;
- revue des affectations sensibles : **69 valeurs masquées**, **1 clé factice de test**, **3 faux positifs code/cache**, **33 valeurs numériques ou paramètres d'action non sensibles**, **0 valeur non classée** ;
- les cinq journaux bruts diffèrent de leur version assainie (23 lignes changées au total), ce qui confirme que la passe de sanitization est appliquée ;
- aucune valeur sensible n'est reproduite dans ce rapport.

Limites explicites :

- les 36 binaires ont été inspectés via leurs chaînes extractibles ; seules quatre captures nouvelles pertinentes ont aussi été revues visuellement ;
- ce scan ne couvre pas les autres workflows, les runs du lot B non exécutés, Cloudflare, les secrets externes ou le contenu visuel de chaque image ;
- il ne permet donc pas de conclure à une absence globale de fuite, seulement à l'absence de motif détecté dans le périmètre exactement listé.

## 8. Comparaison avec les runs sur `db4d048` et verdict actualisé du lot A

Ancienne référence : `db4d048f044898924be3cafa6a8fe424f12f1feb`, merge `c21c0f496bbaeec25ec5d836ed4c96fbd4f65848`, runs M169 `53179519152`, Progression `53179519168`, HOME `53179519172`.

Nouvelle référence : `bf562575561f0fe2338bf8cb749845685c9e0598`, merge `f79b16b27d064b5d9dcdfce424df5bc1445f4254`, runs M169 `53181407849`, Progression `53181407862`, HOME `53181407836`.

| Contrôle | Ancien SHA `db4d048` | Nouveau SHA `bf56257` | Différence / anomalie nouvelle | Statut final |
|---|---|---|---|---|
| HOME global | SUCCESS (`53179519172`) | SUCCESS (`53181407836`) | aucune | PASS |
| Progression global | SUCCESS (`53179519168`) | SUCCESS (`53181407862`) | aucune | PASS |
| M169 global | FAILURE (`53179519152`) | FAILURE (`53181407849`) | aucune ; échec fonctionnel conservé | **FAIL** |
| HOME Backend / Runtime / App | 239/239 ; 187/187 ; 64/64 | 239/239 ; 187/187 ; 64/64 | aucune | PASS |
| HOME Chromium applicable | 88/88 | 88/88 | aucune | PASS |
| HOME L3 | 136 pass + 1 skip sur 137 | 136 pass + 1 skip sur 137 | même skip B1 documenté | PASS avec skip |
| HOME intégrés | child-path 5/5 ; M166 6/6 ; M169 6/6 ; M174 7/7 ; M175 6/6 ; M177 9/9 ; M178 6/6 ; M180 11/11 | identiques | aucune | PASS, avec limite M169 D |
| Progression | boundaries 55/55 ; config 15/15 ; Runtime 169/169 | identiques | aucune | PASS |
| M169 Runtime / Backend | 169/169 ; 239/239 | 169/169 ; 239/239 | aucune | PASS |
| M169 builds | 84 modules | 84 modules dans les deux jobs | aucune | PASS |
| M169 Chromium | 94/97, 3 échecs P9-R2 | 94/97, mêmes 3 échecs | aucune nouvelle anomalie | **FAIL** |
| M169 L3 | 41/41 | 41/41 | aucune | PASS |
| M166 dans M169 | 6/6 | 6/6 | aucune | PASS |
| M168 dans M169 | 0/8 | 0/8 | aucune ; 7 sous-tests + parent | **FAIL** |
| M169 intégré | 6/6 + `reload-still-offline` | 6/6 + même diagnostic | aucune | PASS des assertions, exigence offline ouverte |

Aucune nouvelle anomalie n'apparaît dans les TAP et journaux examinés. Cette comparaison ne transforme pas les échecs existants en succès.

**Verdict actualisé du lot A : PARTIELLEMENT VALIDÉ.** La migration CI, la production des preuves et leur rattachement au SHA sont démontrés pour les trois workflows. Le lot A n'est pas fonctionnellement VALIDÉ : M169 reste rouge, M168 reste à 0/8, trois scénarios P9-R2 restent en échec et le rechargement complet hors ligne n'est pas démontré.

**Lot B : NON VALIDÉ / BLOQUÉ pour l'exécution CI**, bien que son code soit commité et poussé. **Lots C et D : NON COMMENCÉS**, conformément à la mission.

## 9. Contrat technique actuel du parcours photo sur ce SHA

Le tableau distingue le code présent de ce qui est réellement démontré par les tests du SHA. Il ne décrit pas le parcours M187 d'une autre branche.

| Point | Contrat observé dans le code | État de preuve sur `bf56257` |
|---|---|---|
| **A. Accueil natif avant démarrage d'un quiz** | `runtime-app/src/main.js:1095` affiche `Création par photo — En attente de revue et de l’intégration de P9-R6-D-B` et précise qu'aucune création, appel IA ou quota opérationnel n'est simulé. Le shell contient `[data-screen=child-space]` et `[data-game-host]` (`main.js:1976-1993`). L'iframe n'est créée que par `ensureNativeIframe()` (`main.js:1405-1419`), appelé via `postNativeCommand()` (`main.js:1422-1434`). | **Implémenté comme indisponibilité native.** Les captures et le diagnostic DOM confirment zéro iframe et zéro champ fichier sur l'accueil initial. Aucun parcours photo natif opérationnel n'est démontré ici. |
| **B. Legacy après démarrage d'un quiz** | `startNativeQuiz()` passe en vue `game` (`main.js:1693`) puis envoie `START` ou `RESUME` (`main.js:1705-1715`), ce qui crée l'iframe `/legacy/index.html?profileId=...&native=1`. Dans ce mode, `NATIVE_HOST` est vrai et `home()` affiche `Lecteur prêt. Choisis un quiz dans l’accueil natif.` avant de retourner (`runtime-app/public/legacy/index.html:1787-1799`). | **Lecteur/initialisation présent, création photo absente dans ce document natif.** Le champ fichier n'est pas créé dans cette branche. |
| **C. Sélection et prévisualisation lorsque le legacy non natif est utilisé** | Hors `NATIVE_HOST`, `home()` crée `input.type='file'`, `input.accept='image/*'`, `input.multiple=true` (`legacy/index.html:1816-1817`), les aperçus et boutons `✕ Retirer` (`:1825-1834`), et le bouton `Lancer la création` (`:1822`). La sélection est limitée à 3 photos ; les excédents sont ignorés avec un avertissement (`:1837-1841`). `create()` refuse une opération concurrente et vérifie `navigator.onLine` (`:1992-2000`). | **Code legacy non natif présent.** Ce n'est pas un champ à ajouter à l'accueil natif. Le parcours complet n'est pas validé par les trois tests P9-R2 actuels, qui attendent le mauvais document. |
| **D. Validation des formats, dimensions et données image** | `runtime-app/public/legacy/image-sanitizer.js:1-77` utilise `createImageBitmap`, redimensionne au maximum à **1600 px** sur le plus grand côté, dessine sur canvas et appelle `toBlob(..., 'image/jpeg', 0.85)`. Il refuse bitmap invalide, contexte absent, `toBlob` nul, blob vide ou non JPEG et signature JPEG invalide ; toute erreur devient `image_rejected`. Côté serveur, `backend/src/ai.js:10-17,84-108` impose 1 à 3 data URLs JPEG/PNG/WebP, base64 canonique, **4 Mio maximum par image**, magic bytes cohérents et, lorsque les dimensions sont lisibles, **12 000 px maximum par côté** et **40 000 000 pixels maximum**. | **Validations unitaires/L3 présentes dans les suites vertes ; pas de validation E2E photo native réelle sur ce SHA.** Les limites client et serveur sont distinctes et ne doivent pas être confondues. |
| **E. Images corrompues et erreurs de traitement** | Les échecs de `createImageBitmap`, de décodage, de `drawImage`, de `toBlob`, de type/taille/signature et de fermeture du bitmap sont normalisés en `image_rejected` (`image-sanitizer.js:26-77`). `shrink()` conserve ce code (`legacy/index.html:1858-1864`) et `erreurQuiz()` affiche un message enfant sans détails techniques (`:1955-1976`). | **Comportement codé, mais les trois scénarios P9-R2 échouent avant d'atteindre ces opérations.** Leurs échecs ne prouvent donc ni un défaut `toBlob`, ni un défaut `createImageBitmap`. |
| **F. Plusieurs photos et absence d'envoi partiel** | `create()` attend `Promise.all(files.map(shrink))` avant le seul appel `sample.json(..., { images, ... })` (`legacy/index.html:1999-2002`). Si une image est rejetée, l'appel n'est pas lancé ; les autres traitements locaux peuvent avoir commencé, mais aucune requête partielle n'est émise à cette frontière. Le serveur refuse également tout tableau hors 1–3 images (`backend/src/ai.js:106-108`). | **Atomicité de la frontière d'appel visible dans le code.** Le scénario multi-photos E2E reste rouge pour cause de sélecteur, pas pour une fuite d'envoi démontrée. |
| **G. Erreurs, reprise, quota et idempotence** | Le backend valide les images et la configuration avant l'écriture du registre (`backend/src/ai-generations.js:715-728`). `beginGeneration()` scopes famille/profil, vérifie la même `generationId` et le même hash, réserve le quota et reprend explicitement un `failed_retryable` (`:303-340`). `completeGeneration()` publie le quiz, persiste le document, marque `completed` et débite le quota dans une transaction (`:374-477`). `failGeneration()` distingue `failed_retryable`, `failed_final` et `outcome_unknown`, et libère la réservation sauf dans le cas incertain (`:510-535`). Une même intention completed est restituée avec `duplicate:true` sans nouvel appel fournisseur (`:733-737`). | **Contrats backend couverts par des tests unitaires/L3 avec fournisseur simulé.** M168 E2E est 0/8 sur ce SHA et son fournisseur est un serveur loopback simulé ; aucune validation d'un fournisseur externe réel n'est acquise. |

Point de contrat à arbitrer, sans le résoudre unilatéralement : sur cette branche, `backend/src/ai.js:159-212` et le prompt (`:314`) acceptent **1 à 8 questions** pour le parcours adaptatif M171, et le sous-test M168 7 utilise explicitement 2 questions (`runtime-app/test/integrated/m168.e2e.test.js:441-475`). Le fixture M168 principal produit 8 questions et vérifie 8 (`:65-88,327-340`). En revanche, l'ancien fallback legacy `questionsValides(q, true)` exige exactement 8 (`runtime-app/public/legacy/index.html:1917-1923`). Il faut donc distinguer le contrat adaptatif serveur, le fixture de test et l'ancien fallback ; une affirmation globale « exactement 8 partout » serait incorrecte sur ce SHA.

## 10. Proposition de stratégie de tests P9-R2 — non approuvée, aucun changement appliqué

La proposition ci-dessous conserve les scénarios fonctionnels et utilise uniquement des sélecteurs trouvés dans le code réel. Elle doit faire l'objet d'un arbitrage produit avant toute modification de test.

| Couche de test | Entrée et sélecteurs réels proposés | Assertions à conserver / preuves attendues |
|---|---|---|
| **1. Architecture de l'accueil natif** | Ouvrir `[data-screen=child-space]` ; observer `[data-photo-creation-pending]`, `[data-game-host]`, `iframe.game-frame` et les frames `/legacy/index.html`. | Accueil initial sans iframe ni `input[type=file]` ; carte d'indisponibilité visible ; aucun POST de génération et aucune clé `flamquiz.ai-pending.*`. Ce test d'architecture ne remplace pas les tests fonctionnels photo. |
| **2. Démarrage et initialisation du legacy** | Depuis un quiz réel, utiliser le bouton `[data-native-quiz]` existant (`main.js:737-743,1101-1105`), puis observer `iframe.game-frame` créé par `ensureNativeIframe()` et les commandes `START`/`RESUME`. | URL `/legacy/index.html?...&native=1`, initialisation et comportement réel du lecteur. Ne pas attendre `Mes révisions` ou un champ fichier si le document natif affiche `Lecteur prêt...`. Conserver les contrôles de session et d'isolation existants. |
| **3. Champ fichier dans son contexte fonctionnel** | Pour tester l'ancien parcours legacy encore présent, ouvrir le vrai document legacy **sans `native=1`**, dans son harnais d'authentification/stockage réel ou contrôlé existant. Utiliser `input[type=file]`, `.ph-liste`, `.ph-x`, `.ph-alerte` et `Lancer la création`. | Sélection, aperçu, retrait, maximum 3 et message d'avertissement. Ne pas réintroduire artificiellement une iframe ou un input dans l'accueil natif. |
| **4. `toBlob` null** | Dans le document legacy fonctionnel, injecter avant sélection le double contrôlé `HTMLCanvasElement.prototype.toBlob = function (callback) { callback(null); }`, puis utiliser `submitPhotos` avec un PNG valide. | Message `Une photo n’a pas pu être lue`, zéro appel `sample.json`, zéro POST `/ai/quiz`, zéro pending, aucune fuite du nom de fichier ou des détails `toBlob`/`createImageBitmap`. |
| **5. Échec `createImageBitmap`** | Même contexte, avec `window.createImageBitmap = async () => { throw new DOMException('rejected', 'EncodingError'); }`. | Mêmes assertions de refus fail-closed et d'absence de génération ; aucun original transmis. |
| **6. Plusieurs photos dont une corrompue** | Sélectionner ensemble `valide.png` et `corrompue.png` dans le vrai `input[type=file][multiple]`, puis cliquer `Lancer la création`. | Une seule intention utilisateur, aucun appel partiel, aucun quiz publié, aucun débit ; conserver les compteurs réseau et les preuves SQL attendues. |
| **7. Formats, dimensions et sanitizer** | Conserver `runtime-app/test/unit/image-sanitizer.test.js` et les tests backend/L3 de `parseImages`/`validateQuiz`, avec les vraies frontières `sanitizeImage` et `parseImages`. | Rejet des fichiers corrompus, formats non autorisés, base64 non canonique, magic bytes invalides, dépassements de taille/dimensions ; aucune affirmation qu'un double unitaire valide un fournisseur réel. |
| **8. Non-régression M168/M171 et quota** | Après arbitrage du point d'entrée produit, reprendre les helpers réels `openChildSpace`, `gameFrame`, `createQuizViaUi` de `runtime-app/test/integrated/m168.e2e.test.js:217-242,267-278`, sans inventer de nouveau sélecteur. | Photo valide, publication et quiz jouable ; exactement un appel pour le fixture à 8 questions ; récupération sans nouvel appel ; retry explicite sans double débit ; source inutilisable non débitée ; isolation famille/profil ; scénario M171 séparé à 2 questions ; offline/reconnexion et absence de doublon. |

Preuves attendues pour toute adaptation ultérieure : TAP nominatif avec tests/pass/fail/skips, traces Playwright et captures desktop/mobile, journal réseau assaini, compteurs d'appels fournisseur, états SQL `ai_generations`, `profile_ai_usage`, `profile_documents` et `quiz_versions`, puis manifeste SHA-256 rattaché au SHA exécuté. Les tests unitaires avec doubles contrôlés devront rester étiquetés comme tels ; seuls les E2E avec le fournisseur réel pourront prétendre à cette validation.

**Aucune de ces modifications n'a été appliquée dans M192.2.2.** Les trois tests et M168 restent visibles et non skippés.

## 11. Points nécessitant un arbitrage produit

1. **Point d'entrée photo :** la création doit-elle rester indisponible dans l'accueil natif de cette branche, ou un parcours natif doit-il d'abord être implémenté ? Si le second choix est retenu, il faut modifier le produit avant d'adapter les tests ; rétablir uniquement l'ancienne iframe pour satisfaire les tests serait incorrect.
2. **Cible des tests de rejet image :** le legacy autonome sans `native=1` est-il toujours un parcours supporté à couvrir, ou faut-il attendre le nouveau parcours natif ? La proposition de la section 10 conserve les deux couches séparément, sans supprimer les scénarios.
3. **Nombre de questions :** confirmer la coexistence voulue entre le contrat adaptatif 1–8/M171, le fixture M168 à 8 et l'ancien fallback legacy à exactement 8. Ne pas remplacer arbitrairement une attente par une autre.
4. **Lecteur historique en iframe :** son maintien ou sa refonte reste un arbitrage distinct et hors périmètre.
5. **Rappels non traités :** la distinction GET `/ai/quota` versus POST de génération (M175/M177/M178/child-path) et les scopes Service Worker `/` versus `/legacy/` (M180/M185) restent des arbitrages séparés. Aucun de ces contrats n'a été modifié ici.

## 12. État du blocage HTTP 403 et permissions GitHub Actions

Le dispatch M160 déjà tenté a été refusé avec l'erreur exacte :

```text
could not create workflow dispatch event: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/Valarkh/flamquiz/actions/workflows/471611695/dispatches)
```

La consultation read-only `GET /repos/Valarkh/flamquiz/actions/permissions` a également répondu `403 Resource not accessible by integration`. Aucun nouvel essai de dispatch, aucune sonde d'administration supplémentaire et aucun contournement n'ont été effectués dans M192.2.2.

Pour une exécution manuelle normale :

- une GitHub App ou un fine-grained token doit disposer de la permission repository **Actions: write** pour l'API de dispatch ;
- ou un utilisateur autorisé doit utiliser **Actions → workflow → Run workflow** dans l'interface GitHub ;
- l'événement requis est `workflow_dispatch` ;
- la branche à sélectionner est `vibe/m192-2-ci-migration-47ef92` ;
- une identité autorisée peut utiliser `gh workflow run <workflow> --ref vibe/m192-2-ci-migration-47ef92`.

Les droits Git `push`/`maintain`/`admin` éventuellement visibles sur le dépôt ne prouvent pas que le jeton d'intégration possède le droit Actions requis. Aucune permission d'organisation ou de compte n'a été modifiée.

## 13. Préparation exacte de l'exécution manuelle du lot B

Les dix workflows ci-dessous conservent `workflow_dispatch`. Les identifiants numériques sont ceux observés dans l'inventaire GitHub ; le nom de fichier et le `headSha` du run restent les références à contrôler.

**SHA de référence du code analysé : `bf562575561f0fe2338bf8cb749845685c9e0598`.** Le commit de ce rapport modifie la tête de branche sans modifier le code applicatif. Au moment du dispatch, l'opérateur doit enregistrer le SHA réellement sélectionné par GitHub et ne pas le présumer égal à `bf56257`. Pour une comparaison stricte avec ce rapport, il faut sélectionner explicitement `bf56257` si l'interface autorisée le permet ; sinon, enregistrer le nouveau SHA comme une nouvelle preuve distincte.

| Ordre | Workflow / ID observé | Job(s) | Artefacts et critères de validation |
|---:|---|---|---|
| 1 | `m159-l3-reconstruction.yml` — `471399473` | `l3` | `m159-l3-evidence-<run>-<attempt>` ; TAP backend/M153, deux TAP L2, TAP L3, logs Supabase et manifeste |
| 2 | `m160-pin-l3.yml` — `471611695` | `l3` | `m160_pin-l3-proof-<run>-<attempt>` ; TAP M160 et manifeste |
| 3 | `m163-packaging-l3.yml` — `471651117` | `l3` | `m163_packaging-l3-proof-<run>-<attempt>` ; TAP M160+M163 et manifeste |
| 4 | `m164-session-l3.yml` — `471683571` | `l3` | `m164_session-l3-proof-<run>-<attempt>` ; TAP M160+M163+M164 et manifeste |
| 5 | `m165-progression-l3.yml` — `471700970` | `l3` | `m165_progression-l3-proof-<run>-<attempt>` ; TAP M160+M163+M164+M165 et manifeste |
| 6 | `m165-1-fidelity-l3.yml` — `471726867` | `l3` | `m165_1_fidelity-l3-proof-<run>-<attempt>` ; TAP M160→M165.1 et manifeste |
| 7 | `m165-1-1-family-revision-l3.yml` — `471749637` | `l3` | `m165_1_1_family_revision-l3-proof-<run>-<attempt>` ; TAP M160→M165.1.1 et manifeste |
| 8 | `m166-e2e-integrated.yml` — `471769245` | `e2e-integrated` | `m166-e2e-integrated-proof-<run>-<attempt>` ; TAP M166 et manifeste |
| 9 | `m167-visual.yml` — `472091871` | `l1-l2`, `l3-e2e` | `m167-l1-l2-proof-<run>-<attempt>` et `m167-l3-e2e-proof-<run>-<attempt>` ; TAP L1/L2/L3/M166 et manifestes |
| 10 | `m168-ai-reliability.yml` — `472122053` | `l1-l2`, `l3-e2e` | `m168-l1-l2-proof-<run>-<attempt>` et `m168-l3-e2e-proof-<run>-<attempt>` ; TAP L1/L2/L3/M166/M168 et manifestes |

Pour chaque run, les critères communs sont : statut et conclusion définitifs, `headSha`, `runId`, `runAttempt`, SHA de merge lorsqu'il existe, logs complets, artefacts produits même en échec, TAP et skips explicites, manifeste, tailles et SHA-256 revérifiés, idempotence du sanitizer et scan de sécurité. Un run vert sans artefact ou avec un scénario ignoré ne suffira pas. Le lot B reste **NON VALIDÉ** tant que ces exécutions et leurs preuves ne sont pas disponibles et examinées. Ne pas commencer les lots C ou D avant cette revue.

## 14. Commandes réellement utilisées et validations locales

Commandes principales de lecture GitHub et de téléchargement :

```bash
gh run view 53181407862 --repo Valarkh/flamquiz \
  --json databaseId,headSha,status,conclusion,url,attempt,event,jobs
gh run view 53181407836 --repo Valarkh/flamquiz \
  --json databaseId,headSha,status,conclusion,url,attempt,event,jobs
gh run view 53181407849 --repo Valarkh/flamquiz \
  --json databaseId,headSha,status,conclusion,url,attempt,event,jobs

for id in 53181407836 53181407849 53181407862; do
  gh api "repos/Valarkh/flamquiz/actions/runs/$id/artifacts" \
    --jq '.artifacts[]|{id:.id,name:.name,expired:.expired}'
done

gh run watch 53181407836 --repo Valarkh/flamquiz --interval 15 --exit-status
gh run watch 53181407849 --repo Valarkh/flamquiz --interval 15 --exit-status

gh run download 53181407836 --repo Valarkh/flamquiz --dir /tmp/m192-2-2-sha-bf56257/home
gh run download 53181407849 --repo Valarkh/flamquiz --dir /tmp/m192-2-2-sha-bf56257/m169
gh run download 53181407862 --repo Valarkh/flamquiz --dir /tmp/m192-2-2-sha-bf56257/progression
```

Les cinq journaux de jobs ont été récupérés puis assainis avec :

```bash
gh api --allow-escape-sequences \
  repos/Valarkh/flamquiz/actions/jobs/<job-id>/logs > <raw-file>
node backend/scripts/ci-log-sanitizer.mjs <raw-file> <safe-file>
```

Les identifiants de jobs utilisés sont `164685760290`, `164685760615`, `164685760691`, `164685761033` et `164685761733`.

Validation statique locale déjà exécutée sur la même tête avant ce rapport :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m192-2/backend
node --test --test-concurrency=1 test/ci-workflows.test.js
```

Résultat : **9/9**, 0 échec, 0 skip. `git diff --check` est également réussi avant le commit du rapport.

Aucun changement applicatif ou de workflow n'ayant été fait dans M192.2.2, les suites complètes n'ont pas été relancées artificiellement en local. Les résultats L1/L2/L3 et intégrés rapportés en section 4 sont ceux des **runs GitHub sur `bf56257`**, pas des résultats locaux présentés comme nouveaux. Docker local reste indisponible (`/var/run/docker.sock` absent) ; cela ne remet pas en cause les L3 réelles exécutées par les runners GitHub, mais interdit de prétendre à une reproduction Docker locale dans cette session.

Non exécutés ou non validés dans cette mission :

- les dix workflows du lot B, faute d'exécution manuelle autorisée ;
- les lots C et D, volontairement non commencés ;
- le scénario B1 autoconfirmation skippé dans HOME, pour la raison TAP citée ;
- un fournisseur IA externe réel : M168 utilise un fournisseur simulé en loopback et reste 0/8 sur ce SHA ;
- le build de production Cloudflare, hors périmètre ;
- une revue visuelle exhaustive des 36 binaires ;
- une nouvelle validation individuelle de M159, P9-R3 et P9-R5 dans ces trois runs ; leurs échecs historiques ne sont ni déclarés corrigés ni masqués.

## 15. Risques résiduels, recommandations et verdict

### Risques résiduels

- **Fonctionnel :** M169 est rouge ; les trois échecs P9-R2 et M168 0/8 restent ouverts. Le shell complet n'est pas rechargeable hors ligne dans le diagnostic D.
- **Preuves :** les artefacts des trois runs sont intègres et liés au bon SHA, mais le scan ne couvre pas tous les workflows ni tout le contenu visuel des binaires.
- **Lot B :** le code migré n'a pas de preuve CI d'exécution ; le HTTP 403 reste un blocage de permission, pas un échec fonctionnel à contourner.
- **Photo :** le contrat natif, la cible des anciens tests et le nombre de questions nécessitent un arbitrage explicite. Les protections image et quota ne doivent pas être affaiblies pour obtenir une CI verte.
- **Hors périmètre :** Cloudflare, fournisseur IA externe réel, M159/P9-R3/P9-R5 et les lots C/D restent ouverts.

### Recommandations

1. Faire exécuter manuellement les dix workflows du lot B par une identité Actions autorisée, puis télécharger et auditer chaque artefact avant toute reprise des lots C/D.
2. Soumettre la stratégie P9-R2 de la section 10 à un arbitrage produit, en conservant les scénarios fonctionnels et les assertions de sécurité.
3. Traiter séparément le diagnostic `reload-still-offline` et le parcours photo natif ; ne pas utiliser le 6/6 M169 comme preuve de rechargement hors ligne.
4. Conserver les échecs M168/P9-R2 visibles jusqu'à correction démontrée, sans skip, suppression, timeout artificiel ou mock présenté comme validation réelle.

### Verdicts

- **Lot A : PARTIELLEMENT VALIDÉ** — preuves CI et intégrité démontrées sur `bf56257`, mais échecs fonctionnels et limite offline persistants.
- **Lot B : NON VALIDÉ / BLOQUÉ** — exécution manuelle et preuves CI manquantes à cause du HTTP 403.
- **Lots C et D : NON COMMENCÉS.**
- **M192.2.2 : livrable de contrôle et de préparation terminé ; validation globale M192.2 toujours PARTIELLE.**

Aucun merge, aucun déploiement et aucune modification des branches sources n'ont été effectués. La PR #86 reste ouverte en draft pour revue humaine.
