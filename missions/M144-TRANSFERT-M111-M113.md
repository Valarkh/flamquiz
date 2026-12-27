# M144 — Transfert intact des rapports M111/M113 et tools README

- **Statut :** AUTORISÉ — à exécuter par Mistral Vibe
- **Date :** 27 décembre 2026
- **Autorisation propriétaire :** explicite, donnée dans la conversation le 27/12/2026 : transfert intact des neuf fichiers vers `preserved/M111-M113/`, sur la branche documentaire uniquement, avec contrôles d'intégrité et de sensibilité.
- **Source attendue :** workspace local Mistral `/workspace/github__Valarkh__flamquiz`, branche précédemment observée `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD précédemment observé `c220474b60c64762441b8e0c368f0062a5e4be74`. Ces références doivent être revalidées avant toute lecture/transfert ; toute différence impose arrêt et rapport.
- **Destination :** branche `docs/memoire-centrale-flamquiz-20261227`, sous `preserved/M111-M113/`.
- **Périmètre exact :** neuf fichiers ci-dessous, aucun autre.

## Fichiers autorisés

1. `reports/M111/M111-01.md`
2. `reports/M111/M111-02.md`
3. `reports/M111/M111-03.md`
4. `reports/M111/M111-04.md`
5. `reports/M111/M111-05.md`
6. `reports/M111/M111-06.md`
7. `reports/M111/RESULTAT.md`
8. `reports/M113/M113-01.md`
9. `tools/README.md`

## Destination exacte

- `preserved/M111-M113/reports/M111/M111-01.md` à `M111-06.md` et `RESULTAT.md`
- `preserved/M111-M113/reports/M113/M113-01.md`
- `preserved/M111-M113/tools/README.md`
- Manifeste : `preserved/M111-M113/MANIFESTE-TRANSFERT.md`

## Préflight obligatoire

1. Lire le protocole de démarrage, l'état actuel, l'index des missions, l'inventaire inter-environnements, la fiche M143, le rapport M143 et le registre d'anomalies sur la branche documentaire.
2. Confirmer qu'aucune autre mission Mistral n'est en cours. Ne pas lancer cette mission en parallèle d'une autre.
3. Vérifier branche/HEAD source exacts et l'état du working tree. Référence attendue : branche `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD `c220474b60c64762441b8e0c368f0062a5e4be74`. Si divergence, stop immédiat ; ne pas tenter de synchroniser ou réparer.
4. Vérifier individuellement les neuf chemins : fichiers réguliers, sans symlink, présents, lisibles, suivis, non modifiés. Recalculer les tailles en octets et SHA-256 directement depuis les octets source, à deux reprises ; les deux mesures doivent être identiques.
5. Pour chaque chemin, comparer l'octet source avec l'index Git et le blob au HEAD source (par exemple extraction blob en mémoire/temporaire isolé puis comparaison binaire). Vérifier que les fichiers n'ont pas changé depuis M143.
6. Revue de sensibilité limitée aux neuf fichiers. Si credential, secret, donnée personnelle réelle ou donnée réelle d'enfant est détectée ou douteuse : arrêter, ne pas transférer, décrire sans reproduire la donnée.
7. Consigner les résultats et preuves par chemin ; ne pas reprendre les SHA/tailles ambigus des tableaux aplatis du rapport M143.

## Exécution autorisée

Après préflight entièrement réussi :
- Copier les neuf fichiers sans transformation, normalisation de fins de ligne, correction, reformulation ou réencodage.
- Utiliser un worktree séparé dédié à la branche documentaire ; ne jamais écrire dans le workspace source.
- Avant écriture, confirmer que les neuf chemins de destination n'existent pas déjà. Si l'un existe, ne pas écraser : arrêter et signaler.
- Créer le manifeste avec chemin source, chemin destination, taille exacte, SHA-256, blob Git source, blob Git destination, commit source, méthode de comparaison, résultat revue sensibilité et date UTC.
- Recalculer SHA-256 après copie et comparer les octets source/destination et blobs Git. Relecture indépendante des dix fichiers (neuf archives + manifeste) depuis GitHub après push.
- Commit/push uniquement sur `docs/memoire-centrale-flamquiz-20261227`. Aucun PR, merge, changement de `main`, release, déploiement ou modification hébergement.
- Rapport final précis : branche/HEAD source et destination, état avant/après, neuf tailles/SHA-256, blobs, commit(s), preuves de comparaison, revue sensibilité, fichiers relus, ressources PID/zombies avant/après.

