# M181 — Rotation des clés et cycle de vie des autorisations hors ligne M180

## 1. Identité et statut

- Branche : `integration/progression-hardening-m171-20261229`.
- Base auditée : `9f9c0af4249cdea4cf561452e1a52b70fafc1609` (M180).
- Contrat ajouté : `revisionKeyringContractVersion: 1`.
- Statut : implémentation technique additive et preuves locales terminées. Le SHA final et les deux workflows CI sont rapportés dans la livraison Git ; ils ne sont pas déduits des runs M180 ni des seuls tests locaux.
- Aucune migration SQL, aucun merge, aucune PR, aucun déploiement et aucune publication pédagogique.
- `main`, `preserved/` et les contenus pédagogiques M177 n’ont pas été modifiés.

## 2. Réalisé

1. Audit initial des huit questions dans `AUDIT-INITIAL.md` : `keyId`, configuration, ancien/nouveau client, révocation, ancien cache, grants existants et fuites possibles.
2. Contrat versionné dans `CONTRAT-ROTATION.md` :
   - états `active`, `previous`, `retired`, `revoked` ;
   - identifiant SHA-256 DER SPKI M180 conservé ;
   - dates d’activation, retrait, fin d’acceptation et révocation ;
   - grâce `previous` explicite, sans défaut propriétaire, bornée à 24 h ;
   - refus des clés inconnues, retirées, révoquées, incohérentes ou mal signées.
3. Serveur :
   - `REVISION_OFFLINE_KEYRING` avec une clé privée uniquement sur l’entrée active ;
   - validation de toutes les clés et de la paire active ;
   - `GET /revision-keyring` public, sanitisé et `no-store` ;
   - compatibilité de `REVISION_OFFLINE_PRIVATE_KEY` et refus de mélanger les modes.
4. Client :
   - configuration legacy ou `revisionResources.keyring`, jamais les deux ;
   - validation cryptographique des identifiants et des clés Ed25519 ;
   - synchronisation au démarrage, sur `online` et avant une résolution en ligne ;
   - version monotone, égalité de version seulement pour un contenu identique ;
   - tombstone persistant anti-retour arrière et purge des caches invalides ;
   - conservation des caches encore valides des autres profils.
5. Build et CI :
   - `REVISION_OFFLINE_PUBLIC_KEYRING` pour un build public-only ;
   - refus des variables/champs privés dans ce mode ;
   - backend intégré versionné puis unset des secrets avant génération et build ;
   - scan d’une canarie privée dans `runtime-config.json` et `dist/` ;
   - ajout de `tests/l3/m181.test.js` au workflow HOME-NATIVE-V1.
6. Tests unitaires, PostgreSQL/Auth réels et Chromium en modes legacy et versionné.

## 3. Fichiers modifiés

- `.github/workflows/home-native-v1.yml`
- `backend/src/app.js`
- `backend/src/revision-offline.js`
- `backend/src/server.js`
- `docs/ROADMAP.md`
- `docs/DECISIONS.md`
- `reports/m181/AUDIT-INITIAL.md`
- `reports/m181/CONTRAT-ROTATION.md`
- `reports/m181/RAPPORT-FINAL.md`
- `runtime/package.json`
- `runtime/src/config.js`
- `runtime/src/index.js`
- `runtime/src/revision-keyring.js` — nouveau
- `runtime/src/revision-offline.js`
- `runtime/src/runtime.js`
- `runtime/test/m181-revision-keyring.test.js` — nouveau
- `runtime-app/scripts/write-runtime-config.mjs`
- `runtime-app/src/main.js`
- `runtime-app/src/revision-cache.js`
- `runtime-app/src/revision-keyring-controller.js` — nouveau
- `runtime-app/test/integrated/m180.e2e.test.js`
- `runtime-app/test/unit/revision-keyring-controller.test.js` — nouveau
- `runtime-app/test/unit/runtime-config-generator.test.js`
- `tests/l3/m181.test.js` — nouveau

## 4. Preuves locales obtenues

