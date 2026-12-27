# Inventaire de collecte inter-environnements — Flam’Quiz

> Document de coordination vivant. Mis à jour le 27 décembre 2026 après M143. Il ne prouve pas qu'un fichier n'existe nulle part : il décrit uniquement les recherches et disponibilités explicitement rapportées.

## Règle de collecte

La base centrale se complète progressivement. Aucun intervenant ne doit attendre que tous les autres aient terminé leurs recherches.

Pour chaque environnement (ChatGPT, Mistral Vibe, anciens workspaces, exports ou autres intervenants) :

1. Lire le protocole de démarrage, l'état du projet, les décisions, l'index des missions, le registre d'anomalies et le présent inventaire.
2. Examiner uniquement les fichiers et conversations auxquels l'environnement a effectivement accès. Ne jamais prétendre avoir inspecté un autre workspace.
3. Distinguer strictement : original retrouvé, copie, export, synthèse secondaire, souvenir non vérifié, absent dans le périmètre inspecté, non recherché.
4. Pour chaque pièce retrouvée, noter son chemin d'origine, son environnement, sa date, sa taille, son SHA-256, son contexte et les missions concernées.
5. Signaler les doublons et conflits sans écraser une version déjà archivée. Deux versions différentes restent deux pièces distinctes jusqu'à arbitrage.
6. Préparer l'ajout dans une branche dédiée et sous un répertoire de préservation, sans modifier les sources applicatives ni main. Vérifier les contenus et empreintes avant publication.
7. Actualiser le présent inventaire, l'index, la fiche de mission et le registre d'anomalies lorsque pertinent.
8. Ne jamais fabriquer un rapport original absent. Une reconstitution secondaire doit être étiquetée comme telle et citer ses sources.

Les opérations de publication doivent rester circonscrites aux pièces documentaires identifiées. Toute opération sur code applicatif, hébergement, fusion, déploiement, suppression ou dépense exige une autorisation distincte.

## Base centrale déjà constituée

