# M152 — Rapport des tests réellement exécutés

- **Date :** 27 décembre 2026.
- **Environnement :** Node `v22.24.0`, `node:sqlite` expérimental, concurrence 1.
- **Réseau :** aucun pendant les tests ; aucune dépendance installée.
- **Données :** migrations et fixtures fictives de l’archive, stockages et réponses simulés.
- **Niveau maximal atteint :** **L1 déterministe avec doublures**. Ce rapport ne constitue pas une validation L2 navigateur, L3 Wrangler/D1, L4 appareils réels ou L5 pilote.

## 1. Commandes exécutées

Depuis `preserved/V6/` :

```bash
node --test --test-concurrency=1 --experimental-loader ./evaluation/loader.mjs ./evaluation/server-behavior.test.mjs
node --test --test-concurrency=1 ./evaluation/browser-behavior.test.mjs
sha256sum -c MANIFEST.sha256
```

Des `node --check` séquentiels ont également été exécutés sur les 19 fichiers JavaScript sources et d’évaluation.

Journaux conservés :

- `evaluation/results/server-behavior.tap.log` ;
- `evaluation/results/browser-behavior.tap.log` ;
- `evaluation/results/static-checks.log` ;
- `evaluation/results/source-integrity.log` ;
- `evaluation/results/preserved-work-integrity.log`.

## 2. Résultat global

- **Serveur simulé : 8/8 contrôles exécutés et assertions observées confirmées**, durée TAP finale 241,100884 ms.
- **Navigateur simulé : 6/6 contrôles exécutés et assertions observées confirmées**, durée TAP 184,530681 ms.
- **Total : 14/14 contrôles exécutés sans erreur de harnais.**
- Répartition fonctionnelle : **6 mécanismes confirmés**, **7 défauts reproduits**, **1 limite métier reproduite**.
- Syntaxe : **19/19 `node --check` OK**.
- Manifeste interne : **29/29 empreintes OK**.
- Travaux locaux antérieurs : **41/41 empreintes OK**.

Les tests nommés `reproduction` ou `limite reproduite` vérifient le comportement défectueux ou limite observé. Leur réussite **ne signifie pas que le contrat P0 est satisfait**.

## 3. Serveur : code réel et doublures

Le fichier exécuté est le vrai `sources/prototype-local/v6/sync.js`. Le chargeur `evaluation/loader.mjs` remplace uniquement les imports absents de l’archive par des doublures documentées dans `evaluation/stubs/`. La migration `0001_init.sql` et `seed.sql` réelles sont exécutées dans une base SQLite en mémoire par sujet. L’adaptateur `batch()` utilise une transaction SQLite `BEGIN IMMEDIATE`/`COMMIT`/`ROLLBACK`.

Cette installation permet de tester la logique de `sync.js`, pas de certifier le comportement réel de Cloudflare D1, des validateurs V0–V5 ou du Worker complet.

| # | Scénario | Nature | Résultat observé |
|---|---|---|---|
| 1 | Retry de la même opération et hash client forgé | Mécanisme | 201 puis 200 `duplicate:true`, une seule opération ; même clé avec contenu différent refusée `idempotency_conflict`. Le hash de comparaison est recalculé par le service. |
| 2 | Écriture quiz obsolète puis rejeu du conflit | Mécanisme | 201 pour A, 409 `sync_conflict` pour B ; Version A conservée ; même `conflictId` au rejeu et un seul conflit. |
| 3 | Même `attemptId` avec métadonnée `sync` différente sur deux appareils | **Défaut reproduit** | Deux logs et deux résultats pour la même tentative ; total augmenté deux fois. |
| 4 | Résultat arbitraire avec score 999 sur quiz inexistant | **Défaut reproduit** | Opération acceptée 201 ; total et historique enregistrés sans validation métier du quiz ou de la tentative. |
| 5 | Collision de l’`id` d’opération fourni par le client | **Défaut reproduit** | Erreur SQLite `UNIQUE constraint failed` hors parcours `sync_conflict` ; écritures métier du batch annulées dans la simulation, mais révision globale incrémentée et aucun conflit enregistré. |
| 6 | Cible de profil appartenant à une autre famille | Mécanisme | Refus `forbidden` par le service. |
| 7 | Appareil marqué révoqué | Mécanisme | Refus `device_revoked` lors de l’application et aucune opération insérée. |
| 8 | Même identifiant de quiz pour Alice et Bob dans la même famille | **Limite reproduite** | Création Alice 201, création Bob 409 `duplicate_quiz` ; aucun écrasement, mais pas d’exemplaire indépendant par profil. |

