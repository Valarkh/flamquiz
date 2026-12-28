# M166 — Parcours E2E intégré Chromium + backend réel — Rapport final

Date : 2026-12-28. Mission unique. Aucun merge, aucune PR, aucun déploiement. `main` intact,
`preserved/M136-M138/` intact (0 diff).

## 1. Identification

- **Objectif** : fermer l'écart de validation restant — les tests L2 Chromium utilisaient des
  mocks backend et les tests L3 réels n'avaient pas de navigateur. M166 ajoute un vrai parcours
  de bout en bout : **Chromium/Playwright + application parentale réelle + jeu legacy en iframe
  réelle + runtime réel + backend HTTP réel + Supabase Auth (GoTrue) local réel + PostgreSQL
  réel (migrations) + IndexedDB/localStorage réels**, sans aucun mock Auth/API/backend.
- **Branche** : `feature/m166-e2e-integrated-20261228`.
- **Parent exact** : `13dd501994291daff6ede24a7d49dfd2f994e7d2` (HEAD M165.1.1 validée).
- **HEAD final code/tests** : `fe8a2dae38fac2eeefeab82a5ea1cb566d017fe9`, puis le présent rapport
  commité séparément.
- **Preuve CI** : workflow `M166 E2E intégré` run `52340511359` — **conclusion `success`,
  6 tests / 6 pass / 0 fail** sur le HEAD `fe8a2da`.
- Documents préparatoires consultés (branche `prep/l2-l3-browser-backend-20261228`) :
  `architecture/M166-MATRICE-PREUVE-E2E-INTEGREE.md`, `architecture/COMPLEMENT-EXECUTION-JONCTION-L2-L3.md`,
  `architecture/PREPARATION-JONCTION-L2-L3-CHROMIUM-BACKEND.md`.

## 2. Fichiers ajoutés (4)

| Fichier | Rôle |
|---|---|
| `runtime-app/test/integrated/m166.e2e.test.js` | Nouveau : les 6 tests E2E intégrés réels. Placé en sous-dossier pour rester **hors** du glob `test/*.test.js` de la suite L2 mockée existante (inchangée). |
| `runtime-app/scripts/write-runtime-config.mjs` | Nouveau : génère le `runtime-config.json` temporaire (URL loopback + clé anon/publishable **uniquement** ; refuse `sb_secret_`, JWT non-anon, URL non-loopback). Fichier exclu du commit (`runtime-app/.gitignore`) et supprimé au nettoyage CI. |
| `.github/workflows/m166-e2e-integrated.yml` | Nouveau : orchestration CI séquentielle (Supabase local Docker du runner → migrations → backend réel `127.0.0.1:43229` → Vite preview `127.0.0.1:4173` → Chromium réel → nettoyage garanti `if: always()` + artefacts TAP/logs). |
| `reports/M166-RAPPORT-FINAL-20261228.md` | Présent rapport. |

**Aucun fichier applicatif existant n'a été modifié** (0 modification de `backend/`, `runtime/`,
`runtime-app/src/`, `runtime-app/public/legacy/`). Le diff parent..HEAD hors rapport est
uniquement additif (3 fichiers, +982 lignes).

## 3. Architecture du parcours intégré

```
Chromium réel (Playwright, headless CI)
 ├─ contexte « appareil 1 » : app parentale réelle (Vite preview 127.0.0.1:4173)
 │    ├─ runtime réel (runtime/src) → API HTTP réelle (backend 127.0.0.1:43229)
 │    │    ├─ Supabase Auth GoTrue local réel (127.0.0.1:54321) — login par le vrai formulaire
 │    │    └─ PostgreSQL réel (migrations appliquées) — attempts/receipts/reward_events/…
 │    └─ iframe réelle /legacy/index.html?profileId=… → pont window.parent.__FLAMQUIZ_COMPAT__
 │         └─ postMessage M164 (hello/state/resume/end) + IndexedDB/localStorage réels
 ├─ contexte « appareil 2 » : second contexte navigateur distinct (même compte)
 └─ contexte « famille B » : second compte parent synthétique (isolation)
Node (hors navigateur, secrets jamais dans le navigateur) :
 ├─ création des comptes via Admin GoTrue (service_role côté Node uniquement)
 ├─ runtime Node de test : fixtures (documents profil via API réelle), idempotence, anti-falsification
 └─ assertions SQL directes (DATABASE_URL côté Node uniquement) : attempts, receipts,
    reward_events, operations, profile_badges, profile_aggregates, family_aggregates, quiz_versions
```

Garanties respectées : aucun `page.route` sur les flux Auth/API (seuls Google Fonts sont bloqués,
hors flux applicatif) ; assertion d'échec si une requête navigateur vise un hôte public autre que
ces deux domaines ; aucun secret `service_role`/`DATABASE_URL`/`PIN_PEPPER` dans le navigateur ;
aucun contournement de sécurité Chromium ; tests séquentiels, ports stricts, délais bornés,
arrêt propre des processus ; aucune dépendance à Internet ni à un fournisseur IA.

