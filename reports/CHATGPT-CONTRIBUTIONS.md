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
- **Tests :** le workflow dédié `Lexical similarity isolated tests` a réussi sur le commit `3efc9cbc4f90dd35350a6f9db86a3e76c72026a2` (run `52523313474`). Les étapes `npm ci`, `npm run check` et la suite complète `npm run test:unit` du backend sont toutes réussies. Le fichier contient 11 tests ciblés de similarité ; le workflow confirme la suite complète, sans publier un décompte séparé des tests de ce fichier.
- **Statut :** code isolé et CI réussie sur le commit indiqué. Le mot `plus` a été retiré des marqueurs automatiques pour éviter les faux positifs arithmétiques. La contribution n'est pas intégrée et n'est pas branchée à la génération ; revue Vibe nécessaire avant toute utilisation produit.
