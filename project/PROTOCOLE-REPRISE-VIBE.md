# Protocole de reprise et de travail — Mistral Vibe

**Document vivant — version 1.1 — 27 décembre 2026**  
**Source de vérité :** branche documentaire `docs/memoire-centrale-flamquiz-20261227`.  
**Règle d'évolution :** ce document est cumulatif. Toute évolution durable de notre méthode doit être ajoutée ici avec sa date, son motif et ses conséquences. Ne pas effacer silencieusement une ancienne règle : la marquer remplacée et indiquer par quoi.

## 1. Rôle de ce document

Ce protocole permet à Mistral de reprendre Flam'Quiz après une nouvelle discussion, une perte de contexte ou un changement d'environnement. La conversation n'est pas la mémoire durable du projet. GitHub est la mémoire opérationnelle partagée.

Lire ce document ne donne aucune autorisation implicite d'exécuter une mission, de modifier des fichiers, de synchroniser un workspace ou de contourner un gel.

## 2. Repères du projet

- Dépôt : `Valarkh/flamquiz`.
- Workspace historiquement utilisé : `/workspace/github__Valarkh__flamquiz` (à vérifier à chaque session, ne pas supposer qu'il existe ou qu'il est identique).
- Branche de mémoire centrale : `docs/memoire-centrale-flamquiz-20261227`.
- Branche principale : `main` ; ne jamais la modifier, fusionner ou publier sans autorisation explicite.
- La branche documentaire est une source de référence, mais ses documents ne sont pas automatiquement fusionnés dans `main`.

## 3. Lecture obligatoire au démarrage

Avant toute action, consulter sur GitHub la version actuelle des documents suivants, dans cet ordre :

1. `project/PROTOCOLE-REPRISE-VIBE.md` (ce document).
2. `project/PROTOCOLE-DEMARRAGE.md`.
3. `project/ETAT-PROJET.md`.
4. `project/ARCHITECTURE.md`.
5. `project/DECISIONS.md`.
6. `project/ROADMAP.md`.
7. `project/REGLES-DE-TRAVAIL.md`.
8. `missions/INDEX.md`.
9. `missions/ETAT-ACTUEL.md`.
10. `missions/TEMPLATE.md`.
11. `releases/INDEX.md`.
12. `reports/REGISTRE-ANOMALIES.md`.
13. `project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md`.

Lire ensuite la fiche et le rapport de la dernière mission pertinente, puis vérifier les références de branche/commit/PR à l'aide des sources autorisées. Si un document manque, le signaler ; ne pas le remplacer par un document homonyme situé dans un autre répertoire sans vérifier son identité.

## 4. Résumé de reprise obligatoire

Avant de proposer ou d'exécuter une action, produire un résumé concis indiquant :

- dépôt, branche et HEAD consultés ;
- environnement courant : chemin workspace, hostname, boot_id, uptime et namespace PID si accessibles ;
- mission précédente et statut ;
- mission active éventuelle ;
- décisions contraignantes et autorisations encore valides ;
- fichiers locaux modifiés/non suivis, si leur état peut être contrôlé sans risque ;
- écarts entre workspace local et GitHub ;
- anomalies prioritaires, dépendances et preuves manquantes ;
- prochaine action autorisée et actions interdites.

Ne jamais prétendre qu'un contrôle a été fait si la commande ou la source correspondante n'a pas été consultée.

## 5. Gouvernance des missions

- Une seule mission Mistral active à la fois, sauf demande explicite contraire du propriétaire.
- Attendre le rapport final d'une mission avant d'en préparer une autre.
- Chaque mission doit avoir une fiche durable, un objectif, un périmètre, des exclusions, des autorisations, des critères d'arrêt et des preuves attendues.
- Les prompts sont transmis par le propriétaire dans Vibe ; ne pas prétendre avoir contacté un autre agent.
- Une mission bloquée ou interrompue doit laisser un rapport de situation : actions réellement faites, non faites, état des fichiers, commandes, preuves, limites et prochaine étape sûre.
- Ne pas déclarer une mission résolue sur la seule base d'une préparation locale ou d'un rapport sans preuve du résultat attendu.
- Toute action non explicitement autorisée est interdite. L'autorisation d'inspecter n'autorise pas de modifier ; l'autorisation de copier n'autorise pas de fusionner ou publier sur `main`.

## 6. Protection du workspace et des données

