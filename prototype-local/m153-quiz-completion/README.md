# M153 — Noyau de fin de quiz hors ligne idempotent

Prototype neutre, isolé et sans interface pour Flam’Quiz. Il démontre au niveau L0/L1 une tranche verticale complète : fin de quiz hors ligne, outbox durable, restauration serveur, rejeu idempotent, reçu ciblé et conservation des conflits.

## Démarrage

Node 22 ou supérieur est requis. Aucune installation de dépendance n’est nécessaire.

```bash
npm run check
npm test
```

Les tests utilisent exclusivement des données fictives, des ports simulés et aucune connexion réseau.

## Architecture

- `src/model.js` : validation des identifiants et réponses, calcul serveur du score, projection des résultats/récompenses, snapshots et reçus.
- `src/server-service.js` : autorisation, idempotence, conflits, transaction métier et restauration read-only.
- `src/offline-core.js` : enregistrement local durable, outbox, restauration avant envoi, rebase, rejeu séquentiel et ACK ciblé.
- `src/simulated-adapters.js` : doublures Node avec files partagées, copies rollback, horloge et identifiants déterministes.
- `src/canonical.js` : canonicalisation JSON et calcul d’empreintes via le port SHA-256.
- `src/contracts.d.ts` : contrats neutres des ports et structures.
- `CONTRACT.md` : contrat détaillé, garanties et limites.

Le client ne fournit jamais le score, les étoiles ou la progression faisant autorité. Le serveur recharge le quiz scopé, vérifie les réponses et calcule les effets métier. Les seuils de récompenses des fixtures sont une politique de prototype à valider, pas une règle produit universelle.

## Garanties testées en L1

- rejeu identique sans double résultat ou récompense ;
- dédoublonnage par `attemptId`, y compris avec un autre `operationId` ;
- conflits typés pour identifiants réutilisés avec un contenu différent ;
- rollback après interruption avant validation et à plusieurs points de la transaction ;
- score et quiz validés côté serveur, isolation famille/profil et conservation du profil d’origine après changement de profil (DEC-030/DEC-031) ;
- meilleur résultat par quiz, moyenne de chapitre à poids égal et exclusion des incomplètes ;
- snapshots monotones et quarantaine en cas de même révision avec contenu différent ;
- restauration serveur avant tout envoi et rebase de l’ancienne outbox ;
- conservation des conflits/rejets et ACK limité à l’opération confirmée ;
- deux onglets et deux appareils simulés sans perte silencieuse.

## Limites impératives

Les files et copies rollback simulées ne prouvent ni IndexedDB natif, ni D1, ni concurrence entre processus/isolates, ni multi-appareils réel. Aucun test L2/L3/L4 n’a été exécuté. Le prototype n’est pas intégré au HTML actif et ne doit pas être déployé.

Un adaptateur de production devra fournir de vraies transactions locales et serveur, une autorisation réelle et les contraintes d’unicité du backend. Un fallback localStorage sans transaction atomique est volontairement refusé.

Voir `TEST-REPORT.md` pour la matrice de preuves, `REPORT.md` pour le bilan et `MANIFEST.json` pour les tailles et empreintes.
