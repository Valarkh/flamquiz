# Contribution ChatGPT — frontières du calcul des récompenses

- Date : 2026-12-29
- Branche : `prep/reward-calculation-boundaries-20261229`
- Base : R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- Fichiers ajoutés :
  - `backend/test/reward-calculation-boundaries.test.js`
  - `.github/workflows/reward-calculation-boundaries.yml`
  - `reports/PREPARATION-REWARD-CALCULATION-BOUNDARIES-20261229.md`
- Objectif : verrouiller les frontières du calcul pur des étoiles : seuil inclusif de 75 %, première tentative sans record, égalité au meilleur score, score nul, bonus, récompense journalière déjà accordée et entrées invalides.
- Périmètre : tests ciblés et workflow dédié ; aucune modification du moteur de récompenses, des tables, migrations, API ou parcours applicatifs.
- Limites : ces tests couvrent la fonction de calcul isolée ; ils ne démontrent pas les contraintes concurrentes ni l'unicité de la récompense journalière en base, qui relèvent des tests d'intégration PostgreSQL.
- Statut initial : contribution préparatoire isolée, en attente de CI et de revue Vibe avant toute intégration.
