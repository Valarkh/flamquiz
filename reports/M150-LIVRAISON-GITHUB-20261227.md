
# Rapport final M150 — livraison GitHub du prototype M149

Date : 27 décembre 2026  
Statut : **terminée — livraison vérifiée depuis GitHub**

## Identification

- Branche : `vibe/m149-identity-api-20261227`.
- Commit créé : `52c8d8fadc2ced1649035035e7925472187d983b`.
- Parent : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Arbre : `a7f1a6260c082eecaf8825baf40d04724af37f09`.
- Méthode : `gh api` uniquement, blobs/tree/commit puis référence avec `force:false`.

## Contrôles locaux

- Hostname : `0ca3c883-3222-4636-a6de-9c697ea1421a`.
- `boot_id` : `0afb521e-f563-441d-af9f-2807962b8a0e`.
- Namespace PID : `pid:[4026532137]`.
- Archive locale : 21 755 octets, SHA-256 `e2252cc3ec85cc8327dbb8d942dd29eac149815e9c26551d75abf9eb8a604733`.
- 16 sources et manifeste tous conformes ; aucun fichier manquant ou non listé.
- Archive locale : 17 entrées conformes aux sources.

## Preuves distantes

- SHA relu immédiatement avant publication : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- 18 fichiers relus depuis GitHub, tailles et contenus identiques aux sources locales.
- Archive distante : 21 755 octets et même SHA-256 ; blob `7c186295ebd76423d8d9192f343b9a9622af07ed`.
- Manifeste distant : 16 entrées validées ; archive distante : 17 entrées validées.
- `compare` : `ahead`, `ahead_by=1`, 18 ajouts exacts, aucune modification/suppression.
- `main` après publication : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.

## Difficultés et limites

Aucune difficulté bloquante. Aucun fetch/checkout local, force push, merge, déploiement ou PR. M150 n’a pas relancé les tests fonctionnels ; M151 les a ensuite rejoués avec 47/47 succès. La livraison ne constitue pas une validation backend ou production.

[Fiche M150](../missions/M150-LIVRAISON-GITHUB-M149.md) · [Commit](https://github.com/Valarkh/flamquiz/commit/52c8d8fadc2ced1649035035e7925472187d983b).
