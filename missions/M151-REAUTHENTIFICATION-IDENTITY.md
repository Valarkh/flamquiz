
# M151 — Renforcement de la preuve de réauthentification Identity

- **Statut : terminée — prototype renforcé, livré et relu ; backend réel hors périmètre.**
- **Date :** 27 décembre 2026.
- **Responsable :** Mistral Vibe, sur autorisation explicite du propriétaire.
- **Branche de référence préservée :** `vibe/m149-identity-api-20261227` à `52c8d8fadc2ced1649035035e7925472187d983b`.
- **Branche M151 :** `vibe/m151-reauth-proof-7eb751`.
- **Parent M151 :** `52c8d8fadc2ced1649035035e7925472187d983b`.
- **Commit M151 :** `cbadbb1e401d3ac82723d227ba70b131b1fd1d27`.
- **Arbre M151 :** `6a8dade9d59ecef4e4c689389ad82249bf151c37`.

## Objectif et périmètre

Remplacer l’objet déclaratif `currentProof` par une preuve opaque émise et consommée par un port backend pour `linkIdentity()` et `unlinkIdentity()`. Le travail est limité au nouveau répertoire `prototype-local/m151-identity/` et aux suivis documentaires.

## Résultat technique

- Port `ReauthenticationPort.issue()` / `consume()` et `ClockPort` ajoutés.
- Preuve liée au compte, à la session, à la méthode de session, à l’action `link`/`unlink`, à `issuedAt`/`expiresAt` et à un identifiant unique.
- Service : authenticité, liaisons, validité, consommation et anti-rejeu revérifiés avant mutation.
- Doublure : credential fictif, compte/session actifs et consommation atomique dans le processus simulé.
- Anciennes preuves déclaratives, preuves falsifiées/expirées/réutilisées ou incohérentes refusées.
- Confirmations explicites, `LAST_IDENTITY` et absence de fusion conservés.

## Tests et livraison

- **M151 : 75/75 réussis** en 632,082653 ms, Node `v22.24.0`, npm `10.9.9`, concurrence 1.
- **Régression M149 : 47/47 réussis** en 460,865625 ms.
- Zombies : 6 avant/après ; PID pendant les tests : 32/2357.
- 19 fichiers M151 relus depuis GitHub et identiques aux sources testées ; manifeste distant de 18 entrées conforme.
- `compare` : exactement 19 ajouts sous `prototype-local/m151-identity/`, aucune modification d’un fichier existant.
- Branche M149 préservée à `52c8d8fadc2ced1649035035e7925472187d983b` ; `main` préservée à `7c66278daa1d6be77b0b0ef79eaebc4660657147`.

## Limites

Preuve L0/L1 uniquement. La durée de 300 secondes, le compteur d’identifiants et la consommation en processus sont des simulations. Un backend réel doit garantir credentials, unicité, stockage, expiration et atomicité distribuée. Aucun compte réel, secret OAuth, backend public, déploiement, merge ou PR.

[Rapport final M151](../reports/M151-REAUTHENTIFICATION-IDENTITY-20261227.md) · [Commit M151](https://github.com/Valarkh/flamquiz/commit/cbadbb1e401d3ac82723d227ba70b131b1fd1d27) · [Tests](https://github.com/Valarkh/flamquiz/tree/cbadbb1e401d3ac82723d227ba70b131b1fd1d27/prototype-local/m151-identity/test).
