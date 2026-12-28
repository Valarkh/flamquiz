# Rapport de tests M153

## Environnement et commandes

- Date : 27 décembre 2026.
- Runtime : Node `v22.24.0`, aucune dépendance installée, aucun accès réseau.
- Concurrence de test : 1 (`--test-concurrency=1`).
- Vérification syntaxique : `npm run check` — **6/6 fichiers source validés**.
- Suite complète : `npm test` — **53/53 tests réussis**, durée TAP `738,306588 ms`.

Journaux : `results/full-test.tap`, `results/syntax-check.tap` et un journal TAP par fichier de test.

## Résultats par suite

| Suite | Résultat | Nature |
|---|---:|---|
| `server.test.js` | 22/22 | L1 simulé |
| `offline.test.js` | 17/17 | L1 simulé |
| `concurrency.test.js` | 6/6 | L1 simulé |
| `additional.test.js` | 4/4 | L1 simulé |
| `static-invariants.test.js` | 4/4 | L0 statique |
| **Total** | **53/53** | **49 L1 + 4 L0** |

La vérification syntaxique ajoute 6/6 contrôles L0. Le test statique du HTML vérifie 227 924 octets et SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`.

## Matrice des invariants

| Exigence | Preuve exécutée |
|---|---|
| Rejeu strictement identique | `rejeu strictement identique…`, `rejeu concurrent strictement identique…` |
| `attemptId` stable et indépendant du JSON/operationId | `même attemptId et contenu avec autre operationId…`, `duplicateAttempt est acquitté…` |
| Même tentative avec contenu différent | `même attemptId avec contenu différent…`, `conflit attemptId conserve la copie locale…` |
| Collision operationId maîtrisée | `collision operationId est typée…`, `deux instances serveur avec le même operationId…` |
| Interruption avant validation | `rollback complet après injection before-validation` |
| Interruption après validation avant ACK | `perte de réponse après commit puis rejeu…`, injections `after-snapshot` et `before-commit` |
| Atomicité résultat/révision/étoiles/progression/reçu | Huit injections de rollback serveur et deux injections locales, avec inspection de l’état complet |
| Score invalide ou quiz inexistant | `score 999…`, `quiz inexistant…`, `réponses dupliquées…` |
| Autorisation et isolation | `session étrangère…`, `mêmes identifiants… dans deux profils…`, `session révoquée…` |
| Profil d’origine après changement de profil | `changement de profil sur installation partagée conserve le profil origine…` (DEC-030/DEC-031) |
| DEC-010 à DEC-014 | `projection respecte meilleur quiz, poids égal, historique et exclusion des incomplètes` |
| Snapshots 12 puis 10 | `snapshots 12 puis 10 ne font jamais régresser…` |
| Même révision avec contenu différent | `deux snapshots différents à la même révision…` |
| Ancienne outbox à la reconnexion | `ancienne outbox est rebasée après restauration…` |
| Cache vide sur nouvel appareil | `nouvel appareil au cache vide restauré serveur sans aucun envoi` |
| Cache local plus récent | `cache local plus récent que le serveur bloque tout envoi…` |
| Conflit sans suppression locale | `conflit attemptId…`, `conflit de révision conserve la copie…` |
| ACK ciblé | `ACK ciblé ne supprime ni opération plus récente ni conflit existant` |
| Deux onglets | Deux tests de `concurrency.test.js` avec stockage logique partagé |
| Deux appareils | `deux appareils restaurent puis envoient en concurrence…` |
| Ordre et dépendances | `deux opérations du même appareil sont rejouées dans l’ordre…` |
| Réponses serveur incohérentes | Tests de digest snapshot invalide, reçu incohérent et erreur avec snapshot ancien |
| Stockage local non atomique | `stockage local non atomique est refusé par le contrat` |
| Préservation de l’interface | Empreinte du HTML actif vérifiée en L0 |

## Niveau de preuve atteint

**L0 et L1 uniquement.** Les tests démontrent les invariants dans les doublures déterministes. Ils ne démontrent pas la durabilité IndexedDB après fermeture réelle, la sérialisation native entre onglets, les transactions D1, la concurrence distribuée, l’autorisation d’un backend réel ou le comportement multi-appareils réel.

## Tests non exécutés

- L2 : Chromium/navigateur réel, IndexedDB natif, fermeture brutale et onglets réels.
- L3 : D1 ou autre backend réel, transactions distribuées, autorisation réelle et concurrence entre isolates.
- L4 : appareils et navigateurs cibles, multi-appareils réel.
- Aucun test OAuth, compte réel, données familiales réelles, migration, déploiement ou service payant.
