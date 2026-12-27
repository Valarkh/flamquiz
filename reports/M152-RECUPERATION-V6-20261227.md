# Rapport final M152 — récupération, préservation et évaluation ciblée de V6

- **Date :** 27 décembre 2026.
- **Statut final : terminée au niveau L0/L1**, avec limites explicites ; aucune validation L2/L3/L4 et aucune intégration applicative.
- **Décision : V6 candidate sous corrections P0, non exploitable en l’état.**

## 1. Environnement et ressources

Identité initiale et finale inchangée :

- hostname : `0ca3c883-3222-4636-a6de-9c697ea1421a` ;
- boot ID : `0afb521e-f563-441d-af9f-2807962b8a0e` ;
- namespace PID : `pid:[4026532137]` ;
- workspace : `/workspace/github__Valarkh__flamquiz` ;
- `.git/HEAD` local : `ref: refs/heads/main`.

| Mesure | Initial | Après livraison applicative |
|---|---:|---:|
| Uptime | 4 411,36 s | 5 234,43 s |
| Zombies | 7 | 9 |
| PID | 33/2357 | 38/2357 |
| Mémoire | 224 567 296 / 4 236 247 040 | 221 175 808 / 4 236 247 040 octets |
| Disque `/workspace` | 3 092 480 octets, 1 % | 4 186 112 octets, 1 % |

Les nouveaux zombies sont des processus `gh` avec PPID 1 apparus autour d’appels API, sans causalité racine démontrée. Les tests Node et l’extraction sont restés stables. Aucun kill, nettoyage, signal ou intervention sur PID 1. `INFRA-010` reste ouverte.

## 2. Branches et HEAD de départ

- `main` initial et final : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Documentation initiale : `d71bc17a4c72052df085a9b8382a897acf982e6c`.
- M149 préservée : `52c8d8fadc2ced1649035035e7925472187d983b`.
- M151 préservée : `cbadbb1e401d3ac82723d227ba70b131b1fd1d27`.
- Aucune branche M152 n’existait au contrôle initial ; les deux noms candidats étaient absents.
- Le SHA du HEAD local n’a pas été recertifié par Git pour éviter un lazy fetch.

## 3. Provenance de l’archive V6

Source relue par GraphQL puis Contents API :

- commit : `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d` ;
- arbre : `f3fe4195487f577148eb165e05f47eec977bc571` ;
- parent : `1708bf88ba6bf8a995c5212ac42bfb34aa9daeb5` ;
- chemin : `backups/flamquiz-v5-v6-export-bndotz.tar.gz` ;
- blob : `bce115c2565424d8ae1b8d5caed4fefa44535709`.

Toutes les valeurs attendues concordent. Le blob Git a aussi été recalculé localement sur les octets.

## 4. Taille et SHA-256 de l’archive

- **126 408 octets**.
- SHA-256 : `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`.
- Archive preservée : `preserved/V6/flamquiz-v5-v6-export-bndotz.tar.gz`.
- Relecture distante : taille, SHA-256 et contenu octet par octet identiques.

Un essai `raw` a échoué côté client ; son temporaire de 2 octets n’a pas été utilisé. La récupération finale utilise Contents API JSON/Base64. Aucun correctif ou recompression de l’archive n’a été effectué.

## 5. Inventaire et extraction

- 39 entrées : 30 fichiers et 9 répertoires.
- 16 chemins sources historiques, trois patchs, neuf métadonnées Git, `README.txt` et `MANIFEST.sha256`.
- 38 entrées créées hors racine, puis archive originale copiée séparément.
- 30/30 fichiers extraits relus identiques aux octets du tarball.
- Manifeste interne : **29/29 OK** avant et après extraction.

Sources principales :

```text
sources/prototype-local/v6/auth.js
sources/prototype-local/v6/worker.js
sources/prototype-local/v6/auth.sql
sources/prototype-local/v6/sync.js
sources/prototype-local/v6/browser-adapters.cjs
sources/prototype-local/v6/seed.sql
sources/prototype-local/v6/migrations/0001_init.sql
sources/prototype-local/v6/README.md
sources/prototype-local/tests/v6-resilience.test.js
sources/prototype-local/tests/v6-sync.test.js
sources/prototype-local/tests/v6-helper.mjs
sources/prototype-local/tests/v6-browser.test.js
sources/prototype-local/tests/v6-conflicts.test.js
sources/prototype-local/package.json
sources/prototype-local/wrangler.v6.toml
sources/prototype-local/v5/recovery.js
```

## 6. Manifeste de livraison

`preserved/V6/RECOVERY-MANIFEST.json` couvre 51 fichiers hors lui-même, avec taille, SHA-256, SHA Git et encodage pour chaque fichier. La livraison compte **52 fichiers** en incluant le manifeste.

- Manifeste : **15 585 octets**.
- SHA-256 : `1a45fb2c5639e41b80d2c843b1be0fe849cbdc857ff1c808993d6cf20b49e6c1`.
- Blob Git : `e9887348216e81e5a719702887f7476ec69acf45`.
- Contenu distant relu identique octet par octet.

## 7. Sécurité et exclusions

