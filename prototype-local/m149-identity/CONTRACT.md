# Contrat Identity M149

## 1. Statut et niveau de preuve

Ce document définit le contrat d’un prototype isolé correspondant à DEC-028. Le code associé est une base de conception et de tests simulés, pas un backend de production.

Niveaux atteints :

- L0 : revue statique des interfaces et des invariants ;
- L1 : tests déterministes avec adaptateurs fictifs.

Niveaux non atteints : navigateur réel, backend de test réel, appareils réels, comptes Google réels, production.

## 2. Principes impératifs

- L’interface applicative ne dépend d’aucun SDK d’identité.
- Le serveur reste l’autorité pour l’authentification, les autorisations, les sessions, les révisions et les données.
- Un compte parent possède une famille ; un profil enfant appartient à une seule famille.
- E-mail/mot de passe et Google sont des méthodes rattachées à un compte parent, pas des familles séparées.
- L’égalité d’une adresse e-mail ne suffit jamais à associer ou fusionner des identités.
- Aucun secret OAuth, jeton durable, mot de passe ou donnée réelle n’apparaît dans le code, les tests ou les journaux.
- Le HTML principal et les références M136/M138, M111 et V5 ne sont pas modifiés.

## 3. Modèle logique

### ParentAccount

- `accountId` : identifiant interne stable ;
- `familyId` : famille associated au compte ;
- `email` et `emailVerified` : adresse principale et preuve de vérification ;
- `status` : état du compte.

### IdentityLink

- `provider` : `email` ou `google` ;
- `subject` : identifiant stable fourni par la méthode ;
- `accountId` : compte parent associé ;
- `emailVerified` et `verifiedAt` : preuve et date de vérification.

La paire `(provider, subject)` doit être unique. Un provider ne peut être associé qu’une fois au même compte.

### Family et ChildProfile

La famille possède `ownerAccountId`. Chaque profil possède `familyId`. Toute lecture doit revérifier ces deux relations côté serveur.

### SessionHandle

La session associe un jeton, un `sessionId`, un compte et un appareil. Son cycle de vie est délégué au port `SessionPort`.

### ServerSnapshot

Instantané serveur contenant `source`, `revision`, famille, profils et données. Le cache local n’en fait pas partie et ne peut pas le remplacer.

## 4. Ports et responsabilités

| Port | Responsabilité du prototype | Exigence pour un backend réel |
|---|---|---|
| `EmailPasswordPort` | Transmet les identifiants et valide la forme de la réponse | Vérifier le mot de passe avec une bibliothèque éprouvée, sel unique, limitation des tentatives, e-mail vérifié, erreurs génériques et absence de journal sensible |
| `OAuthPort` | Prépare le flux simulé et contrôle la cohérence de la réponse | Authorization Code + PKCE S256, state/nonce à usage unique, échange serveur et protection CSRF/rejeu |
| `OAuthServerGateway` | Fournit une preuve de validation fictive | Échanger le code côté serveur et valider signature, issuer, audience, expiration, nonce, state et `email_verified` avec une bibliothèque OAuth/OIDC éprouvée |
| `PkceProvider` | Fournit des valeurs PKCE déterministes de test | Générer state, nonce, verifier et challenge avec le générateur aléatoire et les primitives standard de la plateforme |
| `SessionPort` | Simule création, résolution et révocation | Définir expiration, rotation, stockage des jetons, cookies `HttpOnly; Secure; SameSite`, enrôlement et révocation des appareils |
| `IdentityRepository` | Simule comptes et liens uniques | Imposer les contraintes d’unicité et les conflits dans une transaction serveur |
| `FamilyDirectory` | Simule restauration et lecture de profils | Autoriser chaque accès, vérifier famille/profil et fournir des révisions serveur cohérentes |
| `RecoveryPort` | Simule demande et preuve de récupération | Canal vérifié, preuve expirante à usage unique, réponse générique, réauthentification et politique de révocation |

Les adaptateurs de `simulated-adapters.js` et le gateway de `google-oidc-adapter.js` sont des doublures de test. Ils ne doivent pas être réutilisés comme implémentation de production.

## 5. Flux fonctionnels

### 5.1 Connexion e-mail/mot de passe

1. Normaliser l’e-mail et exiger les entrées.
2. Déléguer la vérification au port e-mail.
3. Exiger identité vérifiée, réauthentification et cohérence compte/sujet/e-mail.
4. Demander une session au port de sessions.
5. Retourner le compte parent et sa famille, sans créer de famille implicite.

Le prototype ne hache ni ne stocke aucun mot de passe. Les mots de passe présents dans les fixtures sont des chaînes fictives de test uniquement.

### 5.2 Connexion Google OAuth/OIDC

