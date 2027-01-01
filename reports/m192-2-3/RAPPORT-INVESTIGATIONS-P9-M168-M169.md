# M192.2.3 — Investigations P9-R2, M168 et M169 Offline

## 1. Branche, SHA, périmètre et verdict

- Dépôt : `Valarkh/flamquiz`.
- Branche conservée : `vibe/m192-2-ci-migration-47ef92`.
- PR conservée : [#86](https://github.com/Valarkh/flamquiz/pull/86), draft, non fusionnée.
- Base de la PR : `integration/progression-hardening-m171-20261229`.
- SHA du socle effectivement analysé et exécuté localement : `2c948a5af59cd13415097c2fff36daf9d2b068b6`.
- À l’ouverture de cette mission, `HEAD` et `origin/vibe/m192-2-ci-migration-47ef92` pointaient tous deux sur ce SHA.
- La présente livraison ajoute uniquement ce rapport, des captures et un manifeste SHA-256. Le commit documentaire final est identifié dans la PR et dans le bilan de livraison ; il ne change ni le code ni les tests analysés sur `2c948a5`.
- Le fichier non suivi préexistant `runtime-app/package-lock.json` est préservé et exclu de la livraison.

### Verdicts

| Chantier | Statut | Justification |
|---|---|---|
| M192.2.3-A — P9-R2 | **EN ATTENTE D’ARBITRAGE** | Cause DOM démontrée et mesures Chromium obtenues ; le plan de tests est proposé, mais aucun test n’a été modifié sans décision produit. |
| M192.2.3-B — M168 | **EN ATTENTE D’ARBITRAGE** | Le `0/8` E2E échoue avant la génération ; la divergence du fallback strict à 8 est démontrée séparément. Le contrat cible doit être arbitré. |
| M192.2.3-C — M169 Offline | **PARTIEL** | Cause racine démontrée et six scénarios reproduits dans Chromium ; le shell racine n’est toujours pas rechargeable hors ligne et aucune correction n’a été appliquée. |
| Lot B CI | **BLOQUÉ** | Les dix workflows sont commités, mais leurs runs manuels et artefacts ne sont pas disponibles ; le dispatch précédent a été refusé en HTTP 403. |
| Lots C et D | **NON COMMENCÉS** | Conformément au périmètre de la mission. |

**Verdict global de M192.2.3 : PARTIEL.** Les investigations demandées sont documentées et les mesures locales sont tracées ; les harnais temporaires ne sont pas livrés. Les corrections fonctionnelles et la validation du lot B restent ouvertes.

### Nature des preuves

| Preuve | Ce qu’elle établit | Ce qu’elle n’établit pas |
|---|---|---|
| Tests unitaires Node locaux | Validation et idempotence avec doubles contrôlés | Aucun appel à un fournisseur IA externe réel |
| Chromium local + preview Vite en loopback + fixtures HTTP synthétiques | DOM, navigation, service workers, caches, sélection et validations d’image réelles dans le navigateur | Ni L3 Auth/PostgreSQL, ni parcours fournisseur externe réel |
| Run CI M169 `53183027903` sur `2c948a5` | Backend HTTP, Auth et PostgreSQL réels du runner ; TAP L3 et E2E | Le fournisseur IA externe reste simulé ; le diagnostic D ne prouve pas un reload offline réussi |
| Captures et manifeste joints | État visuel et empreintes des preuves locales | Une validation production ou Cloudflare |

Le fournisseur IA externe réel et Cloudflare restent **NON VALIDÉS** dans cette mission.

## 2. État de référence conservé

Les constats antérieurs ne sont pas réécrits :

- M192.2 : **PARTIELLE**.
- Lot A : **PARTIELLEMENT VALIDÉ**.
- Lot B : **BLOQUÉ** par les permissions GitHub Actions.
- Lots C et D : **NON COMMENCÉS**.

Runs historiques déjà analysés, non réutilisés comme nouvelles exécutions M192.2.3 :

- SHA `bf562575561f0fe2338bf8cb749845685c9e0598` : Progression `53181407862` succès, HOME `53181407836` succès, M169 `53181407849` échec.
- SHA `2c948a5af59cd13415097c2fff36daf9d2b068b6` : [HOME `53183027893`](https://github.com/Valarkh/flamquiz/actions/runs/53183027893) succès, [Progression `53183027908`](https://github.com/Valarkh/flamquiz/actions/runs/53183027908) succès, [M169 `53183027903`](https://github.com/Valarkh/flamquiz/actions/runs/53183027903) échec.

Dans le run M169 sur `2c948a5` :

- TAP L3 : **41/41**, dont les parents M168 `ok 13` et M171 `ok 14`, zéro skip.
- TAP E2E M169 : **6/6**, zéro skip. P0, P1 et la reprise après reconnexion passent ; D reste un diagnostic de limite, pas une réussite du reload offline.
- TAP E2E M168 : **0/8**, huit échecs, zéro skip. Les erreurs observées sont des timeouts sur `iframe.game-frame` / `Mes révisions` ou des déréférencements nuls dans les fonctions auxiliaires qui attendent cette iframe.

## 3. M192.2.3-A — Diagnostic P9-R2

### 3.1 Cause des trois échecs historiques

Le point d’entrée de `runtime-app/test/p9-r2-photo.e2e.test.js` :

1. attend `[data-screen=child-space]` ligne 218 ;
2. attend immédiatement `iframe.game-frame` puis `input[type=file]` aux lignes 219-220 ;
3. ne peut donc atteindre `submitPhotos()` lignes 236-239, `toBlob`, `createImageBitmap` ou la validation d’une image corrompue que si cette ancienne hypothèse DOM est déjà satisfaite.

Les trois scénarios concernés sont lignes 254-277 :

- `toBlob` retournant `null` ;
- échec de `createImageBitmap` ;
- plusieurs photos dont une est corrompue.

Leur échec actuel survient **avant** les comportements qu’ils prétendent tester. Les assertions de `assertNoGeneration()` lignes 242-251 restent pertinentes : zéro appel `sample.json`, zéro POST IA, zéro erreur page, zéro intention pending, aucun nom de fichier et aucun détail technique dans le message.

### 3.2 Architecture et sélecteurs réels

- Accueil natif : `runtime-app/src/main.js:1095` affiche « Création par photo — En attente de revue et de l’intégration de P9-R6-D-B. » et précise qu’aucune création, aucun appel IA et aucun quota opérationnel ne sont simulés.
- Shell natif : `runtime-app/src/main.js:1976-1993`, avec `[data-screen=child-space]` et `[data-game-host]`.
- Démarrage d’un quiz : boutons `[data-native-quiz]`, `runtime-app/src/main.js:737-743` et `1101-1105`.
- Création de l’iframe : `ensureNativeIframe()` lignes 1405-1419 ; commande via `postNativeCommand()` lignes 1422-1434 ; `startNativeQuiz()` lignes 1693 et 1705-1715.
- Court-circuit legacy en mode natif : `runtime-app/public/legacy/index.html:1787-1799`. `home()` affiche « Lecteur prêt. Choisis un quiz dans l’accueil natif. » puis retourne avant de créer le champ fichier.
- Legacy autonome : `runtime-app/public/legacy/index.html:1816-1817` crée `label.creerq input[type=file]`, avec `accept="image/*"` et `multiple=true`. La CSS ligne 83 place ce champ transparent sur la carte « Créer un quiz » : il s’agit bien du point d’entrée, pas d’un champ texte visible séparé.
- Sélection et aperçu : lignes 1821-1841 ; compteurs `Photos choisies : n/3`, `.ph-liste`, boutons `.ph-x` / `✕ Retirer`, maximum trois photos.
- Création : bouton `Lancer la création` ligne 1822, fonction `create()` lignes 1992-2035.
- Frontière d’envoi : `Promise.all(files.map(shrink))` ligne 2000 précède le seul appel `sample.json(...)` ligne 2002. Un rejet empêche cet appel ; d’autres traitements locaux peuvent déjà avoir commencé.
- Sanitizer : `runtime-app/public/legacy/image-sanitizer.js`, dimension maximale 1600, qualité JPEG 0.85, `createImageBitmap` ligne 37, canvas/`toBlob` lignes 41-64, erreurs normalisées en `image_rejected` lignes 65-75.
- Backend : `backend/src/ai.js:10-17` et `84-108`, une à trois images JPEG/PNG/WebP, 4 Mio par image, 40 millions de pixels, dimension 12 000, data URL/base64 canonique, magic bytes et dimensions contrôlés.

### 3.3 Matrice mesurée dans Chromium

Exécution sur le build du SHA `2c948a5`, Chromium réel, fixtures HTTP synthétiques, preview limitée à `127.0.0.1:4173`.

| État | Architecture et sélecteurs observés | Résultat mesuré | Comportement établi |
|---|---|---|---|
| Accueil enfant | `[data-screen=child-space]`, `[data-game-host]`, `[data-native-quiz]` | `childSpace=1`, conteneur masqué, `gameFrames=0`, `fileInputs=0`, un bouton quiz | Aucun champ fichier legacy n’existe à cet état ; le message photo en attente est visible. |
| Quiz démarré | `iframe.game-frame`, URL `/legacy/index.html?...&native=1` | `NATIVE_HOST=true`, `fileInputs=0` dans l’iframe et le parent, six canvas, question `1 / 4` | L’iframe est créée au démarrage du quiz ; le mode natif ne crée toujours pas de champ photo. |
| Legacy autonome | `/legacy/index.html` sans `native=1`, `label.creerq input[type=file]` | `NATIVE_HOST=false`, un champ, `accept=image/*`, `multiple=true`, champ et carte avec une zone de rendu | Le champ existe dans le legacy autonome, sur la carte « Créer un quiz ». |
| Photo valide sélectionnée | `input[type=file]` puis événement `change` | `Photos choisies : 1/3`, un aperçu `.ph-liste figure`, un bouton `.ph-x`, niveau et `Lancer la création` visibles ; champ réinitialisé ; `sample.json=0` | Sélection, prévisualisation et préparation locale fonctionnent sans génération automatique. |
| Photo retirée | bouton accessible `Retirer la photo 1` | zéro aperçu, zéro bouton de retrait, bouton de création masqué, `sample.json=0` | Le retrait annule la sélection sans appel IA. |
| Deux photos, une corrompue | deux `setInputFiles`, puis `Lancer la création` | message « Une photo n’a pas pu être lue… », `sample.json=0`, aucun nom de fichier, aucun `toBlob`/`createImageBitmap` dans le message | Aucun envoi partiel à la frontière `sample.json` ; rejet propre mesuré dans le parcours legacy autonome. |
| Image valide au sanitizer | `sanitizeImage(file)` | succès, Blob `image/jpeg`, taille observée 2 258 octets | Conversion réelle dans Chromium. |
| Image corrompue | `sanitizeImage(Blob('not an image'))` | échec `image_rejected` | Refus fail-closed. |
| `toBlob` -> `null` | prototype canvas contrôlé dans le diagnostic | échec `image_rejected` | Le défaut est bien atteint et normalisé lorsque le test arrive jusqu’au sanitizer. |
| `createImageBitmap` en échec | fonction contrôlée dans le diagnostic | échec `image_rejected` | Le défaut est bien atteint et normalisé lorsque le test arrive jusqu’au sanitizer. |

Captures : [accueil natif](preuves/p9/01-native-home.png), [quiz démarré](preuves/p9/02-quiz-started.png), [legacy autonome](preuves/p9/03-legacy-standalone.png), [photo sélectionnée](preuves/p9/04-legacy-photo-selected.png), [multiple avec corrompue](preuves/p9/05-legacy-multiple-corrupted.png).

Limites explicites :

- La page legacy autonome de diagnostic affiche un avertissement de sauvegarde locale, car elle ne dispose pas du backend intégré du run L3. Cela limite la démonstration à l’initialisation, la sélection et le sanitizer ; ce n’est pas une génération de bout en bout.
- Les erreurs console `ERR_FAILED` / `ERR_CONNECTION_REFUSED` correspondent aux ressources bloquées ou aux services absents du harnais synthétique. Elles ne sont pas présentées comme la cause des trois échecs P9-R2.
- Aucune génération avec fournisseur externe réel n’a été exécutée.

**Conclusion A :** le défaut immédiat des trois tests est leur ancien point d’entrée DOM, pas une panne démontrée de `toBlob` ou `createImageBitmap`. Les protections image elles-mêmes répondent correctement dans les mesures ci-dessus. Le parcours photo de l’accueil natif reste néanmoins non intégré.

## 4. Proposition de nouvelle couverture E2E P9-R2

Aucun fichier de test n’a été modifié. Plan soumis à arbitrage :

### Groupe 1 — Architecture de l’accueil natif

1. Ouvrir `[data-screen=child-space]` par le vrai parcours parent/profil.
2. Vérifier la carte photo en attente et l’absence initiale d’`iframe.game-frame` et de `input[type=file]`.
3. Cliquer `[data-native-quiz]`.
4. Attendre l’iframe `/legacy/index.html?...&native=1`, puis un vrai indicateur de quiz.
5. Vérifier `NATIVE_HOST=true` et l’absence de champ fichier dans ce mode.

### Groupe 2 — Initialisation du legacy autonome

1. Dans un contexte de test explicitement identifié comme legacy autonome, ouvrir `/legacy/index.html` sans `native=1`.
2. Attendre `label.creerq input[type=file]`.
3. Contrôler `accept=image/*`, `multiple=true` et la carte « Créer un quiz ».
4. Ne pas présenter ce test comme le parcours de l’accueil natif.

### Groupe 3 — Sélection, aperçu et retrait

1. Injecter un PNG valide avec `setInputFiles` sur le vrai champ.
2. Conserver les assertions `Photos choisies : 1/3`, `.ph-liste figure`, `.ph-x`, niveau et `Lancer la création`.
3. Vérifier qu’aucun `sample.json` ni POST IA n’est appelé à la sélection.
4. Cliquer `Retirer la photo 1` et vérifier la disparition de l’aperçu et du bouton de création.
5. Couvrir séparément la limite de trois photos et le retrait puis nouvel ajout.

### Groupe 4 — Traitement des images et absence d’envoi partiel

Reprendre les trois scénarios historiques dans le contexte fonctionnel réel du legacy autonome :

- `toBlob` -> `null` ;
- `createImageBitmap` rejeté ;
- PNG valide + PNG corrompu.

Conserver toutes les assertions actuelles : message enfant, zéro `sample.json`, zéro POST IA, zéro pending, zéro erreur page inattendue, aucun nom de fichier et aucun détail technique. Ajouter une assertion sur l’absence de document/quiz publié lorsque le harnais le permet.

### Groupe 5 — Génération valide et lancement

- Avec un double contrôlé du fournisseur : valider la réception, la publication, le document, le quota unique et le lancement du quiz.
- Avec un fournisseur externe réel : exécution séparée sous M193, avec secrets disponibles et preuve explicite. Ne jamais assimiler le double au fournisseur réel.
- Le nombre de questions attendu devra suivre l’arbitrage M168 de la section 6.

### Groupe 6 — Non-régression

- M168 : structures invalides, erreurs fournisseur, retry, idempotence et quota.
- M171 : nombres adaptatifs et finalisation des quiz courts.
- M169/M185 : aucune écriture SQL pendant la coupure, outbox durable, reprise sans doublon.
- Suppression parentale M184/M190 : aucune résurrection par une réponse tardive ou une intention pending.

### Arbitrage nécessaire

Le produit doit choisir entre :

1. **conserver le legacy autonome comme entrée supportée** et y porter les tests fonctionnels image, tout en gardant des tests d’architecture natifs séparés ; ou
2. **attendre l’intégration photo native P9-R6-D-B** et réécrire alors les tests sur les sélecteurs natifs réellement livrés.

Recommandation technique : option 1 pour préserver immédiatement les validations du sanitizer, avec un nom de suite explicite « legacy autonome ». Cela ne démontre pas que l’accueil natif offre actuellement la création photo. Il ne faut ni réintroduire artificiellement un champ dans l’accueil natif, ni supprimer les scénarios fonctionnels.

## 5. M192.2.3-B — Diagnostic M168

### 5.1 Pourquoi le test E2E affiche 0/8

`runtime-app/test/integrated/m168.e2e.test.js:217-242` ouvre l’espace enfant puis `gameFrame()` attend immédiatement `iframe.game-frame` et `Mes révisions`.

Or l’accueil natif mesuré dans la section 3 ne crée aucune iframe avant le démarrage d’un quiz. Le TAP CI `e2e-m168.tap` du run `53183027903` confirme :

- `texte="N/A"`, donc aucune iframe legacy trouvée au moment du diagnostic ;
- timeout sur `locator('iframe.game-frame').contentFrame().getByText('Mes révisions')` ;
- ensuite `Cannot read properties of null (reading 'getByText')` dans `backToGameHome` / `createQuizViaUi`.

Le `0/8` échoue donc **avant la génération, la validation du nombre de questions ou le débit du quota**. Il ne démontre pas un défaut du contrat adaptatif backend. Les 404/403 console associés ne sont pas utilisés comme cause racine : la cause démontrée est l’attente d’une iframe absente.

### 5.2 Chaîne complète et invariants

| Étape | Implémentation | Contrat / protection |
|---|---|---|
| Demande legacy | `runtime-app/public/legacy/index.html:1992-2018` | Prompt demandant 1 à 8 questions ligne 2002 ; coupure offline explicite ligne 1999 ; sanitization avant appel. |
| Intention durable | `runtime/src/claude-compat.js:360-465` | Fingerprint et intention de reprise ; pas de nouvelle génération automatique sur une intention incertaine. |
| `sample.json` | `runtime/src/claude-compat.js:413-530` | Appel `runtime.generateQuiz` lignes 468-478 ; validation de l’enveloppe et suppression du pending lignes 497-529. |
| Runtime HTTP | `runtime/src/runtime.js:316-359` | POST `/profiles/:id/ai/quiz` lignes 316-343 ; récupération lignes 345-352 ; GET quota distinct lignes 354-359. |
| Validation backend | `backend/src/ai.js:159-212` | 1 à 8 questions ; zéro retourne une liste vide pour `unusable_source` ; neuf est refusé `AI_QUIZ_INVALID`. Choix, réponse, explications, doublons et classification validés. |
| Prompt fournisseur | `backend/src/ai.js:308-314` | Demande explicite de 1 à 8 sans complétion artificielle. |
| Réservation / idempotence | `backend/src/ai-generations.js:303-340` | Même intention / génération, prévention des doubles réservations. |
| Publication | `backend/src/ai-generations.js:374-477` | Quiz, version, document, statut `completed` et débit dans une transaction. |
| Échecs | `backend/src/ai-generations.js:510-535` | `failed_retryable`, `failed_final`, `outcome_unknown`, libération de réservation selon le cas ; pas de débit indu. |
| Doublon | `backend/src/ai-generations.js:733-737` | Quiz `completed` restitué sans nouvel appel fournisseur. |
| Enveloppe publiée legacy | `runtime-app/public/legacy/index.html:2005-2017` | Si `documentRevision`, `quizId`, `quizVersion` et questions sont reconnus, le quiz déjà publié est affiché sans republication ni nouveau mélange. |
| Fallback legacy | `runtime-app/public/legacy/index.html:1917-1953` et `2018` | Utilisé seulement si l’enveloppe serveur publiée n’est pas reconnue ; `questionsValides(q, true)` impose actuellement `count===8`. |

### 5.3 Comparaison mesurée à 1, 2, 4 et 8 questions

| Nombre | Backend / runtime | Fallback legacy mesuré dans Chromium | Quota et reprise |
|---:|---|---|---|
| 1 | Contrat adaptatif accepté ; L3 publication, document, version, récupération et doublon | `questionsValides=null`, `preparer=null` | L3 : un débit, zéro réservé, doublon sans nouvel appel fournisseur |
| 2 | Idem ; finalisation du quiz court également couverte | refusé | Un débit ; une seule tentative SQL dans le scénario L3 |
| 4 | Accepté dans le scénario de retry après erreurs 5xx/timeout | refusé | Reprise avec quatre questions, un débit, doublon sans nouvel appel |
| 8 | Accepté | `questionsValides=8`, `preparer=8` | Un débit, doublon sans nouvel appel |

Précisions de preuve :

- `tests/l3/m168.test.js:630-668` couvre `[1,2,5,7,8]` ; le cas 4 est couvert lignes 704-737.
- Zéro et neuf questions sont couverts lignes 670-702 : aucun quiz publié et aucun débit.
- Le test runtime local `sample.json` conserve les enveloppes `completed` à 1, 2, 5, 7 et 8 questions.
- Le fallback strict est une divergence réelle, mais il n’est atteint que ligne 2018 lorsque l’enveloppe publiée n’est pas utilisée. Il n’explique pas le `0/8` E2E actuel, qui échoue plus tôt.

Structures invalides : les 25 tests backend locaux passent, incluant choix numériquement équivalents, questions dupliquées, index de réponse invalide, explication/astuce absente, JSON illisible, zéro question pour source inutilisable et neuf questions refusées. Ces tests utilisent des doubles contrôlés.

## 6. Options de contrat M168 et recommandation

### Option A — Uniformiser le produit à exactement 8 questions

- **Avantages :** aligne le fallback legacy et l’ancienne fixture principale ; règle simple à expliquer.
- **Risques :** contredit le backend adaptatif, le prompt et M171 ; peut forcer des questions non justifiées par une petite leçon ; régresse les quiz courts déjà publiés et testés.
- **Données :** les anciennes générations de 1 à 7 questions deviendraient non conformes au nouveau contrat ; une migration ou une exception historique serait nécessaire.
- **Tests :** réécrire les tests L3 M171 et runtime qui préservent actuellement 1, 2, 5, 7 et 8.
- **Offline :** aucune migration SQL offline ne doit être improvisée ; les intentions pending et documents existants devraient être réexaminés.
- **Migration :** backend, prompt, validateurs, fixtures, documents et tests.

### Option B — Contrat adaptatif 1–8 avec fallback compatible

- **Avantages :** aligne prompt, backend, runtime, enveloppe publiée, M171 et fallback ; conserve les petites leçons sans remplissage artificiel.
- **Risques :** il faut modifier le fallback sans affaiblir les contrôles structurels ; les anciens consommateurs qui supposeraient huit questions doivent être inventoriés.
- **Données :** les quiz à 8 restent valides ; les quiz adaptatifs déjà publiés deviennent cohérents avec le fallback. Aucune réécriture de questions n’est requise.
- **Tests :** ajouter 1, 2, 4 et 8 au fallback, conserver 0/9 et tous les refus structurels, puis rejouer publication, retry, quota et idempotence.
- **Offline :** aucun changement des règles d’outbox ou SQL ; une reconnexion ne doit toujours pas déclencher un nouveau POST automatique.
- **Migration :** changement localisé du contrôle de nombre et de ses tests, après arbitrage.

### Option C — Supprimer le fallback de génération et exiger une enveloppe serveur publiée

- **Avantages :** fail-closed simple, une seule chaîne de publication, suppression de la divergence de validation.
- **Risques :** casse le legacy autonome et les anciennes réponses non publiées ; réduit la tolérance aux pertes de réponse si la récupération n’est pas parfaitement couverte.
- **Données :** les anciens quiz locaux créés par le fallback devraient être migrés ou déclarés historiques ; les intentions pending devraient être réconciliées avec le serveur.
- **Tests :** réécrire les tests du fallback et ajouter des tests de récupération après perte de réponse.
- **Offline :** impact potentiellement important sur le legacy autonome ; ne pas dégrader M169/M185.
- **Migration :** la plus lourde des trois options.

### Recommandation

**Recommander l’option B, sous réserve de l’arbitrage produit.** Le contrat adaptatif est déjà celui du backend, du prompt, du runtime et des tests L3 M171. Le changement candidat est limité à `questionsValides(q, true)` : accepter 1 à 8 au lieu d’imposer 8, sans modifier les validations de choix, réponse, explications, doublons ou classification.

Invariants non négociables pour toute option :

- zéro question = source inutilisable, aucune publication et aucun débit ;
- plus de huit questions = refus ;
- structures invalides refusées ;
- une génération échouée ne consomme pas le quota ;
- un retry / doublon ne provoque ni second appel fournisseur ni second débit ;
- aucune reconnexion ne déclenche automatiquement un nouveau POST de génération ;
- aucune réponse tardive ne recrée un profil ou document supprimé.

**Aucun de ces changements n’a été implémenté dans M192.2.3.**

## 7. M192.2.3-C — Diagnostic M169 Offline

### 7.1 Cause racine démontrée

Le test le documente lui-même :

- `runtime-app/test/integrated/m169.e2e.test.js:18-20` : le bootstrap n’a pas de service worker et D mesure cette limite.
- Scénario D lignes 540-597 : le rechargement hors ligne est tenté, `appScreensAvailableOffline` compte `#auth-form, #child-picker, #profile-form` ligne 563, puis le test reconnecte et vérifie la reprise. Il ne transforme pas D en assertion de réussite du shell.

Dans l’arbre du SHA analysé :

- le seul enregistrement trouvé est `runtime-app/src/main.js:1885-1886` ;
- il est conditionné à `state.revisionKeyrings?.enabled` ;
- il enregistre `/legacy/revision-legacy-sw.js` avec le scope `/legacy/` ;
- aucun enregistrement de service worker de shell `/` n’existe ;
- le seul fichier `*sw*.js` dans `runtime-app`, hors dépendances et `dist`, est `runtime-app/public/legacy/revision-legacy-sw.js`.

Ce service worker legacy :

- utilise le cache `flamquiz-legacy-m180-v1` ;
- précharge seulement `/legacy/index.html` et `/legacy/image-sanitizer.js` ;
- intercepte uniquement les GET same-origin dont le pathname commence par `/legacy/` ;
- applique network-first avec fallback cache.

Il ne peut donc servir ni le document racine `/`, ni les assets Vite `/assets/*`, ni les écrans parent/enfant du bootstrap.

Le workflow `.github/workflows/m169-offline-resilience.yml:171-183` configure `AI_RUNTIME_PROVIDER=server` mais aucune variable `REVISION_OFFLINE_*`. `runtime-app/scripts/write-runtime-config.mjs:51-91` n’ajoute `revisionResources` qu’en présence de ces variables. La configuration M169 ne fournit donc pas les ressources qui devraient activer ce service worker legacy conditionnel ; surtout, aucun shell `/` n’existe.

**Cause racine :** il n’existe pas de service worker contrôlant le scope racine et précachant le shell applicatif. Le DOM déjà ouvert et les navigations SPA peuvent survivre à une coupure, mais un rechargement du document racine dépend alors du réseau ou d’un cache HTTP non garanti.

### 7.2 Correction candidate, non implémentée

Une correction future devrait faire l’objet d’un plan séparé :

1. service worker de shell versionné, scope `/`, précachant le document et les ressources essentielles réellement générées par Vite ;
2. fallback de navigation vers le shell précaché lorsque le réseau échoue ;
3. stratégie explicite d’installation, activation, mise à jour et nettoyage des anciens caches de la même application ;
4. séparation des scopes `/` et `/legacy/`, sans mélanger leurs caches ;
5. exclusion des POST, API, Auth, Supabase, réponses IA et données privées du précache ;
6. comportement explicite si le cache est incomplet ou si une ancienne version du shell est active ;
7. conservation de l’outbox IndexedDB et des garanties M169/M185, sans nouvelle écriture SQL pendant une coupure.

Arbitrages requis : scopes `/` et `/legacy/`, ressources précachées, stratégie de mise à jour, isolation des données et comportement en cache incomplet. Il ne faut pas supprimer le service worker legacy pour satisfaire un ancien test.

## 8. Résultats des six scénarios offline

Harnais : `/tmp/m192-2-3-offline-diagnostic-v3.mjs`, Chromium réel, fixtures HTTP synthétiques, `context.setOffline(true)` et retrait des interceptations pendant les phases offline. Résultat du harnais : **six scénarios aboutis, zéro erreur de harnais**. Cela ne signifie pas que les six comportements du produit sont réussis.

| # | Scénario | Réseau / service worker / caches | Navigation et ressources | Résultat attendu | Résultat réel |
|---|---|---|---|---|---|
| 1 | Application déjà ouverte | Avant et après : `controller=null`, `registrations=[]`, `caches={}` ; après coupure `navigator.onLine=false` | Même DOM racine, `childSpace=1`, `nativeHero=1` | L’application ouverte reste utilisable dans la limite de son DOM | **Partiel :** DOM toujours présent ; ne prouve pas un reload offline. [Capture](preuves/offline/01-application-deja-ouverte.png). |
| 2 | Navigation interne hors ligne | Même absence de controller, registrations et caches | Clic `[data-native-nav=quizzes]` ; `childSpace=1`, `nativeHero=0` ; « Mes quiz / Révisions », « Quiz démo », « Maths · 4 questions · 6e », « À reprendre » | Navigation SPA avec données déjà chargées | **Réussi dans ce harnais :** pas de rechargement document ; cela ne valide pas un démarrage à froid. [Capture](preuves/offline/02-navigation-interne.png). |
| 3 | Rechargement de page hors ligne | Aucun service worker/cache avant ; après échec `contextWorkers=[]` | `page.reload: net::ERR_INTERNET_DISCONNECTED` ; URL `chrome-error://chromewebdata/`, écrans à zéro | Shell rechargeable sans réseau | **Échec produit démontré.** Sur la page d’erreur Chrome, `localStorage` est refusé et `caches` n’est pas défini ; ces mesures ne décrivent plus l’origine applicative. [Capture](preuves/offline/03-rechargement-page.png). |
| 4 | Fermeture puis réouverture hors ligne | Aucun controller/registration/cache avant ; marqueur local présent | `page.goto: net::ERR_INTERNET_DISCONNECTED at http://127.0.0.1:4173/` ; page Chrome d’erreur, écrans à zéro | Réouverture du shell après fermeture | **Échec produit démontré.** [Capture](preuves/offline/04-fermeture-reouverture.png). |
| 5 | Premier lancement sans réseau | Contexte neuf, `about:blank`, aucune visite préalable, aucun cache | Même erreur `page.goto: net::ERR_INTERNET_DISCONNECTED` ; page Chrome d’erreur | Échec explicite sans première visite ni cache | **Échec attendu et confirmé**, pas une régression : aucun shell n’a jamais été chargé. [Capture](preuves/offline/05-premier-lancement-sans-reseau.png). |
| 6 | Reconnexion et synchronisation | Pendant la coupure : reload en échec ; après `setOffline(false)` et rétablissement des fixtures : `navigator.onLine=true`, toujours aucun controller/registration/cache | Reload en ligne réussi sur `/` ; `childPicker=1`, `profileForm=1`, `childSpace=0` ; marqueur local `preserved` retrouvé ; `fixturePutCalls=0` | Retour réseau puis reprise sans perte locale | **Reconnexion/reload réussi avec fixtures**, pas une preuve SQL. La synchronisation SQL réelle est celle de P0/P1 dans le run CI M169 cité section 2. [Capture offline](preuves/offline/06-reconnexion-synchronisation-offline.png), [capture après retour réseau](preuves/offline/06-reconnexion-synchronisation.png). |

Les captures `03`, `04`, `05` et `06-offline` sont identiques et visuellement vides : elles représentent la page d’erreur Chrome, pas un écran applicatif. Leur SHA-256 commun est `67814b8775d084a2740262adda19c355d50c23eb0631c737311c98827499a4da`. L’OCR n’y extrait aucun texte. Il ne faut pas leur attribuer un contenu applicatif inventé.

## 9. Commandes, résultats et inventaire des preuves

### 9.1 Commandes réellement exécutées

Tests backend avec doubles contrôlés :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m192-2/backend
node --test --test-concurrency=1 \
  test/ai.test.js \
  test/ai-generations.test.js \
  test/m168-corpus-validation.test.js
```

Résultat : code de sortie `0`, **25/25**, zéro échec, zéro skip. Sortie locale : `/tmp/m192-2-3-ai-unit.tap`.

Tests runtime avec doubles contrôlés :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m192-2/runtime
node --test --test-concurrency=1 test/claude-compat.test.js
```

Résultat : code de sortie `0`, **21/21**, zéro échec, zéro skip. Sortie locale : `/tmp/m192-2-3-claude-compat.tap`.

Build :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m192-2/runtime-app
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

Résultat du build : **84 modules transformés**, durée `875 ms`. Preview loopback uniquement. Logs : `/tmp/m192-2-3-vite-build.log`, `/tmp/m192-2-3-vite.log`.

Diagnostic P9 final :

```bash
node --check /tmp/m192-2-3-p9-diagnostic.mjs
node /tmp/m192-2-3-p9-diagnostic.mjs > /tmp/m192-2-3-p9-diagnostic.out 2>&1
```

Résultat final : code de sortie `0`. Le harnais temporaire a d’abord nécessité une correction de parenthèse puis une attente sur `body` à l’état `attached` au lieu d’un canvas décoratif masqué. Ces corrections sont hors dépôt ; aucun test du dépôt n’a été changé.

Diagnostic offline retenu :

```bash
node /tmp/m192-2-3-offline-diagnostic-v3.mjs \
  > /tmp/m192-2-3-offline-diagnostic-v3.out 2>&1
```

Résultat : `scenarioCount: 6`, `harnessErrors: 0`. Les versions v1/v2 ne sont pas utilisées car leurs mesures après navigation échouée étaient incomplètes.

Assainissement des sorties temporaires :

```bash
node backend/scripts/ci-log-sanitizer.mjs <raw-file> <safe-file>
```

Les JSON bruts restent hors dépôt en mode `0600`. Seules les captures et des résultats synthétiques non sensibles sont documentés ici.

### 9.2 Tests non exécutés localement et raison

- L3 local Auth/PostgreSQL : **NON EXÉCUTÉ**, Docker indisponible (`/var/run/docker.sock` absent), aucun service Supabase/PostgreSQL/backend local actif.
- Fournisseur IA externe réel : **NON EXÉCUTÉ**, aucun secret/configuration externe sécurisé disponible dans cette mission.
- Cloudflare : **NON EXÉCUTÉ**, hors périmètre M192.2.3 et toujours non validé.
- Lot B : **NON EXÉCUTÉ**, guide manuel en section 12 ; aucun contournement du HTTP 403.
- Lots C et D : **NON COMMENCÉS**, conformément à la mission.

### 9.3 Intégrité des captures

Le manifeste [preuves/SHA256SUMS](preuves/SHA256SUMS) couvre les douze captures livrées. Vérification :

```bash
cd reports/m192-2-3
sha256sum -c preuves/SHA256SUMS
```

Empreintes P9 :

| Fichier | SHA-256 |
|---|---|
| `p9/01-native-home.png` | `de634773203ed95c2b6168a4a5c8d0f271704f89306c8a66ac3f9d0e71db0478` |
| `p9/02-quiz-started.png` | `96b61dfd4920f3c7215a541b5def3201032d2fd78658e82ab23c3f0cdb402b42` |
| `p9/03-legacy-standalone.png` | `ac8ee63703d6b0f872929982f02378325c9c861d5a21b29f1931e42300171f4e` |
| `p9/04-legacy-photo-selected.png` | `a058454636bdc3b1c7969ea20b5e738335dd051df76fd004539a77e32a644dd4` |
| `p9/05-legacy-multiple-corrupted.png` | `6c581a56e7c3dcb8684d882c430011c12f2af30c55aeac271e97718a3bea7eac` |

Empreintes offline :

| Fichier | SHA-256 |
|---|---|
| `offline/01-application-deja-ouverte.png` | `de634773203ed95c2b6168a4a5c8d0f271704f89306c8a66ac3f9d0e71db0478` |
| `offline/02-navigation-interne.png` | `52e0e7f9b4aee1103bc51e3d361f22c4df757b11e1137c2c68cd9c056f9609d1` |
| `offline/03-rechargement-page.png` | `67814b8775d084a2740262adda19c355d50c23eb0631c737311c98827499a4da` |
| `offline/04-fermeture-reouverture.png` | même empreinte que `03` |
| `offline/05-premier-lancement-sans-reseau.png` | même empreinte que `03` |
| `offline/06-reconnexion-synchronisation-offline.png` | même empreinte que `03` |
| `offline/06-reconnexion-synchronisation.png` | `77da44025cf68cc1dc02852085ee974221106992f7abd705a0f162898052e404` |

Périmètre de sécurité de cette livraison : revue des captures et du rapport, exclusion des JSON bruts et logs temporaires. Les audits exhaustifs des artefacts CI des missions précédentes ne sont pas présentés comme refaits ici.

## 10. Corrections proposées

1. **P9-R2 :** séparer les tests d’architecture native des tests fonctionnels du legacy autonome ; conserver toutes les assertions de sécurité image ; ne modifier les tests qu’après arbitrage du point d’entrée produit.
2. **M168 E2E :** corriger séparément la fonction auxiliaire qui attend une iframe avant le démarrage d’un quiz, sans changer le contrat de génération. Cette adaptation de test reste également soumise à revue produit.
3. **M168 fallback :** si l’option B est arbitrée, accepter 1 à 8 dans `questionsValides(q, true)` avec tests 1/2/4/8, 0/9, structures invalides, quota et idempotence.
4. **M169 :** concevoir un shell service worker racine versionné et ses tests de reload/réouverture, sans toucher à l’outbox ni aux scopes legacy sans plan explicite.
5. **Lot B :** faire exécuter les dix workflows par une identité autorisée, puis examiner runs, TAP, skips, artefacts et manifestes avant tout changement de statut.

## 11. Modifications réellement effectuées

- Ajout de `reports/m192-2-3/RAPPORT-INVESTIGATIONS-P9-M168-M169.md`.
- Ajout de cinq captures P9 sous `reports/m192-2-3/preuves/p9/`.
- Ajout de sept captures offline sous `reports/m192-2-3/preuves/offline/`.
- Ajout de `reports/m192-2-3/preuves/SHA256SUMS`.

Aucune modification :

- applicative ;
- des tests P9-R2, M168 ou M169 ;
- des contrats de quota, de génération ou de synchronisation ;
- des workflows CI ;
- de `main`, `preserved/`, des branches sources ou des PR #83/#84/#85.

Aucun skip, aucune suppression de test, aucune assertion affaiblie, aucun timeout modifié et aucun double présenté comme validation réelle.

## 12. Lot B — Guide d’exécution manuelle

### 12.1 Blocage et permission

Le dispatch M160 précédent a échoué avec :

```text
could not create workflow dispatch event: HTTP 403: Resource not accessible by integration
https://api.github.com/repos/Valarkh/flamquiz/actions/workflows/471611695/dispatches
```

Aucune nouvelle tentative n’a été faite. Il faut une identité autorisée avec **Actions: write**, ou un utilisateur habilité utilisant **Actions → workflow → Run workflow**. Les workflows déclarent `workflow_dispatch` sans paramètre requis.

Commande normale pour une identité autorisée :

```bash
gh workflow run <workflow-file-ou-id> --ref <branche-ou-tag>
```

La `ref` désigne une branche ou un tag, pas une preuve de SHA à elle seule. Après chaque dispatch, enregistrer le `headSha` réel du run, le `run_id`, `run_attempt`, le SHA de merge éventuel et les artefacts. Le SHA `2c948a5…` est le socle analysé dans ce rapport ; il ne faut pas le présumer si la branche a avancé. Le SHA final de la PR doit être celui contrôlé lors de l’exécution.

### 12.2 Dix workflows à exécuter

Tous utilisent l’événement `workflow_dispatch`, sans paramètre d’entrée. Les noms d’artefacts ci-dessous contiennent `<run>-<attempt>`.

| Workflow / ID | Jobs | Artefacts attendus | Contenu à contrôler |
|---|---|---|---|
| `m159-l3-reconstruction.yml` / `471399473` | `l3` | `m159-l3-evidence-<run>-<attempt>` | Backend/M153, deux TAP L2, TAP L3, logs Supabase assainis, manifeste |
| `m160-pin-l3.yml` / `471611695` | `l3` | `m160_pin-l3-proof-<run>-<attempt>` | TAP M160, logs assainis, manifeste |
| `m163-packaging-l3.yml` / `471651117` | `l3` | `m163_packaging-l3-proof-<run>-<attempt>` | M160 + M163, TAP, manifeste |
| `m164-session-l3.yml` / `471683571` | `l3` | `m164_session-l3-proof-<run>-<attempt>` | M160 + M163 + M164, TAP, manifeste |
| `m165-progression-l3.yml` / `471700970` | `l3` | `m165_progression-l3-proof-<run>-<attempt>` | M160 → M165, TAP, manifeste |
| `m165-1-fidelity-l3.yml` / `471726867` | `l3` | `m165_1_fidelity-l3-proof-<run>-<attempt>` | M160 → M165.1, TAP, manifeste |
| `m165-1-1-family-revision-l3.yml` / `471749637` | `l3` | `m165_1_1_family_revision-l3-proof-<run>-<attempt>` | M160 → M165.1.1, TAP, manifeste |
| `m166-e2e-integrated.yml` / `471769245` | `e2e-integrated` | `m166-e2e-integrated-proof-<run>-<attempt>` | TAP M166, Chromium/backend/Auth/PostgreSQL, manifeste |
| `m167-visual.yml` / `472091871` | `l1-l2`, `l3-e2e` | `m167-l1-l2-proof-<run>-<attempt>`, `m167-l3-e2e-proof-<run>-<attempt>` | TAP L1/L2/L3/M166, captures et manifestes |
| `m168-ai-reliability.yml` / `472122053` | `l1-l2`, `l3-e2e` | `m168-l1-l2-proof-<run>-<attempt>`, `m168-l3-e2e-proof-<run>-<attempt>` | TAP L1/L2/L3/M166/M168, manifestes ; fournisseur externe toujours distingué |

### 12.3 Critères communs de validation

- statut définitif et jobs attendus tous terminés ;
- `headSha`, run et tentative enregistrés ;
- logs complets disponibles, y compris en échec ;
- artefacts produits même en échec lorsque le workflow le prévoit ;
- TAP et skips explicites, aucun skip converti en succès ;
- manifeste SHA-256 présent, tailles et empreintes revérifiées ;
- correspondance entre manifeste, SHA de tête et fichiers ;
- scan des logs/artefacts pour clés Supabase, JWT, clés privées, tokens GitHub et URL avec identifiants ;
- arrêt du lot suivant si une fuite est détectée.

**Le lot B reste NON VALIDÉ tant que ces exécutions et leurs preuves ne sont pas disponibles.**

## 13. Risques résiduels

- L’accueil natif n’offre toujours pas de création photo opérationnelle ; les mesures legacy autonomes ne changent pas ce constat.
- Les tests P9-R2 et M168 E2E restent rouges tant que leurs points d’entrée ne sont pas arbitrés et corrigés.
- Le fallback legacy refuse toujours les réponses adaptatives de 1 à 7 questions lorsqu’il est réellement atteint.
- Le shell racine n’est pas rechargeable hors ligne ; seule la poursuite d’un DOM déjà ouvert et certaines navigations SPA ont été démontrées localement.
- Les captures des pages `chrome-error://` sont vides et ne permettent pas d’inspecter le stockage de l’origine applicative après échec.
- Le diagnostic legacy autonome affiche une limite de sauvegarde locale faute de backend intégré ; il ne valide pas une génération complète.
- Aucun fournisseur IA externe réel n’a été validé ; les tests L3 M168/M171 utilisent un fournisseur contrôlé même lorsque Auth/PostgreSQL sont réels.
- Cloudflare reste non validé et hors périmètre.
- Le lot B n’a ni runs manuels ni artefacts examinés ; les lots C et D ne sont pas commencés.
- Les scans de sécurité de cette livraison portent sur ses propres fichiers, pas sur une nouvelle revue exhaustive de tous les anciens runs CI.
- Les harnais `/tmp` ne sont pas commités : les captures et leurs empreintes sont livrées, mais le rejeu nécessite de reconstruire ces harnais à partir des tests et fixtures du dépôt.

## 14. Arbitrages attendus

1. **P9-R2 :** le legacy autonome est-il une entrée supportée à tester directement, ou faut-il attendre le parcours photo natif P9-R6-D-B ?
2. **M168 E2E :** validation du plan qui démarre explicitement un quiz avant d’attendre son iframe, sans modifier le comportement produit.
3. **M168 contrat :** option A, B ou C ; recommandation technique B.
4. **M169 Offline :** scope et contenu du shell offline, stratégie de mise à jour, séparation `/` et `/legacy/`, comportement en cache incomplet.
5. **Lot B :** exécution manuelle par une identité disposant d’Actions: write et revue humaine des preuves.

## 15. Prochaines missions recommandées

1. Faire arbitrer les points de la section 14, puis implémenter des corrections isolées avec tests de reproduction, correction et non-régression.
2. Exécuter manuellement le lot B sur le SHA final communiqué, télécharger les artefacts et mettre à jour son verdict uniquement après revue.
3. M193 : préparer puis exécuter le protocole fournisseur IA externe réel avec secrets sécurisés, coûts autorisés, quotas, erreurs et idempotence.
4. M196 : réconcilier M159/P9 sans affaiblir les validations images ou structurelles.
5. Ne commencer les lots C et D qu’après clôture des fuites éventuelles et validation des lots A/B.
6. Préparer séparément M194 (appareils physiques) et M195 (expérience pédagogique), sans les confondre avec les preuves CI présentes.

## 16. Conclusion

- **P9-R2 : EN ATTENTE D’ARBITRAGE.** Les trois échecs viennent d’un ancien point d’entrée DOM ; les comportements image ont été mesurés séparément dans leur vrai contexte legacy autonome.
- **M168 : EN ATTENTE D’ARBITRAGE.** Le `0/8` est antérieur à la génération ; la divergence du fallback strict à 8 est réelle et l’option B est recommandée.
- **M169 Offline : PARTIEL.** L’absence de service worker de shell `/` explique les reloads en échec ; six scénarios ont été mesurés, sans transformer le diagnostic D en succès.
- **Lot B : BLOQUÉ.** Le guide manuel est prêt, aucune permission n’a été contournée.
- **Mission globale : PARTIELLE.** Aucun contrat fonctionnel n’a été modifié et aucune réussite non observée n’est déclarée.
