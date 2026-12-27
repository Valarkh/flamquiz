# Protocole de démarrage — Flam’Quiz

> **Référence obligatoire pour Mistral Vibe :** lire également [`project/PROTOCOLE-REPRISE-VIBE.md`](PROTOCOLE-REPRISE-VIBE.md), document vivant qui centralise la méthode de travail, la protection du workspace, la traçabilité GitHub et la surveillance des ressources. En cas de divergence, vérifier `project/DECISIONS.md` et appliquer la décision la plus récente ; ce protocole de démarrage ne lève aucune autorisation ni aucun gel.

À appliquer au début de chaque nouvelle conversation de pilotage et avant chaque mission technique.

## Lecture obligatoire
1. `project/ETAT-PROJET.md`
2. `project/ARCHITECTURE.md`
3. `project/DECISIONS.md`
4. `project/ROADMAP.md`
5. `project/REGLES-DE-TRAVAIL.md`
6. `missions/INDEX.md`
7. `missions/ETAT-ACTUEL.md`
8. `missions/TEMPLATE.md`
9. `releases/INDEX.md`
10. `reports/REGISTRE-ANOMALIES.md`
11. `project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md`

Consulter ensuite la fiche et le rapport de la dernière mission pertinente, puis vérifier les commits et PR cités.

## Complément progressif de la mémoire centrale

- La base d'archives M136/M138 est publiée sur la branche dédiée référencée dans `project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md` ; elle n'est pas fusionnée dans `main`.
- Chaque environnement doit comparer les éléments qu'il détient avec l'inventaire et signaler les pièces retrouvées, les doublons, les conflits et les lacunes.
- Ne pas attendre la complétude globale : les pièces disponibles peuvent être proposées progressivement, avec chemin source, environnement, taille, SHA-256, provenance et statut de preuve.
- Les originaux absents ne sont jamais reconstitués. Une synthèse ou reconstitution est explicitement marquée secondaire.
- Les ajouts documentaires se font dans une branche dédiée et sous un répertoire de préservation ; ne jamais écraser une archive existante ni modifier le workspace source ou `main`.

## Vérifications avant toute action
- Confirmer dépôt, branche et commit consultés.
- Distinguer branche principale, référence de travail et branches expérimentales.
- Vérifier le statut de la mission précédente.
- Vérifier les fichiers modifiés et les risques de collision.
- Identifier les informations non vérifiées et les rapports secondaires.
- Ne pas considérer une information de conversation comme preuve GitHub tant qu'elle n'y est pas enregistrée et sourcée.

## Nommage et statuts

- Les missions historiques numérotées utilisent `MNNN-titre-court.md`.
- Les missions transverses/documentaires peuvent conserver un préfixe explicite tel que `DOC-NNN-titre-court.md` ; les identifiants de chantier technique (par exemple `M137-SYNC` ou `M138-RUNTIME`) sont conservés lorsqu'ils existent déjà. Ne jamais renommer une référence historique sans maintenir un alias et les liens.
- Statuts normalisés : proposée, autorisée, en cours, bloquée, terminée, annulée. « Abandonnée » décrit un résultat/une décision d'arrêt et doit être enregistré comme statut final avec une explication, sans créer un statut concurrent.

## Reprise conditionnelle et autorisations en vigueur

- Appliquer DEC-027 : le gel général DEC-007 est remplacé par une reprise conditionnelle dans un environnement Vibe indépendant.
- Ne jamais réutiliser le clone partiel M145 pour des opérations Git, réparer ce clone ou manipuler ses six packs ; ne pas intervenir sur PID 1. M144 et son worktree restent hors périmètre de reprise automatique.
- Avant toute mission technique, contrôler l'identité de l'environnement, le workspace, branche/HEAD, ressources, zombies et état des fichiers locaux ; préserver les travaux utiles avant toute synchronisation ou remplacement.
- Les tâches légères (lecture ciblée, documentation, conception, développement limité) peuvent continuer lorsque les ressources sont stables. Adapter le parallélisme et suspendre les opérations lourdes selon les seuils du protocole de reprise.
- Une seule mission Mistral active à la fois. Créer une fiche et des critères d'arrêt ; attendre le rapport final avant la mission suivante.
- L'extraction V6 est une mission distincte possible dans le nouvel environnement, jamais dans le clone M145.
- Les restrictions de fusion, publication, déploiement, suppression de données, changement d'hébergement et dépenses restent soumises à autorisation explicite.

## Résumé de reprise obligatoire
- Branche et HEAD consultés.
- Version de référence et niveau de certitude.
- Mission active ou absence de mission active confirmée.
- Décisions contraignantes.
- Anomalies prioritaires concernées.
- Dépendances bloquantes.
- Prochaine action autorisée.

## En cas de divergence
Préserver toutes les versions, comparer provenance et empreintes, ne rien écraser et consigner la divergence. Demander une décision uniquement si elle est nécessaire.

## Limite
Aucun agent ne peut prétendre avoir lu un fichier local situé dans l'environnement d'un autre agent. Il doit demander un transfert vérifiable ou travailler sur une version GitHub identifiée, en signalant la différence.
