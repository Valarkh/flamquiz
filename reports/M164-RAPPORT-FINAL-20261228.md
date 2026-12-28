# M164 — Sauvegarde et reprise complète du quiz en cours — Rapport final

Date : 2026-12-28. Mission unique active. Aucun merge, aucune PR, aucun déploiement.

## 1. Identification

- Branche de référence : `feature/m163-m136-runtime-packaging`.
- **SHA parent exact** : `dd162e54732ff16e66435ead07b36f0d2f7f97e3` (HEAD M163 accepté).
- Branche de livraison : `feature/m164-quiz-session-resume-20261228` (poussée seule, sans PR).
- **HEAD final code/tests** : `61e1ea0076a3a05abd5a00117ee332dfb4f895b4`, puis le présent rapport commité séparément.
- `main` intact (vérifié à distance : `7c66278daa1d6be77b0b0ef79eaebc4660657147`).
- `preserved/M136-M138/` **non modifié** (aucun fichier de cette arborescence dans le diff).

## 2. Fichiers modifiés / ajoutés

Modifiés (5) :
- `runtime/src/quiz-session.js` — file sérielle, fraîcheur, clear non-ressuscitant, resynchronisation.
- `runtime/src/index.js` — exports du store et du protocole.
- `runtime/package.json` — `check` étendu aux nouveaux modules.
- `runtime-app/src/main.js` — écoute du canal session, sauvegarde continue, reprise par message, snapshot avant changement de profil.
- `runtime-app/public/legacy/index.html` — émission d'état au fil du quiz, reprise fidèle dans `play()`, signaux fin/abandon, script du protocole v1.

Ajoutés (6) :
- `runtime/src/session-protocol.js` — contrat versionné (validation, acceptation parent/iframe).
- `runtime/test/session-protocol.test.js` — L1 protocole (6 tests).
- `runtime/test/quiz-session.test.js` — L1 store (8 tests).
- `runtime-app/test/m164-session.e2e.test.js` — L2 Chromium réel (6 tests).
- `tests/l3/m164.test.js` — L3 backend réel.
- `.github/workflows/m164-session-l3.yml` — CI L3 (M160 + M163 + M164).
- `reports/M164-RAPPORT-FINAL-20261228.md` — présent rapport.

## 3. Cartographie de l'état réel du jeu (inspection préalable)

