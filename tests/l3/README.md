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

La suite Chromium M157 est maintenant exécutée par le workflow M159, sur la branche de stabilisation.

- Le test 05 conserve l'enqueue simultané entre deux onglets réels partageant la même base IndexedDB.
- Le test 06 est séquentiel : il vérifie qu'un `operationId` réutilisé avec un contenu différent produit `OPERATION_ID_CONFLICT`, puis qu'un `attemptId` réutilisé avec un autre contenu produit `ATTEMPT_ID_CONFLICT`.
- Les 15 contrôles Chromium ont réussi deux fois consécutivement sur le run GitHub Actions `52282080469` (Playwright 1.66.1, Chromium 161.0.8219.4).

La correction sépare le test de concurrence et le test de collision. Elle ne modifie pas le comportement du stockage ni les sources historiques de M153/M157.