1. Préparer une requête Authorization Code avec state, nonce et PKCE S256.
2. À la callback, refuser erreur fournisseur et state différent avant tout échange.
3. Déléguer l’échange au gateway serveur.
4. Exiger une preuve de validation serveur complète et cohérente.
5. Rechercher le lien `(google, subject)` :
   - absent : `IDENTITY_NOT_LINKED`, aucun compte, famille ou session créé ;
   - présent et vérifié : ouvrir une session sur le compte parent existant.

L’adaptateur ne vérifie pas lui-même une signature JWT. Il exige les preuves du gateway de confiance et contrôle leur cohérence avec la configuration et le contexte attendus.

### 5.3 Association d’une méthode

L’association exige simultanément :

- une session parent valide ;
- la confirmation explicite `LINK_IDENTITY` ;
- une preuve de réauthentification de la méthode courante ;
- une authentification vérifiée de la nouvelle méthode ;
- un e-mail principal cohérent ;
- l’absence de provider déjà lié et de conflit `(provider, subject)`.

Tout conflit est refusé sans fusion de comptes ou de familles. Le prototype limite l’e-mail de la nouvelle méthode à l’e-mail principal du compte ; un futur changement d’e-mail nécessitera un flux distinct.

### 5.4 Dissociation

La dissociation exige `UNLINK_IDENTITY`, une session valide et une réauthentification. La dernière méthode ne peut pas être supprimée (`LAST_IDENTITY`).

### 5.5 Sessions et appareils

- Plusieurs sessions peuvent appartenir au même compte et à la même famille.
- `logout` révoque la session courante.
- `revokeDevice` délègue la révocation en imposant le compte propriétaire.
- Une session révoquée ou inconnue est refusée pour `currentUser`, lecture de profil et restauration.

Aucune durée de session, rotation de jeton ou politique de cookie n’est inventée dans le prototype.

### 5.6 Récupération de compte

- `requestRecovery` retourne une réponse générique après validation du port.
- `completeRecovery` délègue la preuve et le nouveau credential, vérifie le compte retourné puis crée une session.
- La doublure refuse le rejeu de sa preuve fictive.

L’envoi d’e-mail, l’expiration, le stockage de la preuve et la politique de révocation restent à implémenter côté backend.

### 5.7 Restauration sur nouvel appareil

1. Résoudre la session et le compte.
2. Lire le snapshot auprès du `FamilyDirectory`.
3. Vérifier source, révision, propriétaire, famille, profils et présence des données.
4. Retourner uniquement l’instantané serveur.
5. Marquer tout cache local comme `preserved-separate-not-applied`.

Un cache vide ou ancien n’écrase jamais les données serveur. Les données locales non synchronisées restent un cas distinct et ne sont pas déclarées récupérables.

## 6. Erreurs et réponses incohérentes

Les erreurs typées incluent notamment :

- `INVALID_CREDENTIALS`, `IDP_RESPONSE_INVALID`, `IDENTITY_NOT_VERIFIED` ;
- `IDENTITY_NOT_LINKED`, `IDENTITY_CONFLICT`, `IDENTITY_ALREADY_LINKED` ;
- `LINK_PROOF_REQUIRED`, `LINK_CONFIRMATION_REQUIRED`, `LAST_IDENTITY` ;
- `SESSION_INVALID`, `SESSION_NOT_FOUND`, `SESSION_RESPONSE_INVALID` ;
- `PROFILE_FORBIDDEN`, `SERVER_RESPONSE_INVALID` ;
- `OAUTH_STATE_MISMATCH`, `OAUTH_NONCE_MISMATCH`, `OAUTH_RESPONSE_INVALID` ;
- `RECOVERY_RESPONSE_INVALID`, `RECOVERY_PROOF_INVALID`.

Les messages ne contiennent ni mot de passe, ni jeton, ni claim sensible.

## 7. Travaux backend restant à valider

- Choix du fournisseur d’identité et du stockage ;
- hachage des mots de passe et politique de vérification d’e-mail ;
- inscription parent explicite et prévention des abus ;
- validation OAuth/OIDC réelle et configuration Google ;
- politique de sessions, cookies, expiration et révocation ;
- transactions d’unicité et gestion des conflits ;
- autorisation serveur sur tous les endpoints ;
- récupération de compte et protection anti-énumération/abus ;
- synchronisation, révisions et traitement des données hors ligne ;
- tests P0-ID-01/02/03 et P0-RESTORE-02 sur backend réel ;
- revue de sécurité et tests avec comptes fictifs sur infrastructure de test, puis comptes réels uniquement lors d’une phase autorisée.

Google OAuth n’est donc **pas opérationnel** dans ce prototype.
