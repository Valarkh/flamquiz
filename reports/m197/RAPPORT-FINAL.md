# M197 — Rapport final P9-R2 natif et legacy

## 1. Verdict

**PARTIELLE à la clôture du SHA de livraison `5c3ce7f6b74ee15173b7007138fbc63a5a227d43`.**

**Objectif photo P9-R2 : VALIDÉ.** Sur les SHA `cfaac56290678561fe14f44904412fb2b7beae45` et `5c3ce7f6b74ee15173b7007138fbc63a5a227d43`, les trois anciens échecs sont réellement exercés dans les parcours natif et legacy standalone. Les runs M197 dédiés sont verts en push et en pull_request, sans skip. Les protections contre les originaux refusés, les envois partiels, les intentions de génération et les fuites de données sont conservées.

**Non-régression globale : PARTIELLE.** Sur le SHA de livraison, les deux runs M199 affichent 108/109 dans `historical-l2` à cause du même timeout HOME `#child-picker`. Sa cause n’est pas déterminée ; le test n’est ni skippé ni modifié et aucun timeout n’est augmenté. Les autres points ouverts sont :

- M180 conserve son ancienne assertion incompatible avec la consultation `GET /ai/quota` ;
- P9-R4 conserve son ancienne attente `iframe.game-frame` ;
- le check Cloudflare externe reste en échec et sa cause n’est pas diagnostiquée ici ;
- aucun fournisseur IA externe réel n’a été utilisé ;
- la divergence entre le contrat adaptatif 1–8 questions et l’ancien fallback strict à 8 reste à **M198**.

