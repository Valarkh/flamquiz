# COORDINATION.md — Organisation et règles de collaboration

> **Statut :** version de travail reconstituée — à relire et valider.  
> **Dernière consolidation :** 25 décembre 2026.  
> **Références :** `DECISIONS.md`, `VISION.md`.

Ce document définit les rôles, les autorisations et les méthodes de travail des intervenants sur Flam’Quiz. Il vise à éviter les modifications concurrentes, les pertes de contexte et les interventions non autorisées.

## 1. Autorité et décision finale

Le propriétaire du projet est le seul décisionnaire final. Il valide les orientations, les arbitrages, les modifications importantes, la publication des documents, les changements de services externes et les mises en production.

Aucune IA ou personne intervenant sur le projet ne peut déduire une autorisation à partir d'une simple discussion technique, d'un audit, d'une proposition ou d'une fusion de PR.

## 2. Rôles

### Propriétaire du projet
- Définit les objectifs et priorités.
- Approuve ou refuse les propositions.
- Autorise explicitement les modifications de code, de documentation et de services.
- Contrôle les comptes et accès GitHub, hébergement, domaine/DNS, base de données, IA, paiement et sauvegardes.
- Valide les résultats fonctionnels et donne l'accord final de mise en production.

### Mistral — développeur principal
- Développement, maintenance et corrections.
- Tests techniques et automatisés.
- Analyse des régressions et compte rendu des modifications.
- Respect strict du périmètre et des autorisations de chaque mission.
- Mise à jour des documents techniques après validation du propriétaire.

### Claude — intervenant ponctuel
- Expertise ciblée, notamment graphisme, mascotte, illustrations et animations.
- Audits et propositions dans le périmètre demandé.
- Respect des contraintes de modification et coordination avec Mistral.
- Pas de refonte du rig de la mascotte sans demande explicite.

### GPT — coordination et cohérence
- Analyse des besoins et des rapports.
- Coordination entre intervenants.
- Vérification de cohérence entre vision, décisions, architecture, fonctionnalités et feuille de route.
- Préparation de propositions et de missions précises.
- Contrôle des éléments connus, inconnus et restant à tester.
- Ne remplace pas l'approbation du propriétaire.

## 3. Autorisations : règle impérative

Par défaut, une demande d'analyse ou d'audit est en lecture seule.

Aucun intervenant ne peut, sans demande explicite du propriétaire :
- modifier le code ou les fichiers du dépôt ;
- créer ou remplacer des documents dans GitHub ;
- créer un commit ou une branche ;
- pousser, fusionner ou fermer une PR ;
- modifier les paramètres d'un service externe ;
- modifier les secrets, accès, DNS, hébergement ou base de données ;
- déployer une version ou intervenir durablement en production.

Une autorisation doit être interprétée selon son périmètre exact. Une autorisation de créer un document ne vaut pas autorisation de modifier le code. Une autorisation d'audit ne vaut pas autorisation de correction.

L'approbation du contenu d'un document et l'autorisation de le publier ou de le remplacer sur GitHub sont deux validations distinctes.

## 4. Définition d'une mission

Chaque mission confiée à un intervenant doit préciser, selon le cas :

1. Objectif attendu.
2. Contexte et état actuel connus.
3. Périmètre exact.
4. Fichiers ou services autorisés.
5. Modifications autorisées.
6. Modifications interdites.
7. Tests et preuves attendus.
8. Critères d'acceptation.
9. Format du compte rendu.
10. Conditions de transmission au prochain intervenant.

En cas d'ambiguïté sur une autorisation ou sur le périmètre, l'intervenant suspend l'action concernée et demande clarification au propriétaire.

## 5. Prévention des conflits

- Un même fichier ne doit pas être modifié simultanément par plusieurs intervenants.
- Avant une intervention, vérifier si une autre mission est en cours sur les mêmes fichiers.
- Mistral doit être informé des changements graphiques de Claude qui affectent le code ou les ressources.
- Claude et GPT ne doivent pas modifier en parallèle les fichiers pris en charge par Mistral.
- Toute intervention doit être annoncée et suivie d'un compte rendu.
- Les changements doivent être limités au périmètre nécessaire ; pas de refactorisation opportuniste.
- Si un conflit ou une divergence apparaît, ne pas écraser le travail d'un autre intervenant : prévenir le propriétaire et proposer une résolution.

