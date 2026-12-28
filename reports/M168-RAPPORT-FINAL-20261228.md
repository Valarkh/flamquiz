# M168 — Fiabilité de la génération IA pédagogique — Rapport final

- **Branche** : `feature/m168-ai-reliability-20261228`
- **Parent exact** : `4bf42f48173725ec19259583e4eeb07b5c51435b` (HEAD final M167 validé)
- **HEAD code** : `da761862e34de35e9d6e1f377eddadf042133ffe`
- **HEAD rapport** : voir section 10 (complété après CI)
- **main** : intact, `7c66278daa1d6be77b0b0ef79eaebc4660657147` (revérifié avant livraison)
- **preserved/** : aucun diff. **Legacy** `runtime-app/public/legacy/index.html` : +24/−0
  (adaptations IA strictement additives). Aucune PR, fusion, déploiement, secret réel,
  appel fournisseur réel ou dépense.

## 1. Défauts constatés sur le code M167 (audit) et corrections apportées

| # | Constat (audit sur HEAD M167) | Correction |
|---|---|---|
| 1 | Appel fournisseur `fetch` **sans signal ni timeout** ; 429/5xx regroupés en `AI_PROVIDER_ERROR` ; `response.json()` qui throw regroupé en `AI_PROVIDER_UNAVAILABLE` | `backend/src/ai.js` réécrit : timeout borné (60 s défaut), annulation client distinguée (`AI_REQUEST_ABORTED` 499 vs `AI_PROVIDER_TIMEOUT` 504), codes canoniques (`AI_PROVIDER_RATE_LIMITED` + Retry-After borné 1–300 s, `AI_PROVIDER_UNAVAILABLE`, `AI_RESPONSE_INVALID` ≠ `AI_QUIZ_INVALID`), **zéro retry automatique** |
| 2 | Validation d'images : seulement data URL + MIME déclaré + taille | Magic bytes réels (PNG/JPEG/WebP) + dimensions lues dans les en-têtes + limites pixels/dimension (protections anti-décompression) |
| 3 | `validateQuiz` acceptait des quiz ambigus pour le jeu (choix `10`/`10.0` numériquement équivalents, questions dupliquées) | Unicité des choix par **équivalence numérique + texte** (miroir exact de `choixEquivalents` du legacy), questions dupliquées refusées, 8 questions exactes, `q`/`why`/`tip` obligatoires |
| 4 | **Aucune idempotence** : `quizId='ai-'+randomUUID()` à chaque appel ; une réponse perdue → double génération/publiation possible | Registre durable `flamquiz.ai_generations` (migration `20261228070000`) : clé `(family_id, profile_id, generation_id)`, empreinte SHA-256 versionnée (prompt + niveau serveur + hash des octets images, **sans stocker prompt ni images**), machine à états canonique unique |
| 5 | Publication et persistance non atomiques ; `quiz_versions` ne stocke pas les textes → récupération impossible après perte de réponse | Finalisation en **UNE transaction** : `publishQuizVersion` (refactoré pour accepter une transaction externe, comportement par défaut inchangé) + écriture du **document affichable** dans `profile_documents` + `completed` + débit quota. Publication et `completed` ne peuvent plus exister l'un sans l'autre |
| 6 | Codes d'erreur backend `AI_*` tombant dans le fallback générique du jeu | `erreurQuiz` enrichi des codes canoniques (traduction en messages enfant) ; contrat source inutilisable explicite : **422 `AI_SOURCE_UNUSABLE`** au lieu d'un 200 ambigu |
| 7 | Aucun quota, aucune concurrence maîtrisée | `flamquiz.profile_ai_usage` : réservation atomique avant appel, débit **uniquement après publication durable**, erreurs techniques et sources inutilisables non débitées, concurrence bornée par profil (`AI_MAX_CONCURRENT`, défaut 1) |
| 8 | Pas de récupération après coupure/rechargement | Route `GET /profiles/:id/ai/quiz/:generationId` scopée famille/profil ; côté client : `generationId` durable par intention (empreinte prompt+images, pending `localStorage`), réconciliation dans `enterChildSpace` (shell parent) ; le quiz récupéré est **déjà persisté serveur** → il réapparaît dans « Mes derniers quiz » sans republication |

## 2. Architecture retenue

- **Séquence** : authorize → validation complète des entrées (aucune trace registre si invalide) →
  `beginGeneration` (transaction : lock session + agrégat profil, restitution de l'existant ou
  réservation atomique quota+concurrence, `quiz_id` généré serveur) → appel fournisseur **hors
  transaction** avec timeout+signal → validation → source vide → `unusable_source` (sans débit) ;
  sinon transaction de finalisation unique → réponse avec `documentRevision`.
- **États canoniques** : `accepted` → `running` → `completed` | `unusable_source` |
  `failed_retryable` | `failed_final` ; `outcome_unknown` pour l'annulation client pendant
  l'appel fournisseur (réservation conservée). Réconciliation **au démarrage uniquement** :
  orphelins → `failed_retryable` (la publication étant atomique avec `completed`, l'absence de
  `completed` prouve qu'aucun quiz n'a été publié ; jamais de relance aveugle pendant la vie
  du processus).
- **Reprise** : `failed_retryable` + même empreinte → reprise **explicite** autorisée (nouvelle
  réservation atomique) ; même clé + empreinte différente → `AI_GENERATION_KEY_CONFLICT` (0 appel) ;
  `outcome_unknown` → seul le GET est autorisé.
- **Client** : le pont `claude-compat` porte le pending par intention (même contenu → même
  `generationId` ; contenu différent → nouvelle intention, jamais de conflit subi). Le legacy,
  quand le serveur retourne `documentRevision`, **ne re-mélange ni ne re-stocke** le quiz
  (déjà prêt et persisté) ; sinon chemin historique inchangé.
- **Confidentialité** : aucun prompt, image, data URL, réponse brute ou clé dans le registre,
  les documents, les réponses API ou les logs ; l'empreinte n'est jamais exposée ; les messages
  d'erreur ne contiennent jamais de corps fournisseur. Vérifié par tests (L3 §13, E2E console).

## 3. Fichiers modifiés / ajoutés

- `backend/src/ai.js` (réécrit), `backend/src/ai-generations.js` (nouveau), `backend/src/app.js`,
  `backend/src/quizzes.js` (option `tx` additive), `backend/src/server.js`, `backend/package.json`
  (check étendu)
- `backend/supabase/migrations/20261228070000_m168_ai_generations.sql` (nouveau)
- `runtime/src/runtime.js`, `runtime/src/claude-compat.js`, `runtime-app/src/main.js`,
  `runtime-app/scripts/write-runtime-config.mjs` (provider IA piloté par env, défaut inchangé),
  `runtime-app/public/legacy/index.html` (+24/−0)
- Tests : `backend/test/ai.test.js` (étendu), `backend/test/ai-generations.test.js`,
  `backend/test/m168-corpus-validation.test.js`, `backend/test/fixtures/M168-CORPUS-PEDAGOGIQUE.md`,
  `runtime/test/m168-ai-generation.test.js`, `tests/l3/m168.test.js`,
  `runtime-app/test/integrated/m168.e2e.test.js`, `.github/workflows/m168-ai-reliability.yml`

## 4. Resultaten de tests et niveaux de preuve

**L0 (revue de code / audit)** : constats du §1 établis sur le HEAD M167 par lecture du code.

**L1 — tests unitaires, exécutés en local sur cette branche** :
- `backend` : `npm run test:unit` → **54/54** (dont 14 tests `ai.test.js` : magic bytes,
  dimensions, 429 borné, 5xx sans fuite de corps, JSON vs schéma, choix équivalents,
  questions dupliquées, timeout borné, abort distinct, zéro retry ; 4 tests registre hash/shuffle ;
  7 tests corpus) ; `npm run check` OK.
- `runtime` : `npm test` → **64/64** (dont 6 nouveaux : pending par intention, reprise,
  nouvelle intention, échec définitif, rétrocompatibilité, getGeneration).
- `runtime-app` L2 existants : **24/24** rejoués après modifications (non-régression M160→M167).

**L3 — backend réel + GoTrue + PostgreSQL réels** (`tests/l3/m168.test.js`, 13 scénarios,
fournisseur simulé **uniquement** à la frontière `fetchImpl`) : **13/13 verts en CI**
(run 52389476937), avec preuves SQL (registre, quota, versions, documents, isolation).

**E2E intégré — Chromium réel + shell réel + iframe legacy réelle + runtime réel + backend HTTP
réel + GoTrue/PostgreSQL réels** (`runtime-app/test/integrated/m168.e2e.test.js`, 6 scénarios,
fournisseur simulé par un **vrai serveur HTTP loopback** vers lequel le backend fait de vrais
`fetch`) : **6/6 verts en CI** (run 52389476937). Aucun mock Auth/API ; seuls Google Fonts
sont bloqués. Preuves SQL vérifiées dans le parcours : `ai_generations` completed +
`quota_debited`, `profile_ai_usage` débité une fois, `quiz_versions` unique, document affichable
sans image, `attempts` 8/8 certifié, `reward_events` calculés.

**L4** : non couvert (pas d'appareil physique, pas de fournisseur réel, pas de déploiement).

## 5. Ce qui est opérationnel / partiel / bloqué

- **Opérationnel (prouvé par tests)** : validation stricte anti-quiz invalide/ambigu ; refus de
  publication partielle ; niveau imposé par le serveur (M165.1 préservé) ; erreurs normalisées et
  traduites dans le jeu ; timeout borné ; annulation distinguée ; idempotence durable par
  `generationId` ; récupération après perte de réponse (GET + re-POST sans nouvel appel) ;
  reprise explicite sans doublon ; quotas mécanismes (réservation/débit atomiques) ; isolation
  inter-familles ; confidentialité photos/prompts ; zéro retry automatique ; double-clic protégé
  (verrou `creation` historique + registre).
- **Partiel / limites assumées** :
  - le champ « chapitre » éditable après génération n'est pas proposé dans le chemin
    `documentRevision` (le chapitre retenu est celui dérivé du titre côté serveur) ;
  - la classification 5xx/timeout en `failed_retryable` suppose que le coût fournisseur éventuel
    relèverait d'un **budget interne fournisseur non implémenté** (plafond non arbitré) ;
  - la coupure TCP précise « publication commitées puis réponse perdue » est prouvée au niveau
    L3 API (récupération GET + re-POST) ; au niveau Chromium sont prouvés le rechargement sans
    régénération et la reprise après erreur/offline ;
  - timeout et 429 ne sont pas rejoués dans l'UI Chromium (couverts L1/L3 ; le timeout UI
    attendrait 60 s) ;
  - corpus pédagogique : seule la partie **structurellement détectable** est testée
    automatiquement ; aucune qualité de modèle réel n'est notée (voir §7).
- **Bloqué en attente d'arbitrage produit** (voir §6).

## 6. Arbitrages produit requis (NON implémentés, aucun contournement silencieux)

1. **Parcours invité « 3 générations gratuites »** : **inexistant** dans le runtime indépendant
   (le shell impose la connexion parentale ; la route IA exige famille+session+appareil).
   L'implémenter exige une architecture d'identité invité (jeton serveur signé durable,
   anti-réinitialisation, migration atomique au rattachement) : **décision produit/architecture
   nécessaire**. Constats et besoins documentés ; rien n'a été simulé.
2. **Valeur du quota par profil** (et sa période) pour les comptes rattachés : non fixée par les
   décisions produit. Le **mécanisme** est implémenté et testé (compteurs, réservation atomique,
   débit après publication, concurrence) avec limite lue depuis `AI_QUOTA_LIMIT` ; **sans
   configuration, les compteurs sont tenus mais aucun blocage n'est appliqué** (comportement
   antérieur préservé). L'activation du blocage attend la valeur arbitrée. Aucun quota Premium,
   plafond monétaire, prix ou modèle économique n'a été inventé.
3. **Budget interne fournisseur** (coût réel, y compris appels échoués/incertains) : mécanisme
   non implémenté, plafond à arbitrer ; la prudence financière sur `outcome_unknown` est
   documentée dans le code.

## 7. Corpus pédagogique (honnêteté de preuve)

`backend/test/fixtures/M168-CORPUS-PEDAGOGIQUE.md` versionne les 24 cas, les verdicts attendus
et la grille (8 dimensions, critères éliminatoires). **Exécuté** : les tests déterministes de la
validation structurelle (cas 5/6/7/15/19/20/21/22 côté structure). **Non exécuté** : toute
notation de fidélité/exactitude/niveau/distracteurs d'un modèle réel (fournisseur réel hors
autorisation, fiches d'annotation humaines à constituer). Aucune seconde passe IA activée.

## 8. Preuves SQL et compteurs (fournis par les tests L3/E2E)

- Réservations/transitions : `ai_generations` (statuts, `provider_code`, `retry_after_seconds`,
  `quota_debited`, tokens) et `profile_ai_usage` (`reserved_units`/`debited_units`) vérifiés après
  chaque scénario ; publication : `quiz_versions` (1 ligne) + `profile_documents` (document
  affichable complet, sans image) ; isolation : 404 `AI_GENERATION_NOT_FOUND` croisé ;
  idempotence : compteur d'appels fournisseur simulé = 1 sur rejou/concurrence/perte de réponse ;
  débits : 1 seul débit par génération aboutie, 0 pour erreurs techniques et sources inutilisables.

## 9. Non-régression et gouvernance

- L1 runtime 64/64, backend 54/54, L2 Chromium 24/24 rejoués localement après modifications.
- CI : L3 M160/M163/M164/M165/M165.1/M165.1.1 **+ M168** et E2E M166 **+ M168** dans le workflow
  dédié (section 10).
- `main` intact ; `preserved/` intact ; legacy additif uniquement ; aucune PR/fusion/déploiement ;
  aucun secret réel (clé fournisseur CI factice pour serveur simulé loopback) ; aucune dépense.

## 10. Résultats CI exacts

- **Run 52388177479** (code `da761862e34de35e9d6e1f377eddadf042133ffe`) : l1-l2 **success**
  (L1 runtime 64/64, backend 54/54, L2 Chromium 24/24) ; l3-e2e **failure** sur UN défaut réel
  découvert par le parcours intégré : après une completion, `store()` du jeu dérive le chapterId
  de republication depuis `chapitre`/sujet (pas `chapterId`) → **seconde version immuable
  parasite**. Constats du run : tests L3 M160→M165.1.1 **+ M168 (13 scénarios) tous verts**,
  E2E M166 **6/6 vert**, E2E M168 scénarios 1 (photo valide bout en bout avec preuves SQL),
  3 (erreur retryable + réessai), 4 (source inutilisable), 5 (hors ligne), 6 (isolation) **verts**.
- **Correctif** (commit `4f5316745fd824f705d71ad4d1027a25a25d1741`) : le document affichable et
  le quiz retourné par le serveur portent `chapitre = chapterId` (champ utilisé par le pont et
  le jeu), recopié par le chemin `documentRevision` du legacy → republication après completion =
  duplicate idempotent, une seule version immuable. Tests locaux rejoués : backend 54/54,
  runtime 64/64, L2 24/24.
- **Run 52389476937** (code `4f5316745fd824f705d71ad4d1027a25a25d1741`) : **SUCCESS** —
  job l1-l2 : runtime **64/64**, backend **54/54**, L2 Chromium **24/24** ; job l3-e2e :
  tests L3 réels **21/21** (M160/M163/M164/M165/M165.1/M165.1.1 + les **13 scénarios M168**),
  E2E M166 **6/6**, E2E M168 **7/7** (6 scénarios + test parent).
- **Run 52390595238** (HEAD `a75e227726717442b08498d9d14f01fb66ccc9f0`, code identique au run
  vert, seul le rapport changeait) : l1-l2 success ; l3-e2e **failure** sur **M166 E2E-3**
  (test de non-régression existant, pas un test M168 — `bash -e` a interrompu avant les tests
  M168). Analyse complète : course **préexistante** M164/M166 — la fin de quiz lance
  `session.clear()` en tâche de fond (`void`, handler END) et E2E-3 supposait le marqueur
  `cleared` déjà synchronisé serveur. Preuves de non-régression M168 : `runtime/src/quiz-session.js`
  et le handler END de `main.js` sont **strictement inchangés** par cette branche (diff vide).
  Correctif de déterminisme (même nature que le correctif M164 « abandon » accepté en M167) :
  E2E-1 attend désormais bornément la synchronisation du marqueur `cleared` avant de se
  terminer ; **l'assertion métier d'E2E-3 est strictement inchangée**, aucun test affaibli
  (commit `dc227a4d6a6b0a0e953f4b087493db066aa998d5`).
- **Run 52391910811** (HEAD `dc227a4d6a6b0a0e953f4b087493db066aa998d5`) : **SUCCESS** —
  job l1-l2 : runtime **64/64**, backend **54/54**, L2 Chromium **24/24** ; job l3-e2e :
  tests L3 réels **21/21** (dont les **13 scénarios M168** tous verts : publication atomique,
  idempotence, conflit de clé, concurrence, source inutilisable, 429+reprise, 5xx/timeout,
  perte de réponse, réconciliation, isolation, quota, validation d'entrées, confidentialité) ;
  E2E M166 **6/6** ; E2E M168 **7/7** (photo valide bout en bout avec preuves SQL,
  rechargement sans régénération, erreur retryable + réessai, source inutilisable,
  hors ligne, isolation inter-familles).
- **HEAD final livrée** : branche `feature/m168-ai-reliability-20261228`, parent M167
  `4bf42f48173725ec19259583e4eeb07b5c51435b` ; commits : code `da76186`, correctif chapitre
  `4f53167`, rapport `a75e227`, déterminisme E2E-1 `dc227a4`, rapport final (ce commit).
  Le code applicatif est identique entre les runs verts 52389476937 et 52391910811.
- Aucune exigence de test réduite pour obtenir un vert ; les deux défauts CI ont été analysés
  et corrigés à la cause (version parasite ; déterminisme inter-tests documenté).
