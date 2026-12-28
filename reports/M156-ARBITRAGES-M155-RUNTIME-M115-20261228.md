# Rapport final M156 — arbitrages M155, réconciliation M153 et runtime M115

Date : 28 décembre 2026  
Statut : **terminée — livraison documentaire vérifiée ; recherche M115 non conclusive sur une disparition définitive ; M153 L2 autorisée mais non commencée**

## 1. Documents modifiés et livraison

### 1.1 Périmètre exact

| Type | Chemins |
|---|---|
| 7 documents modifiés | `project/DECISIONS.md` ; `project/ROADMAP.md` ; `project/ETAT-PROJET.md` ; `project/ARCHITECTURE.md` ; `project/CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md` ; `missions/INDEX.md` ; `missions/ETAT-ACTUEL.md` |
| 4 documents créés | `missions/M153-RESTAURATION-INITIALE.md` ; `reports/M153-RESTAURATION-LIVRAISON-20261228.md` ; `missions/M156-ARBITRAGES-M155-RUNTIME-M115.md` ; `reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md` |

`project/PROTOCOLE-DEMARRAGE.md` est inchangé, car il demande déjà la lecture des décisions, de l’index, de l’état actuel et de la fiche/rapport de la dernière mission. Les rapports historiques M152 et les 26 fichiers M153 originaux sont inchangés. Les documents familiaux/PIN restent dans leur périmètre et ne redéfinissent pas les révisions M153.

### 1.2 Branche, parent et méthode

- Branche de livraison : `vibe/m156-arbitrages-m155-653001`.
- Parent documentaire : `80985af3cd5638bb1fe74cd5c202758e77887e1b`, revérifié avant écriture sur `docs/memoire-centrale-flamquiz-20261227`.
- Commit final : HEAD de la branche de livraison. Son identifiant complet, son arbre et les empreintes de relecture sont transmis dans le rapport final de conversation afin d’éviter l’auto-référence d’un fichier à son propre commit.
- Méthode : `gh api`, création des blobs puis d’un arbre depuis `base_tree`, commit avec le parent exact et création de la référence sans force. Aucun fetch, checkout, reset ou push local.
- Relecture distante : parent, arbre, diff limité aux onze chemins, tailles, blobs et SHA-256 de chaque document livré sont comparés aux copies de travail. `main` et les branches applicatives historiques sont revérifiés après création de la référence.

Aucune PR n’a été créée ou modifiée, aucune fusion ou publication sur `main` n’a été effectuée.

## 2. DEC-033 à DEC-036 enregistrées

