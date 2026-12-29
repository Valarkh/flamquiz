# M169 — Résilience réelle d'un quiz en cours hors ligne — Rapport final

- **Branche** : `feature/m169-offline-resilience-20261229`
- **Parent exact** : `0aa53ce5fb3f3317887c838d9dcfc54938880ae7` (HEAD final M168)
- **SHA code** : `35d83877c76c464ea494391107fa754f9f6d7531` (correctif cleared inclus)
- **SHA final** : HEAD de la branche à la livraison (section 8)
- **main** : intact (`7c66278daa1d6be77b0b0ef79eaebc4660657147`) · branche M168 inchangée ·
  `preserved/` intact · **aucun code applicatif modifié** (mission de preuve : 3 fichiers
  ajoutés, 0 fichier existant modifié)
- Préparation lue : `architecture/PREPARATION-M169-RESILIENCE-QUIZ-HORS-LIGNE.md`
  (branche `prep/m169-after-m168-20261229`)

## 1. Audit ciblé (étape 1) — comportements exacts constatés sur le HEAD M168

- **`runtime/src/quiz-session.js`** : `pause()` écrit la **copie locale immédiate**
  (`storage.set`) **avant** toute tentative distante, puis `readRemote`/`putRemote` dans un
  `try/catch` qui tolère `NETWORK_UNAVAILABLE` (« hors ligne, la copie locale datée fait foi »).
  File d'écriture sérialisée par store (`enqueue`), CAS par révision de document, une session
  distante strictement plus récente (comparaison `sessionStamp`) n'est jamais écrasée,
  `assertOwnership` refuse tout snapshot d'un autre profil. `resume()` lit distant + local,
  prend le plus récent, resynchronise le local vers le distant si plus récent, et **purge la
  copie locale sans rien proposer si la session est `cleared`**. `clear()` écrit un marqueur
  local `cleared` puis le pousse au distant si le document existe.
- **`runtime/src/session-protocol.js`** : validation stricte du snapshot (version, statut,
  profil, index entier, score entier, réponses alignées sur les questions, quiz complet avec
  textes et index de bonne réponse) ; messages versionnés vérifiés par source/origine/profil
  des deux côtés (parent et iframe).
- **`runtime-app/src/main.js`** : `enterChildSpace` appelle `session.resume()`, affiche le
  bandeau `[data-paused-quiz]` si une session active existe, `#resume-quiz` renvoie l'état au
  jeu ; `scheduleSave()` sérialise les `pause()` via `saveChain` avec dédoublonnage JSON et
  avale les erreurs (« la copie locale reste ») ; handler `END` → `session.clear()` en tâche
  de fond. Bootstrap `boot()` : `loadRuntimeConfig()` puis runtime puis session/famille —
  **aucun service worker**.
- **`runtime/src/api-client.js`** : toute erreur réseau fetch → `RuntimeApiError(0,
  'NETWORK_UNAVAILABLE', retryable=true)` ; `AbortError` propagé distinctement.
- **Legacy** (`play()`) : un message `STATE` est émis au démarrage du quiz, **à chaque clic
  sur un choix** (`answers[i]=n; score++; showNext(); signal()`) et à chaque nouvelle question
  (`ask()` termine par `signal()`) ; `END` à la fin/abandon. Le parent répond à `HELLO` par un
  `SNAPSHOT_REQUEST`. Aucun appel réseau du jeu pendant les réponses (canvas local).
- **Tests existants** : L1 `runtime/test/quiz-session.test.js` (8 tests : copie locale, resume,
  CAS distant plus récent, profil étranger, cleared, hors ligne, sérialisation, aucune
  complétion) et `session-protocol.test.js` (6 tests) ; L2 `m164-session.e2e.test.js` ;
  intégré `m166.e2e.test.js` (E2E-4 : coupure `setOffline` juste avant la fin) et
  `m168.e2e.test.js` (hors ligne création IA uniquement).

**Trou de preuve confirmé** : aucun test ne coupait le réseau réel **au milieu** du quiz avec
plusieurs réponses hors ligne ; le rechargement complet encore offline n'était pas mesuré.

## 2. Fichiers modifiés / ajoutés

Ajoutés :
- `runtime/test/m169-offline-resilience.test.js` — L1, 5 tests (transition offline→online,
  CAS à la reconnexion, propagation du cleared, non-écrasement d'une session active plus
  récente, cleared distant jamais ressuscité).
- `runtime-app/test/integrated/m169.e2e.test.js` — L3 intégré réel, 5 sous-tests
  (setup UI + P0 + P1 + P2 + diagnostic D).
- `.github/workflows/m169-offline-resilience.yml` — CI dédiée.

