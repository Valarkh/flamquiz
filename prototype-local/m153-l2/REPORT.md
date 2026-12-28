# Rapport final M157 — développement et validation M153 L2

Date : 28 décembre 2026
Statut : **développement et validations terminés — 53/53 L1 et 15/15 L2 Chromium ; commit et push GitHub autorisés explicitement par le propriétaire**

## 1. Identification

- Base obligatoire respectée : `80f2ca744c4239aa9dabd8185555ff74ac42b09d`.
- Arbre de base : `04db9dc564915b2d27220a833559f4048168d0de`.
- Branche locale créée depuis cette base : `vibe/m153-l2-indexeddb-653001`.
- HEAD au début et à la clôture des tests : `80f2ca744c4239aa9dabd8185555ff74ac42b09d` ; les 19 nouveaux fichiers sont préparés pour le commit de livraison autorisé.
- Périmètre ajouté : `prototype-local/m153-l2/` uniquement.
- Aucun ancien worktree réutilisé ou réparé. Aucun renouvellement d’environnement, reset, nettoyage ou intervention sur les processus.

L’identifiant du commit et la relecture distante seront consignés dans le rapport de conversation au moment d’une livraison explicitement autorisée, sans auto-référence dans le présent fichier.

## 2. Environnement et reproductibilité

| Élément | Valeur démontrée |
|---|---|
| Node / npm | `v22.24.0` / `10.9.9` |
| Playwright | `1.66.1`, résolution vérifiée dans `prototype-local/m153-l2/node_modules` |
| Dépendances | `package-lock.json` lockfileVersion 3 ; Playwright et `playwright-core` `1.66.1`, intégrités npm présentes |
| Installation | `npm ci --ignore-scripts --no-audit --no-fund` exécuté avec succès, 2 packages |
| Chromium | `161.0.8219.4`, lancement headless réel via `CHROMIUM_EXECUTABLE` |
| Origine finale | `http://127.0.0.1:43231`, port éphémère contrôlé, loopback uniquement |
| Contexte | `isSecureContext: true` ; IndexedDB, Web Locks et service worker exposés comme fonctions sur cette origine |
| Profil | répertoire persistant temporaire neuf ; deux redémarrages avec le même profil |
| Onglets | deux pages réelles dans le même contexte, même origine et même base |
| Système | Linux `6.18.62`, x64 |

La procédure documentée dans `README.md` : `npm ci`, `npx playwright install chromium` ou `CHROMIUM_EXECUTABLE`, puis `npm run check`, `npm run test:l1` et `npm run test:l2`. Le runner refuse une résolution Playwright parente. Firefox et WebKit sont hors périmètre.

## 3. Implémentation

`src/indexeddb-store.js` implémente le port `LocalTransactionPort` du noyau initial sans modifier celui-ci :

- base séparée par `(installationId, familyId, profileId)` ;
- stores `meta`, `outbox`, `receipts`, `cacheSnapshot`, `conflicts` et `quarantine` ;
- index uniques `outbox.operationId` et `outbox.attemptId` ;
- transactions natives `readwrite` couvrant les six stores pour chaque mutation logique ;
- callbacks strictement synchrones, toute Promise étant refusée avec `ASYNC_TRANSACTION_CALLBACK_FORBIDDEN` ;
- aucun réseau, hash externe, timer ou fallback `localStorage` dans la transaction ;
- écritures clear/put atomiques et abandon natif en cas d’erreur ;
- reçus durables, conflits et quarantaine conservés ;
- erreurs typées pour quota, contrainte, corruption, blocage, `versionchange`, fermeture et interruption.

Le serveur de test est simulé et scriptable. Il injecte perte de réponse, avance de révision et snapshot contradictoire. Ses garanties restent **L1**, même lorsque le client est exécuté dans Chromium.

## 4. Résultats des tests

### 4.1 L1 et syntaxe

- **53/53 tests L1 réussis**, 0 échec, 0 skipped, 0 cancelled.
- Six contrôles de syntaxe des modules historiques réussis.
- Contrôles de syntaxe des modules M157 réussis avec `npm run check`.
- Preuve : `artifacts/l1-results.tap`, SHA-256 `b08e6f8456719d80d3747d9806ecbf04e9dc9c1830010c93879d1edac0111948`.

### 4.2 L2 Chromium réel

Run final : `2026-12-28T00:58:55.579Z` à `2026-12-28T00:58:58.598Z`. **15/15 réussis, 0 échec, aucun test ignoré.**