| Décision | Règle enregistrée | État de preuve |
|---|---|---|
| **DEC-033 — Baseline produit** | M136/M138 devient la baseline **candidate de développement** ; `main` reste la référence legacy. Aucun écrasement global ; fonctionnalités conservées, corrigées et complétées progressivement ; packaging cohérent obligatoire avant intégration/déploiement. | Arbitrage adopté. Aucun HTML modifié et packaging non validé. |
| **DEC-034 — Runtime de mise à jour** | Priorité aux sources originales M115 (`update-client.js`, `sw.template.js`, générateur). Aucun remplacement silencieux ; un remplacement maîtrisé exige une décision explicite si les sources sont définitivement indisponibles. | Recherche M156 négative dans les emplacements inspectés, mais disparition définitive non démontrée. Runtime inchangé. |
| **DEC-035 — Contrat commun de révision** | `revision: number`, entier sûr/non négatif, attribution serveur exclusive, monotonie stricte par agrégat et comparaison numérique. CAS, unicité et reçu dans une transaction atomique. Portées famille `(familyId)` et profil `(familyId, profileId)`. Snapshot avec `scope`, `revision`, données canoniques et `payloadHash`. Aucune conversion silencieuse chaîne/nombre. | Contrat cible adopté. Ni CAS distribué ni backend réel validé. |
| **DEC-036 — Autorisation M153 L2** | Adaptateur IndexedDB natif et harness navigateur réel autorisés depuis `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, sur branche dédiée. Aucun HTML, backend réel, migration, OAuth, PIN ou déploiement dans L2. | Autorisation adoptée. Aucun code, aucune branche L2 et aucun test applicatif L2 dans M156. |

Précisions DEC-035 enregistrées dans les documents techniques :

- valeur initiale `0` ; lecture/restauration/replay idempotent sans incrément ;
- mutation durable visible ou conflit/rejet persisté selon le contrat : exactement un incrément ;
- `installationId` local uniquement ;
- snapshot inférieur ignoré ; même révision/même hash sans changement ; même révision/hash différent en quarantaine ; révision supérieure valide appliquée ; cache local plus récent que le serveur bloquant l’envoi ;
- arbitrage documentaire de `revision: number` M153 contre `ServerSnapshot.revision: string` M149/M151 pour les contrats cibles, sans réécrire les prototypes historiques. L’union chaîne/entier acceptée par le service simulé M151 n’est pas la règle cible.

**DEC-031 et DEC-032 restent inchangées.** Restent ouvertes : plusieurs adultes autorisés, partage des quiz, seuils de récompenses et arbitrage UX des conflits. Pour les adultes, il faut distinguer le partage d’un même compte parent, régi par DEC-020, de plusieurs comptes adultes ; M156 ne tranche aucune de ces hypothèses.

## 3. Réconciliation documentaire M153

Les faits suivants sont maintenant consignés dans `missions/M153-RESTAURATION-INITIALE.md` et `reports/M153-RESTAURATION-LIVRAISON-20261228.md` :

- branche `vibe/m153-restore-653001` ;
- commit `80f2ca744c4239aa9dabd8185555ff74ac42b09d` ;
- parent `7c66278daa1d6be77b0b0ef79eaebc4660657147` ;
- arbre `04db9dc564915b2d27220a833559f4048168d0de` ;
- 26 ajouts, 0 modification, 0 suppression ; 3 741 insertions ;
- 26/26 empreintes distantes vérifiées lors de la livraison, puis 26/26 tailles/SHA-256 locaux recalculés conformes en M156 ;
- 152 228 octets cumulés ; manifeste SHA-256 `03b255a7441406db8245dded1a3321fad891b2b7332dc843498906aff79a1b82` ;
- tests historiques 53/53 et syntaxe 6/6, non rejoués en M156 ; niveau L0/L1 uniquement.

Les écarts explicités sont : ancienne `delivery_branch` et anciennes références documentaires dans le manifeste/REPORT originaux ; rapport central annoncé mais absent de l’arbre `80985af…` ; absence d’occurrences `80f2ca…`/`m153-restore` dans les 66 Markdown alors inspectés ; caractère pré-livraison de `m153-handoff/` ; attente du HTML de `main` dans le test statique alors que DEC-033 choisit une baseline candidate différente.

La reconstruction V0–V6 `56bc7b4494f3811a2ad432c19fdfd06623390b4d` sur `vibe/m153-quiz-completion-7eb751` est un travail distinct de 105 fichiers. Elle est préservée pour revue séparée et n’est ni le M153 initial ni une base fusionnée. Aucun original M153 ou rapport M152 n’a été réécrit.

## 4. Recherche ciblée des sources M115

### 4.1 Références Git et arbres

| Emplacement contrôlé | Résultat |
|---|---|
| Branche `vibe/m115-mises-a-jour-transparentes-b6438e` | Inaccessible par `gh api` : HTTP 422, `No commit found for SHA: vibe/m115-mises-a-jour-transparentes-b6438e`. |
| Commit `c220474b60c64762441b8e0c368f0062a5e4be74` | Inaccessible : HTTP 422, `No commit found for SHA: c220474b60c64762441b8e0c368f0062a5e4be74`. |
| Refs locales et `git ls-remote` ciblé M115/M116/M156/M153-L2 | Aucune ref M115/M116 trouvée ; aucune branche L2 créée. |
| Objets locaux avec `GIT_NO_LAZY_FETCH=1` | `c220474b…` absent : `fatal: git cat-file: could not get object info`. Les SHA-256 historiques testés comme objets Git ne sont pas des identifiants d’objets valides. |
| 75 arbres de branches GitHub | 75 inspectés, 0 erreur, 0 arbre tronqué ; aucun chemin `update-client.js`, `sw.template.js`, M115 ou M116. |
| `search/commits` GitHub | M115, `c220474b…`, `update-client.js`, `sw.template.js` : `total_count: 0` pour chaque recherche. |
| `search/code` GitHub | `filename:update-client.js`, `filename:sw.template.js`, M115 : `total_count: 0`. Cette recherche code ne couvre pas toutes les branches et n’est pas une preuve d’absence universelle. |
| Historique de `main` | `update-client.js commits_main=0` ; `sw.template.js commits_main=0`. |

### 4.2 Emplacements locaux et archives

- Recherche de noms de fichiers dans `/workspace`, `/tmp`, `/mnt` et `/home/appuser` : aucun `update-client.js`, aucun `sw.template.js`, aucun fichier M115/M116. Seuls les `sw.js` déjà connus et l’archive V5/V6 ont été trouvés.
- Recherche textuelle des références exactes au commit et aux empreintes historiques : deux chemins avec occurrences, `/workspace/github__Valarkh__flamquiz/reports/REGISTRE-ANOMALIES.md` et sa copie dans `/tmp/vibefs/snapshots/workspace/layers-fs/layers/1/upper/github__Valarkh__flamquiz/reports/REGISTRE-ANOMALIES.md` ; trois erreurs de lecture. Ce sont des références documentaires, pas des sources M115.
- Les layers Vibefs visibles n’ont livré aucune cible. Les images n’ont pas été montées ni manipulées. L’intérieur des grosses images `layers.ext4` n’a pas été inspecté : workspace 678 978 002 944 octets, agent-files 678 966 222 848 octets.

Toutes les archives listées ont été ouvertes en mémoire avec `tarfile`, sans extraction. Les chemins et contenus ont été inventoriés ; aucun chemin traversant ou lien n’a été trouvé.

| Archive | Taille / SHA-256 recalculé | Résultat M115 |
|---|---|---|
| V5/V6 GitHub, blob `bce115c2565424d8ae1b8d5caed4fefa44535709`, et copie locale | 126 408 octets ; `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`, conforme à la référence ; copies identiques | 39 membres, 30 fichiers et 9 répertoires ; aucune cible ni occurrence M115. |
| Sandbox-guard GitHub, blob `dd8c0e972593bde156913f5cfa062bdf8514590b` | 38 721 octets ; `4e1adec67002d66872db5c6ef05d086c6f327647fad0560760f50740bf3b565e` ; pas de hash externe de référence vérifié | 39 fichiers ; aucune cible M115. |
| Archive M149, blob `7c186295ebd76423d8d9192f343b9a9622af07ed` | 21 755 octets ; `e2252cc3ec85cc8327dbb8d942dd29eac149815e9c26551d75abf9eb8a604733`, exactement conforme au rapport M150 | 20 membres, 17 fichiers et 3 répertoires ; aucune cible M115. Aucune anomalie de hash M149 n’est retenue. |
| Archive M153 valide `/tmp/m153-recovery-candidate2.tar.gz` | 36 656 octets ; `2abc30ea1ef4cbd2603601a8fdd662c338d4f9b797c3f54225ef3bbd41e3f0fc`, conforme | 36 membres, 29 fichiers et 7 répertoires ; aucune cible M115. |
| Deux archives M153 incorrectes `/tmp/m153-recovery-candidate.tar.gz` et `/tmp/m153-recovery.tar.gz` | 36 656 octets ; `ca1ecac9c10f5a8bd9c72c4878fca2601d9a48309a113db8624107655cc7e3ad` | 35 membres chacune ; aucune cible M115 ; archives exclues et non utilisées pour M153. |

### 4.3 Service workers liés, mais pas sources M115

| Origine | Blob / taille / SHA-256 | Constat |
|---|---|---|
| Branche `vibe/service-worker-236795`, commit `f738cea71e51a57e827806d0e5da18042dad5c57` | `41bfab8a5a84f8f0061a6135d8751a18fa8d2066` ; 895 octets ; `a83163f1ff824532675c47552b605fd6c6a7a9f9d3219293414d5d440fca657e` | Réseau d’abord, `skipWaiting()`, `clients.claim()` et suppression large des caches. Ni `update-client.js`, ni `sw.template.js`, ni générateur M115. |
| `main` et M136/M138 | `dc18eb4a3f09d22d38ad7ed3dce23a5f726bc05c` ; 916 octets ; `b19681fb48026efd07acbbeb396609bd6f6d39b51cc4f371d2fe4a6585f45c69` | Variante de `sw.js` seulement. M136/M138 charge `<script src="update-client.js"></script>`, fichier absent. |
| M111 | `bd0be3b34917c30f24d476e75772a263bd926290` ; 999 octets ; `c42653a6ea2219e85e84e072b908727d32c5ff89441c9a9cf14e578371872b29` | Suppression limitée aux caches `flamquiz-*` et `event.waitUntil` ; `main` et M111 partagent le même enregistrement inline de `sw.js`. |

**Conclusion autorisée :** les sources originales M115 n’ont pas été retrouvées dans les branches, commits, arbres, archives et emplacements locaux inspectés. Il est impossible de conclure à leur disparition définitive : une archive ou un workspace détenu par le propriétaire, ou l’intérieur non inspecté des images ext4, reste possible. DEC-034 impose donc de poursuivre la récupération et interdit toute reconstruction silencieuse.

## 5. Préparation de M153 L2

### 5.1 Prérequis confirmés

| Prérequis | Preuve obtenue | Limite |
|---|---|---|
| Base applicative | `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, parent `7c66278daa1d6be77b0b0ef79eaebc4660657147` | Branche L2 dédiée à créer seulement au démarrage ; nom proposé `vibe/m153-l2-indexeddb-653001`, non créé. |
| Node/npm | Node `v22.24.0`, npm `10.9.9` | Versions locales, pas une garantie sur tous les environnements. |
| Runner | Playwright et `playwright-core` `1.66.1` dans `prototype-local/node_modules` ; `.bin/playwright --version` répond `Version 1.66.1` | `node_modules` est non suivi : reproductibilité à documenter/autoriser. |
| Chromium | Exécutable `/home/appuser/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome`, 325 877 064 octets ; lancement headless réussi ; version `161.0.8219.4` | Seul moteur disponible ; aucun test applicatif L2. |
| API IndexedDB | Sur `about:blank`, `indexedDBOpenType: "function"` | Ne prouve aucune transaction, persistance ou comportement sur l’origine future. |
| Séparation L1/L2 | `test/static-invariants.test.js` parcourt `src/*.js` et interdit `fetch`, `localStorage`, `indexedDB`, `XMLHttpRequest`, `WebSocket` | Le harness L2 doit être séparé, par exemple sous `l2/` ; ne pas affaiblir l’invariant. |