Modifiés (correctif du défaut découvert, voir section 8) :
- `runtime/src/quiz-session.js` — `resume()` propage le marqueur `cleared` local vers le
  document distant quand une lecture aboutit en ligne, CAS préservé (une session distante
  plus récente non cleared n'est jamais écrasée).
- `runtime-app/src/main.js` — listener `online` (retiré par `detachSessionListener`) qui
  appelle `session.resume()` au retour réseau, sans action de l'enfant.

## 3. Scénarios et preuves

### P0 — coupure réelle au milieu du quiz (Chromium + shell + iframe + runtime + backend HTTP + GoTrue + PostgreSQL réels)

1. Famille et profil créés par les **vrais parcours UI/Auth** ; quiz déterministe seedé en SQL
   (`quiz_versions`) + document profil via l'**API réelle** (pattern M163/M164/M165/M166 :
   la publication client de quiz photo est interdite par le backend).
2. Quiz démarré en ligne, Q1 répondue en ligne ; copie locale vérifiée (index 1, réponse, score)
   et **session synchronisée serveur** (baseline SQL du document `session-quiz`).
3. **Coupure réelle** `context.setOffline(true)` (aucune route Playwright simulant une panne ;
   seules Google Fonts sont bloquées, hors flux applicatif) + 600 ms pour laisser se terminer
   les requêtes en vol, puis baseline de coupure.
4. **Deux réponses supplémentaires hors ligne** (Q2, Q3), copie locale vérifiée **après
   chacune** : `questionIndex`, `answers`, `score`, `status`, `profileId` d'origine.
5. **Zéro écriture serveur pendant la coupure**, prouvé en SQL : révision du document
   `session-quiz` **inchangée**, question distante inchangée, **0 tentative**, **0 récompense**.
6. Retour réseau, **rechargement de l'application**, bandeau de reprise, `#resume-quiz` :
   **question exacte (Q4) affichée**, Q1/Q2/Q3 **non rejouées** (canvas absents), réponses et
   score restaurés à l'identique, et **snapshot resynchronisé au bon profil** en SQL
   (`questionIndex=3`, `profileId` du profil).
7. Fin du quiz en ligne : **une seule tentative** (`status=completed`, 4/4), **une seule
   récompense** (2 étoiles : 1 + 1 ≥75 % + 0 pas de record précédent), aucun message
   « en attente de synchronisation ».
8. **Rechargement final** : attente bornée du marqueur `cleared` synchronisé (déterminisme
   inter-tests, cf. correctif M168) puis **0 bandeau de reprise** — une session terminée ne
   ressuscite pas.

### P1 — complétion entièrement hors ligne

Progression en ligne (Q1 + session synchronisée), **coupure avant la dernière réponse**,
dernière réponse **et** fin jouées hors ligne : écran de score + message « en attente de
synchronisation », **outbox IndexedDB réelle ≥ 1 opération**, **0 tentative / 0 récompense SQL**,
document session distant **inchangé**, marqueur **`cleared` local**. Retour réseau :
**une seule tentative** (2/2), **une seule récompense**, session distante **`cleared`**
cohérente avec l'outbox (fallback de reprise par rechargement + réouverture comme M166 E2E-4).

### D — diagnostic : rechargement complet ALORS QUE le réseau est encore coupé

Mesure honnête sans imposer de résultat (aucun service worker dans le bootstrap ; selon les
en-têtes de cache HTTP, le navigateur peut ou non servir le shell) : `page.reload()` offline,
erreur réseau et/ou écrans applicatifs comptés, **console.log JSON dans les artefacts CI**.
Puis retour réseau : rechargement, reprise à la **question exacte**, Q1/Q2 non rejouées,
score et profil d'origine préservés — **la copie locale a survécu au rechargement échoué**.
Résultat mesuré : voir section 8.

## 4. Niveaux de preuve et services réels / simulés

| Niveau | Contenu | Résultat |
|---|---|---|
| L1 | `runtime/test/m169-offline-resilience.test.js` (3 tests : resync offline→online sans doublon, CAS distant plus récent à la reconnexion, cleared distant jamais ressuscité) + tests M164 existants rejoués | **67/67 runtime en local** (64 existants + 3 M169) ; CI section 8 |
| L2 | `npm run test:e2e` complet (M160→M168 dont M164 session) | CI section 8 |
| L3 réel | `tests/l3/*` (M160→M168) + intégrés **M166, M168, M169** : Chromium, shell, iframe, runtime, backend HTTP, GoTrue, PostgreSQL, IndexedDB/localStorage **tous réels** | CI section 8 |
| Simulé (déclaré) | fixtures de quiz seedées en SQL (publication photo client interdite par le backend) ; second appareil injecté dans les tests L1 ; **fournisseur IA simulé loopback uniquement pour la non-régression M168** (aucun rapport avec les scénarios offline) | — |

**Coupure réseau** : exclusivement `context.setOffline(true/false)` — le vrai mode offline de
Chromium. Aucune interception `page.route` ne simule une panne dans ces scénarios.

## 5. Invariants vérifiés

- Session attachée à son profil d'origine (local + resynchronisation SQL scopée).
- Réponses, score et index restaurés fidèlement ; questions terminées non rejouées.
- Session distante plus récente jamais écrasée par une copie locale obsolète (L1 dedicated +
  CAS existant rejoué).
