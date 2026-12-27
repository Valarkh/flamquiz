# Prototype Identity M151

Évolution isolée du prototype M149 consacrée à la preuve de réauthentification serveur pour l’association et la dissociation d’identités. Le répertoire M149 et sa branche restent intacts. Toutes les données sont fictives et aucun service n’est contacté.

## Démarrer les tests

Prérequis : Node 22 ou supérieur, sans installation de dépendances.

```bash
cd prototype-local/m151-identity
npm test
```

La commande exécute les tests séquentiellement :

```bash
node --test --test-concurrency=1 test/*.test.js
```

## Changement principal

L’ancien objet client `currentProof` n’est plus accepté par `linkIdentity()` ou `unlinkIdentity()`. Le client doit obtenir un identifiant opaque auprès du backend :

1. `service.reauthenticate()` résout la session active et impose la même méthode que celle de la session ;
2. le port `reauthentication.issue()` vérifie le credential et émet une preuve liée au compte, à la session, à la méthode, à l’action, à son émission et à son expiration ;
3. `linkIdentity()` ou `unlinkIdentity()` transmet uniquement `reauthenticationProofId` ;
4. le port `reauthentication.consume()` authentifie et consomme atomiquement la preuve ;
5. le service revérifie tous les champs, la fenêtre de validité et la consommation avant toute mutation.

La confirmation explicite `LINK_IDENTITY` ou `UNLINK_IDENTITY` reste obligatoire. La dernière méthode ne peut pas être supprimée et aucun conflit ne fusionne les comptes ou familles.

## Organisation

- `CONTRACT.md` : contrat fonctionnel, ports, invariants et responsabilités backend.
- `CARTOGRAPHY.md` : référence M149 et justification de l’isolation M151.
- `src/contracts.d.ts` : types des entités et ports.
- `src/contracts.js` : validation des ports et helpers partagés.
- `src/identity-service.js` : orchestration Identity et validation des preuves.
- `src/simulated-reauthentication-adapter.js` : frontière backend fictive, horloge déterministe et consommation anti-rejeu.
- `src/google-oidc-adapter.js` : flux Google simulé Authorization Code + PKCE.
- `src/simulated-adapters.js` : autres doublures en mémoire.
- `test/reauthentication.test.js` : cas positifs, négatifs, rejeu et concurrence.
- `test/` : tests Node séquentiels et contrôles statiques.
- `TEST-REPORT.md` : commandes, résultats et limites.
- `MANIFEST.json` : chemins, tailles et SHA-256 des fichiers livrés.

## Limites

- Les adaptateurs simulés ne prouvent ni authentification réelle ni sécurité de production.
- Aucun stockage ou hachage de mot de passe implémenté.
- Aucune cryptographie maison, signature maison ou politique de session de production.
- La durée de cinq minutes est uniquement une valeur déterministe de simulation.
- Le cache anti-rejeu du service est un complément ; le backend réel doit garantir l’atomicité globale.
- Aucune validation OAuth serveur réelle, aucun compte, secret ou URI Google réel.
- Aucune intégration au HTML principal et Google OAuth n’est pas opérationnel.

## Livraison

Branche dédiée : `vibe/m151-reauth-proof-7eb751`, créée depuis le commit M149 `52c8d8fadc2ced1649035035e7925472187d983b` via GitHub API. La livraison utilise un arbre basé sur ce parent, un contrôle de concurrence, `force:false` et une relecture des contenus. `main` et la branche M149 ne sont pas modifiés.
