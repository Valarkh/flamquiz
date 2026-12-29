# Registre des contributions de ChatGPT

Ce registre distingue les contributions préparées par ChatGPT des développements Vibe. Une contribution poussée n'est pas réputée intégrée au produit.

## 2026-12-29 — Outil isolé de détection de proximité lexicale

- **Branche :** `prep/quiz-lexical-similarity-20261229`
- **Base :** livraison R5 Vibe `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- **Fichiers :** `backend/src/question-similarity.js`, `backend/test/question-similarity.test.js`, `backend/test/fixtures/question-similarity-corpus.json`
- **Objectif :** normaliser des questions, calculer une proximité lexicale Dice et énumérer les paires candidates à revue dans un quiz.
- **Périmètre :** module pur non importé par le backend applicatif ; aucun changement d'entité, schéma, API produit, migration, donnée métier, authentification, synchronisation ou effacement.
- **Dépendances :** Node.js natif uniquement.
- **Risques / limites :** mesure lexicale, pas sémantique ; les synonymes et paraphrases peuvent échapper à la détection, tandis que des questions distinctes partageant beaucoup de mots peuvent être signalées. Les paires ne sont que des candidates à revue ; aucun rejet automatique ni seuil produit n'est décidé.
- **Tests :** 9 tests ciblés exécutés sous Node ; 9 réussites, 0 échec. Le corpus comprend 5 cas synthétiques, dont une paraphrase sémantique explicitement documentée comme hors portée.
- **Statut :** codé et tests ciblés exécutés avec succès sur une copie locale des sources et fixtures récupérées de cette branche ; non intégré, non branché à la génération, CI GitHub non exécutée, revue Vibe à effectuer avant utilisation produit.
