# MISSION DOC-001 — Mémoire centrale et transmission inter-agents

## Autorisation et statut
- Demandeur : propriétaire du projet, accord explicite « Allons-y » le 27/12/2026.
- Responsable : ChatGPT.
- Statut : en cours — initialisation documentaire réalisée, adoption et validation inter-agents restantes.
- Date : 27 décembre 2026.

## Références de travail
- Dépôt : `Valarkh/flamquiz`
- Branche : `docs/memoire-centrale-flamquiz-20261227`
- Commit de départ connu : `a442b7752c273334ed55facf30d16ef2e3be30b5`
- Dernier commit avant accusé d'adoption : `b82e98cddaafbd4813bb662931c26916e2dc31a1`.
- Les mises à jour de régularisation sont suivies par les commits successifs de la branche dédiée ; consulter son HEAD avant toute reprise.
- `main` non modifiée ; aucune fusion effectuée.

## Objectif
Centraliser l'état, les décisions, les missions, les anomalies et les preuves dans GitHub afin que chaque intervenant puisse reprendre sans dépendre de l'environnement local précédent.

## Réalisations
- Création/réconciliation de `project/ETAT-PROJET.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `ROADMAP.md`, `REGLES-DE-TRAVAIL.md`.
- Création de `project/PROTOCOLE-DEMARRAGE.md`.
- Réconciliation de `missions/INDEX.md`.
- Création de `missions/TEMPLATE.md` et `missions/ETAT-ACTUEL.md`.
- Conservation du registre cumulatif `reports/REGISTRE-ANOMALIES.md`.
- Consignation explicite du fait que M136/M138 reste absent du dépôt et que son empreinte est rapportée, pas recalculée par ChatGPT.

## Exclusions et limites
- Aucun fichier applicatif modifié.
- Aucun travail local Mistral consulté directement.
- Aucun test applicatif exécuté.
- Aucun PR créé, aucune fusion, publication de release ou déploiement.
- Le registre de mission est documentaire, pas un verrou transactionnel atomique.
- Adoption par Mistral : lecture intégrale et engagement déclarés dans son rapport du 27/12/2026, archivé dans `reports/DOC-001-ADOPTION-MISTRAL-20261227.md`. La reprise technique M136/M138 depuis GitHub seul reste bloquée.

## Prochaines étapes
1. Réconcilier les écarts documentaires relevés dans l'accusé Mistral : lectures obligatoires, conventions de nommage/statuts, liens de rapports, décisions et divergences du registre.
2. Exécuter le préflight en lecture seule décrit dans `missions/M136-M138-TRANSFERT-PREFLIGHT.md`, puis demander un accord distinct avant tout transfert exact M136/M138.
3. Obtenir les rapports primaires manquants et les relier à leurs fiches, sans reconstituer artificiellement des originaux.
4. Étudier un mécanisme de verrou atomique GitHub, sans lancer d'automatisation non autorisée.

## Transmission
La mémoire documentaire est disponible sur la branche dédiée. L'accusé Mistral confirme l'adoption déclarée du protocole ; les corrections documentaires prioritaires et l'archivage vérifié M136/M138 restent à réaliser avant clôture complète de DOC-001.