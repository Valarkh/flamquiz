# Contributions ChatGPT — progression calendar boundaries

## 2026-12-29 — tests de frontières calendaires de la progression

- Branche : `prep/progression-calendar-boundaries-20261229`
- Base : R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- Fichiers ajoutés :
  - `backend/test/progression-calendar.test.js`
  - `.github/workflows/progression-calendar-unit.yml`
  - `reports/CHATGPT-CONTRIBUTIONS.md`
- Objectif : compléter les tests du moteur pur `buildProgressionProjection` sur les transitions heure d'été/hiver de `Europe/Paris`, et vérifier que le fuseau explicitement configuré prime sur celui de l'hôte.
- Couverture : passage à l'heure d'été, retour à l'heure d'hiver, heure répétée à l'automne, plusieurs tentatives sur une même journée, comparaison Paris/UTC, rejet d'un fuseau IANA invalide.
- Périmètre : tests et workflow uniquement ; aucun code applicatif, schéma, migration, authentification, synchronisation, effacement, IA ou parcours runtime modifié.
- Tests : workflow GitHub Actions dédié ; 6 tests calendaires validés par le run 52539765669. Extension supplémentaire : frontière exacte de réinitialisation de progression d'une leçon (29 jours conserve le meilleur courant ; 30 jours le réinitialise, tout en gardant everBest). Commit de cette extension : c027879bb3abd82ef9c7b0a9e03c8e04abe8de90 ; CI correspondante à vérifier.
- Statut : contribution préparatoire isolée, non intégrée ; revue Vibe à effectuer avant toute intégration.
