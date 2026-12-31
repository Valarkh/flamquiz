# M181 — Contrat versionné de rotation et de révocation des clés M180

- Version du contrat : `revisionKeyringContractVersion: 1`.
- Date de proposition : 2026-12-31.
- Base : M180 `9f9c0af4249cdea4cf561452e1a52b70fafc1609`.
- Statut : contrat technique additif implémenté sans migration SQL sur la base M180 ; ce document ne vaut ni arbitrage propriétaire ni validation d’une exploitation réelle.

## 1. Objectifs et invariants

1. Conserver la compatibilité des configurations M180 `{ revisionResources: { publicKey } }` tant qu’elles parlent à un serveur legacy sans trousseau.
2. Séparer strictement la clé privée active, réservée au serveur, des clés publiques distribuées aux clients.
3. Conserver le `keyId` M180 : SHA-256 hexadécimal minuscule des octets DER SPKI de la clé publique Ed25519.
4. Ne jamais accepter silencieusement un `keyId` inconnu, une clé révoquée, une configuration incohérente ou une signature invalide.
5. Ne jamais laisser une configuration ou un cache ancien ramener le client à une version de trousseau inférieure.
6. Ne modifier ni la durée maximale des grants (24 h), ni les tentatives, ni les progressions, ni les récompenses, ni les règles pédagogiques.
7. Ne consommer aucun appel IA et n’introduire aucune migration SQL.

## 2. Objet trousseau

```json
{
  "contractVersion": 1,
  "keyringVersion": 2,
  "activeKeyId": "<sha256-der-spki>",
  "keys": [
    {
      "keyId": "<sha256-der-spki>",
      "publicKey": "<base64url-der-spki>",
      "status": "active",
      "activatedAt": "2026-12-31T00:00:00.000Z",
      "retiredAt": null,
      "acceptUntil": null,
      "revokedAt": null
    }
  ]
}
```

Règles structurelles :

- `keyringVersion` est un entier sûr strictement positif, monotone et jamais réutilisé.
- `keys` contient au plus 16 entrées ; `keyId` et `publicKey` sont uniques.
- Exactement une clé est `active` et correspond à `activeKeyId`.
- Les dates sont des ISO 8601 canoniques. Les champs inconnus sont refusés, notamment `privateKey` dans toute version publique.
- La validation cryptographique recalcule chaque `keyId` et importe chaque clé publique Ed25519 ; une entrée incohérente invalide tout le trousseau.
- La configuration serveur peut contenir `privateKey` uniquement sur l’unique entrée `active`. Le endpoint public est dérivé de cette configuration et retire ce champ.

## 3. États et dates

| État | Signature de nouveaux grants | Vérification des grants déjà émis |
|---|---|---|
| `active` | Oui, par la seule clé privée active, à partir d’`activatedAt` | Oui, si le grant a été émis pendant la période de validité de la clé et n’est pas expiré |
| `previous` | Non | Oui pendant une grâce explicite, jusqu’à `acceptUntil` et sans dépasser l’expiration du grant |
| `retired` | Non | Non ; métadonnée conservée pour audit |
| `revoked` | Non | Non, immédiatement après réception de ce trousseau, y compris pour un grant ancien non expiré |

Champs :

- `activatedAt` : début de validité de la clé ; un grant émis avant cette date est refusé.
- `retiredAt` : fin de signature pour `previous`, `retired` et `revoked` ; nul pour `active`. Un grant émis à cette date ou après est refusé.
- `acceptUntil` :
  - nul pour `active` et `revoked` ;
  - strictement postérieur à `retiredAt` pour `previous`, avec une grâce `acceptUntil - retiredAt` au plus égale à 24 h ;
  - égal à `retiredAt` pour `retired`.
- `revokedAt` : horodatage d’audit de la révocation ; nul sauf pour `revoked`. L’état `revoked` refuse toujours la clé, sans attendre une date future.

Il n’y a **aucune grâce implicite**. Passer une ancienne clé en `previous` exige une date `acceptUntil` choisie par l’administrateur. Pour révoquer une compromission, il faut utiliser `revoked`, pas `previous`.

## 4. Distribution et fraîcheur

### Serveur

- Nouvelle variable serveur `REVISION_OFFLINE_KEYRING` : JSON du trousseau complet, incluant seulement la clé privée active. Elle est secrète et ne doit jamais être journalisée.
- `GET /revision-keyring` public, sans donnée famille/profil, répond avec le trousseau public dérivé et `Cache-Control: no-store`. Sans trousseau versionné, il répond 404 `REVISION_KEYRING_NOT_CONFIGURED` pour préserver le mode legacy.
- Nouvelle variable de build publique `REVISION_OFFLINE_PUBLIC_KEYRING` : JSON public permettant le premier démarrage hors ligne. Le générateur refuse toute clé privée dans cette configuration et refuse de recevoir simultanément les variables privées pour un build « public-only ».
- Les anciennes variables `REVISION_OFFLINE_PRIVATE_KEY` et `REVISION_OFFLINE_PUBLIC_KEY` restent supportées pour M180 legacy. Les modes legacy et versionné ne sont pas mélangés dans une même configuration runtime.