## Interdictions

- Ne modifier, supprimer, déplacer, stager ou reformater aucun fichier du workspace source.
- Aucun reset, checkout, clean, stash, rebase, merge, pull, fetch ou synchronisation forcée dans le workspace source.
- Aucun accès aux harness M111/M113, suppléments M117, HTML applicatif, ni autres fichiers hors périmètre.
- Aucun test, build, installation, déploiement, publication, appel payant ou changement de configuration.
- Aucun transfert d'autres fichiers, même s'ils semblent utiles.
- Aucun kill/signal/cleanup de processus ou zombies. Surveiller `pids.current/pids.max` et zombies avant/après et pendant les opérations. Ne pas lancer de tâche lourde si seuil critique ; arrêter à 95%.
- Ne jamais déclarer une vérification réussie sans preuve mesurée.

## Si un contrôle échoue

Arrêt immédiat avant toute copie/écriture, préservation de l'état source, rapport du point de blocage. Ne pas improviser de correction. La mission peut être PARTIALLY_RESOLVED ou BLOCKED.

## Critères de clôture

RESOLVED seulement si les neuf archives et le manifeste sont présents sur la branche documentaire, tous les octets et SHA-256 concordent, les dix fichiers ont été relus après push et le rapport final est produit. Sinon statut PARTIALLY_RESOLVED/BLOCKED selon les faits.

## Limites d'autorisation

Cette autorisation couvre uniquement les neuf fichiers listés, leur manifeste et les documents de suivi nécessaires sur la branche documentaire. Elle n'autorise aucun merge, PR, modification de `main`, code applicatif, publication, déploiement, changement d'hébergement ou suppression.


## Résultat final — 27 décembre 2026

**Statut : BLOCKED — transfert GitHub non réalisé.** La préparation locale des neuf copies et du manifeste est terminée et vérifiée selon le rapport Mistral ; aucune opération d'indexation, commit ou push n'a été effectuée.

- Worktree isolé conservé : `/workspace/github__Valarkh__flamquiz-m144-transfer`.
- HEAD distant rapporté avant arrêt : `16ba63e9411ca5f5a4da5f738e3593e59f39f0c7`.
- Refus de lecture des règles de protection : HTTP 403, `Resource not accessible by integration`. Arrêt avant `git add`, sans contournement.
- Les neuf copies locales concordent avec les originaux selon les comparaisons binaires, tailles, SHA-256 et blobs rapportées. Les dix destinations étaient absentes avant copie.
- Manifeste local : 10 673 octets ; SHA-256 `603a339d850549130d992798edbbaf282abac45d76febfd5f70ee0c766a44ca2` ; blob `30238e7e169a8810c2a4ee2fc58c5bde9ec8349e`.
- Le tableau des empreintes individuelles transmis est aplati/désaligné ; ne pas recopier ses valeurs par fichier. Le rapport détaillé est [M144 — rapport final de blocage](../reports/M144-BLOCAGE-TRANSFERT-M111-M113-20261227.md).
- Workspace source : branche et HEAD rapportés inchangés ; aucun fichier source modifié, indexé ou supprimé par M144. 389 chemins non suivis et quatre changements suivis étaient présents dans le status de source ; ces éléments préexistants n'ont pas été transférés.
- PID 40/2357 et 15 zombies identiques avant/après, tous PPID 1 ; aucun signal, kill ou nettoyage.

**Point de reprise :** conserver le worktree M144 ; clarifier les permissions de l'intégration GitHub / la lecture des règles de protection ; reprendre uniquement après contrôle du HEAD distant et des dix fichiers locaux. Ne pas contourner les règles, ne pas pousser par un autre mécanisme et ne pas modifier main, PR, code ou hébergement. Aucun push n'a eu lieu ; aucune relecture GitHub post-push n'est possible. Les archives ne sont donc pas encore présentes dans GitHub.
