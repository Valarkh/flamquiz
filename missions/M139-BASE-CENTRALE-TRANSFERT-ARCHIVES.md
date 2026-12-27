# M139 — Constitution de la base centrale et transfert des archives retrouvées

## Autorisation et statut
- Demandeur : propriétaire du projet ; décision explicite du 27/12/2026 : « Mieux vaut transférer et que chacun ajoute les éléments manquants restés dans son environnement ».
- Responsable d'exécution locale : Mistral Vibe ; coordination et vérification : ChatGPT.
- Statut final : TERMINÉE — RESOLVED. Les 21 archives et le manifeste ont été publiés et vérifiés ; l'incident INFRA-010 reste ouvert.
- Dépôt : `Valarkh/flamquiz`.
- Destination : branche dédiée issue de la branche documentaire centrale `docs/memoire-centrale-flamquiz-20261227`, après vérification de son HEAD distant.
- Branche effective : `vibe/m136-m138-base-centrale-20261227-b6438e`.
- Premier commit : `2075dcef0893ecf9dc05508b5d7659e361d958a9`.
- Commit final / HEAD distant confirmé : `598350d7925c12ba5e5013e5d48de4e657783068`.
- Rapport final : `reports/M139-BASE-CENTRALE-20261227.md`.
- Manifeste final : `preserved/M136-M138/MANIFESTE-TRANSFERT.md`, 34 637 octets, SHA-256 `b798f4b96e76c75519fba0df954db19a79fac2fcddf702b9b4666879c551d751`.

## Objectif
Établir sans attendre une première base centrale GitHub contenant les fichiers retrouvés et vérifiés dans l'environnement Mistral, puis permettre à chaque intervenant de compléter cette base avec les éléments manquants qu'il détient. L'incomplétude historique ne doit plus bloquer l'archivage des éléments disponibles.

## Autorisation explicite
Le propriétaire autorise pour le seul périmètre ci-dessous :
- création d'un worktree isolé et d'une branche dédiée ;
- copie non destructive des fichiers approuvés dans le répertoire d'archives décrit ci-dessous ;
- création d'un manifeste d'inventaire et de provenance ;
- commit sur la branche dédiée et push de cette seule branche vers GitHub ;
- vérification des fichiers et empreintes relus depuis GitHub.

Cette autorisation n'inclut PAS : modification du workspace source, changement de branche dans le workspace source, modification des fichiers applicatifs à leur emplacement racine, PR, fusion, modification de `main`, déploiement, publication de release, suppression de branche ou suppression/nettoyage local. Ces actions exigent un accord distinct.

## Sources protégées
- Dépôt local : `/workspace/github__Valarkh__flamquiz`.
- Branche source annoncée : `vibe/m115-mises-a-jour-transparentes-b6438e`.
- HEAD source annoncé : `c220474b60c64762441b8e0c368f0062a5e4be74`.
- Fichier HTML source : `FlamQuiz-vivante.html`, 264108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Le préflight du 27/12/2026 a constaté quatre fichiers suivis modifiés non indexés et 389 chemins non suivis. Le status complet doit être revalidé avant et après. Ne jamais nettoyer, stager ou modifier ces sources.

## Périmètre à transférer
Tous les fichiers sont copiés sous `preserved/M136-M138/`, en conservant leur chemin relatif source après un sous-dossier de classement. Ne pas les déposer aux chemins applicatifs racine.

### A. Noyau — rapports primaires et preuves
1. `FlamQuiz-vivante.html` (fichier exact vérifié au préflight).
2. `reports/M135/M135-01.md`
3. `reports/M135/M135-02.md`
4. `reports/M136/M136-01.md`
5. `reports/M137-SYNC/M137-SYNC-01.md`
6. `reports/M138/M138-01.md`
7. `reports/M138-RUNTIME/M138-RUNTIME-01.md`
8. `tests/M136/filtrage-classe.test.js`
9. `tests/M137-SYNC/harness.js`
10. `tests/M137-SYNC/sync-concurrency.test.js`
11. `tests/M137-SYNC/sync-recovery-conflict.test.js`
12. `tests/M138/ACCEPTATION.md`
13. `tests/M138/verify_plan.py`

### B. Annexes historiques retrouvées
14. `reports/M117/M117-01.md`
15. `reports/M120/M120-01.md`
16. `reports/M121/M121-01.md`
17. `reports/M122/M122-01.md`
18. `tests/M117/runtime-fictif.js`

### C. Travaux locaux adjacents à préserver séparément
19. `reports/M114/M114-01.md`
20. `tests/M111/niveaux.test.js`
21. `tests/M111/quiz.test.js`

Le fichier HTML plus ces 20 autres fichiers font 21 fichiers au total. Le rapport de préflight décrivait les quatre fichiers suivis modifiés, mais seuls les trois éléments adjacents listés ci-dessus sont copiés en section C ; le HTML est en section A. Si un chemin ou une empreinte diffère des valeurs relevées au préflight, arrêter et demander arbitrage. Ne pas élargir automatiquement au reste des 389 chemins non suivis.

## Éléments explicitement manquants
- `reports/M112/M112-01.md` : absent du workspace au préflight, cité par M138-RUNTIME. Le signaler dans le manifeste comme « manquant dans l'environnement inspecté » ; ne pas créer de faux rapport, ne pas remplacer par une synthèse.
- `tests/M135/` et `tests/M138-RUNTIME/` : répertoires absents au préflight ; signaler cette limite sans conclure qu'aucune preuve n'existe ailleurs.
- Les historiques M1–M56 et M123–M134 restent incomplets ; ne pas inventer d'originaux.
- Le manifeste doit distinguer : retrouvé localement, empreinte préflight rapportée, empreinte recalculée pendant transfert, transféré, vérifié depuis GitHub, manquant, non recherché exhaustivement.

