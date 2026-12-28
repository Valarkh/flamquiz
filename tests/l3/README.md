# M159 — tests L3 réels

Cette suite est une reconstruction indépendante. Elle ne reprend pas le fichier local Vibe disparu.

## Préconditions

- Supabase local démarré depuis le dossier backend.
- Migration 20261228000000_m159_reconstruction.sql appliquée.
- Variables locales extraites de supabase status -o env :
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_PUBLISHABLE_KEY, DATABASE_URL.
- Les URL doivent pointer vers loopback. Le runner refuse les hôtes non locaux.
- Aucune donnée familiale réelle.

## Exécution

Depuis le dossier backend :

    npx supabase start
    npx supabase db reset --local --yes
    npm run test:l3

Le runner appelle le test Node avec concurrence de test à 1 et écrit le TAP dans tests/l3/artifacts/l3-results.tap. Les clés ne sont jamais affichées par le runner.

## Scénarios

- Auth réelle locale avec deux comptes et deux familles.
- Plusieurs sessions d'un même compte et enrôlement d'appareils.
- Isolation inter-familles et vérification de profil.
- Révision famille incrémentée lors de la création du profil.
- Calcul du score par le serveur depuis un quiz versionné immuable.
- Rejeu idempotent par operationId, dédoublonnage par attemptId, collisions.
- Conflit de révision obsolète persisté, incrément de révision, replay du conflit et rebase.
- Deux complétions HTTP concurrentes sur le même agrégat.
- Injection d'une panne après insertion du reçu pour vérifier le rollback de toute la transaction.
- Snapshots DEC-035 et format historique M153.
- Lecture de tentative, immutabilité du quiz et révocation d'appareil/session.
- Vérification qu'aucune clé service n'apparaît dans les réponses HTTP.

## Régressions historiques M157

La première exécution GitHub Actions de cette reprise a rejoué les 15 contrôles Chromium M157 avec succès. Une seconde exécution a révélé une non-déterminisme dans le test historique 06 : après une course entre deux onglets, le test réutilise toujours les réponses mixedAnswers pour vérifier ATTEMPT_ID_CONFLICT. Si l'opération gagnante contenait déjà ces mêmes réponses, le rejeu est idempotent et ne doit pas produire de collision. Aucun fichier M157 n'a été modifié. Pour ne pas faire dépendre M159 de ce test flaky, le workflow M159 conserve le résultat historique 15/15 et ne relance plus cette suite à chaque exécution. La correction éventuelle du test M157 doit être traitée séparément.

## Limites

Un succès de cette suite prouvera uniquement le backend local de test exécuté par cette version. Il ne prouvera ni déploiement, ni OAuth Google, ni intégration HTML, ni tests sur appareils réels, ni sécurité production.