La PR [#88](https://github.com/Valarkh/flamquiz/pull/88) reste en brouillon. Aucun merge et aucun déploiement volontaire n’ont été effectués.

## 2. Références et gouvernance

- Branche : `vibe/m197-p9-r2-photo-47ef92`.
- Base arbitrée : M190 `706d16cac0ec87155ecb0871be1529f07fafe049`.
- Shell porté depuis M199 : `a61c7a500b8f94267ad109f27fe98741adf24749`.
- Cible de PR : `vibe/m190-integration-47ef92`.
- SHA applicatif corrigé et testé : `cfaac56290678561fe14f44904412fb2b7beae45`.
- SHA de livraison analysé dans l’addendum : `5c3ce7f6b74ee15173b7007138fbc63a5a227d43`.
- `main`, `preserved/`, M190, M199 et les autres branches sources n’ont pas été modifiés.
- Aucun test n’a été supprimé ou passé en skip. Aucune assertion M168 n’a été affaiblie.
- `runtime-app/src/native-photo.js`, `backend/src/` et `runtime/src/` n’ont pas été modifiés par M197. La valeur existante `expectedQuestionCount: 8` est inchangée.

## 3. Diagnostic initial

### 3.1 Référence historique M199

Les runs [53213852316](https://github.com/Valarkh/flamquiz/actions/runs/53213852316) et [53214355486](https://github.com/Valarkh/flamquiz/actions/runs/53214355486), sur `a61c7a500b8f94267ad109f27fe98741adf24749`, présentaient 94/97 tests Chromium historiques. Les trois échecs attendaient `iframe.game-frame` puis `input[type=file]` dans un accueil natif qui n’expose pas ces éléments.

### 3.2 Premier run M197

Les runs [53218243341](https://github.com/Valarkh/flamquiz/actions/runs/53218243341) et [53218303261](https://github.com/Valarkh/flamquiz/actions/runs/53218303261), sur `20f509d45e16446912f80ee95b3dae1f805e7703`, ont donné :

- natif : 13/13 ;
- legacy standalone : 0/6 ;
- M168 L3 : 30/30 ; M168 E2E : 8/8 ; M170-B2 : 2/2 ;
- Chromium historique M199 : 103/109, avec les six nouveaux scénarios legacy en échec.

Les TAP avant correction sont conservés dans [preuves/avant](preuves/avant/).

### 3.3 Cause exacte du défaut legacy

Les six échecs legacy partageaient l’erreur navigateur `certifiedProgression is not defined`.

Dans `runtime-app/public/legacy/index.html`, l’initialisation asynchrone appelle `home()` avant l’exécution du second `<script>` qui initialisait `certifiedProgressionCache`, `certifiedProgressionAt` et les fonctions `certifiedProgression()` / `setCertifiedProgression()`. Le parcours photo pouvait donc être partiellement rendu tout en journalisant une vraie `ReferenceError`.

Ce défaut n’a pas été neutralisé dans les tests : l’assertion `pageErrors == []` est conservée. Le commit `cfaac56290678561fe14f44904412fb2b7beae45` déplace uniquement ce bloc d’initialisation avant `home()`, dans le premier script. Aucune attente photo, aucun quota et aucun contrat de génération ne changent dans ce commit.

## 4. Contrats et couverture rétablie

### 4.1 Parcours natif

Sélecteurs réels utilisés : `[data-photo-creation] [data-photo-input]`, `[data-photo-preview]`, `[data-photo-remove]`, `[data-photo-state]`, `[data-photo-generate]` et `[data-photo-status]`. Aucune iframe n’est imposée à l’accueil natif.

La suite `runtime-app/test/p9-r2-photo.e2e.test.js` couvre :

1. JPEG, PNG, limitation des dimensions et suppression EXIF/GPS dans le sanitizer réel — 5 sous-tests ;
2. `toBlob -> null` sans intention ni API ;
3. échec de `createImageBitmap` sans original ni génération ;
4. lot de plusieurs photos dont une corrompue, sans envoi partiel ;
5. sélection multiple, aperçus et retrait ;
6. maximum trois photos, erreur de sélection et récupération par retrait ;
7. MIME invalide refusé sans transmission de l’original ;
8. dimension source excessive refusée sans génération.

Résultat final : **13/13, 0 échec, 0 skip**, en push et en pull_request.

### 4.2 Parcours legacy standalone

La suite dédiée `runtime-app/test/p9-r2-legacy-photo.e2e.test.js` utilise `/legacy/index.html` hors iframe native et le vrai champ `label.creerq input[type=file]`.

Elle couvre :

1. sélection multiple, aperçus `.ph-liste figure` et retrait `.ph-x` ;
2. limite de trois photos avec le comportement legacy réel : conservation des trois premières et avertissement, puis retrait et nouvel ajout ;
3. `toBlob -> null` sans `sample.json`, POST ou original transmis ;
4. échec de `createImageBitmap` sans original ni génération ;
5. lot valide + corrompu sans envoi partiel ;
6. MIME invalide refusé sans transmission.

Résultat final : **6/6, 0 échec, 0 skip**, en push et en pull_request.

La fixture legacy standalone n’a pas de profil authentifié et affiche donc l’avertissement de persistance visible sur les captures. Ces tests valident la frontière photo legacy, pas une sauvegarde authentifiée. Les parcours intégrés M168/M170-B2 utilisent séparément Auth et PostgreSQL réels avec un fournisseur IA simulé en loopback.

### 4.3 Invariants de sécurité communs

Les tests vérifient notamment :

- aucun POST `/profiles/:id/ai/quiz` après un échec de validation ;
- aucune intention `flamquiz.ai-pending.*` ;
- aucun appel `sample.json` dans le legacy ;
- aucune erreur de page ;
- aucun nom de fichier ou détail interne `toBlob` / `createImageBitmap` dans le message ;
- aucun buffer original refusé dans les corps de requêtes sortantes ;
- aucun marqueur synthétique EXIF/GPS dans ces corps.

Les corps sont observés en mémoire et ne sont jamais écrits dans les artefacts. Le sanitizer et les contrôles M168 ne sont pas assouplis.

## 5. Commits et fichiers

### 5.1 Commits

1. `1e2d31f74918021d95c6e8298a25fc03127fbbbd` — port du shell M199 ;
2. `5246603c4787ee267f58754ae44f1f80772a966d` — isolation des secrets CI M199 ;
3. `7e8649b1661dad55057a0be1de9730002bf9d1c8` — pepper PIN aléatoire de CI ;
4. `793228e6f264dd939445f5463517720508b6921e` — rapport et preuves M199 ;
5. `c572efb241b134967e465c10b1955bc22c81fadc` — worker unique et deux caches M190/M199 ;
6. `781c77722de2ed9cd436e81bfd37009b452879ac` — séparation des tests photo natif/legacy ;
7. `20f509d45e16446912f80ee95b3dae1f805e7703` — workflows de preuves M197/M199 ;
8. `cfaac56290678561fe14f44904412fb2b7beae45` — correction de l’ordre d’initialisation legacy ;
9. `5c3ce7f6b74ee15173b7007138fbc63a5a227d43` — premier commit du rapport et des preuves, analysé dans l’addendum ci-dessous.

Le commit ajoutant le présent addendum est distinct ; son SHA exact est consigné dans la description de la PR #88 et le bilan de livraison. Un fichier ne peut pas contenir le SHA de son propre commit sans modifier ce SHA. Le SHA-256 du diff binaire final est également consigné dans ces métadonnées de livraison.

### 5.2 Fichiers fonctionnels, tests et workflows

- `.github/workflows/m197-p9-r2-photo.yml` : nouveau workflow ciblé ;
- `.github/workflows/m199-offline-shell.yml` : non-régression M199 étendue à M197 ;
- `runtime-app/offline-shell-plugin.js`, `runtime-app/public/sw.js`, `runtime-app/src/offline-shell.js` : shell versionné ;
- `runtime-app/src/main.js`, `runtime-app/vite.config.js`, `runtime-app/package.json` : enregistrement du worker unique et scripts de test ;
- `runtime-app/public/legacy/index.html` : initialisation de la progression certifiée avant `home()` ;
- `runtime-app/test/p9-r2-photo.e2e.test.js` : couverture native ;
- `runtime-app/test/p9-r2-legacy-photo.e2e.test.js`, `runtime-app/test/p9-r2-evidence.js` : couverture legacy et preuves ;
- `runtime-app/test/m199/` et `runtime-app/test/unit/offline-shell*.test.js` : scénarios et tests du shell ;
- `runtime-app/test/unit/app-shell-sw.test.js` : worker unifié ;
- `runtime-app/test/integrated/m180.e2e.test.js`, `runtime-app/test/integrated/p9-r4.e2e.test.js` : adaptations M199 déjà portées pour distinguer le shell racine du scope legacy, sans suppression ni skip ; leurs échecs fonctionnels restants sont documentés ci-dessous ;
- `reports/m199/` : rapport et preuves historiques portés avec M199 ;
- `reports/m197/` : investigation, présent rapport et preuves avant/après.

## 6. Résultats après correction sur `cfaac56290678561fe14f44904412fb2b7beae45`

### 6.1 Runs M197 dédiés

| Run | Événement | Job photo | Job intégré | Conclusion |
|---|---|---:|---:|---|
| [53218530882](https://github.com/Valarkh/flamquiz/actions/runs/53218530882) | push | succès | succès | **success** |
| [53218538211](https://github.com/Valarkh/flamquiz/actions/runs/53218538211) | pull_request | succès | succès | **success** |

Les deux runs testent le SHA exact `cfaac56290678561fe14f44904412fb2b7beae45`, tentative 1.

### 6.2 Matrice des tests

| Suite | Push | Pull request | Skips |
|---|---:|---:|---:|
| Photo native | 13/13 | 13/13 | 0 |
| Photo legacy standalone | 6/6 | 6/6 | 0 |
| Application unitaire | 98/98 | 98/98 | 0 |
| M168 L3 | 30/30 | 30/30 | 0 |
| M168 E2E intégré | 8/8 | 8/8 | 0 |
| M170-B2 | 2/2 | 2/2 | 0 |
| Runtime | 185/185 | 185/185 | 0 |
| Backend | 219/219 | 219/219 | 0 |
| Chromium historique complet | 109/109 | 109/109 | 0 |
| Shell M199 Chromium | 12/12 | 12/12 | 0 |
| M169 intégré | 8/8 | 8/8 | 0 |

Le build Vite du job photo réussit avec **89 modules transformés**. Les tests ciblés du worker donnent également 6/6 localement ; ils sont inclus dans les 98 tests application.

Commandes principales exécutées par la CI :

```bash
node --test --test-concurrency=1 test/unit/*.test.js
npm run build
node --test --test-concurrency=1 test/p9-r2-photo.e2e.test.js
node --test --test-concurrency=1 test/p9-r2-legacy-photo.e2e.test.js
node --test --test-concurrency=1 test/*.test.js
node --test --test-concurrency=1 tests/l3/m168.test.js
node --test --test-concurrency=1 test/integrated/m168.e2e.test.js
node --test --test-concurrency=1 test/integrated/m170b2.e2e.test.js
node --test --test-concurrency=1 test/integrated/m169.e2e.test.js
node --test --test-concurrency=1 test/m199/*.test.js
```

Les validations YAML et Bash locales couvrent les deux workflows : 10 blocs Bash M197 et 16 blocs Bash M199, tous syntaxiquement valides. Les quatre scripts inline du legacy passent `node --check`.

### 6.3 Preuves et captures

- [TAP natif final push](preuves/apres/m197-photo/p9-r2-native.tap)
- [TAP legacy final push](preuves/apres/m197-photo/p9-r2-legacy.tap)
- [TAP natif final PR](preuves/apres/m197-photo-pr/p9-r2-native.tap)
- [TAP legacy final PR](preuves/apres/m197-photo-pr/p9-r2-legacy.tap)
- [Résumé intégré final push](preuves/apres/m197-integre/integrated-summary.json)
- [Résumé intégré final PR](preuves/apres/m197-integre-pr/integrated-summary.json)
- [Capture native — deux aperçus validés](preuves/apres/m197-photo/native-selection-multiple.png)
- [Capture native — lot avec image corrompue](preuves/apres/m197-photo/native-multiple-corrupted.png)
- [Capture legacy — deux aperçus et compteur 2/3](preuves/apres/m197-photo/legacy-selection-multiple.png)
- [Capture legacy — quiz non créé après image corrompue](preuves/apres/m197-photo/legacy-multiple-corrupted.png)
- [Manifeste global SHA-256](preuves/SHA256SUMS)

Quatre captures ont été inspectées visuellement. Elles montrent les aperçus réels, le retrait, les messages de refus et l’absence d’écran d’envoi après corruption. Les autres images sont vérifiées par leurs empreintes, pas toutes par une inspection visuelle individuelle.

## 7. Non-régression M199 et échecs distincts

Runs sur le même SHA :

- [M199 push 53218530836](https://github.com/Valarkh/flamquiz/actions/runs/53218530836) ;
- [M199 pull_request 53218538082](https://github.com/Valarkh/flamquiz/actions/runs/53218538082).

Dans les deux runs : `unit`, `shell` et `historical-l2` réussissent ; `integrated` échoue. Le run global reste donc **failure**, sans masquage.

| Scénario intégré | Résultat | Cause restante |
|---|---:|---|
| M169 | 8/8 | aucun échec |
| M180 | TAP 9/11, 0 skip | une assertion enfant et son parent échouent sur l’ancienne interdiction de tout appel `/ai`, alors que le seul appel observé est `GET /profiles/:id/ai/quota`. Lecture de quota et génération POST doivent être arbitrées séparément ; aucune correction hors périmètre n’est faite ici. |
| P9-R4 | 0/1, 0 skip | timeout sur l’ancienne attente `iframe.game-frame` puis `Mes révisions`. Échec distinct des trois scénarios P9-R2. |

Les résumés et diagnostics assainis sont dans [preuves/apres/m199-push](preuves/apres/m199-push/) et [preuves/apres/m199-pr](preuves/apres/m199-pr/). Les résultats M180/P9-R4 sont identiques avant et après le commit `cfaac56` ; la correction legacy n’y change aucun résultat.

### 7.1 Addendum au SHA de livraison `5c3ce7f6b74ee15173b7007138fbc63a5a227d43`

Le commit `5c3ce7f` ajoute uniquement des fichiers sous `reports/m197/` : **0 changement hors rapport** entre `cfaac56` et `5c3ce7f`. Les runs ci-dessous ont néanmoins été exécutés et examinés sur ce SHA exact, sans relance artificielle.

| Workflow / run | Événement | Résultat détaillé |
|---|---|---|
| [M197 — 53219340118](https://github.com/Valarkh/flamquiz/actions/runs/53219340118) | push | **success** : natif 13/13, legacy 6/6, application 98/98, M168 L3 30/30, M168 E2E 8/8, M170-B2 2/2, 0 skip |
| [M197 — 53219344187](https://github.com/Valarkh/flamquiz/actions/runs/53219344187) | pull_request | **success** : mêmes compteurs, 0 skip |
| [M199 — 53219340105](https://github.com/Valarkh/flamquiz/actions/runs/53219340105) | push | **failure** : Runtime 185/185, backend 219/219, application 98/98, shell 12/12, M169 8/8 ; historique **108/109** ; M180 et P9-R4 toujours en échec |
| [M199 — 53219344231](https://github.com/Valarkh/flamquiz/actions/runs/53219344231) | pull_request | **failure** : mêmes résultats, historique **108/109** |

Dans les deux runs M199, le seul échec historique est `HOME-NATIVE-V1 L2 : rechargement avec API indisponible, copie locale explicitement non revalidée` (`runtime-app/test/home-native.e2e.test.js:672`). Après `page.reload()`, `#child-picker` ne devient pas visible dans le timeout existant de 30 secondes (`:680`). Les 108 autres tests passent et aucun skip n’est déclaré.

Éléments de diagnostic :

- le diff entre les deux SHA ne contient aucun fichier applicatif, de test ou de workflow ;
- les assets sont identiques : `assets/index-CDKWmaZ8.js` et `assets/index-BtGku1Sm.css` ;
- la version du worker est identique : `bbf94975da6e895681b1f4a7`, avec 78 ressources natives ([identité de build](preuves/livraison-5c3ce7f/build-identity.json)) ;
- ces éléments écartent une modification du build entre les deux SHA, mais ne démontrent pas si le timeout révèle une course, un défaut latent ou une cause externe.

**Cause du timeout HOME : NON DÉTERMINÉE.** Aucune modification du test HOME, de son timeout ou du produit n’est faite dans M197. Ce résultat empêche de déclarer la non-régression globale du SHA de livraison entièrement verte et motive le verdict **PARTIELLE**, sans remettre en cause les preuves photo M197 elles-mêmes.

Preuves exactes : [M197 push](preuves/livraison-5c3ce7f/m197-push/), [M197 PR](preuves/livraison-5c3ce7f/m197-pr/), [M199 push](preuves/livraison-5c3ce7f/m199-push/) et [M199 PR](preuves/livraison-5c3ce7f/m199-pr/).

## 8. Sécurité des preuves

- 14 manifestes locaux, **138/138 entrées valides** ;
- manifeste global : **109/109 entrées valides** ;
- scan des artefacts et journaux disponibles du SHA corrigé `cfaac56` : **100 fichiers texte, 0 finding confirmé** ;
- scan des artefacts et journaux disponibles du SHA de livraison `5c3ce7f` : **100 fichiers texte, 0 finding confirmé** ;
- scan du périmètre initial : **48 fichiers texte, 0 finding confirmé** après revue des faux positifs ;
- scan des preuves copiées dans le dépôt : **100 fichiers texte, 0 finding** ;
- six alertes initiales sur des noms de variables étaient le format `printf` `%s\n`, pas des valeurs ; elles ont été revues sans afficher les lignes sensibles ;
- motifs recherchés : clés Supabase, JWT, clés privées PEM, tokens GitHub, URL avec identifiants et affectations de variables sensibles ;
- le nouveau workflow M197 n’utilise ni `npx supabase start` brut ni `$GITHUB_ENV`. La stack native est jetable, les fichiers privés sont en chmod 600/700 et les valeurs locales sont masquées en défense supplémentaire ;
- seuls les résumés intégrés assainis sont publiés. Les TAP intégrés bruts restent dans le répertoire privé éphémère du runner.

Détails et limites : [verification-securite.json](preuves/verification-securite.json), [verification-manifestes-locaux.json](preuves/verification-manifestes-locaux.json) et [scanner reproductible](preuves/outils/scanner-secrets.py).

Limites explicites : les journaux privés détruits avec le runner, les images non inspectées visuellement et les journaux Cloudflare externes ne sont pas couverts par le scan. Ce résultat ne prétend donc pas à une absence globale de fuite hors du périmètre examiné.

## 9. Validations non obtenues et limites

1. **Fournisseur IA externe réel : NON VALIDÉ.** Les preuves M168/M170-B2 utilisent uniquement un simulateur HTTP sur `127.0.0.1:43330`. Aucune clé externe, aucun achat et aucune consommation réelle.
2. **Cloudflare : NON VALIDÉ.** Le check automatique [build `b9d821cf-c3b9-42ef-b534-ddd336381104`](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/b9d821cf-c3b9-42ef-b534-ddd336381104) est en échec sur le SHA corrigé. Le [build `7e399cba-2cf4-458d-94ed-ca17cdc02341`](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/7e399cba-2cf4-458d-94ed-ca17cdc02341) est également en échec sur le SHA de livraison `5c3ce7f`. Les logs complets n’ont pas été obtenus dans M197 ; aucune cause racine n’est inventée. Ce point reste à M191.
3. **Contrat 1–8 / fallback strict à 8 : NON TRAITÉ.** Il reste à M198. Aucun fichier de génération n’a été modifié.
4. **Appareil physique : NON VALIDÉ.** Les preuves sont Chromium sur runner GitHub, pas Android ou un appareil physique.
5. **Build local après le correctif : non compté.** Le sandbox a atteint sa limite de processus (`errno=11`, `pids.current=2328`, `pids.max=2357`) et esbuild n’a pas pu créer un thread. Le build CI sur runner neuf réussit ; les anciens échecs de lancement Chromium locaux saturés ne sont pas présentés comme des résultats fonctionnels.
6. **M180, P9-R4 et quota : ouverts.** Ils ne sont ni skippés ni réinterprétés en succès.
7. **Timeout HOME sur le SHA de livraison : cause NON DÉTERMINÉE.** Les runs `53219340105` et `53219344231` affichent tous deux 108/109 avec le même timeout `#child-picker`. Le build est identique à celui du SHA précédent, mais cela ne suffit pas à conclure à une flake. Aucune relance artificielle, aucun skip et aucune augmentation de timeout.

## 10. Prochaines actions

- M198 : arbitrer le nombre adaptatif de questions et le fallback sans changer les protections M168.
- Arbitrage produit quota : distinguer explicitement `GET /ai/quota` et `POST` de génération dans M180/M175/M177/M178/child-path.
- Traiter P9-R4 selon le parcours de révisions réellement supporté, sans réintroduire artificiellement une iframe.
- M191 : récupérer les logs Cloudflare complets et diagnostiquer la cause avant toute correction.
- Investiguer séparément le timeout HOME `#child-picker` avec DOM, console et état du service worker au rechargement, sans le masquer dans M197.
- M193 : exécuter un protocole fournisseur réel uniquement avec des secrets disponibles dans un environnement autorisé.
- M194 : compléter sur appareil physique.

## 11. Conclusion

Les trois échecs P9-R2 ne sont plus masqués par une attente DOM obsolète : ils sont couverts dans leurs parcours réels, avec des épreuves de corruption et d’échec de traitement effectivement atteintes. Le défaut legacy démontré est corrigé à sa source. Les résultats sont rattachés au SHA, aux runs, aux TAP, aux captures et aux manifestes listés ci-dessus.

**Verdict M197 : PARTIELLE.** L’objectif photo P9-R2 est validé sur les runs dédiés du SHA de livraison, mais la non-régression globale n’est pas entièrement verte : timeout HOME non résolu, M180, P9-R4 et Cloudflare restent ouverts. Aucun de ces échecs n’est masqué ou transformé en succès.
