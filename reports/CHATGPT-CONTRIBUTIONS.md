# Registre des contributions de ChatGPT

Ce registre distingue les contributions préparées par ChatGPT des développements Vibe. Une contribution poussée n'est pas réputée intégrée au produit.

## 2026-12-29 — Similarité lexicale isolée des questions

- **Branche :** `prep/quiz-lexical-similarity-20261229`
- **Base :** livraison R5 Vibe `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- **Fichiers :** `backend/src/question-similarity.js`, `backend/test/question-similarity.test.js`
- **Objectif :** fournir un score lexical déterministe pour signaler des questions candidates à une revue de doublon.
- **Périmètre :** module pur non importé par le backend applicatif ; aucun changement d'entité, schéma, API, migration, donnée, authentification, synchronisation ou effacement.
- **Dépendances :** Node.js natif uniquement.
- **Risques / limites :** mesure lexicale, pas sémantique ; les synonymes et paraphrases peuvent échapper à la détection, tandis que des questions distinctes partageant beaucoup de mots peuvent être signalées. Aucun rejet automatique de question n'est autorisé par ce module. Le seuil par défaut n'est pas une décision pédagogique validée.
- **Tests :** `node --test backend/test/question-similarity.test.js` — 6 réussites, 0 échec, exécutés localement sur une copie des deux fichiers.
- **Statut :** codé et tests ciblés réussis ; non intégré, non branché à la génération, revue Vibe à effectuer avant toute utilisation produit.