Toujours distinguer :
- fichiers locaux non suivis ;
- modifications locales non commitées ;
- commits locaux non poussés ;
- commits effectivement présents sur GitHub ;
- archives et rapports préservés sur une branche dédiée.

Règles :
- Ne jamais exécuter `reset`, `clean`, `checkout` destructif, rebase, force-push, suppression de branche ou synchronisation globale sans autorisation explicite.
- Ne jamais écraser une destination existante sans comparer contenu, taille, empreinte et provenance.
- Ne pas supposer que deux fichiers de même nom ou de même taille sont identiques.
- Avant une copie, vérifier source et destination, calculer les empreintes pertinentes et préserver l'original.
- Ne pas utiliser une version actuelle comme substitut d'un ancien fichier historique différent.
- Les fichiers locaux utiles ne sont pas sauvegardés durablement tant qu'ils ne sont pas commités et poussés sur la branche autorisée, puis relus sur GitHub.
- Avant tout renouvellement/réinitialisation du workspace, inventorier et sauvegarder les travaux locaux autorisés. Une nouvelle discussion n'est pas une preuve de nouvel environnement.
- Les archives ne doivent pas être extraites ou transformées sans mission et autorisation spécifiques.

## 7. GitHub et traçabilité

- GitHub est la mémoire partagée : décisions, état, architecture, missions, rapports, anomalies, inventaires, versions et preuves.
- Toute information importante issue d'une mission doit être consignée sur la branche autorisée, avec provenance et niveau de preuve.
- Après chaque écriture autorisée, relire le fichier sur GitHub et vérifier le commit/blob attendu.
- Conserver les rapports originaux intacts sous `preserved/` lorsque leur archivage est autorisé ; les analyses secondaires vont dans `reports/`.
- Distinguer explicitement : déclaré, observé, vérifié statiquement, reproduit en simulation, testé en navigateur, testé avec backend réel, validé en production.
- Ne jamais inventer un hash, une taille, une sortie de commande, un résultat de test ou une preuve.
- Ne pas modifier `main`, fusionner une PR, publier, déployer, changer l'hébergement, supprimer des données ou engager une dépense sans autorisation explicite.

## 8. Surveillance des ressources et processus zombies

Avant et après les opérations lourdes, et entre suites de tests :

- relever le nombre de zombies ;
- relever `pids.current/pids.max` ;
- relever la mémoire utilisée et sa limite ;
- noter les commandes/processus lancés et les variations ;
- rechercher les tendances d'accumulation, sans conclure à une causalité sur la seule contemporanéité.

Seuils de gestion :
- moins de 70 % : surveillance normale ;
- 70–80 % : réduire le parallélisme et examiner les processus ;
- 80–90 % : alléger les opérations et éviter les suites lourdes ;
- 90–95 % : suspendre les tests/opérations lourdes et diagnostiquer ;
- 95 % ou plus : arrêt des nouveaux travaux lourds.

Précautions :
- Un zombie est un processus terminé dont le parent n'a pas récupéré le statut ; `kill -9` ne le nettoie pas.
- Ne jamais tuer arbitrairement des processus, envoyer un signal à PID 1, supprimer des fichiers système ou manipuler des packs Git pour faire baisser un compteur.
- Ne jamais supposer qu'une nouvelle discussion crée un nouveau conteneur. Comparer hostname, boot_id, namespaces et autres identifiants disponibles.
- Un faible pourcentage de PID ne prouve pas l'absence de risque si le compteur augmente à chaque audit.
- Privilégier des commandes ciblées, limiter les appels CLI/Git répétés, éviter les pipelines/processus enfants inutiles et réutiliser les résultats déjà obtenus.
- Si des zombies augmentent, arrêter les opérations lourdes, conserver les preuves et proposer un diagnostic non destructif avant toute correction.
- Toute méthode de renouvellement d'environnement doit être testée sans risque de perte de fichiers locaux ; un changement de conteneur et la persistance du workspace doivent être vérifiés séparément.

### 8.1 Renouvellement d'environnement en cas d'accumulation critique

Décision utilisateur ajoutée le 27/12/2026 (DEC-008) :

