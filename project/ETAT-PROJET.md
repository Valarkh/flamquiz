# État opérationnel de Flam’Quiz

> Document de pilotage partagé. Mis à jour le 27 décembre 2026.
> **Attention :** cette mémoire est initialisée depuis les preuves GitHub disponibles. Elle ne prétend pas décrire le fichier local M136/M138, qui n'est pas encore archivé dans le dépôt.

## Source de vérité

- Dépôt : https://github.com/Valarkh/flamquiz
- Branche de référence GitHub : `main` (référence du dépôt, pas nécessairement la version de travail la plus récente).
- Registre cumulatif : [reports/REGISTRE-ANOMALIES.md](../reports/REGISTRE-ANOMALIES.md).
- Mémoire centrale : dossier `project/` et registre `missions/`.
- Protocole de démarrage : `project/PROTOCOLE-DEMARRAGE.md`.
- Index des missions : `missions/INDEX.md` ; état/verrou documentaire : `missions/ETAT-ACTUEL.md` ; modèle : `missions/TEMPLATE.md`.
- Mission Mistral active : aucune mission active confirmée après réception du rapport final « Archives et historique » du 27/12/2026. Vérifier l'état réel du workspace avant toute nouvelle mission.
- Branche d'initialisation et d'adoption documentaire : `docs/memoire-centrale-flamquiz-20261227`.
- Adoption Mistral : lecture intégrale déclarée au commit `b82e98cddaafbd4813bb662931c26916e2dc31a1`, accusé archivé dans `reports/DOC-001-ADOPTION-MISTRAL-20261227.md`. Le HEAD de la branche documentaire a depuis été actualisé ; consulter la référence courante avant reprise.
- La reprise technique M136/M138 reste bloquée tant que le HTML exact et les rapports primaires ne sont pas archivés et vérifiés.

## État connu

- La version de travail M136/M138 existe dans l'environnement local Mistral : `/workspace/github__Valarkh__flamquiz/FlamQuiz-vivante.html`.
- Empreinte annoncée : SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`, taille 264 108 octets.
- Cette version n'est pas encore disponible comme fichier vérifiable dans GitHub. Ne pas la remplacer par le HTML de `main`.
- L'archive V5/V6 est annoncée authentifiée : `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, 126 408 octets, SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`, manifeste 29/29 selon le rapport de mission.
- V6 est du code prototype non commité dans cette archive, pas un commit V6 ni une preuve de fonctionnement en production.
- M111/M113 contiennent des travaux de fiabilisation utiles, mais leurs tests Node/simulés ne valident pas un backend réel.
- PR historiques #61 à #66 ont été signalées comme brouillons/non fusionnées dans le rapport de recherche du 27/12/2026. Recontrôler leur état avant toute décision.

## Priorités de fiabilisation

1. Préserver la référence M136/M138 et rendre son contenu disponible dans GitHub sans altération.
2. Comparer les changements M111/M113 et V6 à cette référence avant toute réutilisation.
3. Établir les garanties réelles de persistance, synchronisation, isolation des profils et résolution des conflits.
4. Auditer les traitements photo, la confidentialité et les dépendances runtime.
5. Mettre en place des tests réels progressifs : navigateur, appareils, backend.
6. Maintenir le blocage des tests familiaux/publics tant que les garanties essentielles ne sont pas démontrées.

## État de validation

- Production : non démontrée.
- Backend réel / synchronisation multi-appareils : non démontrés.
- Isolation serveur des profils : non démontrée.
- Safari, appareils réels et usage familial : non validés.
- Ouverture publique : non autorisée.
- Phase privée familiale : prévue seulement après validation technique et sécurité.

## Règle de mise à jour

Toute mission terminée doit actualiser ce document, l'index des missions et le registre des anomalies si nécessaire. Toujours indiquer la date, la branche, le commit, les tests réellement exécutés et les limites.


## Transmission inter-agents

La reprise doit se faire à partir des documents GitHub, des branches et des commits référencés. Aucun résultat important ne doit rester uniquement dans un environnement local. Le transfert M136/M138 reste bloqué tant que le fichier exact n'est pas archivé et vérifié.