Firefox (`firefox-1589/firefox/firefox`) et WebKit (`webkit-2413/pw_run.sh`) sont absents. Sur `about:blank`, `locksRequestType` et `serviceWorkerType` sont `undefined` ; cela ne permet pas de conclure à leur indisponibilité sur une origine loopback sécurisée.

### 5.2 Prérequis encore manquants ou à arbitrer

- Stratégie reproductible du runner : versions épinglées, installation autorisée et suivi des dépendances, sans se fier uniquement à `node_modules` non suivi.
- Origine loopback fraîche sur port local, contexte/profil navigateur neuf, deux onglets sur la même origine et le même scope, aucun service worker interférant. Aucune origine n’a été démarrée dans M156.
- Vérification de Web Locks et des service workers sur cette vraie origine sécurisée ; Web Locks reste facultatif et ne remplace pas les transactions IndexedDB.
- Décision du propriétaire sur un premier L2 Chromium-only ou l’exigence de navigateurs supplémentaires avant clôture.
- Aucun test applicatif L2, aucune transaction IndexedDB et aucune fermeture/réouverture ou concurrence de deux onglets n’ont été exécutés.

### 5.3 Périmètre technique à implémenter dans la future mission

Proposition M155 conservée, non implémentée :

- base versionnée par `(installationId, familyId, profileId)` ;
- stores `meta`, `outbox`, `receipts`, `cache`, `conflicts`, `quarantine` ;
- `meta` : schéma, scope, `nextSequence` ; outbox indexée par `sequence`, avec index non uniques `operationId`/`attemptId` ;
- reçus avec correspondance locale et empreintes ; cache avec snapshot et `payloadHash` ; conflits/quarantaine conservés ;
- une transaction native `readwrite` par mutation logique ; hash et réseau hors transaction ; aucun fallback `localStorage` ;
- restauration serveur avant tout replay, envoi séquentiel par `sequence`, ACK ciblé et absence de double effet ;
- serveur scriptable simulé : ses garanties restent L1 même lorsque le client est testé dans un vrai navigateur.

