# Contrat Identity M151 — preuve de réauthentification serveur

## 1. Statut et niveau de preuve

M151 fait évoluer le prototype M149 sans modifier sa branche ni ses fichiers. Le code M151 est une base de conception et de tests simulés, pas un backend de production.

Niveaux atteints :

- L0 : revue statique des interfaces, des invariants et des empreintes applicatives ;
- L1 : tests déterministes avec adaptateurs fictifs, y compris rejeu et consommation concurrente.

Niveaux non atteints : navigateur réel, backend de test réel, appareils réels, comptes Google réels, production. Google OAuth n’est pas opérationnel.

## 2. Principes impératifs

- Le serveur est l’autorité pour l’authentification, les sessions, les preuves et les mutations Identity.
- Un objet déclaratif fourni par le client ne constitue jamais une preuve de réauthentification.
- La confirmation explicite de l’utilisateur reste requise pour chaque association ou dissociation.
- Un compte parent possède une famille ; les méthodes d’identité ne créent pas de familles supplémentaires.
- L’égalité d’une adresse e-mail ne suffit jamais à associer ou fusionner des identités.
- La dernière méthode de connexion ne peut pas être supprimée.
- Aucun secret OAuth, mot de passe réel, jeton durable ou donnée réelle n’apparaît dans le code ou les journaux.
- Le HTML principal, M136/M138 et les autres fichiers applicatifs historiques ne sont pas modifiés.

## 3. Distinction des preuves

### Preuve de résultat d’authentification

`AuthenticationResult.reauthentication` décrit la réponse d’un port e-mail, OAuth ou récupération. Il reste utilisé pour les connexions et pour authentifier la nouvelle méthode lors d’une association.

### Preuve serveur de réauthentification

`ServerReauthenticationProof` est émise par `ReauthenticationPort` et contient :

- `proofId` : identifiant unique et opaque côté client ;
- `accountId` : compte parent ;
- `sessionId` : session authentifiée courante ;
- `method` : méthode ayant produit la réauthentification ;
- `action` : `link` ou `unlink` ;
- `issuedAt` et `expiresAt` : fenêtre de validité ;
- `authentic` et `verified` : assertions du backend de confiance ;
- `consumed` et `consumedAt` : état de consommation.

Le service ne reçoit du client que `reauthenticationProofId`. Les anciennes entrées `currentProof`, y compris `{ verified: true, at, method }`, sont refusées avec `REAUTH_PROOF_REQUIRED`.

## 4. Ports et responsabilités

| Port | Responsabilité dans le prototype | Exigence pour un backend réel |
|---|---|---|
| `EmailPasswordPort` | Délègue la connexion e-mail | Vérifier les credentials avec une bibliothèque éprouvée et des protections anti-abus |
| `OAuthPort` | Prépare le flux simulé et contrôle sa cohérence | Validation OAuth/OIDC serveur réelle avec primitives standard |
| `SessionPort` | Simule création, résolution et révocation | Stockage, rotation, expiration, cookies et révocation sécurisés |
| `IdentityRepository` | Simule comptes et liens uniques | Contraintes d’unicité et mutations transactionnelles |
| `ReauthenticationPort.issue()` | Vérifie un credential fictif et émet une preuve liée | Authentifier réellement la méthode, générer un identifiant unique avec les primitives standard et fixer une expiration courte |
| `ReauthenticationPort.consume()` | Authentifie, vérifie les liaisons et consomme atomiquement dans la doublure | Recharger la preuve serveur, valider toutes les liaisons et consommer dans une transaction atomique globale |
| `ClockPort` | Fournit une horloge déterministe de test | Utiliser une source de temps serveur fiable et synchronisée |
| `FamilyDirectory` | Simule famille et profils | Autoriser chaque accès côté serveur |
| `RecoveryPort` | Simule la récupération | Preuve réelle expirante à usage unique et réponse générique |

Les adaptateurs simulés ne doivent pas être déployés. Ils ne prouvent ni signature réelle, ni stockage sécurisé, ni résistance d’un service public.

## 5. Flux de réauthentification

### 5.1 Émission

`service.reauthenticate({ sessionToken, action, method, credential })` :

