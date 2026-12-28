# M165 — Projection pédagogique certifiée serveur — Rapport final

Date : 2026-12-28. Mission unique active. Aucun merge, aucune PR, aucun déploiement.

## 1. Identification

- Travail préparatoire repris : branche `prep/progression-projection-engine-20261228` @ `264325afb4d2c03f85ba7bb7fb171e43bf97ce4a` (3 commits, 3 fichiers).
- Base : M164 `61e1ea0076a3a05abd5a00117ee332dfb4f895b4`.
- Branche de livraison : `feature/m165-progression-projection-20261228` (poussée seule).
- HEAD final code/tests : `bb4df38` (commits `1054ae7`, `5963192`, `bb4df38`), puis le présent rapport commité séparément.
- `main` intact ; `preserved/M136-M138/` intact.

## 2. Exécution du préparatoire et corrections

Tests préparatoires **exécutés pour la première fois** : 7/7 verts au départ, `check` syntaxique OK. Corrections et ajustements :

1. **Écart produit détecté (arbitrage requis, §7)** : le moteur prep calcule l'éligibilité des badges leçons sur le meilleur score de tous les temps (`everBest`), alors que le comportement historique documenté utilise `stars.done` (meilleur score **courant**, remis au score de la tentative après 30 jours). Correctif : paramètre explicite `badgeBasis: "current" | "ever"`, **défaut `"current"` = historique documenté**, `"ever"` conservé sur option. Le test prep n°5, qui encodait `everBest` sans arbitrage, a été réécrit pour vérifier les deux bases.
2. Test L3 : format de réponse de publication réel (`{ok:true, quiz:{quizVersion…}}`) et seed SQL photo avec `points:1` (format `normalizeQuiz`).

## 3. Identifiants stables du catalogue de leçons

- Catalogue **extrait par introspection Chromium réelle** de `BANK` (pas de parsing fragile) : **56 leçons** (6e : 33, Seconde : 23), figé dans `backend/src/lesson-catalogue.js`.
- `lessonId` = slug déterministe de (niveau, matière, chapitre, titre) via `runtime/src/lesson-id.js`, **indépendant des questions générées** ; miroir inline dans le jeu historique avec **test L1 de non-dérive**.
- Vérifié : 0 doublon, longueur max 73/128, format `[A-Za-z0-9._:-]{1,128}`.
- Cohérence avec les seuils historiques : **10 leçons de maths 6e = badge `em`, 7 de français = `ef`, 33 leçons 6e = `ea`/`ex`**.

## 4. Métadonnées pédagogiques des versions immuables

- Migration `20261228050000_m165_progression.sql` : `quiz_versions.lesson_id` (nullable, contrainte de format).
- `normalizeQuiz` accepte `lessonId` optionnel (jamais déduit du titre côté serveur), inclus dans le hash de version ; déduplication et `updateQuizMetadata` préservent `lesson_id`.
- Le pont `claude-compat` propage `lessonId` ; le jeu historique enrichit les quiz `train` depuis `TH()` dans `end()` (preuve L2 : un vrai entraînement « Calcul » publie `6e.maths.nombres-et-calculs.calcul`).

## 5. Alimentation exclusive serveur

`buildProfileRows` joint `attempts` (vérifiées, jointes à `operations`), `quiz_versions` (versions immuables) et `reward_events` (récompenses calculées serveur) puis appelle `buildProgressionProjection`. **Aucune valeur client** (scores, étoiles, badges, timestamps) n'intervient. Preuve L3 : un `lessonId` forgé hors catalogue est accepté à la publication (format valide) mais **ignoré par le moteur** — aucune progression inventée.

## 6. Extension additive de la projection

- `createSnapshot` (model.js partagé) ajoute `data.progression` **uniquement si présent** ; sans lui, le format historique est strictement identique (test L1 : clés exactes vérifiées).
- `completedQuizIds`, `bestPercentByQuiz`, `chapterAverages`, `starsTotal` inchangés — prouvé en L1 et en L3 réel sur les mêmes snapshots.
- Les validateurs existants acceptent le champ additionnel et vérifient le digest.

## 7. Badges et arbitrage requis

Les **19 badges** et leurs seuils sont préservés (q1/q10/q50, j5/j30, p1/p10, u1/u10, s25/s100, r1/r10/r30, e3, em, ef, ea, ex) ; flamme et cadeaux (avatars 0/1/3/7/14/30, couleurs 0/2/5/10/20) repris à l'identique. Preuves L3 réelles : `q1` et `p1` certifiés serveur, entraînement exclu des compteurs photo (comportement historique `stats()`).

**Arbitrage owner nécessaire** : base d'éligibilité des badges leçons après reset 30 jours — `current` (défaut livré, historique strict) ou `ever` (moteur prep, plus généreux). Tant que l'arbitrage n'est pas rendu, le défaut reste l'historique documenté.

## 8. Séparation historiques non vérifiés / certifiés et raccordement UI

- **Certifié** : `data.progression`, `data.projection`, `history`, `rewardEvents` (serveur).
- **Non vérifié** : `stars.log` local et document `etoiles` client du jeu iframe (entrées `pending`, CAS client) — le jeu historique continue de les utiliser pour **ses propres écrans** (choix de non-régression, bascule à arbitrer).
- **Interface parent** (`runtime-app`) : nouveau panneau « Progression certifiée par le serveur » alimenté **exclusivement** par `getProfileSnapshot(...).data.progression`. Preuve L2 : des valeurs locales forgées (999 étoiles, 3 badges) sont ignorées au profit des valeurs serveur.

## 9. Résultats des tests

- **L1** : backend **29/29** (18 existants + 8 moteur + 3 snapshots) ; runtime **54/54** (50 + 4 lesson-id/catalogue/miroir). `check` OK des deux côtés.
- **L2 Chromium réel** : M165 **2/2** (panneau certifié ignorant le local ; entraînement réel publiant le bon `lessonId`) + **non-régression 14/14** (pin 4, m163-game 2, m164-session 6, runtime-app 2).
- **L3 CI réelle** : run `52321268617` **success**, 4/4 — M160, M163, M164 (non-régression) et **M165** : `lesson_id` persisté, leçon `currentBest 8` explorée/maîtrisée, entraînement hors compteurs photo, projection historique intacte, `lessonId` forgé ignoré, badges `q1`/`p1` certifiés, étoiles = récompenses serveur, isolation inter-familles 403.

## 10. Limites et arbitrages restants

1. **Arbitrage `badgeBasis`** (current vs ever) — §7.
2. Les compteurs leçons agrègent **tous les niveaux** (le lessonId préfixé par niveau évite les collisions) ; l'historique ne comptait que le niveau courant (`TH()`). Arbitrage si un filtrage par niveau du profil est souhaité (nécessite de stocker le niveau côté serveur).
3. Les écrans du jeu iframe (badges, leçons explorées) utilisent encore l'historique local non vérifié ; seule l'interface parent affiche le certifié. Bascule à arbitrer.
4. L2 = backend simulé ; L3 = sans navigateur. Jonction Chromium + backend réel toujours ouverte.
5. Pas de preuve L4 appareils réels.

## 11. Confirmations

`main` intact, aucune PR/fusion/déploiement, aucun service payant, règles de récompenses inchangées, tests existants non affaiblis (tous verts), sources historiques préservées.