## 6. Audits et rapports

Un audit doit préciser :
- le dépôt, la branche et le commit examinés ;
- la date de l'analyse ;
- les fichiers ou services consultés ;
- les vérifications réellement effectuées ;
- les limites de l'analyse ;
- les faits observés, hypothèses et inconnues, séparément ;
- les risques classés par priorité ;
- les preuves ou références permettant de reproduire le constat ;
- les recommandations, sans les présenter comme des modifications réalisées.

Un audit en lecture seule ne doit pas modifier le dépôt ni les services.

Une fusion de PR prouve uniquement qu'une modification a été intégrée au dépôt. Elle ne prouve ni le bon fonctionnement sur appareil réel, ni l'acceptation du propriétaire.

## 7. Tests et validation

Les comptes rendus distinguent :
- tests automatisés réussis ;
- tests manuels effectués ;
- tests sur appareils réels ;
- tests non effectués ;
- résultats observés ;
- limites et risques restant ouverts.

Ne jamais déclarer une fonctionnalité « validée » sur la seule base de sa présence dans le code ou de la fusion d'une PR.

Les tests de production ne doivent pas utiliser de données familiales réelles pour des expérimentations. Les tests de développement et de préproduction utilisent des données fictives.

## 8. Gestion des incidents

En présence d'un risque critique immédiat, une mesure temporaire de confinement peut être proposée ou, si nécessaire pour éviter un dommage imminent, appliquée dans les limites strictes de l'autorisation prévue : désactivation ou isolement temporaire de la fonction vulnérable.

Dans ce cas :
- avertir immédiatement le propriétaire ;
- tracer précisément l'action, son motif et son périmètre ;
- ne pas transformer le confinement en refonte ou correction durable non autorisée ;
- préparer une correction durable, la tester et la soumettre au propriétaire ;
- ne pas déployer cette correction sans autorisation explicite.

## 9. Gestion des documents de référence

Les documents de référence sont conservés dans le dossier `docs/` du dépôt :
- `README.md`
- `VISION.md`
- `DECISIONS.md`
- `COORDINATION.md`
- `ROADMAP.md`
- `ARCHITECTURE.md`
- `FONCTIONNALITES.md`
- `CHANGELOG.md`

Ils doivent refléter les décisions validées et l'état technique réellement observé.

Règles :
- distinguer décisions, objectifs, état actuel, inconnues et travaux à faire ;
- dater les observations techniques et indiquer leur source ;
- ne pas transformer une proposition en décision validée ;
- ne pas présenter une cible d'architecture comme déjà en place ;
- signaler les contradictions plutôt que les résoudre par supposition ;
- conserver l'historique utile des changements ;
- demander l'accord du propriétaire avant toute publication ou modification documentaire, sauf autorisation explicite couvrant cette action.

Les documents de travail rédigés dans une conversation ne sont pas automatiquement des documents publiés dans GitHub.

## 10. Transmission entre intervenants

À la fin d'une mission, fournir un compte rendu comprenant :
- ce qui a été fait ;
- les fichiers et services concernés ;
- les commits ou PR associés, s'il y en a ;
- les tests réalisés et leurs résultats ;
- les éléments non vérifiés ;
- les risques ou régressions possibles ;
- les décisions qui restent à prendre ;
- les consignes utiles au prochain intervenant.

Les intervenants doivent se transmettre les informations nécessaires et consulter les documents de référence avant de commencer un travail déjà engagé.

## 11. Publication et production

Toute mise en production suit un processus explicite :
1. modification dans le périmètre autorisé ;
2. revue du changement ;
3. tests automatisés et manuels requis ;
4. validation en préproduction ;
5. rapport des changements, risques et régressions ;
6. approbation explicite du propriétaire ;
7. déploiement autorisé ;
8. vérification après déploiement ;
9. documentation de la version et de la procédure de retour arrière.

Aucun déploiement ne peut être déduit d'une simple approbation d'une PR ou d'un document.

## 12. Principe de clôture

En cas de doute, préserver l'existant, ne pas élargir le périmètre et demander l'arbitrage du propriétaire. La continuité du projet dépend de la traçabilité, de la clarté des autorisations et de la transmission fidèle des informations.