### 5.4 Matrice minimale et critères de sortie

| Scénarios | Preuve attendue |
|---|---|
| Commit/rollback, injection de fautes, quota, base bloquée, changement de version, enregistrement corrompu | Transactions natives et états récupérables, sans perte silencieuse. |
| Fermeture d’onglet et redémarrage complet du navigateur | Outbox, reçus, cache et conflits toujours cohérents après réouverture. |
| Deux onglets réels, écritures concurrentes et changement de profil sur installation partagée | Sérialisation ou conflit explicite, isolation des scopes, aucune perte croisée. |
| Doublons et collisions d’identifiants | Contraintes d’unicité et rejet/conservation explicite. |
| `restore` avant tout `send`, rebase et envoi séquentiel par `sequence` | Traces ordonnées démontrant la restauration préalable et le replay idempotent. |
| Réponse perdue après acceptation simulée | Même reçu logique, aucun double effet local ou dans le serveur simulé. |
| Conflits et quarantaine | Conflits conservés, y compris même révision/hash différent selon DEC-035. |
| ACK ciblé A avec opération B plus récente et conflit C | Seul A est acquitté ; B et C restent intacts. |

Critères de sortie :

- les 53 tests L1 existants restent verts ;
- tous les nouveaux scénarios L2 passent dans un vrai navigateur, sans skip ;
- fermeture/réouverture et deux onglets sont réellement exercés ;
- artefacts : versions OS/navigateur/runner, schéma, TAP/JSON, traces `restore`/`send`/`ACK`, hashes d’état, fautes injectées et ressources avant/après ;
- aucun secret ou donnée réelle, aucun P0 local ouvert ;
- aucune revendication de CAS/D1, concurrence distribuée, OAuth réel ou multi-appareils physique avant L3/L4.

