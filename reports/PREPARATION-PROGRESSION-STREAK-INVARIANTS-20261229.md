# Contribution ChatGPT — invariants de flamme et jours pédagogiques

- Date : 2026-12-29
- Branche : `prep/progression-streak-invariants-20261229`
- Base : R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- Fichiers ajoutés :
  - `backend/test/progression-streak-invariants.test.js`
  - `.github/workflows/progression-streak-invariants.yml`
  - `reports/PREPARATION-PROGRESSION-STREAK-INVARIANTS-20261229.md`
- Objectif : vérifier que plusieurs activités sur un même jour pédagogique ne gonflent pas la flamme, que l'ordre d'entrée des tentatives horodatées identiquement ne change pas la projection, et qu'un jour Paris manqué réduit la série d'un seul jour.
- Périmètre : tests ciblés du moteur pur M165 ; aucun code applicatif, contrat, schéma, migration, API ou parcours modifié.
- Limites : les tests ne valident pas la qualité du calcul de streak en présence de données métier malformées ni la concurrence d'écritures en base.
- Statut initial : contribution préparatoire isolée, CI à confirmer et revue Vibe requise avant intégration.
