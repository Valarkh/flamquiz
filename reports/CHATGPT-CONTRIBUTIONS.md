# Registre des contributions de ChatGPT

Ce registre distingue les contributions préparées par ChatGPT des développements Vibe. Une contribution poussée n'est pas réputée intégrée au produit.

## 2026-12-29 — Outil isolé de détection de proximité lexicale

- **Branche :** `prep/quiz-lexical-similarity-20261229`
- **Base :** livraison R5 Vibe `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- **Fichiers :** `backend/src/question-similarity.js`, `backend/test/question-similarity.test.js`, `backend/test/fixtures/question-similarity-corpus.json`, `.github/workflows/lexical-similarity-unit.yml`, `reports/CHATGPT-CONTRIBUTIONS.md`
- **Objectif :** normaliser des questions, calculer une proximité lexicale Dice et énumérer les paires candidates à revue dans un quiz.
- **Périmètre :** module pur non importé par le backend applicatif ; aucun changement d'entité, schéma, API produit, migration, donnée métier, authentification, synchronisation ou effacement.
- **Dépendances :** Node.js natif uniquement.
- **Comportement supplémentaire :** chaque paire candidate expose les marqueurs de contraste modifiés, notamment négations et nombres, ainsi que leur présence séparée dans la question gauche et la question droite (`contrastBySide`). Le mot `plus` est volontairement exclu des marqueurs automatiques, car il peut être un opérateur arithmétique (« 4 plus 5 ») ou un marqueur de sens (« plus grand »).
- **Corpus :** 7 cas synthétiques : accents/ponctuation, permutation, nombre différent, négation contradictoire, changement numérique, questions différentes et paraphrase sémantique hors portée.
- **Risques / limites :** mesure lexicale, pas sémantique ; synonymes et paraphrases peuvent échapper à la détection. Des questions lexicalement proches mais contradictoires peuvent être signalées ; les marqueurs de contraste aident à les repérer sans prétendre résoudre leur sens. Les paires ne sont que des candidates à revue ; aucun rejet automatique ni seuil produit n'est décidé. Un seuil égal à zéro ne suffit pas à créer une candidate sans aucun recouvrement lexical.
- **Tests :** le workflow dédié `Lexical similarity isolated tests` a réussi sur le commit `53765cf2dc0d1ea69c60e76d14016797d28accc6` (tentative 2, run `52522624242`). Les étapes `npm ci`, `npm run check` et la suite complète `npm run test:unit` du backend sont toutes réussies. Le fichier contient 11 tests ciblés de similarité ; le workflow confirme la suite complète, sans publier un décompte séparé des tests de ce fichier.
- **Statut :** code isolé ; une extension `contrastBySide` localise les marqueurs dans chaque question. La CI a révélé une ambiguïté du mot `plus` dans les opérations arithmétiques ; il a été retiré de la liste des marqueurs automatiques. Une nouvelle exécution CI est attendue. Non intégré, non branché à la génération, revue Vibe à effectuer avant utilisation produit. Le commit de mise à jour de ce registre déclenchera une nouvelle exécution CI.
