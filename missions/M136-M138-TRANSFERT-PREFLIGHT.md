# MISSION M136-M138 — Préflight de transfert vérifiable

## Autorisation et statut
- Demandeur : propriétaire du projet ; accord donné pour préparer cette mission le 27/12/2026.
- Autorisation explicite : lecture seule de l'environnement local et inspection des fichiers/rapports ; aucun transfert, écriture, commit, push ou changement de branche autorisé à ce stade.
- Responsable : Mistral Vibe pour le préflight ; ChatGPT pour la vérification du rapport et la préparation de la phase de transfert.
- Statut : proposée — ne devient « en cours » qu'après lancement confirmé par l'utilisateur.
- Date : 27 décembre 2026.

## Références de travail
- Dépôt : `Valarkh/flamquiz`
- Branche documentaire : `docs/memoire-centrale-flamquiz-20261227`
- Commit documentaire de départ : `c76a79ca895d829577ff6f6cfd811ffd2c4e900f`
- Branche principale connue : `main` @ `7c66278daa1d6be77b0b0ef79eaebc4660657147` (à recontrôler uniquement si nécessaire, sans checkout ni synchronisation).
- Fichier local attendu : `/workspace/github__Valarkh__flamquiz/FlamQuiz-vivante.html`
- Taille attendue rapportée : 264 108 octets.
- SHA-256 attendu rapporté : `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde` (à recalculer sur le fichier local ; cette empreinte n'est pas encore vérifiée indépendamment).

## Objectif et périmètre
Établir, sans modifier l'environnement, si la version M136/M138 attendue est toujours présente, intacte et transférable, puis inventorier les rapports primaires associés.

Inclus :
- Identifier l'état réel du dépôt/workspace, branche courante, HEAD, état du working tree et éventuels processus/mission encore actifs.
- Vérifier l'existence, la taille et le SHA-256 du fichier cible ; comparer aux valeurs attendues ci-dessus.
- Relever les métadonnées utiles : chemin exact, date/heure de modification si disponible, statut Git (suivi/non suivi/modifié), commit d'origine si traçable.
- Rechercher et inventorier les rapports primaires M135, M136, M137-SYNC, M138 et M138-RUNTIME ainsi que leurs preuves/annexes ; noter les chemins exacts, tailles et empreintes lorsque possible.
- Identifier les autres fichiers qui constituent un ensemble cohérent et nécessaire à la reprise, sans les modifier.
- Proposer un plan de copie binaire exacte vers une branche GitHub dédiée, avec vérification SHA-256 avant/après, sans exécuter ce plan.

Exclus :
- Toute écriture locale, renommage, déplacement, formatage, réparation, conversion, compression, extraction ou suppression.
- Toute modification de l'application, de ses dépendances, de ses configurations ou de son historique Git.
- Tout checkout, pull, fetch modifiant le workspace, reset, clean, stash, rebase, merge ou synchronisation.
- Tout commit, push, création/modification de branche distante, PR, fusion ou déploiement.
- Toute intervention sur les processus, zombies ou PID 1 ; ne tuer aucun processus.
- Toute nouvelle mission de développement ou de test applicatif.

## Critères d'acceptation
- [ ] Le working tree et la branche courante sont décrits sans changement.
- [ ] Le fichier cible est soit retrouvé et son SHA-256 recalculé, soit déclaré absent/inaccessible avec preuve.
- [ ] Taille et SHA-256 sont comparés explicitement aux valeurs attendues.
- [ ] Les rapports primaires et annexes sont inventoriés avec chemins et empreintes si disponibles ; absences clairement distinguées d'une recherche non exhaustive.
- [ ] Aucun fichier ni état Git n'a été modifié.
- [ ] Un plan de transfert exact, réversible et sans écrasement est proposé, mais non exécuté.
- [ ] Le rapport final est condensé et directement exploitable par ChatGPT.

## Dépendances, risques et conditions d'arrêt
- Accès requis : workspace Mistral existant et lecture du dépôt local ; aucun accès distant en écriture.
- Risque principal : confondre une autre version du HTML avec M136/M138 ou altérer involontairement la seule copie connue.
- Arrêt immédiat si le fichier est absent, si son empreinte diffère, si le workspace paraît occupé par une autre mission, si l'état du working tree est ambigu ou si une opération proposée nécessite une écriture.
- En cas d'empreinte différente, ne pas corriger le fichier : fournir l'empreinte réellement observée et attendre une décision.
- Si des ressources sont surveillées, relever zombies et `pids.current/pids.max` sans action corrective ; ne lancer aucune commande lourde.

## Résultat final
- Statut final : à compléter après rapport.
- Branche et commit(s) : à relever sans les modifier.
- Fichiers créés/modifiés : aucun attendu.
- Tests : aucun test applicatif autorisé.
- Type de validation : inspection statique locale uniquement.
- Anomalies : à réconcilier après rapport.
- Limites et risques résiduels : transfert non effectué tant qu'une autorisation distincte n'est pas donnée.
- Décisions attendues : autoriser ou non la phase de copie exacte après examen du préflight.
- État du working tree : à documenter.
- Actions non effectuées / non autorisées : toute écriture, commit, push, PR, fusion, déploiement ou modification locale.

## Transmission
- [ ] Rapport préflight sauvegardé dans GitHub après autorisation appropriée.
- [ ] Index et état actualisés.
- [ ] L'utilisateur a validé explicitement la phase de transfert avant toute écriture.
- [ ] Le transfert final, s'il est autorisé, est vérifié par égalité SHA-256 avant/après.