### Client

Le contrôleur conserve sous une clé locale dédiée le dernier trousseau accepté ou un tombstone de désactivation avec sa version. Au démarrage, à la reconnexion et avant une résolution en ligne :

1. valider structure et cryptographie du trousseau candidat ;
2. accepter une version strictement supérieure ; accepter une version égale seulement si son contenu canonique est identique ;
3. refuser une version inférieure sans écraser le trousseau plus récent ;
4. désactiver les autorisations hors ligne en cas de contenu égal en version mais différent, de trousseau frais invalide, ou de disparition authoritative du endpoint alors qu’un trousseau versionné était connu ;
5. persister le tombstone pour empêcher une ancienne configuration statique de réactiver la clé après redémarrage ;
6. ne lever un tombstone qu’avec un trousseau frais valide de version strictement supérieure ;
7. après acceptation, revérifier les entrées de cache et purger celles dont la clé est inconnue, retirée, révoquée, hors période ou expirée ; en cas de désactivation fail-closed, purger toutes les résolutions hors ligne.

Une indisponibilité réseau n’efface pas le dernier trousseau valide : elle conserve le mode hors ligne existant. Une réponse fraîche invalide, en revanche, ne permet aucun repli sur une clé plus ancienne.

## 5. Vérification d’un grant

Pour un trousseau versionné, le client :

1. valide tout le trousseau et recalcule les identifiants ;
2. recherche `grant.keyId` ; absent = `key_unknown` ;
3. refuse `revoked` = `key_revoked` et `retired` = `key_retired` ;
4. pour `active`/`previous`, vérifie `activatedAt <= issuedAt < retiredAt` lorsque `retiredAt` existe ;
5. pour `previous`, exige en plus `now < acceptUntil` ;
6. conserve tous les contrôles M180 : profil, contenu, hashes, signature, durée <= 24 h, expiration et emission future bornée ;
7. retourne la version du trousseau avec le résultat de vérification.

Le chemin legacy à une clé publique reste inchangé lorsqu’aucun trousseau n’est connu.

## 6. Procédures administrateur

### Rotation normale

1. Générer une nouvelle paire Ed25519 jetable ou nouvelle selon l’environnement ; ne jamais réutiliser un `keyId`.
2. Incrémenter `keyringVersion`. Définir la nouvelle clé `active` avec son `activatedAt`.
3. Si les anciens grants doivent rester utilisables, passer l’ancienne clé en `previous`, avec `retiredAt` et une grâce explicite `acceptUntil <= retiredAt + 24 h`. Sinon la passer en `retired`.
4. Conserver les anciennes entrées révoquées/retirées pour audit ; ne jamais réassigner leur identifiant.
5. Déployer le trousseau public statique, puis configurer côté serveur la seule clé privée active qui permet de dériver le endpoint public à la même version. Coordonner ces deux changements pour éviter une fenêtre de versions contradictoires. Vérifier que le endpoint ne contient aucun champ privé.
6. Contrôler qu’un grant ancien autorisé est accepté pendant la grâce et qu’un nouveau grant utilise le nouvel `activeKeyId`.
7. Après `acceptUntil`, publier une version supérieure avec l’ancienne clé `retired`.

### Compromission

1. Incrémenter immédiatement `keyringVersion` ; nouveau `active`, clé compromise `revoked` avec `retiredAt` et `revokedAt`.
2. Déployer le trousseau public et redémarrer le serveur avec une nouvelle clé privée active. Ne pas choisir `previous`.
3. Vérifier que le endpoint frais purge les caches concernés et que tout grant de la clé compromise est refusé après synchronisation.
4. Révoquer les copies/secrets d’exploitation selon la procédure de sécurité de l’environnement ; M181 ne prétend pas effacer les copies déjà hors ligne.

### Limite inévitable

Un appareil qui ne reçoit pas le nouveau trousseau ne peut pas apprendre la révocation. Une copie déjà délivrée peut rester utilisable hors ligne jusqu’à `expiresAt`, au plus 24 h après émission. La révocation devient prioritaire dès qu’un trousseau frais est reçu. Aucun test CI ne démontre une révocation instantanée sur un appareil resté hors ligne.

## 7. Arbitrages et limites non résolus

- Aucune grâce par défaut n’est choisie à la place du propriétaire : `acceptUntil` est obligatoire et explicite pour `previous`.
- La monotonicité repose sur une procédure administrateur rigoureuse et un stockage local non protégé contre un attaquant ayant déjà le contrôle de l’origine. Ce n’est pas un journal transparent signé.
- Le endpoint public authentifie les clés par leur empreinte et les signatures de grants, pas par une signature du trousseau lui-même. Il dépend donc de l’intégrité HTTPS/origine et du serveur ; un déploiement compromis reste hors périmètre.
- La rotation réelle avec des secrets hébergés, des appareils physiques et une compromission réelle n’est pas testée par M181.
- Un ancien bundle installé sur un nouvel appareil qui ne contacte jamais le serveur peut rester legacy. Le déploiement doit retirer les anciennes configurations et publier le trousseau public ; la monotonicité protège seulement un appareil ayant déjà enregistré un trousseau ou un tombstone.