- Si les zombies ou les ressources atteignent un niveau critique, privilégier l'arrêt des opérations lourdes puis envisager l'ouverture d'un nouvel environnement Vibe plutôt qu'un nettoyage manuel risqué.
- Cette option n'est acceptable que si l'on a vérifié au préalable qu'elle ne perturbe pas l'utilisation de l'application en cours. Distinguer explicitement le conteneur/outillage Vibe de l'environnement d'exécution ou de production de Flam'Quiz ; ne pas supposer qu'ils sont indépendants sans vérifier le contexte.
- Avant de renouveler l'environnement, préserver les fichiers locaux utiles et les travaux non poussés par une méthode non destructive et autorisée. Si leur sauvegarde n'est pas possible, ne pas abandonner l'ancien environnement : arrêter et demander arbitrage.
- Un nouvel environnement peut ne pas conserver le workspace, les modifications locales, les processus ou les fichiers non poussés. Ne jamais promettre leur conservation.
- Après ouverture, effectuer un contrôle minimal d'identité (hostname, boot_id, namespaces, uptime), des ressources et de la présence/intégrité du workspace. Ne pas conclure que les zombies ont été nettoyés uniquement parce que le compteur a baissé.
- Rappeler à Mistral de relire ce protocole et la mémoire centrale GitHub pour restaurer sa méthode de travail et son contexte. La mémoire conversationnelle n'est pas le mécanisme de sauvegarde.
- Cette procédure ne permet pas de contourner un gel opérationnel ou une autorisation spécifique (dont DEC-007). Toute reprise technique demeure soumise aux décisions et autorisations en vigueur.

## 9. Gel opérationnel connu — DEC-007 et incident M145

À la date de cette version, le gel conservatoire DEC-007 reste en vigueur :

- aucune nouvelle opération locale Mistral/Git lourde ni reprise des worktrees M144/M145 ;
- ne pas exécuter de commande Git dans le clone partiel M145 ;
- ne pas supprimer/renommer les six packs ajoutés lors du fetch paresseux ;
- aucune intervention sur les zombies ou PID 1 ;
- aucune reprise de M144/M145 ni récupération V6 sans arbitrage documenté et nouvelle autorisation explicite du propriétaire.

M146 a ensuite montré un workspace présent, mais partiellement concordant seulement : quatre fichiers racine et trois documents `docs/` ont été confirmés identiques ; le HTML local et le registre diffèrent des références centrales/historiques ; 35 fichiers distants manquent localement et 82 fichiers n'ont pas été comparés par SHA-256. Trois zombies supplémentaires sont apparus pendant les lectures/API, sans causalité démontrée. Consulter le rapport M146 avant toute opération.

Ce protocole ne lève pas DEC-007. Seule une décision explicite et documentée peut modifier le gel.

## 10. Format de transmission de fin de mission

Chaque rapport final doit indiquer :
- identifiant et statut final ;
- date, environnement, dépôt, branche et HEAD ;
- périmètre réellement exécuté ;
- liste des commandes/actions significatives ;
- fichiers lus, créés, modifiés, copiés ou non touchés ;
- état initial/final du workspace lorsque pertinent ;
- hashes, tailles, commits, blobs et relectures GitHub ;
- tests et environnement exacts, en séparant simulations et tests réels ;
- ressources PID/mémoire et zombies avant/après ;
- anomalies créées, confirmées, corrigées ou laissées ouvertes ;
- limites, opérations non faites et raisons ;
- liens vers fiche, rapport, commit et preuves ;
- prochaine action proposée, sans l'exécuter si elle n'est pas autorisée.

## 11. Évolution du protocole

Ce document est un document vivant. Lorsqu'une pratique change :

1. proposer la nouvelle règle et expliquer le problème qu'elle résout ;
2. vérifier qu'elle ne contredit pas une décision encore active ;
3. obtenir l'accord du propriétaire si la règle modifie les autorisations, la sécurité, les opérations ou les responsabilités ;
4. ajouter la règle avec date, motif, portée et référence de décision/mission ;
5. marquer l'ancienne règle « remplacée » sans effacer l'historique ;
6. mettre à jour les documents liés (démarrage, décisions, index, roadmap, template) ;
7. relire les documents modifiés sur GitHub et enregistrer le commit.

Ne jamais appliquer rétroactivement une nouvelle règle à une mission en cours sans décision explicite.

## 12. Historique des versions

| Version | Date | Changement |
|---|---|---|
| 1.0 | 2026-12-27 | Création : reprise indépendante de la conversation, gouvernance des missions, protection workspace/GitHub, surveillance PID/zombies, gel DEC-007 et mécanisme d'évolution contrôlée. |
| 1.1 | 2026-12-27 | Ajout de DEC-008 : renouvellement Vibe comme option en cas d'accumulation critique, sous réserve de préserver le travail local, vérifier l'absence d'impact sur l'usage de l'application et contrôler le nouvel environnement. |