**Fixtures de quiz** : seedées directement en SQL dans `quiz_versions` (pattern des tests L3
M163/M164/M165) car le backend **interdit volontairement** la publication client de quiz « photo »
avec récompenses (`QUIZ_PUBLICATION_FORBIDDEN`, `backend/src/app.js`). Les documents profil sont
écrits via l'**API réelle** (`putProfileDocument`) pour que le jeu liste les quiz. Aucune
publication « photo » n'est simulée dans Chromium.

## 4. Résultats détaillés — E2E intégré réel (CI run 52340511359, 6/6)

| Test | Preuves obtenues (toutes réelles) |
|---|---|
| **E2E-1** Parcours parental + quiz + reprise + complétion certifiée | Login par `#auth-form` réel (GoTrue) ; création famille `#family-form` et profils `#profile-form` réels (device enrôlé automatiquement) ; quiz joué dans l'iframe réelle (clics sur les choix, explications « Bravo »), **reprise M164 après `page.reload` réel** : bandeau `[data-paused-quiz]` → « Reprendre » → question 2 retrouvée, question 1 non rejouée ; fin de quiz → complétion confirmée serveur (aucun message « en attente ») ; **SQL** : 1 `attempts` (earnedPoints=3, maxScore=3, percent=100, quiz_version conforme), 1 `receipts` applied, 1 `reward_events` **stars=2** (100 % premier essai), 1 `operations` applied, `profile_badges` **q1** acquis, projection `completedQuizIds`/`bestPercentByQuiz=100`/`starsTotal=2` intacts, révision profil incrémentée ; **UI** : panneau `[data-progression-certified]` affiche « 2 étoiles » et « N / 19 badges ». |
| **E2E-2** Changement de niveau UI + révisions M165.1.1 | Retour espace familial par rechargement réel ; changement 6e → Seconde par le select + bouton « Changer le niveau » réels ; **SQL** : `profile_aggregates.revision` **+1 ET** `family_aggregates.revision` **+1** (atomiques), `profiles.level='Seconde'` ; snapshot famille porte sa nouvelle révision avec hash recalculé ; badge UI « Niveau Seconde » ; badges q1 et historique de tentatives conservés. |
| **E2E-3** Second appareil (second contexte Chromium) | Login réel du même compte sur un nouveau contexte : niveau **Seconde** récupéré sans conflit de hash ; aucune session terminée ressuscitée (`[data-paused-quiz]` absent) ; projection certifiée **limitée au niveau courant** (0 étoile en Seconde — comportement M165.1 vérifié) avec **badge q1 conservé** ; **SQL** : `starsTotal` global = 2 et tentatives 6e conservés (historique non effacé) ; `family_aggregates.revision` inchangée par la simple consultation ; quiz synchronisé visible. |
| **E2E-4** Hors ligne réel puis resynchronisation | `context.setOffline(true)` **réel** (aucune interception de routes) au moment de l'action de fin : écran « Tu as obtenu : » + message « en attente de synchronisation » ; **SQL : 0 attempt pendant la coupure** ; opération durable dans **IndexedDB réel** (outbox ≥ 1) ; `setOffline(false)` → **resynchronisation sans rejeu** : exactement 1 attempt (earnedPoints=2) et 1 reward_event. |
| **E2E-5** Idempotence backend réel | Même opération (`operationId`/`attemptId` identiques) rejouée via l'API réelle : 2ᵉ réponse `duplicate: true` ; **SQL** : 1 seule tentative, 1 seul reçu, **aucune récompense supplémentaire** ; même `operationId` avec contenu différent → **409 `OPERATION_ID_CONFLICT`** sans création de tentative. |
| **E2E-6** Isolation inter-familles + anti-falsification | Navigateur : le compte/famille B ne voit **aucun** quiz de la famille A dans le jeu ; API : documents scopés, complétion d'un quiz étranger → **404 `QUIZ_NOT_FOUND`**, 0 attempt famille B ; anti-falsification : champs client `stars`/`percent` → **400 `CLIENT_REWARD_FORBIDDEN`** ; `body.level='Doctorat'` ignoré à la publication (niveau stocké = niveau serveur '6e') ; changement de niveau hors liste blanche → 400 sans effet de bord. |

Transverse : sur chaque contexte, **aucune requête vers un hôte public** hors Google Fonts et
**aucune erreur de page** (`assertCleanBrowser`).

## 5. Non-régression (suites existantes inchangées)

- **L1 runtime** : 58/58 (local, `runtime/npm test`).
- **L1 backend** : 33/33 (local, `backend/npm run test:unit`).
- **L2 Chromium mocké existant** : 20/20 (local, `runtime-app` `node --test test/*.test.js`,
  Chromium réel + mocks réseau inchangés).
- **E2E intégré M166** : 6/6 (CI, voir §4).
- Les tests L3 existants (`tests/l3/*`) n'ont pas été modifiés ; le nouveau test est indépendant.

## 6. Défauts rencontrés pendant l'intégration et corrections

