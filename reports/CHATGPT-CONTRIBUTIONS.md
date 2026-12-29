# Registre des contributions de ChatGPT

Ce registre distingue les contributions préparées par ChatGPT des développements Vibe. Une contribution poussée n'est pas réputée intégrée au produit.

## 2026-12-29 — Outil isolé de détection de proximité lexicale

- **Branche :** `prep/quiz-lexical-similarity-20261229`
- **Base :** livraison R5 Vibe `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- **Fichiers :** `backend/src/question-similarity.js`, `backend/test/question-similarity.test.js`, `backend/test/fixtures/question-similarity-corpus.json`, `.github/workflows/lexical-similarity-unit.yml`
- **Objectif :** normaliser des questions, calculer une proximité lexicale Dice et énumérer les paires candidates à revue dans un quiz.
- **Périmètre :** module pur non importé par le backend applicatif ; aucun changement d'entité, schéma, API produit, migration, donnée métier, authentification, synchronisation ou effacement.
- **Dépendances :** Node.js natif uniquement.
- **Comportement supplémentaire :** chaque paire candidate expose les marqueurs de contraste modifiés, notamment négations et nombres, afin qu'une ressemblance de surface ne masque pas un changement de sens.
- **Corpus :** 7 cas synthétiques : accents/ponctuation, permutation, nombre différent, négation contradictoire, changement numérique, questions différentes et paraphrase sémantique hors portée.
- **Risques / limites :** mesure lexicale, pas sémantique ; synonymes et paraphrases peuvent échapper à la détection. Des questions lexicalement proches mais contradictoires peuvent être signalées ; les marqueurs de contraste aident à les repérer sans prétendre résoudre leur sens. Les paires ne sont que des candidates à revue ; aucun rejet automatique ni seuil produit n'est décidé. Un seuil égal à zéro ne suffit pas à créer une candidate sans aucun recouvrement lexical.
- **Tests :** les 9 tests initiaux ont été exécutés sous Node et réussis avant les ajouts récents. Le 10e test (diagnostic des marqueurs de négation et de nombres) et le 11e test (seuil zéro et absence de recouvrement lexical) n'ont pas encore été exécutés dans Node ni en CI ; la récupération du dépôt dans le conteneur local a échoué faute d'accès réseau. Aucun résultat 10/10 ou 11/11 n'est revendiqué.
- **Statut :** codé et tests ciblés exécutés avec succès ; non intégré, non branché à la génération, workflow GitHub Actions dédié ajouté pour exécuter `npm run check` et toute la suite `npm run test:unit` du backend ; résultat CI à vérifier, revue Vibe à effectuer avant utilisation produit.
