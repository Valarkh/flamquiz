# M163 — Packaging et intégration fonctionnelle M136/M138 — Rapport final

Date : 2026-12-28. Mission unique active. Aucun merge, aucune PR, aucun déploiement, `main` intact.

## 1. Identification

- Branche de départ : `feature/m161-m136-baseline` @ `8a41c737446687c663de29beb4acb494b107fd37` (contient M160 + transfert exact M162).
- Branche de livraison : `feature/m163-m136-runtime-packaging` (poussée seule, sans PR).
- SHA de livraison du code et des tests : `7886ca43b35093d0d3d735d6a71286887feb7dbf`.
- Commits de la mission (5) : `66999e9`, `8b506cf`, `f80970a`, `10ce605`, `7886ca4`, puis le présent rapport commité séparément.
- Parent de la branche : `8a41c73` (inchangé, aucune réécriture d'historique).

## 2. Fichiers ajoutés / modifiés

Ajoutés (4 + le présent rapport), **aucun fichier applicatif modifié** :

| Fichier | Rôle |
|---|---|
| `runtime/test/claude-compat.test.js` | L1 : 36 tests du pont `claude-compat` (dont métadonnées, choiceIds, conflits) |
| `runtime-app/test/m163-game.e2e.test.js` | L2 : 2 tests Chromium réel du jeu historique en iframe |
| `tests/l3/m163.test.js` | L3 : pont + runtime réels contre backend/Auth/PostgreSQL réels (CI) |
| `.github/workflows/m163-packaging-l3.yml` | Workflow L3 sur la branche M163 (M160 non-régression + M163) |
| `reports/M163-RAPPORT-FINAL-20261228.md` | Présent rapport |

Constat majeur : **le packaging n'a nécessité aucune modification du code applicatif**. La copie dérivée `runtime-app/public/legacy/index.html` contenait déjà les adaptations de raccordement (pont parent, profil, choiceIds, `completeQuiz`, gestion des conflits). M163 a produit les **preuves** de ce raccordement et corrigé uniquement des tests.

## 3. A. Cartographie baseline originale vs copie dérivée

Comparison par `diff` direct : `preserved/M136-M138/core/FlamQuiz-vivante.html` (264 108 octets, SHA-256 `1d5107…fbfde`, source lecture seule intacte) vs `runtime-app/public/legacy/index.html` (copie dérivée) : **62 lignes de diff brut**.

| Élément | État |
|---|---|
| Pont `window.claude = window.parent.__FLAMQUIZ_COMPAT__` dans `<head>` | Déjà intégré (dérivée) |
| `PROFIL` depuis `profileId` dans l'URL de l'iframe | Déjà intégré |
| Conservation des `choiceIds` à travers le mélange des choix | Déjà intégré |
| Conservation `quizId/quizVersion/level/chapterId` | Déjà intégré |
| Fin de quiz via `await window.claude.completeQuiz(quiz, answers)` + `outcome`/`snapshot` | Déjà intégré |
| Gestion `DOCUMENT_REVISION_CONFLICT` / `markConflict`, messages pending | Déjà intégré |
| Balise `<script src="update-client.js">` (ligne 2925 de l'original) | **Supprimée dans la dérivée** (déjà, avant M163) |
| `window.claude` services `sample` / `db` / `user` | Couverts par le pont réel `runtime/src/claude-compat.js` (testé L1/L2/L3) |
| Badges, progression pédagogique autoritaire serveur | **Manquant** : seules étoiles/historique/rewardEvents sont projetés serveur |
| Sauvegarde de la saisie d'un quiz **en cours** au changement de profil | **Partielle** : état `currentQuizState` du bandeau M160 + mécanismes historiques `pagehide` ; pas de sauvegarde de la question courante dans le jeu iframe |
| `update-client.js` / M115 (cache, mise à jour) | **Manquant** (voir section D) |

## 4. B. Packaging — raccordements vérifiés

- **Iframe → parent** : prouvé en L2 Chromium réel — `typeof window.claude.completeQuiz === 'function'` dans l'iframe, `use('user').id()` retourne le `familyId`, `PROFIL` = profil sélectionné.
- **Isolation des profils** : prouvée en L2 (Bob ne voit pas « Quiz démo » d'Alice) et en L3 (famille étrangère : lecture snapshot 403, complétion refusée, 0 ligne `attempts`).
- **Initialisation / fermeture du jeu** : ouverture depuis l'espace enfant, changement de profil avec disposition du pont (`dispose`), déconnexion → retour à l'écran de connexion (L2 test 2).
- **Absence de fuite inter-familles** : L3 (403 + comptage SQL à zéro).
- **Identité des choix** : `choiceIds` conservés et validés (L1), scoring serveur par `correctChoiceId` (L3).
- **Continuité/attribution des sessions de quiz** : opérations hors ligne durables dans IndexedDB réel avant/après `page.reload()` (L2), reprise après reconnexion confirmée en L3 (tentative rejouée, `attempts` + history).

## 5. C. Parcours pédagogique — niveau de preuve par étape

| # | Étape | Preuve |
|---|---|---|
| 1 | Ouverture de l'application | L2 (Chromium réel) |
| 2 | Connexion parentale | L2 (mock réseau) + L3 (vrai GoTrue) |
| 3 | Sélection profil enfant avec PIN | L2 `pin.e2e` 4/4 + L3 M160 (run CI) |
| 4 | Accès à l'accueil du jeu | L2 : « Mes révisions », « Mes derniers quiz » dans l'iframe |
| 5 | Affichage des quiz disponibles | L2 : « Quiz démo » listé pour Alice, absent pour Bob |
| 6 | Lancement d'un quiz | L2 : clic réel, canvas question `Combien font 2+2` |
| 7 | Réponse + explications | L2 : `button.hit`, explication `2+2=4` dans l'`aria-label` |
| 8 | Enregistrement de la tentative | L2 : opération durable IndexedDB ; L3 : ligne `attempts` réelle |
| 9 | Confirmation serveur du résultat et des récompenses | **L3 au niveau pont** (outcome, `reward_events`, reçu) — pas prouvée par un clic UI de bout en bout contre le backend réel |
| 10 | Affichage actualisé étoiles/badges/progression | Partiel : `projection.starsTotal` prouvé L3 ; badges **non** autoritaires serveur |
| 11 | Reprise des opérations en attente après reconnexion | L2 (persistance recharge) + L3 (`syncPendingCompletions` → tentative confirmée) |

Scénarios d'erreur testés : perte réseau (L2 + L3), conflit de révision (L1 pont + M160/M159 existant), changement de profil pendant un quiz (L2), déconnexion (L2), rechargement (L2), consultation des données d'un autre profil/famille (L2 + L3).

## 6. D. `update-client.js` et M115

- Recherche à nouveau négative en M163 : commit `c220474b60c64762441b8e0c368f0062a5e4be74` inaccessible sur GitHub (`upload-pack: not our ref`), `git log --all -- '**/update-client.js' '**/sw.template.js'` ne retourne rien.
- **Aucune reconstruction tentée** (DEC-034 respectée).
- Fonctions manquantes documentées : enregistrement du service worker, stratégie de cache de la coque applicative, mécanisme de mise à jour client historique M115.
- Impact réel mesuré : **aucun sur les parcours testés** — la balise `<script src="update-client.js">` est déjà absente de la copie dérivée et le jeu fonctionne sans elle (L2). Le cache hors ligne des complétions repose sur M153/M160, pas sur M115.
- Arbitrage propriétaire toujours ouvert : fournir les sources originales si elles existent ailleurs.

## 7. E. Tests et niveaux de preuve

**L1 (unitaire, local)** :
- `runtime` : 36/36 (`npm test`), dont le nouveau `claude-compat.test.js`.
- `backend` : 18/18 (`npm run test:unit`) + `npm run check` OK. Les règles de récompenses (dont « record un jour ultérieur → 3 étoiles » et non-cumul quotidien) sont couvertes par `backend/test/rewards.test.js`.

**L2 (Chromium réel 161.0.8219.4, Playwright 1.66.1, local)** — backend simulé par mocks réseau, IndexedDB réel :
- `m163-game.e2e.test.js` : **2/2** (jeu raccordé hors ligne durable + isolation ; déconnexion/changement de profil en plein quiz sans fuite).
- `pin.e2e.test.js` : **4/4** (non-régression M160).
- `runtime-app.e2e.test.js` : **2/2** (non-régression).
- Total L2 : **8/8**.

**L3 (GitHub Actions, vrai Supabase Auth + PostgreSQL, Docker du runner)** :
- Run `52314659404` : **conclusion `success`**, head SHA `7886ca43b35093d0d3d735d6a71286887feb7dbf`.
- `ok 1` : L3 M160 complet (non-régression). `ok 2` : L3 M163 — `# pass 2 / # fail 0`.
- Preuves M163 obtenues contre le vrai backend : complétion confirmée (`remoteStatus: confirmed`), score serveur (50 % puis 100 %), reçu durable (`receipts`), `reward_events` (1 étoile puis record détecté `new_record: true` sans cumul quotidien), projection `starsTotal`, idempotence (`duplicate: true` au rejeu, aucun doublon SQL), coupure réseau (0 écriture pendant la coupure) puis reprise confirmée après « rechargement », refus inter-familles (403 + 0 tentative étrangère).
- Adaptations Node **déclarées** dans le test : session Auth et deviceStorage en mémoire, store local M153 **simulé** (`createLocalStore`) à la place d'IndexedDB ; quiz photo semé par INSERT SQL (publication photo interdite au client, contour documenté). Le client supabase-js, GoTrue, PostgreSQL, le backend HTTP, le runtime et le pont sont réels.

**Correctifs effectués pendant M163** (tests uniquement, aucun affaiblissement) :
1. Mock L2 `**/auth/v1/logout**` : l'URL réelle porte `?scope=global`, le mock initial ne matchait pas → `AuthRetryableFetchError` à la déconnexion.
2. Recherche de l'iframe après son attente de disponibilité (course au rechargement).
3. Seed L3 conforme à `normalizeQuiz` : `points: 1` par question.
4. Scénario L3 aligné sur la sémantique réelle de `calculateRewardStars` (premier score ≠ record).
5. Assertion d'idempotence alignée sur le contrat HTTP réel (`duplicate`/`duplicateAttempt`).
6. **Refus de contourner l'immuabilité de `flamquiz.reward_events`** : une simulation temporelle par UPDATE a été rejetée par le trigger (`immutable table reward_events does not allow UPDATE`, erreur 55000) ; la protection est conservée et le cas « 3 étoiles » est renvoyé à la preuve L1 unitaire existante.

## 8. Fonctionnalités

**Opérationnelles et prouvées** : jeu historique dans l'iframe avec pont parent réel ; sélection de profil et PIN (M160) ; lancement/réponse/explication/fin de quiz ; enregistrement local durable hors ligne et reprise ; isolation profils et familles ; score, étoiles quotidiennes et détection de record calculés serveur ; reçus durables et idempotence ; révisions CAS.

**Partielles** : affichage étoiles/progression dans le jeu après synchronisation (projection prouvée L3, enchaînement UI complet non rejoué contre backend réel) ; sauvegarde d'un quiz en cours au changement de profil (question courante non persistée dans l'iframe).

**Non couvertes / non sécurisées** : badges et progression pédagogique autoritaire serveur (non développée) ; `update-client.js`/M115 (sources indisponibles) ; chaîne « vrai Chromium + vrai backend » bout en bout (L4, hors périmètre) ; génération IA réelle (aucun fournisseur configuré, volontaire).

## 9. Limites et risques restants

1. La preuve L2 utilise un backend simulé ; la preuve L3 n'exécute pas le navigateur. La jonction des deux reste à faire (mission future avec stack locale accessible au sandbox ou L4).
2. Badges/progression ne doivent pas être présentés comme sécurisés côté serveur.
3. La saisie en cours de quiz n'est pas restaurée après changement de profil dans le jeu iframe.
4. `update-client.js`/M115 manquants : pas de service worker de coque ni de mécanisme de mise à jour historique.
5. Le cas « record un jour ultérieur avec 3 étoiles » est prouvé en L1 unitaire uniquement, pas en L3 (immuabilité des reward events, protection conservée).

## 10. Arbitrages nécessaires du propriétaire

1. Faut-il une mission dédiée à la **projection autoritaire serveur des badges/progression** avant toute ouverture à des utilisateurs ?
2. Faut-il prioritiser la **jonction L2+L3** (Chromium contre backend réel) ?
3. Les sources `update-client.js`/M115 doivent-elles être recherchées auprès d'un autre environnement, ou le besoin est-il abandonné ?
4. Souhaitez-vous une mission sur la **sauvegarde de la question courante** dans le jeu iframe lors d'un changement de profil ?

## 11. Statut

Le critère technique de M163 est **rempli avec les réserves listées** : le jeu historique est réellement raccordé au runtime indépendant (preuves L2 dans Chromium réel), les parcours essentiels sont testés (L1 36/36 + 18/18, L2 8/8, L3 CI success), les adaptations historiques et M160 sont préservées (aucune modification applicative, aucune régression), et les limites restantes sont documentées ci-dessus. M163 n'est **pas** déclarée terminée au sens « produit fini » : les points des sections 8 à 10 restent ouverts et soumis à votre arbitrage.
