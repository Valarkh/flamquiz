# Cartographie et point d’intégration M151

## 1. Référence héritée de M149

M151 ne rouvre pas l’audit général des sources. Elle réutilise la cartographie M149, dont les empreintes ont été revérifiées, pour faire évoluer uniquement la preuve de réauthentification du prototype Identity.

| Source | Constats utiles | Décision |
|---|---|---|
| HTML `main`, blob `69966362ca213e763dcd708736890acb3a9fb38c` | `PROFIL='p1'`, `window.claude`, pas d’autorité parentale multi-méthode | Ne pas intégrer directement |
| M136/M138, blob `ee830ab51e730919773ea031a1a0a6c833544dba` | Référence produit distincte, profil `p1`, IndexedDB/outbox | Préserver sans modification |
| M111, blob `e4b26bba1840855d9d8bdb22749816b37871bdc5` | Mêmes limites d’identité malgré les améliorations de persistance | Ne pas choisir comme socle Identity |
| V5, HEAD `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d` | Concepts famille/propriétaire et authentification locale | Référence de conception seulement |
| V6 | Code non inspecté dans le périmètre M149/M151 | Aucune extraction et aucune réutilisation |

## 2. Empreintes applicatives conservées

- `FlamQuiz-vivante.html` : 227 924 octets, SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`.
- `index.html` : 328 octets, SHA-256 `2d40e2d2dd7305b132b3267d2b079eec856cdbda97d9f031335db8543c072650`.
- `sw.js` : 916 octets, SHA-256 `b19681fb48026efd07acbbeb396609bd6f6d39b51cc4f371d2fe4a6585f45c69`.
- `_headers` : 63 octets, SHA-256 `9beb987a862488deda774047fd492daca24fb70e6cd6f1fa5d9751d380404f66`.

Le test statique M151 revérifie ces quatre empreintes à chaque exécution.

## 3. Point d’intégration M151

Le prototype M149 est copié dans `prototype-local/m151-identity/`. Le répertoire `prototype-local/m149-identity/` et la branche `vibe/m149-identity-api-20261227` restent des références intactes.

Cette organisation évite d’écraser le prototype initial et permet de comparer directement :

- l’ancien objet déclaratif `currentProof` ;
- le nouveau port backend `reauthentication.issue()` / `consume()` ;
- l’identifiant opaque `reauthenticationProofId` consommé par le service.

Aucune source applicative historique n’est modifiée.

## 4. Livraison M151

- Branche dédiée : `vibe/m151-reauth-proof-7eb751`.
- Parent exact : commit M149 `52c8d8fadc2ced1649035035e7925472187d983b`.
- Voie GitHub API qualifiée en M150, avec arbre basé sur le parent, contrôle du SHA avant mise à jour, `force:false` et relecture des contenus.
- `main` reste à `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Aucun merge, déploiement, compte réel, secret OAuth ou backend public.
