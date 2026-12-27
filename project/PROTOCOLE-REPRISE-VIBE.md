# Protocole de reprise et de travail — Mistral Vibe

**Document vivant — version 1.2 — 27 décembre 2026**  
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

## 9. Reprise conditionnelle après M145 — DEC-027

Le gel général DEC-007 est remplacé par DEC-027. Le travail peut reprendre dans un environnement Vibe indépendant après les contrôles ci-dessous. Cette reprise ne signifie pas que la cause racine INFRA-010 est résolue.

### Interdictions ciblées qui restent en vigueur
- Ne pas réutiliser le clone partiel M145 pour des opérations Git ; ne pas le réparer ni manipuler les six packs ajoutés.
- Ne pas intervenir sur PID 1 ni tuer arbitrairement des processus pour réduire le compteur.
- Ne pas rouvrir/réutiliser le worktree M144 ni reprendre M144/M145 automatiquement.
- Ne pas abandonner un workspace contenant des travaux non sauvegardés.

### Contrôle initial du nouvel environnement
Avant toute tâche technique :
1. Confirmer dépôt, chemin, branche et HEAD depuis des sources fiables.
2. Relever hostname, boot_id, namespace PID si accessibles, uptime, nombre de zombies, pids.current/pids.max et mémoire.
3. Examiner l'état local sans action destructive : fichiers modifiés, non suivis, commits locaux non poussés et divergences.
4. Préserver les travaux utiles avant toute synchronisation, remplacement ou changement d'environnement.
5. Relire la mémoire centrale et établir un résumé de reprise ; une seule mission active à la fois.

Si un contrôle ne peut pas être effectué, le signaler et réduire le périmètre. Ne pas transformer une donnée inconnue en feu vert.

### Garde-fous adaptatifs
- Moins de 70 % : travail normal, surveillance de routine.
- 70–80 % : réduire le parallélisme et privilégier les tâches ciblées.
- 80–90 % : éviter les suites lourdes ; audits et développement léger possibles si les compteurs restent stables.
- 90–95 % : suspendre les opérations lourdes, poursuivre seulement les tâches légères et non risquées.
- 95 % ou plus : aucun nouveau travail lourd ; arrêter proprement les suites en cours.
- Toute hausse répétée/inexpliquée des zombies : pause des opérations qui créent beaucoup de processus enfants, collecte de preuves non destructive et réévaluation avant reprise.
- Ces seuils ne bloquent pas automatiquement la documentation, la conception ou le développement léger lorsque l'environnement est stable.

### Reprise du développement
- Les missions techniques peuvent reprendre dans le nouvel environnement après le contrôle initial, sur branche dédiée et avec périmètre/critères d'arrêt explicites.
- Une extraction V6 est une mission distincte, depuis l'archive vérifiée, dans le nouvel environnement ; ne jamais la faire depuis le clone M145.
- Tests lourds, builds et suites multi-processus sont gradués selon les ressources et les résultats observés.
- Les règles de gouvernance, de sauvegarde GitHub, de rapport final et d'autorisation de merge/déploiement restent inchangées.

## 9.1 Continuité de l'environnement et voie de livraison alternative — DEC-029

Le renouvellement de l'environnement n'est pas une réponse automatique à un incident, à une mission bloquée ou à une difficulté Git. Conserver le workspace courant tant que son état, ses ressources et ses travaux utiles permettent une poursuite sûre.

Dans un clone partiel présentant des erreurs d'objets promisor ou des opérations Git associées à une hausse répétée des zombies :
- ne pas répéter à l'identique fetch/checkout/pull/push ;
- ne pas nettoyer les packs, réinitialiser le dépôt, tuer des processus ou intervenir sur PID 1 ;
- privilégier des tâches légères, ciblées et réversibles qui ne déclenchent pas ces opérations ;
- poursuivre le diagnostic non destructif et adapter la charge selon DEC-027 ;
- ne pas renouveler l'environnement uniquement parce que le compteur de zombies a augmenté.

Une voie de livraison GitHub API peut être qualifiée pour éviter Git local. Elle doit au minimum garantir :
1. un commit de base exact et vérifié ;
2. une branche de travail dédiée, distincte de `main` ;
3. des contenus de fichiers et blobs relus, avec SHA vérifiés ;
4. un arbre/commit cohérent et traçable ;
5. une mise à jour de référence protégée contre les changements concurrents (expected SHA/lease), sans force update ;
6. une relecture après écriture et des preuves de contenu ;
7. aucune fusion, publication ou mise en production implicite.

La voie API n'est pas considérée comme validée tant qu'un premier flux complet et non destructif pour le produit n'a pas été vérifié. Éviter les commits partiels incohérents : privilégier un commit atomique via Git Data API lorsque plusieurs fichiers doivent être livrés ensemble. Si la méthode ne permet pas de vérifier la concurrence ou les contenus, s'arrêter et documenter la limite.

Pour les modifications locales avant livraison :
- travailler dans un répertoire prototype isolé et réversible ;
- garder les sources de référence en lecture seule ;
- inventorier les fichiers produits et leurs empreintes ;
- transférer les contenus par un canal vérifiable ;
- ne jamais déclarer une sauvegarde acquise avant relecture GitHub du contenu et confirmation des SHA.

Le renouvellement d'environnement reste un dernier recours lorsque la capacité ou la stabilité est réellement pénalisée, ou lorsqu'un risque concret ne peut pas être maîtrisé dans le workspace courant. Avant tout renouvellement, préserver et vérifier les travaux locaux utiles. Les seuils DEC-027 restent applicables.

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
| 1.2 | 2026-12-27 | Application de DEC-027 : remplacement du gel général par une reprise conditionnelle en environnement indépendant, interdictions ciblées M145/M144 et seuils adaptatifs qui ne bloquent pas les tâches légères. |
| 1.3 | 2026-12-27 | Application de DEC-029 : continuité de l'environnement courant, renouvellement en dernier recours et qualification d'une voie GitHub API évitant Git local fragile. |
