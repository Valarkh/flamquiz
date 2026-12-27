# Rapport de conception M151

## 1. Résultat local

Le prototype M151 est implémenté dans `prototype-local/m151-identity/`, séparément du prototype M149. Il remplace la preuve déclarative `currentProof` par une preuve opaque émise et consommée par une frontière backend.

- Tests M151 finaux : **75/75 réussis**, 0 échec.
- Régression du prototype M149 inchangé : **47/47 réussis**, 0 échec.
- Niveau de preuve : L0 statique et L1 simulé.
- Google OAuth : toujours **non opérationnel**.
- Le SHA du commit de livraison et les relectures GitHub sont consignés dans le rapport de mission M151 de la branche documentaire, qui fait autorité pour le statut final de livraison.

## 2. Environnement et préservations

- Hostname : `0ca3c883-3222-4636-a6de-9c697ea1421a`.
- `boot_id` : `0afb521e-f563-441d-af9f-2807962b8a0e`.
- Namespace PID : `pid:[4026532137]`.
- Workspace : `/workspace/github__Valarkh__flamquiz`.
- `.git/HEAD` lu directement : `ref: refs/heads/main`.
- Uptime au contrôle initial : 3 528,25 s.
- Zombies : 6 au début et après les tests.
- PID pendant les tests : 32/2357.
- Mémoire après le run final : 223 473 664 / 4 236 247 040 octets.

La branche `vibe/m151-reauth-proof-7eb751` a été créée par API au commit M149 `52c8d8fadc2ced1649035035e7925472187d983b`. La branche M149 et `main` sont restées inchangées lors de cette création.

Les 17 empreintes du répertoire local M149 ont été enregistrées avant copie puis revérifiées : toutes sont `OK`. Aucun fichier applicatif historique n’a été modifié ; le test statique contrôle les quatre empreintes racine.

## 3. Analyse du point de départ

Dans M149, `linkIdentity()` et `unlinkIdentity()` acceptaient `input.currentProof` avec seulement `verified`, `at` et `method`. Le service vérifiait la forme de cet objet et la présence de la méthode dans les identités, mais aucune frontière serveur n’authentifiait l’objet, ne le liait à la session, ne gérait son expiration ou ne consommait son identifiant.

M151 conserve les autres contrôles : session active, confirmation explicite, authentification de la nouvelle méthode, e-mail principal, unicité du provider et du sujet, absence de fusion et `LAST_IDENTITY`.

## 4. Architecture ajoutée

### Port backend

`ReauthenticationPort` expose :

- `issue({ accountId, sessionId, method, action, credential, issuedAt })` ;
- `consume({ proofId, accountId, sessionId, method, action, now })`.

`ClockPort.now()` rend les tests déterministes. `SessionHandle.method` est désormais explicite et validé à la création comme à la résolution.

### Émission

`service.reauthenticate()` impose la méthode de la session courante, vérifie qu’elle est encore liée et délègue le credential au backend. La preuve contient un identifiant unique, le compte, la session, la méthode, l’action, `issuedAt`, `expiresAt`, les assertions `authentic`/`verified` et l’état de consommation.

La réponse publique ne contient que `proofId`, `method`, `action`, `issuedAt` et `expiresAt`.

### Consommation

`linkIdentity()` et `unlinkIdentity()` exigent `reauthenticationProofId`. Le service :

1. refuse les anciens objets `currentProof` ;
2. refuse un identifiant dans son garde local anti-rejeu ;
3. appelle le port backend avec les liaisons attendues ;
4. revérifie authenticité, compte, session, méthode, action, identifiants, dates et consommation ;
5. enregistre l’identifiant consommé et poursuit les contrôles métier.

La doublure `simulated-reauthentication-adapter.js` vérifie credential fictif, compte actif et session active. Sa consommation ne contient aucun `await`, ce qui rend la section critique atomique dans le processus simulé. Un backend réel devra garantir cette atomicité entre tous les nœuds.

## 5. Fichiers modifiés ou ajoutés

Modifiés par rapport à la copie M149 :

- `package.json`
- `README.md`
- `CONTRACT.md`
- `CARTOGRAPHY.md`
- `src/contracts.d.ts`
- `src/contracts.js`
- `src/identity-service.js`
- `test/helpers.js`
- `test/identity-service.test.js`
- `test/security-static.test.js`

Ajoutés :

- `src/simulated-reauthentication-adapter.js`
- `test/reauthentication.test.js`

`TEST-REPORT.md`, `REPORT.md` et `MANIFEST.json` sont régénérés pour M151. Les tailles et SHA-256 finaux sont dans le manifeste ; celui-ci s’exclut de sa propre liste pour éviter une empreinte récursive.

## 6. Preuves de tests

Commande M151 :

```bash
cd /workspace/github__Valarkh__flamquiz/prototype-local/m151-identity
npm test
```

Résultat final : 75/75 en 632,082653 ms. La suite couvre émission, liaisons, expiration, falsification, rejeu local et backend, concurrence, mauvaises réponses du port, confirmations, dernière méthode et absence de fusion.

Commande de régression :

```bash
cd /workspace/github__Valarkh__flamquiz/prototype-local/m149-identity
npm test
```

Résultat : 47/47 en 460,865625 ms.

Les détails et les ressources sont dans `TEST-REPORT.md`.

## 7. Limites et travaux non réalisés

- Aucun backend réel, navigateur, appareil ou compte Google réel.
- Aucune signature maison, cryptographie maison ou stockage de mot de passe.
- La durée de 300 secondes et le compteur d’identifiants sont uniquement des fixtures déterministes.
- Le `Set` anti-rejeu du service n’est pas une protection distribuée ; le backend réel reste responsable de l’atomicité globale.
- Aucune configuration Google, secret, URI réelle, migration, déploiement ou backend public.
- Aucun audit général du projet et aucune modification du HTML principal ou de M136/M138.
- Aucun merge, PR ou changement de `main`.
