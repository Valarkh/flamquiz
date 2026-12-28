# État du runtime indépendant — 28/12/2026

## Branche et garde-fous

- Branche : `feature/runtime-independent-20261228`.
- Commit de validation : `28ae8ff5d7af9a6dd7d572371ff526981eff9444`.
- `main` : `7c66278daa1d6be77b0b0ef79eaebc4660657147`, non modifiée.
- Aucun merge, aucune PR, aucun déploiement, aucun fournisseur IA ou hébergement distant configuré.
- Aucun compte familial réel ni aucune donnée Claude réelle utilisés.

## Travail intégré

- Enveloppe web parent et sélection de profil autour de la copie M136/M138 ; 74 illustrations conservées.
- Pont de compatibilité remplaçant les capacités historiques `sample`, `db` et `user`.
- Publication de versions de quiz immuables par famille/profil.
- Complétion M153 raccordée au backend via un outbox IndexedDB durable, restauration serveur avant envoi, rebase et reçus idempotents.
- Résultat de quiz affiché à partir de l'historique confirmé par le serveur ; en attente hors ligne, aucune récompense n'est accordée localement.
- Politique serveur de récompense : une fois par quiz et par jour, étoile de base, bonus à 75 %, bonus de nouveau record, aucun gain pour un quiz bonus. Fuseau par défaut `Europe/Paris`, configurable par `REWARD_TIME_ZONE`.
- Les documents ne peuvent pas imposer le total d'étoiles ni le meilleur score : ces valeurs sont dérivées des agrégats/tentatives serveur.
- Les snapshots de conflit sont préservés dans les erreurs API afin que le noyau M153 puisse conserver et rebaser les opérations.

## Validation

### Runtime indépendant — run [#52291557889](https://github.com/Valarkh/flamquiz/actions/runs/52291557889)

- Commit testé : `28ae8ff5d7af9a6dd7d572371ff526981eff9444`.
- Runtime : 21/21.
- Backend : 12/12.
- Build Vite : succès.
- Chromium : 2/2 tests smoke.
- Run : `success`.

### M159 L1/L2/L3 — run [#52291558010](https://github.com/Valarkh/flamquiz/actions/runs/52291558010)

- Commit testé : `28ae8ff5d7af9a6dd7d572371ff526981eff9444`.
- M153 L1 : 53/53.
- M157 L2 : 15/15 deux fois consécutivement dans Chromium 161.0.8219.4 / Playwright 1.66.1.
- M159 L3 : Supabase Auth local réel et PostgreSQL local réel, 2/2 tests TAP.
- Migrations, arrêt de Supabase et upload de l'artefact de preuves : succès.
- Run : `success`.
- Artefact : `m159-l3-evidence-52291558010-1`, ID `18048681346`.

## Limites explicites

- Les validations L2/L3 sont locales à Chromium et à l'environnement Supabase/PostgreSQL du runner GitHub Actions ; aucun service distant ni compte réel.
- Le journal historique, les badges, la flamme et certains états d'entraînement restent partiellement liés aux documents de compatibilité. Leur réconciliation complète avec l'historique serveur reste à terminer.
- Les quiz sans version serveur doivent être publiés avant une complétion hors ligne.
- L'export/import des données Claude n'est pas réalisé.
- PIN enfant, OAuth Google, tests multi-appareils réels, appareils physiques, migration de données réelles, sauvegarde/restauration de production, revue sécurité préproduction et déploiement restent hors validation.

Ce rapport décrit un prototype intégré et testé, pas une version prête pour les familles.