| Contrôle | Résultat |
|---|---:|
| Backend L1 `npm run test:unit` | 197/197 |
| Runtime L1 `node --test --test-concurrency=1 runtime/test/*.test.js` | 153/153 |
| Runtime HOME avec le test prototype hors ligne | 171/171 |
| Application L1 `node --test --test-concurrency=1 runtime-app/test/unit/*.test.js` | 64/64 |
| Générateur runtime du second workflow | 15/15 |
| Build Vite | 84 modules, succès |
| Chromium L2 applicable | 88/88 |
| L3 complet du workflow HOME | 131 tests : 130 réussites, 0 échec, 1 skip préexistant M170-B1 |
| Intégrations M166/M169/M174/M175/M177/Child Path/M178/M180 | 56/56 |
| Frontières progression/récompenses | 40/40 |
| Nouveau L3 M181 seul | 6/6 TAP, cinq scénarios métier |
| M180 L3 de non-régression | 9/9 TAP |
| M180 Chromium legacy | 11/11 |
| M180 Chromium avec trousseau versionné | 11/11 |

Détail des intégrations versionnées : M166 6/6, M169 6/6, M174 7/7, M175 6/6, M177 9/9, Child Path 5/5, M178 6/6, M180 11/11.

Le L3 M181 utilise deux familles, deux profils dans l’une d’elles, une source et une ressource personnelles synthétiques, le vrai service M180 et de vrais redémarrages backend. Il démontre :

- endpoint public sans clé privée et runtime `getRevisionKeyring()` ;
- rotation normale avec ancien grant `previous` encore valide ;
- nouvelle signature avec la nouvelle clé active ;
- refus après fin de grâce puis après `retired` ;
- refus immédiat après réception d’un trousseau `revoked` ;
- `key_unknown`, `signature_invalid`, `grant_expired` et isolation famille/profil ;
- récupération d’un grant après redémarrage ;
- tentative historique strictement inchangée ;
- absence d’appel IA et de débit de quota ;
- endpoint legacy 404 et vérification legacy toujours valide.

Les tests du contrôleur couvrent en outre l’ancien statique après redémarrage, le conflit de même version, le tombstone, le 404 frais, la coupure/reconnexion, la coalescence des synchronisations et la purge sélective multi-profils. Le build versionné local et la CI utilisent une canarie privée absente de la configuration publique et du bundle.

## 5. Non réalisé et limites

- Aucune rotation avec des secrets hébergés, un fournisseur réel ou des appareils physiques. Ne pas déclarer la rotation opérationnelle en production sur la seule base de ces preuves.
- Une révocation n’est pas instantanée sur un appareil qui ne reçoit pas le nouveau trousseau. Une copie déjà émise peut rester utilisable hors ligne jusqu’à `expiresAt`, avec une durée de grant maximale inchangée de 24 h après émission.
- Un ancien bundle installé sur un nouvel appareil qui ne contacte jamais le serveur peut rester en mode legacy. Le déploiement doit retirer les anciennes configurations et publier le trousseau public ; la monotonicité protège un appareil qui a déjà enregistré un trousseau ou un tombstone.
- Le endpoint dépend de l’intégrité du serveur et de HTTPS/origine. Le trousseau n’est pas signé comme journal transparent et le stockage local ne protège pas contre un attaquant contrôlant déjà l’origine.
- Aucune grâce par défaut n’a été arbitrairement choisie. L’administrateur doit fixer `acceptUntil` pour `previous` et incrémenter monotonement `keyringVersion`.
- Les copies déjà hors ligne ne sont pas effacées à distance. La compromission réelle exige aussi la procédure de sécurité de l’environnement.
- Les anciens tests photo/P9 historiquement non verts n’ont pas été transformés en chantier transversal. Le L2 exécuté est le même périmètre applicable que la CI, avec exclusion `p9-r2-photo.e2e.test.js`.
- Aucun contenu réel n’a été validé, soumis, approuvé ou publié. Les fixtures sont synthétiques et jetables.

## 6. CI sur le SHA final

Les liens des workflows HOME-NATIVE-V1 et Progression/runtime sur le SHA final sont fournis dans la livraison Git. Les runs M180 `52968490278` et `52968490255` restent des preuves historiques de la base, pas des preuves M181.