Contrôles avant extraction : aucun chemin absolu ou traversant, aucun `..`, backslash, lien symbolique ou matériel, fichier spécial ou doublon. Tailles déclarées et lues identiques. Aucune chaîne à forte confiance de secret détectée et aucun fichier de credentials nommé comme tel. Les alertes `process.env` sont des faux positifs ; les adresses sont des alias de plateforme ou GitHub `noreply` liés au pseudonyme du projet.

Aucune exclusion de fichier n’a été nécessaire dans le périmètre autorisé. Ces détecteurs ciblés ne constituent pas une preuve formelle d’absence de toute donnée sensible. L’archive originale est conservée sans altération.

## 8. Examen du schéma, de l’authentification et de la synchronisation

### Points récupérables

- Familles/profils, appareils, états versionnés, opérations, événements et conflits sont modélisés.
- Appareil : profil, famille, statut et hash du jeton revérifiés ; révocation refusée en L1.
- Hash d’opération recalculé par le service ; retry direct idempotent confirmé.
- Stale quiz refusé avec conflit persistant et même `conflictId` au rejeu.
- Résultat, étoiles et progression sont regroupés dans un `db.batch`.
- Outbox et restauration IndexedDB ont des transactions distinctes ; ACK ciblé positif en mono-instance.

### Défauts bloquants

- `v5_families.owner_adult_id` n’est pas unique ; le modèle parent unique M149 n’est pas imposé.
- Les sessions historiques stockent leur jeton directement ; le modèle parent multi-appareils DEC-025 n’est pas aligné avec les appareils enfant V6.
- Le claim de révision est séparé du batch métier ; le verrou est local au processus et la concurrence inter-instances n’est pas prouvée.
- Un `id` client collisionne avec une erreur brute et un trou de révision.
- Les snapshots 12 puis 10 régressent révision et cache.
- Une ancienne outbox est envoyée avant le pull serveur.
- Un `sync_conflict` supprime la copie locale et restaure l’ancien document.
- Deux écritures localStorage concurrentes perdent une opération.
- Le dédoublonnage utilise l’égalité JSON complète : le même `attemptId` modifié est compté deux fois.
- Un score 999 sur quiz inexistant est accepté.
- La moyenne par chapitre, le meilleur score par quiz et les tentatives incomplètes ne sont pas implémentés dans le périmètre lu.
- Les récompenses projetées utilisent un upsert ; leur immuabilité n’est pas garantie.
- Le pull peut initialiser ou projeter des données : aucune route réelle ne doit être appelée sur des familles réelles.