## 4. Adaptateur navigateur : code réel et fetch/stockage fictifs

Le fichier exécuté est le vrai `sources/prototype-local/v6/browser-adapters.cjs`. Aucun Chromium ni IndexedDB natif n’a été lancé.

| # | Scénario | Nature | Résultat observé |
|---|---|---|---|
| 1 | Cache vide et réponse serveur simulée | Mécanisme | Document serveur reconstruit dans le cache, révision 12 et outbox vide. |
| 2 | Snapshots de révision 12 puis 10 | **Défaut reproduit** | La révision courante retombe à 10 et le document récent est remplacé par l’ancien dans le cache. |
| 3 | Ancienne outbox sur un appareil qui se reconnecte | **Défaut reproduit** | Ordre réel `POST /api/v6/sync/operations` puis `GET /api/v6/sync/pull` ; opération ancienne envoyée avec `baseRevision:0` avant récupération serveur. |
| 4 | `sync_conflict` définitif | **Défaut reproduit** | Copie locale de l’opération supprimée et ancien document restauré ; le conflit serveur n’est pas simulé dans ce test. |
| 5 | Deux instances partageant le même localStorage | **Défaut reproduit** | Deux écritures concurrentes d’opérations différentes ne laissent qu’une opération dans l’outbox. |
| 6 | ACK d’A puis erreur retryable de B | Mécanisme | A est retirée, B reste dans l’outbox. |

## 5. Suites historiques présentes mais non exécutées

Quatre fichiers et **huit déclarations `test()`** ont été lus :

| Suite | Déclarations présentes | Exécution M152 |
|---|---:|---|
| `tests/v6-sync.test.js` | 3 | Non exécutée |
| `tests/v6-conflicts.test.js` | 2 | Non exécutée |
| `tests/v6-resilience.test.js` | 2 | Non exécutée |
| `tests/v6-browser.test.js` | 1 | Non exécutée |

Ces suites sont des tests d’intégration avec timeout de 300 000 ms. Elles appellent Wrangler, une base D1 locale, un Worker et, pour la suite navigateur, Playwright/Chromium. Elles ne sont pas des suites unitaires autonomes.

Motif de non-exécution :

- 16 occurrences d’imports relatifs vers **9 fichiers absents** ;
- `node_modules/` absent ;
- `package-lock.json` absent ;
- `src/`, `v3/`, `v4/`, plusieurs modules V5 et `v1/FlamQuiz-vivante.html` absents.

Le détail est dans `evaluation/source-completeness.json`. Aucun `npm ci`, téléchargement de dépendances, installation Chromium ou démarrage Wrangler n’a été tenté. Les nombres de tests historiques antérieurs ne sont ni additionnés ni présentés comme rejoués.

## 6. Ressources pendant les tests

- Zombies : **8 avant et 8 après**.
- PID : **37/2357** avant et après, soit environ 1,57 %.
- Mémoire avant la première série : 230 301 696 / 4 236 247 040 octets ; après les deux premières séries : 236 048 384 octets.
- Aucun processus parallèle inutile, aucun nettoyage et aucune intervention sur PID 1.

## 7. validations expressément non réalisées

- Wrangler et vrai D1 local ou distant ;
- Chromium, IndexedDB natif, fermeture brutale réelle et deux onglets réels ;
- concurrence entre plusieurs isolates/workers ;
- perte réseau réelle et deux appareils physiques ;
- authentification V4/V5 complète, isolation sur backend réel et révocation multi-session réelle ;
- Google OAuth ou tout compte réel ;
- migration, déploiement, merge ou pilote privé.
