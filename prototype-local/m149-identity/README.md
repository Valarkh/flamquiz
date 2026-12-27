# Prototype Identity M149

Prototype isolé et réversible du socle Identity Flam’Quiz correspondant à DEC-028. Il utilise uniquement des données fictives et ne contacte aucun service.

## Démarrer les tests

Prérequis : Node 22 ou supérieur, sans installation de dépendances.

```bash
cd prototype-local/m149-identity
npm test
```

La commande exécute :

```bash
node --test --test-concurrency=1 test/*.test.js
```

## Organisation

- `CONTRACT.md` : contrat fonctionnel, ports, invariants et responsabilités backend.
- `CARTOGRAPHY.md` : sources candidates et justification de l’isolation.
- `src/contracts.d.ts` : types des entités et ports.
- `src/contracts.js` : validation des ports et helpers partagés.
- `src/identity-service.js` : orchestration des cas d’utilisation Identity.
- `src/google-oidc-adapter.js` : flux Google simulé Authorization Code + PKCE.
- `src/simulated-adapters.js` : doublures en mémoire, uniquement pour les tests.
- `test/` : tests Node séquentiels et contrôles statiques.
- `TEST-REPORT.md` : commandes, résultats et limites des validations.
- `MANIFEST.json` : chemins, tailles et SHA-256 des fichiers livrés.

## Limites

- Aucun stockage ou hachage de mot de passe implémenté.
- Aucune politique de session ou cryptographie maison.
- Aucune validation OAuth serveur réelle.
- Aucun appel réseau, compte réel, secret ou URI Google réel.
- Aucune intégration au HTML principal.
- Google OAuth n’est pas opérationnel.

Les adaptateurs simulés ne doivent pas être déployés. Les responsabilités backend sont détaillées dans `CONTRACT.md`.

## Livraison

Aucun commit ou push local n’est effectué. Le paquet et le manifeste sont destinés à ChatGPT pour une livraison GitHub API atomique sur `vibe/m149-identity-api-20261227`, après vérification du HEAD parent `7c66278daa1d6be77b0b0ef79eaebc4660657147`, contrôle de concurrence et relecture des blobs.
