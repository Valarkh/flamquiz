# Contribution ChatGPT — intégrité du catalogue des leçons

- Date : 2026-12-29
- Branche : `prep/lesson-catalogue-integrity-20261229`
- Base : R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- Fichiers ajoutés :
  - `backend/test/lesson-catalogue-integrity.test.js`
  - `.github/workflows/lesson-catalogue-integrity.yml`
  - `reports/PREPARATION-LESSON-CATALOGUE-INTEGRITY-20261229.md`
- Objectif : verrouiller par tests la taille et la répartition documentées du catalogue M165, l'unicité des identifiants, la cohérence de l'index, la validation des identifiants inconnus et l'immutabilité des entrées.
- Périmètre : tests de données statiques et workflow dédié uniquement ; aucun code applicatif, contrat, schéma, migration, authentification, synchronisation ou parcours runtime modifié.
- Limites : ces tests protègent l'intégrité structurelle du catalogue présent ; ils ne valident pas la pertinence pédagogique, la complétude des programmes scolaires ni l'alignement futur avec le jeu historique.
- Statut initial : contribution préparatoire isolée, en attente de CI et de revue Vibe avant toute intégration.
