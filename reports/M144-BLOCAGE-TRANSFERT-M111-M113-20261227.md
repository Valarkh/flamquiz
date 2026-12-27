# M144 — Rapport final de blocage du transfert M111/M113

- **Date :** 27 décembre 2026.
- **Statut :** BLOCKED — préparation locale terminée, publication GitHub non réalisée.
- **Source :** rapport final Mistral fourni par le propriétaire.
- **Périmètre :** neuf documents M111/M113 et `tools/README.md`, plus manifeste prévu sous `preserved/M111-M113/`.

## Résultat

La préparation locale est terminée dans le worktree isolé `/workspace/github__Valarkh__flamquiz-m144-transfer`, sur la branche documentaire, HEAD initial rapporté `16ba63e9411ca5f5a4da5f738e3593e59f39f0c7`.

Les neuf copies locales ont été comparées aux originaux : tailles, SHA-256 et blobs source/copie rapportés concordants ; relecture binaire 9/9 conforme. Les dix destinations (neuf archives et manifeste) étaient absentes avant copie. Le manifeste local fait 10 673 octets, SHA-256 `603a339d850549130d992798edbbaf282abac45d76febfd5f70ee0c766a44ca2`, blob local `30238e7e169a8810c2a4ee2fc58c5bde9ec8349e`.

**Limite importante :** les valeurs individuelles du tableau tailles/SHA/blobs dans le rapport transmis sont aplaties et désalignées. Elles ne sont donc pas retranscrites ici. Le rapport Mistral affirme que les contrôles individuels ont concordé ; les empreintes exactes par fichier devront être récupérées sous forme structurée si elles sont nécessaires ultérieurement.

## Blocage GitHub

Avant l'indexation, Mistral a interrogé les règles de protection de branche. GitHub a répondu :

`gh: Resource not accessible by integration (HTTP 403)`

Mistral s'est arrêté immédiatement, avant `git add`, sans tentative de contournement. Le propriétaire a ensuite choisi « Arrêter M144 ». Aucun commit de destination ni push n'a été créé. Le HEAD distant est resté au commit rapporté `16ba63e9411ca5f5a4da5f738e3593e59f39f0c7`.

La relecture GitHub après push n'a donc pas eu lieu. Les copies et le manifeste restent uniquement dans le worktree local conservé par Mistral ; ils ne sont **pas archivés dans GitHub**.

## Source et préservation

- Dépôt : `Valarkh/flamquiz`.
- Branche source : `vibe/m115-mises-a-jour-transparentes-b6438e`.
- HEAD source : `c220474b60c64762441b8e0c368f0062a5e4be74`.
- Status brut rapporté : 24 673 octets, 394 lignes, SHA-256 `82d308120e2af8c32c5d3b8b336dab4dda8e39ff9b31634f40a8a363f689305f`.
- Status sans en-tête : 24 626 octets, 393 entrées, SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`.
- Collection : 389 chemins non suivis et quatre changements suivis ; empreinte de collection `408c5978a705b633abcfe1cce98d4caddad768c1db57afc06e488447ac085694`.
- Les neuf originaux étaient stables entre deux lectures ; octets source, index et blobs HEAD concordaient.
- Le workspace source : branche et HEAD rapportés inchangés ; aucun fichier source modifié, indexé ou supprimé par M144.
- Ressources : PID 40/2357 et 15 zombies identiques avant/après, tous PPID 1. Aucun kill, signal ou nettoyage.

## Sensibilité et limites

La revue statique n'a détecté aucun credential, secret, donnée réelle d'enfant, e-mail, téléphone, IP ou chemin absolu interne selon le rapport. Des détails opérationnels restent présents dans les originaux. Cette revue ne prouve pas une absence absolue d'informations sensibles.

## Point de reprise

1. Conserver intact le worktree local M144 et ses dix fichiers non suivis.
2. Ne pas recommencer les copies ni les contrôles déjà réussis sans raison.
3. Faire clarifier les permissions de l'intégration GitHub / la lecture des règles de protection par le propriétaire ou l'administrateur.
4. Après clarification, reprendre uniquement à partir du worktree conservé, revérifier la branche et le HEAD distant, puis suivre les contrôles et critères de la fiche M144.
5. Ne pas contourner les règles de protection, ne pas pousser par un autre mécanisme et ne pas modifier `main`, les PR, le code applicatif ou l'hébergement.

## Portée

M144 est BLOCKED, pas RESOLVED. Les neuf originaux restent disponibles dans le workspace source selon le rapport ; les neuf copies préparées et le manifeste sont conservés dans le worktree local, sans preuve de publication GitHub. Aucune autre mission Mistral n'a été commencée.
