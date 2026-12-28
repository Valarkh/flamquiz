# M153 L2 — adaptateur IndexedDB natif

## Portée

Ce module ajoute l’adaptateur de persistance locale et les preuves navigateur de la mission M157. Il réutilise le noyau M153 initial sans modifier ses 26 fichiers. Il ne contient ni interface Flam’Quiz, ni backend réel, ni raccordement HTML, ni migration.

- Base : `80f2ca744c4239aa9dabd8185555ff74ac42b09d`.
- Branche : `vibe/m153-l2-indexeddb-653001`.
- Adaptateur : `src/indexeddb-store.js`.
- Harness navigateur : `harness/`.
- Scénarios Playwright : `tests/l2.spec.mjs`.
- Capture L1 reproductible : `run-l1.mjs`.
- Preuves générées : `artifacts/`.
- Rapport de mission : `REPORT.md`.

## Reproduction dans un environnement propre

Prérequis :

- Node.js 22, branche 22.x ; environnement de référence : Node `v22.24.0` et npm `10.9.9` ;
- Chromium compatible avec Playwright `1.66.1` ; référence de la mission : Chromium `161.0.8219.4` ;
- aucune dépendance à un `node_modules` parent ou préexistant.

Depuis la racine du dépôt, sur la branche M157 :

```bash
cd prototype-local/m153-l2
npm ci
npx playwright install chromium
npm run check
npm run test:l1
npm run test:l2
```

`npm test` enchaîne les deux suites. `package-lock.json` verrouille `playwright` et `playwright-core` en version exacte `1.66.1`, avec leurs empreintes d’intégrité npm. Le runner vérifie que `import.meta.resolve('playwright')` pointe dans le `node_modules` local de ce module et refuse de démarrer avec une installation parente.

Pour utiliser un Chromium déjà installé au lieu du téléchargement Playwright :

```bash
CHROMIUM_EXECUTABLE=/chemin/absolu/vers/chrome npm run test:l2
```

Le navigateur lancé et sa version exacte sont consignés dans `artifacts/environment.json`. Firefox et WebKit sont hors du périmètre M157.

## Isolation de l’exécution

- Serveur HTTP limité à `127.0.0.1`, port éphémère attribué par le système et consigné dans les artefacts.
- Profil persistant temporaire neuf à chaque run ; aucun donnée préexistante.
- Redémarrage du navigateur avec le même profil pour prouver la durabilité.
- Deux pages réelles dans le même contexte, donc même origine, même profil et même base IndexedDB.
- Origine loopback considérée comme sécurisée par Chromium ; les capacités IndexedDB, Web Locks et service worker sont relevées sans présumer leur usage.
- Aucun service worker n’est enregistré par le harness et aucun backend réel n’est contacté.
- Fixtures et jetons purement fictifs ; les appels consignés ne contiennent pas les jetons de session.

## Transactions et stockage

Une base distincte est ouverte pour chaque `(installationId, familyId, profileId)`. `installationId` reste local et ne devient pas une portée de révision serveur.

| Store | Contenu |
|---|---|
| `meta` | schéma, scope local et `nextSequence` |
| `outbox` | opérations par `sequence`, index uniques `operationId` et `attemptId` |
| `receipts` | reçus durables par `operationId`, index `attemptId` |
| `cacheSnapshot` | dernier snapshot serveur validé |
| `conflicts` | historique des conflits conservés |
| `quarantine` | versions contradictoires conservées |

Chaque opération logique utilise une transaction native couvrant les six stores. Les lectures préalables et les écritures sont enchaînées par les événements IndexedDB. Le callback métier est strictement synchrone : une Promise est refusée avec `ASYNC_TRANSACTION_CALLBACK_FORBIDDEN`. Aucun hash, appel réseau, timer ou attente externe n’est exécuté dans ce callback. Les clears et puts appartiennent à la même transaction `readwrite` et sont donc commités ou abandonnés ensemble.

Web Locks n’est pas utilisé comme garantie. Il n’y a aucun fallback `localStorage`.

## Erreurs explicites

- `STORAGE_QUOTA_EXCEEDED` : quota IndexedDB ou injection déterministe de `QuotaExceededError` ;
- `STORAGE_BLOCKED` : ouverture bloquée par une autre connexion ;
- `STORAGE_VERSION_CHANGE` : connexion invalidée par une montée de version ;
- `STORAGE_CORRUPT` : méta-donnée, scope, séquence ou enregistrement incohérent ;
- `STORAGE_CLOSED` : usage après fermeture explicite ;
- `STORAGE_CONSTRAINT` : violation d’une contrainte native ;
- `STORAGE_TRANSACTION_ABORTED` / `STORAGE_TRANSACTION_FAILED` : interruption ou échec de transaction ;
- `INJECTED_FAILURE` : abandon déterministe dans le callback ou après des écritures natives encore dans la transaction.

Le test de quota est une injection déterministe avec rollback réel, pas une saturation physique du disque. Les collisions métier sont distinguées des erreurs de contrainte de stockage.

## Preuves et limites

- **L0 :** inspection des contrats, du code, des stores et des transactions.
- **L1 :** les 53 tests Node historiques et le serveur simulé scriptable. Le serveur simulé reste L1 même lorsque le client s’exécute dans Chromium.
- **L2 :** les 15 contrôles Playwright dans Chromium réel : origine sécurisée, atomicité/rollback, réouverture, deux redémarrages, deux onglets, doublons, collisions, restauration avant replay, rebase, conflits, quarantaine, ACK ciblé, isolation des profils, absence de double effet et erreurs de stockage.
- **L3/L4 :** non réalisés. Aucune preuve de CAS/D1, de concurrence entre instances serveur réelles, d’OAuth réel ou de multi-appareils physique n’est revendiquée.

Les résultats L2 détaillés, le TAP, les empreintes d’état et les sommes SHA-256 sont régénérés par `npm run test:l2` dans `artifacts/`. `npm run test:l1` exécute les 53 tests historiques et écrit séparément `l1-results.tap` avec `l1-SHA256SUMS.txt`.