1. résout une session active et son compte actif ;
2. exige `action=link` ou `action=unlink` ;
3. exige que `method` soit celle de la session courante et encore liée au compte ;
4. transmet le credential au port backend sans le journaliser ;
5. exige une preuve authentifiée, vérifiée, non consommée et correctement liée ;
6. retourne seulement `proofId`, `method`, `action`, `issuedAt` et `expiresAt`.

La doublure utilise un compteur déterministe et une durée de 300 secondes uniquement pour les tests. Un backend réel doit utiliser un identifiant unique approprié et une politique d’expiration explicite.

### 5.2 Consommation

`linkIdentity()` et `unlinkIdentity()` :

1. vérifient d’abord la confirmation explicite ;
2. résolvent la session courante ;
3. exigent `reauthenticationProofId` ;
4. refusent un identifiant déjà présent dans le garde anti-rejeu local du service ;
5. appellent `reauthentication.consume()` avec compte, session, méthode, action et temps courant ;
6. revérifient l’authenticité, tous les champs de liaison, `issuedAt <= now < expiresAt`, `consumed=true` et `consumedAt` ;
7. seulement ensuite poursuivent les contrôles métier et une éventuelle mutation.

Le `Set` local du service est un complément de défense, pas une preuve distribuée. Le backend réel doit empêcher le rejeu entre instances, nœuds et requêtes concurrentes par une transaction ou un mécanisme atomique équivalent.

Une preuve valide est consommée avant les contrôles métier finaux. Si une opération échoue ensuite, le client doit demander une nouvelle réauthentification.

## 6. Association et dissociation

### Association

En plus de la preuve serveur consommée et de `LINK_IDENTITY`, l’association exige :

- une authentification vérifiée de la nouvelle méthode ;
- un e-mail principal cohérent ;
- la méthode de session encore liée ;
- l’absence de provider déjà lié ;
- l’absence de conflit `(provider, subject)`.

Tout conflit est refusé sans fusion de comptes ou de familles. L’action `merge` n’existe pas dans le port de réauthentification.

### Dissociation

La dissociation exige `UNLINK_IDENTITY`, une preuve serveur valide pour `action=unlink`, une session active et une méthode de session encore liée. `LAST_IDENTITY` reste refusé. Une session Google peut utiliser une preuve Google pour supprimer la méthode e-mail, mais jamais la dernière méthode restante.

## 7. Erreurs principales

- `REAUTHENTICATION_REQUIRED` : credential absent ou refusé ;
- `REAUTH_ACTION_INVALID` : action absente ou inconnue ;
- `REAUTH_PROOF_REQUIRED` : identifiant absent ou ancienne preuve déclarative ;
- `REAUTH_PROOF_INVALID` : preuve inconnue, falsifiée, malformée ou inauthentique ;
- `REAUTH_PROOF_EXPIRED` : preuve hors de sa fenêtre de validité ;
- `REAUTH_PROOF_REPLAY` : preuve déjà consommée ;
- `REAUTH_PROOF_ACCOUNT_MISMATCH` : autre compte ;
- `REAUTH_PROOF_SESSION_MISMATCH` : autre session ;
- `REAUTH_PROOF_METHOD_MISMATCH` : autre méthode ;
- `REAUTH_PROOF_ACTION_MISMATCH` : autre action ;
- `REAUTH_PROOF_NOT_CONSUMED` : le port n’a pas confirmé la consommation ;
- `LINK_CONFIRMATION_REQUIRED` et `UNLINK_CONFIRMATION_REQUIRED` : confirmation explicite absente ;
- `LAST_IDENTITY`, `IDENTITY_CONFLICT`, `IDENTITY_ALREADY_LINKED` : invariants métier conservés.

Les messages ne contiennent ni credential, ni jeton, ni claim sensible.

## 8. Travail backend restant

- Vérifier les credentials avec des bibliothèques éprouvées, sans stockage maison ;
- émettre des identifiants uniques et protéger les preuves en stockage ou avec des primitives standard ;
- définir une durée de validité courte et une politique de limitation des tentatives ;
- garantir la consommation atomique globale et la révocation en cas de compromission ;
- conserver les contraintes transactionnelles d’unicité et l’isolation des familles ;
- tester sur un backend réel, puis sur navigateurs et appareils réels dans une mission autorisée ;
- ne déclarer aucune sécurité de production sur la seule base des simulations M151.
