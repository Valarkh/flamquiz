# M181 — Audit initial du cycle de vie des clés hors ligne M180

- Date de consultation : 2026-12-31.
- Branche : `integration/progression-hardening-m171-20261229`.
- SHA audité : `9f9c0af4249cdea4cf561452e1a52b70fafc1609`.
- Périmètre : lecture seule de `backend/src/revision-offline.js`, `backend/src/revision-resources.js`, `backend/src/app.js`, `backend/src/server.js`, `runtime/src/revision-offline.js`, `runtime/src/config.js`, `runtime/src/runtime.js`, `runtime/src/api-client.js`, `runtime-app/scripts/write-runtime-config.mjs`, `runtime-app/src/revision-cache.js`, `runtime-app/src/main.js`, tests M180 et workflows.
- Aucune clé réelle n’a été lue ou utilisée. Les constats ci-dessous décrivent le code, pas un environnement de production.

## Réponses aux huit questions de l’audit

### 1. Choix et vérification du `keyId`

Le serveur accepte une unique clé privée Ed25519 PKCS#8 DER encodée en base64url. La clé publique est exportée en DER SPKI. `keyId` est le SHA-256, en hexadécimal minuscule, de ces octets DER SPKI. Le grant signe ce `keyId` avec le profil, les identités et empreintes de la source, de la ressource et du quiz de révision, ainsi que `issuedAt` et `expiresAt`.

Le client recalcule le SHA-256 de l’unique clé publique configurée, exige l’égalité avec `grant.keyId`, importe cette clé Ed25519 et vérifie la signature sur la canonicalisation du grant. Il contrôle aussi le profil, les hashes, la durée maximale de 24 h, l’expiration et une émission dans le futur limitée à 60 000 ms.

### 2. Acceptation d’une clé publique par le client

`parseRuntimeConfig()` n’accepte que `revisionResources.publicKey`, avec exactement ce champ. Il n’existe ni trousseau, ni version de trousseau, ni état de clé, ni date d’activation/retrait/révocation. `rejectSecrets()` interdit notamment `private_key`, `secret` et `service_role`, mais le filtrage exact de `revisionResources` constitue la protection principale contre l’injection d’une clé privée.

Le générateur de configuration peut dériver la clé publique depuis la clé privée. Le fichier produit ne contient alors que la clé publique. En revanche, le build intégré actuel reçoit aussi la clé privée dans son environnement, ce qui est évitable.

### 3. Signature serveur avec une nouvelle clé

Un ancien client qui ne connaît que l’ancienne clé publique recalcule un ancien `keyId` et rejette le nouveau grant avec `key_id_mismatch`. Ce rejet vaut aussi pour une résolution en ligne porteuse d’un grant ; le chemin d’erreur purge l’entrée de cache concernée. Le simple remplacement de la variable serveur n’est donc pas une rotation compatible.

### 4. Grant ancien reçu par un client nouveau

Un client configuré avec seulement la nouvelle clé rejette l’ancien grant pour `key_id_mismatch`. Inversement, un ancien client hors ligne qui conserve l’ancienne clé publique continue à accepter une copie de l’ancien grant jusqu’à son expiration, même si le serveur a cessé de signer avec cette clé.

### 5. Révocation d’une clé compromise

Aucun mécanisme n’existe : pas de liste de révocation, pas d’état révoqué, pas de version monotone et pas de distribution fraîche d’un trousseau. Remplacer `REVISION_OFFLINE_PRIVATE_KEY` arrête seulement les nouvelles signatures. Cela ne révoque ni les grants déjà copiés ni les anciennes clés publiques présentes dans les clients.

Une révocation immédiate sur un appareil déjà hors ligne est impossible sans information nouvelle reçue par cet appareil. La limite honnête est une fenêtre résiduelle jusqu’à la prochaine synchronisation, elle-même bornée par l’expiration du grant, dont la durée maximale reste 24 h.

### 6. Ancienne configuration et réintroduction d’une clé révoquée

`loadRuntimeConfig()` utilise `cache: "no-store"` et `credentials: "omit"`. Le service worker M180 ne met en cache que des ressources statiques `/legacy/` ; il ne cache ni la configuration runtime ni l’API. Cela réduit le risque mais ne le supprime pas : un ancien bundle ou une ancienne configuration statique peut encore contenir l’ancienne clé.

Les résolutions sont stockées par profil sous `flamquiz.revision-resources.<profileId>` et `flamquiz.revision-pending.<profileId>`, avec au plus 20 résolutions. Elles sont revérifiées contre la clé actuellement chargée, mais l’enveloppe ne porte aucune version de trousseau. Sans version monotone ni état persistant de révocation, une ancienne configuration peut donc réintroduire une clé après redémarrage.

### 7. Grants déjà délivrés lors d’une rotation

Ils ne dépendent que de leur `issuedAt`, de leur `expiresAt` et de la correspondance avec l’unique clé publique du client. Il n’existe aucune grâce explicite, aucun retrait de vérification distinct du retrait de signature et aucun traitement particulier lors d’une rotation. La durée maximale de 24 h est le seul bornage commun.

### 8. Prévention des fuites de clé privée

Constats favorables :

- la clé privée est lue côté serveur par `REVISION_OFFLINE_PRIVATE_KEY` ;
- le fichier runtime généré ne contient que `revisionResources.publicKey` ;
- le runtime public rejette les champs de secret et le générateur refuse une clé Supabase `sb_secret_` ;
- la CI crée une clé jetable dans `/tmp/home-native-m180-key` avec le mode `0600` et la supprime au nettoyage ;
- aucun secret réel n’a été trouvé dans les fichiers audités.

Limites :

- le script de build intégré reçoit actuellement la clé privée alors qu’une entrée publique seule suffirait ;
- il faudra étendre les tests d’environnement et les scans de bundle aux nouvelles variables de trousseau ;
- les journaux et artefacts de la future procédure devront être testés explicitement, sans afficher les valeurs secrètes.

## Conséquence pour l’implémentation

Le contrat M181 doit être additif et fail-closed. Une configuration M180 legacy reste acceptée tant qu’aucun trousseau versionné n’a été reçu. Une fois un trousseau versionné connu, une configuration legacy ou un cache ancien ne peut plus la remplacer. Une révocation reçue purge les autorisations concernées sans toucher aux tentatives, snapshots ou progressions. Les limites hors ligne et les opérations administrateur sont précises dans `CONTRAT-ROTATION.md`.
