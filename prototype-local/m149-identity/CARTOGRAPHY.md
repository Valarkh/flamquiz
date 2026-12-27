# Cartographie et point d’intégration M149

## 1. Sources examinées

La cartographie directe réalisée dans M148 a été relue avec le rapport final M148 et confirmée par les empreintes locales M149.

| Source | Constats utiles | Décision |
|---|---|---|
| HTML `main`, blob `69966362ca213e763dcd708736890acb3a9fb38c` | `PROFIL='p1'`, `window.claude`, collection dérivée de `user.id()`, pas d’autorité parentale multi-méthode | Ne pas intégrer directement |
| M136/M138, blob `ee830ab51e730919773ea031a1a0a6c833544dba` | Référence produit distincte, profil `p1`, IndexedDB/outbox, dépendances fournisseur | Préserver sans modification |
| M111, blob `e4b26bba1840855d9d8bdb22749816b37871bdc5` | Mêmes limites d’identité malgré les améliorations de persistance | Ne pas choisir comme socle Identity |
| V5, HEAD `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d` | PBKDF2 Web Crypto, limitation des tentatives, famille/propriétaire et appartenance des profils | Référence de conception seulement |
| V6 | Authentification/appareils décrites dans les rapports, code non inspecté | Aucune extraction et aucune réutilisation |

Limites V5 confirmées : loopback, identifiant distinct de l’e-mail, pas de vérification d’e-mail ou OAuth, jetons de session bruts, cookie sans `Secure`, révocation multi-appareils inadaptée.

## 2. Empreintes applicatives revérifiées en M149

- `FlamQuiz-vivante.html` : 227 924 octets, SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`.
- `index.html` : 328 octets, SHA-256 `2d40e2d2dd7305b132b3267d2b079eec856cdbda97d9f031335db8543c072650`.
- `sw.js` : 916 octets, SHA-256 `b19681fb48026efd07acbbeb396609bd6f6d39b51cc4f371d2fe4a6585f45c69`.
- `_headers` : 63 octets, SHA-256 `9beb987a862488deda774047fd492daca24fb70e6cd6f1fa5d9751d380404f66`.

Le workspace contenait 90 fichiers hors `.git`, comme la référence, et aucun candidat local ou répertoire M149 avant création.

## 3. Point d’intégration retenu

Création d’un prototype neuf dans `prototype-local/m149-identity/`, sans modifier les fichiers applicatifs existants.

Justification :

- une intégration dans le HTML propagerait le profil global `p1` et la dépendance `window.claude` ;
- V5 ne satisfait pas DEC-028 sans refonte de l’authentification et des sessions ;
- V6 n’est pas une source inspectée autorisée ;
- un prototype isolé permet de tester les contrats sans risque de régression produit.

## 4. Contraintes de livraison

- Environnement courant conservé conformément à DEC-029.
- Aucun Git ou GitHub CLI dans le workspace.
- Branche distante existante : `vibe/m149-identity-api-20261227`.
- HEAD distant vérifié par connecteur : `7c66278daa1d6be77b0b0ef79eaebc4660657147`, identique à `main`.
- Aucun checkout local, commit, push, merge ou déploiement.
- Livraison ultérieure par ChatGPT via GitHub API après relecture du parent, contrôle de concurrence et vérification des contenus/SHA.
