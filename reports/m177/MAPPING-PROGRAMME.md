# M177 — Mapping programme / questions

Candidate : `2026-12-31-m177-draft-1` — statut global `pending_human_review`.

Ce mapping relie les items aux objectifs effectivement lus. Il ne déclare ni conformité validée ni validation pédagogique. Les références `BO-…` et `EDUSCOL-…` sont résolues dans le JSON candidat et dans le dossier pédagogique.

## 1. Objectifs retenus

| ID | Objectif et compétence visée | Source primaire exacte |
|---|---|---|
| `cm3-unit` | Connaître l’unité centimètre cube et l’associer au volume d’un cube d’arête 1 cm | BO PDF p. 381-382 ; Éduscol PDF p. 11 / p. imprimée 10 |
| `compare-volumes` | Comparer des volumes d’assemblages constitués de cubes identiques | BO PDF p. 382 ; Éduscol PDF p. 11 |
| `determine-volume` | Déterminer un volume par dénombrement d’assemblages de cubes d’arête 1 cm | BO PDF p. 381-382 ; Éduscol PDF p. 11 |
| `vision-space` | Passer entre representations 2D et assemblage 3D, interpréter dessus/face/côté et dénombrer les cubes | BO PDF p. 385-386 ; Éduscol PDF p. 17 / p. imprimée 16 |

Calendrier : BO PDF p. 341, article 3 — CM1 et 6e à la rentrée 2025-2026, CM2 à la rentrée 2026-2027.

## 2. Correspondance question par question

| Question | Objectif(s) | Compétence réellement évaluée | Difficulté proposée | Prérequis | Sources justificatives | Réserve pour le relecteur |
|---|---|---|---|---|---|---|
| Q01 | `cm3-unit` | Reconnaître `1 cm³` comme volume du cube unité, sans conversion d’échelle | Très facile | Lire des centimètres ; distinguer longueur, aire, volume | BO-381, BO-382, EDUSCOL-11 | Valider les distracteurs longueur/aire et l’explication |
| Q02 | `determine-volume`, `cm3-unit` | Compter deux couches de quatre cubes unité et convertir ce compte en volume | Facile à moyen | Cube unité ; comptage de rangées et couches | BO-381, BO-382, EDUSCOL-11 | Vérifier que le schéma rend les deux couches sans décalage évidentes |
| Q03 | `determine-volume`, `cm3-unit` | Structurer `3 × 3` puis `9 + 9 + 9` pour déterminer 27 cm³ | Moyen | Cube unité ; grille carrée et couches | BO-381, BO-382, EDUSCOL-11 | Confirmer la charge de comptage et l’absence de cubes ambiguës |
| Q04 | `determine-volume`, `cm3-unit` | Dénombrer 4 rangées de 3 dans chacune de deux couches | Moyen | Cube unité ; rangées, colonnes, couches | BO-381, BO-382, EDUSCOL-11 | Ne pas transformer l’item en rappel de la formule générale du pavé |
| Q05 | `compare-volumes`, `determine-volume` | Comparer A et B par leur nombre de cubes unité malgré des formes différentes | Moyen | Cube unité ; deux couches ; conservation du nombre de cubes | BO-382, EDUSCOL-11, S3 en contre-vérification | Valider la figure, la profondeur d’une rangée et les distracteurs hauteur/longueur |
| Q06 | `vision-space`, `determine-volume` | Inférer l’unique assemblage compatible avec trois vues puis dénombrer ses cinq cubes | Moyen à soutenu | Vue de dessus ; maximum sur une vue latérale ; piles sur grille | BO-385, BO-386, EDUSCOL-17 | Valider la difficulté 6e, les axes, les maxima et la correspondance des trois vues ; revue visuelle obligatoire |
| Q07 — exclue | Aucun objectif central retenu pour cette leçon | Vocabulaire faces/arêtes/sommets, exact mais hors cœur « volumes » | Non retenue | Vocabulaire préalable | BO-385/386 ne justifient pas ce triplet comme objectif central ; S4 contrôle seulement le fait | `includedInM174Payload=false` ; réintroduction seulement sur justification et validation humaines |
| Q08 | `cm3-unit`, `determine-volume` | Distinguer volume, contour, aire et masse puis relier le volume au comptage de cubes | Facile | Vocabulaire des grandeurs ; notion intuitive d’espace occupé | BO-381, BO-382, EDUSCOL-11, S3 pour la définition | Arbitrer la redondance avec Q01 : conserver l’introduction ou fusionner |

## 3. Ce que le mapping ne signifie pas

- Une question reliée à un objectif n’est pas pour autant validée pour la 6e.
- La vérification d’une réponse exacte ne valide pas les distracteurs, la langue, la figure ou l’explication.
- S3/S4 sont des sources secondaires de contrôle mathématique, pas des autorités de programme.
- Les formules `côté³`, `longueur × largeur × hauteur` et `1 L = 1 dm³` ne sont pas présentées comme des attendus explicites des pages lues ; elles ne sont pas non plus déclarées interdites.
- La candidate Q06 est mathématiquement unique sous ses contraintes explicites. Cette unicité ne dispense pas d’un essai de compréhension avec des élèves ou d’une revue enseignant.

## 4. Transfert Q06

Le transfert est une question distincte : une autre grille 2 × 2 entièrement occupée, avec hauteur maximale 1 partout, contient 4 cubes. Il réactive la lecture de vues dans un contexte différent ; il ne répète pas l’énoncé initial et ne modifie pas le score de la question initiale. Sa correction reste hors de l’iframe avant évaluation. Sa pertinence pédagogique et sa non-redondance restent à valider humainement.