| # | Contrôle | Preuve principale |
|---:|---|---|
| 1 | Origine loopback sécurisée | Origine `127.0.0.1`, contexte sécurisé et vraie API IndexedDB ; pas `about:blank`. |
| 2 | Atomicité et rollback | Aucun état partiel après erreur du callback ni après abandon pendant des écritures natives ; transaction `readwrite` sur six stores. |
| 3 | Fermeture/réouverture | Opération pending conservée et dédupliquée après réouverture. |
| 4 | Redémarrage navigateur | **Deux redémarrages réels** : 1 opération pending puis 1 reçu et cache révision 1 conservés. |
| 5 | Deux onglets concurrents | Deux opérations préservées avec séquences 1 et 2 sur la même base. |
| 6 | Enqueue simultané | Un seul enregistrement après deux enqueue identiques concurrents ; `nextSequence=2`. |
| 7 | Collisions | `OPERATION_ID_CONFLICT` et `ATTEMPT_ID_CONFLICT` typés ; original et réponses conservés. |
| 8 | Restauration avant replay | Appels `restore` puis `send`, base révisée à 1, deux résultats serveur sans écrasement. |
| 9 | Rebase après révision plus récente | `REVISION_CONFLICT` conservé ; bases d’envoi 0 puis 2 ; révision finale 3 et historique conservé. |
| 10 | Conflits sans retry automatique | Un seul `send` après deux synchronisations ; copie en conflit et réponses préservées. |
| 11 | Quarantaine | Même révision/hash différent : `SNAPSHOT_CONFLICT`, zéro envoi, deux versions conservées. |
| 12 | ACK ciblé | ACK de A sans suppression de B en conflit ou C pending ; reçu incohérent refusé sans effet collatéral. |
| 13 | Changement de profil | Bases distinctes, mêmes identifiants métier isolés, aucun mélange après synchronisation. |
| 14 | Double effet | Perte de réponse puis replay : révision 1, un résultat et une récompense, reçu local unique ; `duplicateAttempt` confirmé. |
| 15 | Erreurs de stockage | Quota injecté avec rollback, corruption détectée sans perte brute, base bloquée et `versionchange` explicites, état préservé après V3. |

Le quota est une **injection déterministe** de `QuotaExceededError` avec vraie transaction et rollback, pas une saturation physique du disque. Les scénarios deux onglets et fermeture/réouverture sont bien exécutés dans Chromium, pas simulés par Node.

## 5. Artefacts et intégrité

| Artefact | SHA-256 |
|---|---|
| `artifacts/l1-results.tap` | `b08e6f8456719d80d3747d9806ecbf04e9dc9c1830010c93879d1edac0111948` |
| `artifacts/environment.json` | `ecff042228cdf3954b2d3954863b9cd1c64a20547ec5cdef593ee2249d53ac25` |
| `artifacts/l2-results.json` | `e1dad11af426994aaf2b2ac8e37f583e2edc677571618a13aa19959d303ecc3b` |
| `artifacts/l2-results.tap` | `be5fb1e9f81063b8551483356635847ebcaf545ac5c8de675a2ca5d6f7337827` |
| `artifacts/state-hashes.json` | `24df80db3f1f466949713fc5179773f438f739d460eee3d3d05517d0429572e8` |

Vérifications effectuées : quatre sommes L2 recalculées conformes, 15 empreintes d’état recalculées conformes, 53 lignes TAP L1 `ok`, 15 lignes TAP L2 `ok`, aucun `not ok`, aucun ancien `runner-error.json`. Aucun motif de clé/secret à haut risque détecté et aucun jeton de session dans les artefacts. Les jetons présents dans les fixtures sont explicitement fictifs.

## 6. Incidents de développement corrigés

1. Le préfixe de confinement HTTP contenait un double `/` et bloquait les modules ; corrigé, avec contrôle HTTP préalable du harness.
2. La première injection d’abandon était placée après le dernier succès, lorsque la transaction était déjà inactive ; déplacée pendant une requête encore pendante pour démontrer un rollback natif.
3. Les `AbortError` secondaires masquaient la cause initiale ; la première erreur est maintenant conservée.
4. Une assertion lisait le mode de transaction après un `inspect` en `readonly` ; la capture est désormais faite immédiatement après l’écriture.

**Aucun P0 local connu ne reste ouvert dans le périmètre M157.** INFRA-010 reste ouverte au niveau environnement, sans cause racine établie.

## 7. Préservation et ressources

- 26/26 fichiers M153 originaux revérifiés par taille et SHA-256, sans fichier supplémentaire dans leur répertoire.
- HTML actif revérifié : 227 924 octets, SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`.
- Aucun changement suivi ou indexé hors du nouveau module ; baseline M136/M138, documents M152, prototypes M149/M151 et runtime M115 non touchés.
- `m153-handoff/` et le `prototype-local/node_modules/` parent sont préservés. Le `node_modules` généré dans M157 est exclu des fichiers livrables.
- Ressources initiales : PID `228/2357`, mémoire `1 108 938 752/4 236 247 040` octets, 200 zombies.
- Après les runs navigateur : PID `277/2357`, mémoire `1 451 843 584/4 236 247 040` octets, 248 zombies dont 100 `workerd` et 48 processus Chrome/crashpad. Les seuils PID/mémoire ne sont pas atteints, mais la hausse est consignée ; aucun nouveau run lourd n’a été lancé après le diagnostic et aucun processus n’a été tué.

## 8. Niveaux de preuve et exclusions

- **L0 :** inspection statique des contrats, stores, transactions, imports et erreurs.
- **L1 :** 53 tests Node historiques et serveur simulé scriptable.
- **L2 :** 15 contrôles réellement exécutés dans Chromium `161.0.8219.4` avec IndexedDB natif.
- **L3/L4 : non réalisés.** Aucune preuve de CAS/D1, de concurrence entre instances serveur réelles, d’OAuth réel, de backend de production ou de multi-appareils physique.

Aucun HTML, backend réel, D1, OAuth, compte réel, PIN, migration, déploiement, merge ou nouvelle application parallèle n’a été ajouté. Le raccordement M136/M138 et le backend réel ne sont pas enchaînés.

## 9. Livraison autorisée

Le propriétaire a explicitement autorisé le commit et le push des 19 fichiers sur `vibe/m153-l2-indexeddb-653001`, sans PR ni merge, suivis de leur relecture distante. L’identifiant du commit et les résultats de cette relecture sont consignés dans le rapport final de conversation. Aucun déploiement n’est autorisé.