- Mission : M139 — RESOLVED pour le transfert archivistique.
- Branche d'archives : [`vibe/m136-m138-base-centrale-20261227-b6438e`](https://github.com/Valarkh/flamquiz/tree/vibe/m136-m138-base-centrale-20261227-b6438e).
- HEAD : `598350d7925c12ba5e5013e5d48de4e657783068`.
- Répertoire : `preserved/M136-M138/`.
- Contenu : 21 archives (13 core, 5 annexes, 3 adjacent) et manifeste.
- Rapport : [M139 — Base centrale constituée](../reports/M139-BASE-CENTRALE-20261227.md).
- Manifeste : [MANIFESTE-TRANSFERT.md](https://github.com/Valarkh/flamquiz/blob/598350d7925c12ba5e5013e5d48de4e657783068/preserved/M136-M138/MANIFESTE-TRANSFERT.md).
- La branche d'archives reste séparée de main et de la branche documentaire. Elle n'est pas fusionnée.

## File de collecte connue

| Élément | État connu | Environnements / périmètre déjà inspectés | Action de collecte |
|---|---|---|---|
| `reports/M112/M112-01.md` | **Original retrouvé et archivé intact** dans `preserved/M112/M112-01.md` sur la branche documentaire. Source PR #64, commit `bbecef53667ae98ee88c4bed7664c570836aeddb`. Blob source/archive identique : `e4b0ea2ddc7eb3d3cd1a5b5bca0f288ef8390d2e`. Commit d'archive : `f727ed442270c331c226f8510f9f04492e118065`. | Source primaire sur la tête de PR #64 ; copie relue depuis la branche documentaire, contenu exact identique. | **Collecte terminée.** Conserver la PR #64 inchangée ; aucune fusion ni modification de `main`. |
| `tests/M135/` | Répertoire absent au préflight M136/M138 | Workspace Mistral, chemin attendu | Rechercher les preuves de test dans les autres environnements ; ne pas conclure à l'absence globale. |
| `tests/M138-RUNTIME/` | Répertoire absent au préflight M136/M138 | Workspace Mistral, chemin attendu | Rechercher les preuves runtime dans les autres environnements ; documenter leur absence si aucune pièce retrouvée. |
| M1–M30 | Rapports/prompts originaux non retrouvés dans les recherches historiques rapportées | Conversations et sources examinées jusqu'au 27/12/2026, couverture incomplète | Chaque environnement doit chercher ses conversations, exports et archives originales. |
| M31 | Archive et rapport primaire non retrouvés ; empreinte partielle secondaire connue | Anciens chemins mentionnés dans le registre, contenu non récupéré | Rechercher l'archive originale et vérifier son empreinte complète avant toute extraction/import. |
| M32 | Non documentée dans les sources retrouvées | Recherche historique rapportée, pas de preuve d'inexistence | Rechercher rapports et échanges originaux. |
| M33–M37 | Fragments secondaires seulement | Conversations résumées ; rapports complets non établis | Retrouver les fils et rapports complets ; conserver les fragments comme secondaires. |
| M38–M56 | Rapports/prompts originaux non retrouvés | Sources consultées jusqu'au 27/12/2026, couverture incomplète | Recherche par chaque environnement. |
| M90–M95, M97–M109 | Rapports et/ou code d'orchestrateur signalés manquants dans les sources consultées | Recherche Mistral archives/historique | Rechercher les exports locaux et conversations correspondantes. |
| M123–M134 | Exports primaires, journaux et rapports finaux incomplets ou non retrouvés | Recherche Mistral archives/historique ; fragments secondaires pour certaines missions | Chaque environnement recherche les sources originales et renseigne précisément la couverture. |
| Journaux V6 | `v6-test-output-20261225T124436Z.txt` et `v6-resources-20261225T124436Z.jsonl` absents de l'archive V5/V6 consultée | Archive V5/V6 et rapport d'historique | Rechercher les journaux originaux dans les workspaces et exports ; ne pas assimiler les résultats rapportés à des logs. |

## Règles de statut

- **Retrouvé — original** : fichier primaire identifié, provenance et empreinte consignées.
- **Retrouvé — copie** : copie dont le lien à l'original est documenté ; ne pas la présenter comme source native.
- **Secondaire** : résumé, souvenir, extrait ou reconstruction qui ne remplace pas un original.
- **Absent du périmètre inspecté** : aucune pièce trouvée dans les chemins/environnements explicitement examinés.
- **Non recherché** : recherche non faite ou non exhaustive.
- **Conflit** : plusieurs versions ou empreintes divergentes, arbitrage requis.
- **Archivé et vérifié** : contenu publié dans GitHub et relu avec intégrité vérifiée.

## Historique des contributions

| Date | Environnement / intervenant | Apport | Référence |
|---|---|---|---|
| 27/12/2026 | Mistral Vibe | 21 fichiers M136/M138 et manifeste transférés ; M139 RESOLVED. | [Rapport M139](../reports/M139-BASE-CENTRALE-20261227.md) |\n| 27/12/2026 | Mistral Vibe | M143 : inspection read-only des neuf candidats M111/M113 et tools ; présence/intégrité/provenance/sensibilité examinées ; aucun transfert. | [Rapport M143](../reports/M143-VERIFICATION-CANDIDATS-M111-M113-20261227.md) |

Aucune entrée ne doit être ajoutée sans référence vérifiable. Une recherche infructueuse doit préciser les chemins, conversations ou sources effectivement examinés.

## Mission de collecte suivante

- **M140 — Collecte documentaire ciblée dans l'environnement Mistral** : fiche créée sur la branche documentaire, statut proposée. Inspection strictement en lecture seule ; aucun transfert, changement Git ou modification de workspace autorisé. Cibles prioritaires : M112, preuves M135/M138-RUNTIME, historiques M1–M56, M90–M109, M123–M134 et journaux V6. Voir [fiche M140](../missions/M140-COLLECTE-MISTRAL-ARCHIVES.md).


## Résultats M140 — collecte Mistral (27/12/2026)

M140 est PARTIALLY_RESOLVED. Le rapport détaillé est archivé dans [reports/M140-COLLECTE-MISTRAL-20261227.md](../reports/M140-COLLECTE-MISTRAL-20261227.md).

- **M112** : rapport primaire retrouvé sur la tête de la PR #64 (`bbecef53667ae98ee88c4bed7664c570836aeddb`), revue de sensibilité effectuée, puis original archivé intact dans `preserved/M112/M112-01.md` sur la branche documentaire après autorisation du propriétaire. Blob Git identique à la source ; voir le commit d'archive `f727ed442270c331c226f8510f9f04492e118065`. PR #64 et `main` inchangées.
- **Candidats locaux** : sept rapports M111, un rapport M113, `tools/README.md`, deux harness M111/M113 et quatre suppléments M117. Les candidats n'ont pas été audités pour sensibilité ni transférés. Recalculer les SHA-256 depuis les originaux ; la transcription du tableau du rapport source était aplatie.
- **M109/M110** : déjà présents et identiques sur main et la branche documentaire ; aucun transfert.
- **M114** : conserver la version avec addendum (15 687 octets, SHA-256 `cc7af7ff366b2e66388885383e484afff14a22a3534269e39c66bcc1998e62de`) ; la copie pré-addendum est distincte.
- **Lacunes** : M1–M56, M90–M95, M97–M108 et M123–M134 restent absents du périmètre inspecté ; M31 et journaux V6 non retrouvés.
- **Blocage de transfert** : status Git source initial/final divergent (SHA initial `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`, final `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`). Cause non déterminée. Aucun transfert depuis le workspace source avant réconciliation.


## Résultat M141 — réconciliation du status source

M141 est PARTIALLY_RESOLVED. Les deux captures M141 strictement identiques reproduisent le status final M140 après suppression de l'en-tête de branche (24 626 octets, 393 lignes, SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`). L'en-tête courant ajoute 47 octets et une ligne. Il reste 116 octets et une ligne inexpliqués face à M139. Les commandes et sorties brutes historiques ne sont pas disponibles ; aucune cause racine n'est démontrée. Le transfert des candidats depuis le workspace source reste suspendu. Voir [rapport M141](../reports/M141-RECONCILIATION-STATUS-20261227.md).



## Étape suivante proposée — récupération des preuves historiques

M142 propose une recherche ciblée, read-only, dans les historiques de session Vibe et journaux d'outils pour retrouver les commandes et sorties brutes originales des captures M139/M140. Aucun accès au workspace source ni transfert n'est autorisé. Si les traces ne sont plus disponibles, la lacune restera explicitement documentée. Voir [fiche M142](../missions/M142-RECUPERATION-PREUVES-M139-M140.md).


## Résultat M142 — récupération des preuves historiques (27/12/2026)

M142 est **BLOCKED** pour l'objectif de récupération. L'inspection ciblée des historiques et journaux connus est terminée ; aucune sortie brute Git originale ni nouvelle commande historique n'a été retrouvée.

- **Trace de session M140 finale :** la commande exacte est conservée verbatim dans la conversation, avec les variables d'environnement et la méthode de capture. Le transcript imprime 24 673 octets, 394 lignes et SHA-256 `82d308120e2af8c32c5d3b8b336dab4dda8e39ff9b31634f40a8a363f689305f`. Cette empreinte brute est rapportée, mais non recalculable car les octets originaux ne sont pas présents dans le transcript.
- **Dérivé M140 sans en-tête :** 24 626 octets, 393 lignes, SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`, déjà reproduit en M141. Ce dérivé ne remplace pas la sortie brute.
- **Sources inspectées :** 18 fichiers JSON du répertoire tool-results connu ; journaux `/tmp/vibefs/daemon.log`, `/tmp/vibefs-restore/daemon.log`, `/tmp/vcw-vibefs.log` ; répertoire jobs vide ; deux fichiers `restored.json` de métadonnées. Aucune trace recherchée retrouvée.
- **Sources inaccessibles ou exclues :** transcripts pré-compaction originaux ; aucun service/interface transcript disponible. Workspace source, worktree M139 et snapshots workspace non consultés. Aucun scan global.
- **Ressources :** PID 40/2357 et 15 zombies identiques avant/après, tous PPID 1 ; aucune intervention.
- **Décision :** le transfert depuis le workspace source reste suspendu. Il faut obtenir les exports originaux des transcripts Vibe M139/M140 avec argv, stdout, stderr et horodatages. Aucune sortie ne doit être reconstruite à partir de rapports secondaires.

Rapport détaillé : [M142 — récupération des preuves brutes](../reports/M142-RECUPERATION-PREUVES-M139-M140-20261227.md). M142 est arrêtée ; aucune mission suivante n'est lancée.


## Résultat de l'archivage M112 — 27/12/2026

Le propriétaire a explicitement autorisé l'archivage de l'original intact, sans toucher à la PR #64 ni à `main`.

- **Destination :** `preserved/M112/M112-01.md` sur `docs/memoire-centrale-flamquiz-20261227`.
- **Source exacte :** `reports/M112/M112-01.md` à `bbecef53667ae98ee88c4bed7664c570836aeddb`.
- **Blob Git source et destination :** `e4b0ea2ddc7eb3d3cd1a5b5bca0f288ef8390d2e`.
- **Vérification :** relecture après création ; contenu intégral exactement identique, 26 488 caractères ; blob identique.
- **Commit d'archive :** `f727ed442270c331c226f8510f9f04492e118065`.
- **Portée :** un seul fichier d'archive ajouté ; aucun changement à `main`, aucune modification/fermeture/fusion de la PR #64, aucun changement de code applicatif et aucun déploiement.


## Résultat M143 — vérification ciblée des candidats M111/M113 (27/12/2026)

M143 est **RESOLVED pour l’inspection documentaire**. Les neuf candidats ci-dessous sont rapportés présents, réguliers, lisibles, suivis et propres dans le workspace Mistral ; les blobs recalculés depuis les octets locaux correspondent à l’index et à HEAD. Le status ciblé final est vide. Voir le [rapport M143](../reports/M143-VERIFICATION-CANDIDATS-M111-M113-20261227.md).

| Candidats inspectés | État après M143 | Destination centrale |
|---|---|---|
| `reports/M111/M111-01.md` à `M111-06.md`, `reports/M111/RESULTAT.md` | Présents, suivis, propres ; rapports primaires/synthèse selon le contenu. | **Non transférés** ; restent dans le workspace source. |
| `reports/M113/M113-01.md` | Présent, suivi, propre ; rapport primaire sur la file IndexedDB, preuves de tests simulés déclarées. | **Non transféré** ; reste dans le workspace source. |
| `tools/README.md` | Présent, suivi, propre ; documentation technique, pas preuve d’exécution/publication. | **Non transféré** ; reste dans le workspace source. |

### Intégrité, provenance et limites

- Le rapport Mistral affirme que tailles et SHA-256 recalculés étaient identiques entre première et dernière mesure, et que les blobs correspondaient à l’index et à HEAD. Les valeurs individuelles et commits par chemin ne sont pas reproduits ici : les tableaux reçus dans la conversation étaient aplatis/désalignés. Récupérer une sortie brute structurée avant d’inscrire des empreintes individuelles.
- La revue de sensibilité n’a pas identifié de credential ni de donnée réelle d’enfant selon le rapport ; certains détails opérationnels (ressources/zombies, branches/PR, confidentialité, rétention, hébergement et chemins de tests) sont à traiter avec prudence avant publication. La revue statique ne prouve pas l’absence absolue d’informations sensibles.
- Aucun test historique n’a été rejoué en M143. Les comptes rendus 13/13, 11/11, 7/7, 8/8, 39/39 et 60/60 restent des résultats déclarés dans les rapports, pas des preuves indépendantes validées par M143.
- Workspace source revalidé avant/après : branche `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD `c220474b60c64762441b8e0c368f0062a5e4be74`. PID 40/2357 et 15 zombies identiques avant/après, tous PPID 1 ; aucun nouveau zombie ni intervention.
- Les harness M111/M113 et suppléments M117 restent hors périmètre et non inspectés.

### Blocage et prochaine décision

**Aucun transfert depuis le workspace source n’est autorisé par M143.** Le blocage M139/M140 demeure actif ; M141/M142 ne l’ont pas levé. La collecte centrale peut archiver ce rapport d’inspection, mais ne doit pas copier les neuf candidats tant que le propriétaire n’a pas résolu le blocage et donné une autorisation distincte.

## Addendum — portée de la divergence M139/M140 et statut des candidats M143 (27/12/2026)

Le propriétaire a retrouvé une réponse de Mistral précisant la séquence réelle : M139 était déjà terminée et RESOLVED lorsque M140 a commencé. M140 a relu le rapport et le manifeste M139 et vérifié le worktree, sans réexécuter les 21 transferts. **Les 21 archives M139 restent donc considérées comme transférées et vérifiées selon les contrôles documentés dans M139.** La divergence du status Git observée pendant M140 ne remet pas en cause rétroactivement ces archives.

M140 reste PARTIALLY_RESOLVED : inventaire read-only, récupération de M112 sur PR #64 et recensement de candidats, aucun fichier créé ni transféré. M141 a reproduit le status final M140 sans expliquer l'écart historique avec M139. M142 n'a pas retrouvé les commandes/sorties brutes originales. La cause racine de l'écart reste inconnue ; ne pas fabriquer de sorties ni présenter l'écart comme résolu.

Les anciennes phrases imposant un blocage général de tout transfert depuis le workspace source sont des décisions conservatoires historiques désormais **remplacées dans leur portée** : elles ne s'appliquent pas à M139 déjà terminée et ne bloquent pas automatiquement toute collecte future. Chaque transfert ultérieur doit néanmoins disposer de ses propres vérifications (provenance, intégrité, sensibilité, état des sources) et d'une autorisation explicite du propriétaire.

M143 a inspecté en lecture seule neuf documents : sept rapports M111, un rapport M113 et tools/README.md. Selon son rapport, ils sont présents, suivis, propres et concordants avec l'index et HEAD ; revue de sensibilité effectuée avec réserves. Les tableaux de tailles/SHA-256 individuels étant aplatis dans la transmission, aucune empreinte individuelle n'est considérée comme établie dans cette documentation. Les neuf fichiers ne sont pas encore archivés. **Cet addendum ne vaut pas autorisation de transfert** ; une demande d'autorisation distincte sera présentée au propriétaire. Les deux harness M111/M113 et les quatre suppléments M117 restent hors périmètre de M143.

## M144 — transfert autorisé des neuf documents M111/M113 (27/12/2026)

Le propriétaire a explicitement autorisé le transfert intact des sept rapports M111, du rapport M113-01 et de `tools/README.md`, vérifiés en lecture seule par M143. Destination : `preserved/M111-M113/` sur `docs/memoire-centrale-flamquiz-20261227`. Fiche : `missions/M144-TRANSFERT-M111-M113.md`.

**État : autorisé, non exécuté.** La source est le workspace local Mistral. La référence attendue (branche `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD `c220474b60c64762441b8e0c368f0062a5e4be74`) doit être revérifiée par Mistral ; l'intégration GitHub ne retrouve pas cette référence comme branche distante/commit accessible, donc aucune copie directe depuis GitHub n'a été tentée. Avant transfert : tailles et SHA-256 recalculés directement deux fois, comparaison binaire aux blobs source, revue de sensibilité, contrôle de destination inexistante. Après transfert : manifeste, SHA-256 recalculés, comparaison binaire, relecture des neuf archives et du manifeste sur GitHub. Tout écart stoppe la mission. Aucun fichier hors liste, harness M111/M113 ou suppléments M117 ; aucun changement de main, PR, merge, code, hébergement ou déploiement.


## Résultat M144 — préparation locale, publication bloquée (27/12/2026)

Les neuf documents M111/M113 et le manifeste ont été copiés dans un worktree isolé Mistral et vérifiés localement selon le rapport final. **Ils ne sont pas archivés dans GitHub.**

- Statut : **BLOCKED**. Refus HTTP 403 lors de la lecture des règles de protection de branche ; arrêt avant indexation, sans contournement.
- Worktree à conserver : `/workspace/github__Valarkh__flamquiz-m144-transfer`.
- Manifeste local : 10 673 octets, SHA-256 `603a339d850549130d992798edbbaf282abac45d76febfd5f70ee0c766a44ca2`, blob `30238e7e169a8810c2a4ee2fc58c5bde9ec8349e`.
- Les neuf comparaisons binaires source/copie et les contrôles de tailles/SHA-256/blobs sont rapportés conformes. Les empreintes individuelles du tableau transmis étant aplaties, elles ne sont pas recopiées ici.
- Aucun commit/push ni relecture post-push. HEAD distant rapporté inchangé : `16ba63e9411ca5f5a4da5f738e3593e59f39f0c7`.
- Rapport : [M144 — rapport final de blocage](../reports/M144-BLOCAGE-TRANSFERT-M111-M113-20261227.md).

**Point de reprise :** clarifier les permissions de l'intégration GitHub / lecture des règles de protection ; reprendre à partir du worktree existant après vérification du HEAD et des fichiers. Ne pas contourner les règles ni refaire les copies sans nécessité.


## Mise à jour M145 — source V6 retrouvée, archive non extraite (27/12/2026)

- M145 a établi la provenance de l'archive `backups/flamquiz-v5-v6-export-bndotz.tar.gz` sur le commit `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`.
- Blob : `bce115c2565424d8ae1b8d5caed4fefa44535709`, taille 126 408 octets, SHA-256 recalculé `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`. Le rapport Mistral indique 39 entrées et 29/29 empreintes du manifeste interne concordantes.
- La source V6 est un travail non commité historiquement associé à `vibe/sync-v6-236795`, base `50444af1f4a34d41f9aa6027a09f126ab809bf9d`, arbre `6fd03691a5ac0d2f5187f4ad45f97453596c856f`, parent `d1920a6434dd550ce62451a5abd4145e19b9ffd9`.
- Seize chemins source sont inventoriés dans le rapport M145, mais aucun fichier n'a été extrait/copier vers `preserved/V6/`. Aucun manifeste central n'existe.
- M145 BLOCKED après hausse de zombies 15→47 (+32) et écriture de six packs dans le clone partiel. Status final source non recapturé. Ne pas relancer Git dans ce clone ni supprimer les packs.
- Rapport : `reports/M145-RECUPERATION-V6-20261227.md`. Toute nouvelle récupération exige arbitrage de l'incident et autorisation distincte.
