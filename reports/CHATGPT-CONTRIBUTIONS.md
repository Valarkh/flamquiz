# Contributions ChatGPT — validation runtime

## Enveloppe de succès API stricte

- Branche : `prep/runtime-api-success-envelope-20261229`.
- Base : livraison P9-R6-D-A `vibe/p9-r6-d-a-conversion-family-634a74` @ `85bf097fc7b0544c24d405184fba103e9af8a2c5`.
- Fichiers applicatifs : `runtime/src/api-client.js`, `runtime/test/runtime.test.js`.
- CI : `52575804013` succès — syntaxe runtime et suite runtime complète, **107/107**.
- Validation élargie : `52575708813` succès — runtime **107/107**, backend **120/120**, Chromium L2 **42/42**, build Vite réussi.
- Correctif : une réponse HTTP 2xx n'est plus considérée comme réussie si son corps est vide, invalide, nul, un tableau, ou un objet sans `ok: true`. Le runtime renvoie alors `RuntimeApiError(API_RESPONSE_INVALID)`.
- Les erreurs HTTP non-2xx conservent leur statut et leur code typé, même si le corps d'erreur n'est pas du JSON valide.
- Tests ajoutés : JSON mal formé/vide/null, enveloppes manquantes ou incorrectes, corps d'erreur HTTP illisible.
- Incident CI corrigé : la première définition du workflow utilisait `npm ci` et un cache sur un lockfile runtime absent ; workflow ajusté pour exécuter directement les tests sans installation inutile. Le run final dédié est vert.
- Risque résiduel : tests L1 et intégration navigateur générale ; aucune preuve L3 Auth/PostgreSQL propre à cette modification. Pas de changement API serveur, schéma, Auth, synchronisation ou P9.
- État : préparation indépendante, non fusionnée et non déployée.