**Aucun défaut de l'application elle-même n'a été découvert : tous les correctifs portent sur le
test ou l'orchestration CI.** Détail honnête des itérations :

1. **CI** : `supabase status -o env` produit des valeurs **entre guillemets** ; `server.js` lit
   `process.env` directement → `SUPABASE_URL` invalide au démarrage du backend. Correctif :
   nettoyage des guillemets dans l'étape de mapping du workflow (les tests L3 existantes le
   faisaient déjà dans leur `envValue`).
2. **Fixture** : première version publiant les quiz via l'API → refus `QUIZ_PUBLICATION_FORBIDDEN`
   (règle de sécurité volontaire du backend). Correctif : seed SQL direct (pattern L3 existant) +
   documents via API réelle. La règle de sécurité n'a pas été contournée dans le code applicatif.
3. **Test** : course dans `createProfileViaUi` (le status « Profil ajouté » du profil précédent
   restait affiché → attente satisfaite instantanément). Correctif : attente du profil **dans la
   liste `#profiles`**.
4. **Test** : après « Reprendre », le quiz repris s'affiche au lieu de l'accueil — le helper
   attendait « Mes révisions ». Correctif : attente directe de la question attendue. **La reprise
   M164 fonctionnait déjà en conditions réelles.**
5. **Test** : un traceur de diagnostic wrappant `window.postMessage` cassait `event.source` et
   faisait rejeter les messages STATE du jeu par `acceptParentSessionMessage` (aucune sauvegarde).
   Correctif : écoute passive des événements `message` uniquement, sans jamais modifier
   `postMessage`.
6. **Test** : assertion E2E-3 initiale (« 2 étoiles » sur le second appareil) **fausse au regard de
   M165.1** : la projection certifiée est limitée au niveau courant. Correctif : assertions
   alignées sur le comportement produit validé — compteurs du niveau courant isolés (0 étoile en
   Seconde), badges acquis permanents, historique de l'ancien niveau conservé (SQL).
7. **Test** : la modale « L'astuce du jour » s'affiche au premier lancement réel d'un profil
   (absente des mocks L2 qui fournissaient un document `etoiles` à jour) et masque l'accueil.
   Correctif : fermeture de la modale dans le helper de démarrage du jeu.

## 7. Commandes et environnement

- CI (seule exécution du parcours intégré) : workflow `.github/workflows/m166-e2e-integrated.yml`
  sur `ubuntu-latest`, Node 22 : `npm ci` (backend), `npm install` (runtime-app),
  `npx playwright install --with-deps chromium`, `npx supabase start`,
  `npx supabase db reset --local --yes`, `npx supabase status -o env`,
  `node scripts/write-runtime-config.mjs`, `npm run build`,
  `node src/server.js` (`PORT=43229`, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`,
  `PIN_PEPPER` factice de CI), `npx vite preview --host 127.0.0.1 --port 4173 --strictPort`,
  `node --test --test-concurrency=1 test/integrated/m166.e2e.test.js`.
- **Le parcours intégré n'a pas pu être exécuté dans le sandbox local** : Docker y est
  inutilisable (dockerd root, rootlesskit absent, /etc/subuid interdit) donc pas de Supabase
  local. Les preuves intégrées sont des **preuves CI GitHub Actions réelles** (Docker du runner),
  pas des preuves locales. Les L1/L2 ont été revérifiées en local (§5).

## 8. Limites et risques restants

- **L4 non couverte** : deux contextes Chromium distincts simulent deux appareils mais ne sont
  pas deux appareils physiques ; pas de conditions réseau réelles (latence, coupures longues),
  pas de multi-navigateurs.
- **Fixtures SQL** : les quiz « photo » sont seedés en base (fixture explicite de test) ; le
  parcours de **génération** de quiz (fournisseur IA) reste hors périmètre, aucun fournisseur n'a
  été choisi ni configuré.
- **Hors ligne** : la coupure est appliquée au moment de l'action de fin (réponses données en
  ligne). Une coupure **en plein quiz** interagit avec le poll de synchronisation du jeu
  historique qui réaffiche l'accueil avec un message d'interruption — comportement historique
  documenté, non modifié (hors périmètre M166).
- Le démarrage de l'application **hors ligne complet** (rechargement sans réseau) ramène à
  l'écran de connexion : limite connue du conteneur parent, non modifiée.
- Les preuves reposent sur une base jetable réinitialisée à chaque run CI ; aucun secret réel,
  aucun service distant, aucune dépense.

## 9. Confirmation de gouvernance

- `main` distant intact : `7c66278daa1d6be77b0b0ef79eaebc4660657147` (vérifié après livraison).
- `preserved/M136-M138/` : 0 diff entre le parent M165.1.1 et le HEAD de livraison.
- Seule la branche `feature/m166-e2e-integrated-20261228` a été poussée. Aucun merge, aucune PR,
  aucun déploiement, aucune modification de secrets ou de services distants.
- Mission M166 terminée sur le critère demandé : parcours réellement intégré (aucun appel simulé),
  parcours essentiels testés avec preuves SQL et navigateur, limites identifiées ci-dessus.