Analyse détaillée avec lignes de code : [TECHNICAL-EVALUATION.md](https://github.com/Valarkh/flamquiz/blob/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6/TECHNICAL-EVALUATION.md).

## 9. Tests réellement exécutés et niveau de preuve

Environnement : Node `v22.24.0`, `node:sqlite` expérimental, concurrence 1, aucun réseau ni dépendance installée.

- **Serveur : 8/8 contrôles**, 241,100884 ms, vrai `sync.js`, migrations/fixtures réelles, SQLite jetable et doublures des imports manquants.
- **Navigateur simulé : 6/6 contrôles**, 184,530681 ms, vrai `browser-adapters.cjs`, fetch et stockage fictifs.
- **Total : 14/14 observations exécutées sans erreur de harnais** : 6 mécanismes, 7 défauts reproduits, 1 limite métier.
- Syntaxe : **19/19 OK**.
- Intégrité : **29/29 manifeste interne**, **41/41 travaux locaux préservés**.
- Niveau maximal : **L1**. Le batch SQLite simule la transaction et ne prouve pas Cloudflare D1.

Journaux : [résultats M152](https://github.com/Valarkh/flamquiz/tree/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6/evaluation/results) et [TEST-REPORT.md](https://github.com/Valarkh/flamquiz/blob/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6/evaluation/TEST-REPORT.md).

### Tests présents mais non exécutés

Quatre suites et huit déclarations `test()` ont été lues : sync 3, conflits 2, résilience 2, navigateur 1. Elles nécessitent Wrangler/D1 et Playwright/Chromium. L’archive manque 16 occurrences d’imports vers 9 fichiers, `node_modules`, le lockfile, plusieurs modules V0–V5 et le HTML de test. Elles n’ont donc pas été lancées et leurs résultats historiques ne sont pas présentés comme rejoués.

Non réalisé : vrai D1, Chromium/IndexedDB natif, multi-worker, appareils réels, backend d’authentification réel, OAuth réel, migration et pilote.

## 10. Comparaison des composants

| Composant | Décision |
|---|---|
| M136/M138 | Référence produit/interface à préserver ; anciens chemins de persistance à ne pas réutiliser sans correction. |
| M111/M113 | Améliorations pédagogiques/locales à réexaminer ; pas une correction P0 démontrée. |
| V5 + M149/M151 | Modèle familial, récupération et ports Identity à conserver ; backend réel requis, simulateurs exclus de production. |
| V6 | Base candidate de synchronisation avec mécanismes utiles et défauts P0 à corriger. |
| Persistance | Batch D1 et outbox à conserver comme concepts ; transactions et IndexedDB natif à prouver. |
| QuizGenerator | Adaptateur indépendant à définir ; aucune IA réelle testée. |

Le HTML local de 227 924 octets, SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`, diffère de la référence documentaire M136/M138 de 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. Aucune substitution n’a été faite.

## 11. Décision d’architecture

**V6 est retenue comme base de conception candidate sous corrections, pas comme moteur validé en l’état.**

1. Réutiliser journal d’opérations, révisions, conflits, hash serveur et outbox après correction.
2. Conserver les principes V5 de principal serveur, famille/profil et récupération idempotente.
3. Implémenter les ports M149/M151 dans un backend de confiance ; ne jamais déployer leurs adaptateurs simulés.
4. Préserver l’interface de la référence M136/M138 identifiée par le propriétaire, derrière des contrats neutres.
5. Ne pas intégrer tant que les défauts P0 listés ne sont pas corrigés et testés aux niveaux requis.

Détail : [ARCHITECTURE-DECISION.md](https://github.com/Valarkh/flamquiz/blob/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6/ARCHITECTURE-DECISION.md).

## 12. Premier incrément recommandé

**M153 — noyau de fin de quiz hors ligne idempotent, sans interface.**

Condition d’entrée : récupérer l’arbre V0–V6 complet et le lockfile depuis une source vérifiée, ou assumer un développement contre contrats neutres sans prétendre exécuter V6.

Tranche verticale avec deux appareils fictifs : identifiant d’opération validé serveur, `attemptId` stable, transaction révision+résultat+étoiles+progression, snapshots monotones, restauration serveur d’abord et sérialisation inter-onglets ou conflit explicite. Sortie attendue : L1 puis vrai D1 local L3 et Chromium L2 si les sources/outils sont récupérés. Aucun HTML, compte réel, OAuth réel, merge ou déploiement.

## 13. Dépendances et P0 restants

- Arbre source complet et lockfile.
- Transaction distribuée et concurrence inter-instances.
- Monotonicité des snapshots et restauration serveur d’abord.
- Verrouillage inter-onglets et IndexedDB natif.
- Conservation locale des conflits et UI de résolution.
- Identifiants d’opération et de tentative stables.
- Validation métier des résultats et règles DEC-010 à DEC-014.
- Alignement du modèle parent/appareils avec M149/M151 et DEC-025.
- Tests L2/L3/L4 et identification de la référence HTML exacte.

## 14. Livraison applicative et preuves GitHub

- Branche : `vibe/m152-v6-preservation-7eb751`.
- Commit : `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df`.
- Parent : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Arbre : `338499978d51c702510e48ac8e9b314b893fe78c`.
- Méthode : Git Data API, blob/tree/commit/ref, contrôle du parent et `force:false`.
- Comparaison : `ahead`, `ahead_by=1`, **52 ajouts, 0 modification, 0 suppression**.
- Arbre distant : 52 blobs, SHA Git et tailles tous conformes, `truncated=false`.
- Relecture de contenu : **52/52 fichiers identiques octet par octet** — 51 fichiers texte via GraphQL et archive via blob API.
- Archive distante : 126 408 octets et SHA-256 attendu.
- `main`, M149, M151 et la branche documentaire sont restés inchangés pendant la livraison applicative.

[Commit applicatif](https://github.com/Valarkh/flamquiz/commit/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df) · [Branche](https://github.com/Valarkh/flamquiz/tree/vibe/m152-v6-preservation-7eb751) · [Provenance](https://github.com/Valarkh/flamquiz/blob/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6/PROVENANCE.md).

## 15. Difficultés rencontrées

- Deux requêtes GraphQL initiales refusées par le schéma, corrigées en lectures simples.
- Échec du téléchargement `raw`, puis réussite par Contents API JSON/Base64.
- Décodage Base64 initial trop strict face aux retours à la ligne, corrigé sans modifier les octets.
- Premier contrôle de l’arbre distant ayant inclus à tort 11 répertoires dans la comparaison des 52 fichiers ; analyse de la réponse `truncated=false`, correction du vérificateur, puis 52/52 blobs et contenus validés. Aucun nouvel commit correctif n’a été nécessaire.
- Hausse unitaire des zombies autour d’appels API, surveillée sans action destructive.

## 16. Confirmation de préservation et suite

`main` est restée à `7c66278daa1d6be77b0b0ef79eaebc4660657147`. M149 et M151 sont inchangées. Les 41 fichiers locaux suivis par empreinte sont **41/41 OK**. Aucun fichier M136/M138, M144/M145, prototype M149/M151 ou donnée réelle n’a été modifié. Aucun merge, PR, déploiement, migration, compte réel, secret OAuth ou service payant.

**M152 est terminée pour son périmètre L0/L1. Aucune mission suivante n’est commencée. Le propriétaire doit valider la référence UI, la récupération de l’arbre complet et le périmètre M153.**

[Fiche M152](../missions/M152-RECUPERATION-V6.md) · [Index](../missions/INDEX.md) · [Registre des anomalies](REGISTRE-ANOMALIES.md).