Dans `play(quiz)` du jeu historique : `i` (index de question), `score`, `answers[]` (index du choix par question, null si non répondu), `picked` (choix courant, déduit de `answers[i]`), `fini`. L'explication d'une question est affichée dès que `picked >= 0` : elle est donc déduite des réponses, sans état supplémentaire. Transitions : démarrage via `play(quiz)` (quiz sauvegardé ou généré train/rev/bonus), bouton Pause → overlay « Reprendre / Quitter le quiz » (abandon sans complétion), fin via `end()` → `completeQuiz(quiz, answers)` puis écran de fin (« Recommencer » relance `play`, « Retour à l'accueil »). Constat M163 confirmé : `currentQuizState` du parent n'était jamais alimenté par l'iframe.

## 4. Contrat de session retenu (version 1, documenté dans `runtime/src/session-protocol.js`)

Messages `postMessage` same-origin, enveloppe `{v:1, type:"flamquiz:session:<type>", profileId, ...}` :

| Type | Sens | Charge |
|---|---|---|
| `hello` | iframe → parent | — (annonce de disponibilité) |
| `state` | iframe → parent | `state` complet : `sessionVersion`, `status`, `profileId`, `quizId`, `title`, `quiz` (questions incluses), `questionIndex`, `answers[]`, `score`, `updatedAt` |
| `snapshot-request` | parent → iframe | — (l'iframe répond immédiatement par `state`) |
| `resume` | parent → iframe | `state` à restaurer (uniquement `status:"active"`) |
| `end` | iframe → parent | `outcome:"finished"|"abandoned"` |

Vérifications des deux côtés : `event.source` (iframe attendue / parent), `event.origin` (même origine), `profileId` (profil actif parent / PROFIL de l'iframe), version et schéma stricts (`isValidSessionState` : index bornés, réponses dans les choix, score coherent, quiz complet). Un `state` dont le `profileId` diffère de l'enveloppe est refusé. Émis à chaque transition (démarrage, réponse, question suivante) : la sauvegarde est continue, pas seulement au changement de profil.

Persistance : réutilisation exclusive de `createQuizSessionStore` (document profil unique `session-quiz` + copie locale localStorage par profil) — **aucun deuxième système de session**. Écritures sérialisées par une file, dédoublonnées par contenu côté parent. Hors ligne : copie locale datée ; à la reconnexion le local plus récent est repoussé (CAS sur la révision lue). Une session distante strictement plus récente n'est jamais écrasée. `clear()` laisse un marqueur `status:"cleared"` local et distant : une session terminée ou abandonnée ne ressuscite pas. La reprise ne crée **aucune** tentative serveur : seule `end()` appelle `completeQuiz`, le score et les récompenses restent calculés serveur (règles inchangées).

## 5. Résultats des tests

**L1 (local)** : `runtime` **50/50** (`npm test`), dont 14 nouveaux tests M164 — protocole (versionnage, schémas invalides, source/origine/profil forgés refusés des deux côtés) et store (persistance, plus-récent-gagne, resynchronisation, refus inter-profils local et distant, clear non-ressuscitant y compris hors ligne, file anti-course, aucune complétion déclenchée). `backend` 18/18 + `check` OK (inchangé).

**L2 (Chromium réel 161, Playwright 1.66, backend simulé par mocks — niveau L2 assumé)** : `m164-session.e2e.test.js` **6/6** :
1. Changement de profil en plein quiz → Bob ne voit rien → retour Alice → reprise exacte de Q2, Q1 non rejouée, score final 3/3, **une seule** opération de complétion.
2. Rechargement de page → reprise à la même question, réponses conservées, une seule tentative.
3. Coupure réseau → sauvegarde locale, rechargement, reprise hors ligne, retour réseau → resynchronisation attribuée au bon profil, une seule tentative.
4. Session terminée → aucun bandeau de reprise après rechargement.
5. Abandon (Pause → Quitter) → aucune résurrection après rechargement.
6. Isolation du canal : messages forgés (mauvaise source, autre profil, schéma invalide) → aucune sauvegarde.

Non-régression L2 : `pin.e2e` 4/4, `m163-game` 2/2, `runtime-app.e2e` 2/2 — **8/8 inchangés**.

**L3 (GitHub Actions, vrai GoTrue + PostgreSQL + backend + runtime)** : run `52318091893`, **conclusion `success`**, head SHA `61e1ea0076a3a05abd5a00117ee332dfb4f895b4` — `ok 1` M160 (non-régression), `ok 2` M163 (non-régression), `ok 3` **M164 session de quiz** : document `session-quiz` persisté pour le bon profil, reprise sur un second appareil, refus `QUIZ_SESSION_FOREIGN_PROFILE`, session distante plus récente préservée, **CAS réel** (409 `DOCUMENT_REVISION_CONFLICT` sur révision obsolète), clear puis resume null, lecture inter-familles refusée (403), **0 tentative et 0 récompense créées** par le cycle de session. Storage local en mémoire déclaré ; tout le reste est réel.

## 6. Limites et risques restants

1. **Jonction L2+L3 non faite** : L2 simule le backend, L3 ne porte pas le navigateur. La chaîne Chromium + backend réel reste à prouver (mission future/L4).
2. Le **combo** de bonnes réponses n'est pas restauré à la reprise (élément cosmétique du jeu, sans effet sur score ni récompenses serveur).
3. Sauvegarde continue : pas de temporisation, seulement un dédoublonnage de contenu — un quiz long produit plusieurs écritures serveur (sérialisées, CAS) ; une temporisation pourra être ajoutée si la charge le justifie.
4. Comportement historique conservé : l'overlay « astuce du jour » (`.tip`) bloque le bouton Pause tant qu'il est ouvert (le test L2 le ferme comme le ferait l'enfant).
5. La reprise d'une question déjà répondue réaffiche son explication (fidèle à l'original) ; il n'existe pas de navigation arrière vers les questions précédentes (absente du jeu historique).
6. Pas de preuve L4 (appareils réels) ; la reprise hors ligne suppose la session parent et l'appareil enrôlé, et ne contourne jamais le PIN (le parcours d'ouverture de profil est inchangé).

## 7. Confirmations

- `main` intact, aucune PR, aucune fusion, aucun déploiement, aucun service payant ajouté.
- `preserved/M136-M138/` intact ; seule la copie dérivée `runtime-app/public/legacy/index.html` a été adaptée.
- Règles de récompenses et backend inchangés ; tests existants non modifiés et tous verts.
- Un seul système de session (store M160 étendu), contrats DEC-032/DEC-035 respectés (attribution serveur, CAS, révisions).

## 8. Statut

Objectif atteint sur le périmètre demandé : pause et reprise réellement fonctionnelles, sans perte de progression, avec attribution garantie au profil d'origine, preuves L1/L2/L3 à l'appui. Restent ouvertes les limites de la section 6, notamment la jonction Chromium + backend réel, soumis à votre arbitrage pour une mission ultérieure.