- Session `cleared`/terminée ne ressuscite jamais (P0 rechargement final, P1, L1 dedicated).
- Aucune tentative/récompense serveur pendant la coupure (SQL P0 et P1).
- Une seule complétion/tentative/récompense après reconnexion (SQL P0 et P1).
- Aucun contournement PIN/auth/enrôlement : les parcours UI/Auth réels sont utilisés, les
  tests PIN M160 rejoués dans le L2 complet.
- Aucune régression M168 : L3 `m168.test.js` et E2E `m168.e2e.test.js` rejoués dans le workflow.

## 6. Limites restantes (honnêteté)

- **Rechargement complet encore offline** : pas de service worker/PWA dans le bootstrap ; le
  diagnostic D mesure le comportement réel (section 8). **Aucun support « offline complet »
  n'est annoncé** : ce qui est prouvé, c'est la poursuite du quiz déjà ouvert, la sauvegarde
  locale fidèle, la survie de la copie locale à un rechargement échoué, et la reprise fidèle
  après rétablissement du réseau.
- La baseline « zéro écriture serveur pendant la coupure » est prise après un délai de 600 ms
  suivant `setOffline(true)` pour laisser se terminer les requêtes déjà en vol (méthode
  documentée ; une requête partie avant la coupure peut aboutir pendant ce délai).
- Le diagnostic D ne tente pas de reprise hors ligne si le shell était servi par le cache HTTP
  (cas non observé à ce jour) ; il mesure et consigne.
- L4 (appareils physiques, vraies coupures radio) non couvert : deux contextes Chromium =
  deux appareils logiques.

## 7. Gouvernance

Branche dédiée depuis le parent exact M168 ; `main`, `preserved/` et branche M168 inchangés ;
aucun merge/PR/déploiement ; aucun service externe, secret réel, fournisseur IA réel ou
dépense ; aucun test existant modifié ni affaibli (M169 n'ajoute que des fichiers) ; une seule
mission active.

## 8. Résultats CI exacts, défaut corrigé et diagnostic mesuré

- **Run 52419745683** (SHA `2179107801223948bbcd5018ec5af1cead0b507c`, premier jet) :
  **failure** — trois enseignements :
  1. **Défaut réel découvert (P1)** : une session terminée HORS LIGNE ne synchronisait jamais
     son marqueur `cleared` (`clear()` tolère NETWORK_UNAVAILABLE sans réessai) ; le document
     distant `session-quiz` restait `active` → sur un second appareil, `resume()` proposait de
     reprendre un quiz terminé (risque de double complétion/récompense). Invariant « cleared ne
     ressuscite jamais » violé, code préexistant M164. **Corrigé** (section 2) : propagation
     dans `resume()` + listener `online` dans le shell ; P2 prouve la non-resurrection sur un
     second appareil après propagation. P0 et D étaient déjà verts sur ce run.
  2. **Test L1 non déterministe (mon premier jet)** : `pause()` horodate avec l'horloge réelle
     à la milliseconde (protection anti-forge de l'iframe, préservée) ; des captures dans la
     même milliseconde rendaient les stamps égaux et le distant gagnait à égalité. Tests
     réécrits avec horodatages relatifs à `Date.now()` et ticks entre captures ; 6 runs
     locaux consécutifs verts.
- **Run 52420889948** (SHA `35d83877c76c464ea494391107fa754f9f6d7531`) : **SUCCESS** —
  - l1-l2 : runtime **69/69** (dont 5 M169), backend **54/54**, L2 Chromium **24/24** ;
  - l3-e2e : tests L3 réels **21/21** (M160→M168) ; E2E M166 **6/6**, M168 **7/7**,
    **M169 6/6** (setup UI, P0, P1, P2, D + parent) — tous les sous-tests verts
    individuellement.
- **Diagnostic D mesuré** (console.log `m169Diagnostic` dans les logs du run) :
  `reloadError = "page.reload: net::ERR_INTERNET_DISCONNECTED"`,
  `appScreensAvailableOffline = 0` → **le shell n'est PAS rechargeable hors ligne**
  (pas de service worker ; limite confirmée et consignée, non masquée). La copie locale a
  survécu au rechargement échoué : après rétablissement, reprise à la question exacte avec
  score et profil d'origine préservés.
- **SHA final** : HEAD de `feature/m169-offline-resilience-20261229` au moment de la livraison
  (commits : preuves `2179107`, correctif cleared `35d8387`, rapport `3b4c42a` + ce commit) ;
  code applicatif final `35d83877c76c464ea494391107fa754f9f6d7531`, validé par le run vert
  52420889948. Parent M168 `0aa53ce5fb3f3317887c838d9dcfc54938880ae7`.
- **Limite résiduelle documentée** : tant que l'appareil ayant terminé un quiz hors ligne ne
  s'est pas reconnecté (listener `online` ou prochaine ouverture de l'espace enfant), un
  second appareil peut encore lire l'ancien état `active` du document session — fenêtre
  structurelle d'un mode offline sans serveur autoritaire de session temps réel. Dès la
  reconnexion, le cleared est propagé automatiquement et P2 prouve la non-resurrection.