## 6. Limites et niveaux de preuve

| Niveau | Ce qui est établi | Ce qui ne l’est pas |
|---|---|---|
| **Confirmé par inspection** | Commits/parents/arbres/diff M153 et M156 ; 26 empreintes M153 ; contenus documentaires ; versions Node/npm/Playwright/Chromium ; absence des cibles dans les emplacements effectivement inspectés ; hash M149 conforme au rapport M150. | Une absence dans les emplacements inspectés ne prouve pas une absence partout. |
| **Démontré historiquement par tests simulés/déterministes** | M153 53/53 et syntaxe 6/6 ; résultats M149/M151/M152 selon leurs rapports. | Ces suites n’ont pas été rejouées en M156 et ne valident pas IndexedDB natif ou un backend réel. |
| **Testé dans l’environnement réel, smoke test seulement** | Lancement headless de Chromium 161 et présence de la fonction IndexedDB sur `about:blank`. | Aucune application, transaction, origine loopback, persistance, fermeture ou concurrence testée. Ce n’est pas une validation L2. |
| **Inconnu ou inaccessible** | Sources M115 originales et disparition définitive ; intérieur des images ext4 ; Firefox/WebKit ; Web Locks/service workers sur origine sécurisée ; backend réel/CAS/D1 ; OAuth réel ; multi-appareils physique. | Ne pas transformer ces inconnus en garanties ni en preuves d’absence. |

INFRA-010 reste ouverte. Contrôle initial : `pids.current=222`, `pids.max=2357`, `memory.current=963682304`, `memory.max=4236247040`, 195 zombies. Diagnostic non destructif ultérieur : 200 zombies, tous PPID 1, dont 100 `workerd`, 50 `esbuild`, 41 `git`, 6 `gh` et 2 `chrome-headless` ; saturation PID alors inférieure à 10 % et mémoire inférieure à 27 %. La cause racine n’est pas établie. Aucun kill, signal, nettoyage, montage, traitement de PID 1 ou renouvellement automatique n’a été effectué. Le relevé final après livraison est transmis dans le rapport de conversation.

## 7. Recommandation pour démarrer M153 L2

Après validation du présent rapport par le propriétaire :

1. ouvrir une mission L2 distincte et créer `vibe/m153-l2-indexeddb-653001` depuis `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, sans checkout destructif du working tree courant ;
2. documenter/autoriser d’abord le runner reproductible, l’origine loopback isolée, le profil neuf et le choix Chromium-only ou multi-moteurs ;
3. implémenter séparément l’adaptateur IndexedDB natif et le harness `l2/`, puis exécuter toute la matrice avec artefacts, sans modifier le HTML, les 26 originaux ou les invariants L1 ;
4. conserver DEC-034 comme chantier distinct : demander au propriétaire toute archive ou tout workspace M115 susceptible de contenir les originaux ; ne décider un remplacement qu’après preuve d’indisponibilité et arbitrage explicite.

Les arbitrages encore nécessaires avant ou au démarrage sont donc : validation du rapport M156, reproductibilité du runner, stratégie d’origine/profil, acceptation du périmètre de navigateurs, puis séparément les quatre questions métier ouvertes. M156 s’arrête ici et ne commence pas L2.

## 8. Préservation finale

- `main` et les branches M149, M151, M152, M153 initial et reconstruction V0–V6 sont relues après livraison et conservés à leurs références antérieures ; les identifiants et la relecture du commit documentaire sont détaillés dans le rapport final de conversation.
- Le working tree local reste sur `vibe/m153-restore-653001` à `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, sans modification suivie/indexée ; `m153-handoff/` et `prototype-local/node_modules/` restent non suivis et intacts.
- Aucun fichier HTML, prototype, configuration, migration ou runtime n’a été modifié. Aucun déploiement, merge, nettoyage ou changement de branche historique n’a été effectué.

[Fiche M156](../missions/M156-ARBITRAGES-M155-RUNTIME-M115.md) · [Décisions](../project/DECISIONS.md) · [Rapport M153](M153-RESTAURATION-LIVRAISON-20261228.md) · [Contrats cibles](../project/CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md).