## Procédure impérative
1. Lire cette fiche et le protocole de démarrage. Vérifier qu'aucune autre mission Mistral n'est active.
2. Revalider branche/HEAD/status source et recalculer les SHA-256 des 21 fichiers. Pour le HTML, taille et SHA doivent rester exactement conformes à la référence ci-dessus. Vérifier aussi les empreintes des annexes avec le tableau du rapport de préflight ; en cas de donnée de préflight ambiguë ou tronquée, recalculer et inscrire la nouvelle valeur sans la présenter comme une valeur antérieure.
3. Vérifier que la branche documentaire centrale existe et relever son HEAD distant exact. Vérifier que la branche cible n'existe pas déjà. Ne pas utiliser `main` comme base.
4. Créer un worktree séparé depuis le HEAD distant actuel de la branche documentaire centrale, sans checkout ni changement de branche dans le workspace source. Si la base documentaire ne peut pas être obtenue sans perturber le workspace source, arrêter.
5. Copier les 21 fichiers dans des sous-dossiers explicites sous `preserved/M136-M138/` : `core/`, `annexes/`, `adjacent/`. Ne jamais écraser un fichier existant. Préserver les octets exacts.
6. Créer `preserved/M136-M138/MANIFESTE-TRANSFERT.md` : liste, chemin source, destination, taille, SHA-256 source, SHA-256 destination, statut de comparaison binaire, provenance, date, branche/HEAD source, commit de base, limites et éléments manquants.
7. Comparer chaque paire source/destination par taille, SHA-256 et comparaison binaire (`cmp` ou équivalent). Auditer les fichiers pour secrets, jetons, données personnelles ou contenus non destinés au dépôt. En cas de doute, arrêter et signaler sans publier le fichier concerné.
8. Le diff du worktree ne doit contenir que les 21 archives approuvées et le manifeste. Aucun changement de code applicatif racine, de configuration ou de document préexistant.
9. Revalider que le workspace source a la même branche, le même HEAD, le même status et le même SHA-256 HTML qu'au début. Ne jamais corriger une divergence en touchant à la source.
10. Committer uniquement dans le worktree isolé, puis pousser uniquement la branche dédiée. Aucun PR, merge, déploiement ou modification de `main`.
11. Relire depuis GitHub la liste des fichiers archivés et recalculer les empreintes lorsque possible ; confirmer le HEAD distant et l'absence de fichiers inattendus.
12. Fournir un rapport final condensé avec branche/HEAD, commit, URL, inventaire, résultats des comparaisons, contrôles source avant/après, limites et ressources PID/mémoire/zombies. Aucun test applicatif n'est demandé.

## Conditions d'arrêt
- Fichier absent, taille/hash HTML différents, annexe absente ou empreinte incohérente avec impossibilité de l'expliquer.
- Mission concurrente, état source ambigu, worktree isolé impossible, branche cible déjà existante sans procédure sûre.
- Détection de secrets/données personnelles ou d'un fichier non destiné au dépôt.
- Diff contenant autre chose que le périmètre autorisé.
- Toute opération qui nécessiterait de modifier le workspace source.

## Critères d'acceptation
- Les 21 fichiers autorisés sont transférés sans altération, ou les éléments bloqués sont explicitement exclus et expliqués avant publication.
- Manifeste complet et lacunes déclarées.
- Source locale inchangée avant/après.
- Commit et push uniquement sur la branche dédiée.
- Relecture GitHub et contrôle des empreintes effectués.
- Aucune PR, fusion, modification de main ou déploiement.


## Résultat final — 27 décembre 2026

- Statut : **RESOLVED** pour le transfert archivistique.
- 21/21 fichiers approuvés transférés ; 13 core, 5 annexes, 3 adjacent.
- 21/21 SHA-256 préflight confirmés ; 21/21 comparaisons source/destination identiques (taille, SHA-256, comparaison binaire).
- 22/22 fichiers relus conformes depuis GitHub au premier commit puis au commit final.
- Diff base → HEAD final : 22 ajouts uniquement sous `preserved/M136-M138/`. Le second commit modifie uniquement le manifeste.
- Workspace source inchangé : branche `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD `c220474b60c64762441b8e0c368f0062a5e4be74`, status SHA-256 `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`, HTML 264108 octets et SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Worktree isolé conservé : `/workspace/github__Valarkh__flamquiz-m139-base-centrale`.
- Lacunes : M112 manquant dans l'environnement inspecté ; tests M135 et M138-RUNTIME absents au préflight ; historiques M1–M56 et M123–M134 incomplets ; recherche ailleurs non exhaustive.
- Aucun test applicatif, PR, fusion, release, suppression de branche, modification de `main` ou déploiement.
- INFRA-010 : zombies 11→15 (+4), nouveaux PID 1963, 1984, 2084, 2172, tous PPID 1. Cause racine non démontrée ; aucun kill/signal/nettoyage. Incident toujours ouvert.
- Rapport : [`reports/M139-BASE-CENTRALE-20261227.md`](../reports/M139-BASE-CENTRALE-20261227.md).
- Branche : [`vibe/m136-m138-base-centrale-20261227-b6438e`](https://github.com/Valarkh/flamquiz/tree/vibe/m136-m138-base-centrale-20261227-b6438e).
- Commit final : [`598350d7925c12ba5e5013e5d48de4e657783068`](https://github.com/Valarkh/flamquiz/commit/598350d7925c12ba5e5013e5d48de4e657783068).
