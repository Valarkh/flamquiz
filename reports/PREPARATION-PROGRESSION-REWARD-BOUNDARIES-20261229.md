# Contribution ChatGPT — progression reward boundaries

- Date : 2026-12-29
- Branche : `prep/progression-reward-boundaries-20261229`
- Base : R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- Fichiers ajoutés :
  - `backend/test/progression-reward-boundaries.test.js`
  - `.github/workflows/progression-reward-boundaries.yml`
  - `reports/PREPARATION-PROGRESSION-REWARD-BOUNDARIES-20261229.md`
- Objectif : compléter les tests du moteur pur de projection sur la persistance des badges acquis, l'ordre canonique/dédoublonnage et les seuils exacts des paliers de personnalisation de révision.
- Périmètre : tests et workflow dédiés uniquement ; aucun code applicatif, contrat, schéma, migration, authentification, synchronisation ou parcours runtime modifié.
- Limites : tests synthétiques du moteur pur ; ne démontrent ni la persistance transactionnelle en base, ni les comportements sur appareil physique, ni une validation produit des seuils.
- Statut initial : contribution préparatoire isolée, en attente d'exécution CI et de revue Vibe avant toute intégration.
