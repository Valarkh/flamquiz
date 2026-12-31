# M177 — Dossier de revue humaine : mathématiques, 6e, « Solides et volumes »

- **Leçon canonique** : `6e.maths.geometrie-et-mesures.solides-et-volumes`
- **Candidate examinée** : `2026-12-31-m177-draft-1`
- **Candidate structurée** : [`solides-volumes.m177.candidate.json`](./solides-volumes.m177.candidate.json)
- **Version antérieure conservée sans modification** : M175.1 `2026-12-30-m175-1-draft-2`
- **Date de consultation des sources primaires** : 2026-12-31
- **Statut** : `pending_human_review`
- **Prête à soumettre** : non
- **Soumise à M174** : non
- **Validée pédagogiquement** : non
- **Droits confirmés** : non
- **Publiée officiellement** : non

Ce dossier prépare une revue réelle. Il ne contient aucune décision humaine fictive : pour chaque question, `humanReview.decision`, `reviewer` et `reviewedAt` sont `null`, les autres contrôles humains sont `null`, et `rightsConfirmed` est `false`. Les vérifications automatiques et les recommandations de l’agent ne sont ni une validation enseignant ni une autorisation juridique.

## 1. Quatre statuts strictement distincts

| Niveau | Travail effectivement réalisé | Ce que cela ne prouve pas |
|---|---|---|
| Vérification mathématique | Calculs, définitions, coordonnées et projections contrôlés par `geometry.mjs`, le générateur et les tests | Ne valide ni le niveau 6e ni la compréhension par un élève |
| Recommandation pédagogique | Analyse des objectifs, de la difficulté, des ambiguïtés, des distracteurs et des explications | N’est pas une décision d’un enseignant ou d’un relecteur habilité |
| Validation humaine effective | **Absente** ; aucun nom, aucune date et aucune décision ne sont inventés | Tout item reste exclu de la publication |
| Confirmation des droits | **Absente** ; provenance documentée mais autorisations non obtenues | `rights.confirmed=true` serait faux à ce stade |

## 2. Sources primaires effectivement lues

### S1 — Bulletin officiel, programme de mathématiques du cycle 3

- **URL** : https://www.education.gouv.fr/sites/default/files/Bulletin_officiel_MENJS_2025_04_17_BO16-1744875208.pdf
- **Référence** : BO n° 16 du 17 avril 2025, NOR `MENE2504620A`.
- **Fichier consulté** : 6 807 083 octets ; SHA-256 `23cc266157182194314efbc9b2cb6762ae87b8ec886717530b4a834052142e4f`.
- **Lecture** : PDF téléchargé et transcription OCR de 393 pages ; les passages cités ci-dessous ont été relus dans cette transcription.

| Localisateur | Passage utilisé |
|---|---|
| PDF p. 341, article 3 | CM1 et 6e à la rentrée **2025-2026** ; CM2 à la rentrée **2026-2027**. |
| PDF p. 381 | « Il découvre l'unité de volume cm³. En lien avec les problèmes de dénombrement d'assemblages de cubes, il détermine des volumes. » |
| PDF p. 382 | Objectifs « Connaître l'unité centimètre cube », « Comparer des volumes », « Déterminer un volume ». |
| PDF p. 385-386 | Assemblages de cubes, passage dans les deux sens entre objet 3D et représentations 2D, dénombrements ; objectif « Voir dans l'espace des assemblages de cubes ». |

**Nuance de calendrier** : il ne faut pas attribuer au BO la date 2026-2027 pour la 6e. Cette date concerne le CM2 dans l’article 3 lu.

### S2 — Éduscol, exemples de mise en œuvre en 6e

- **URL** : https://eduscol.education.gouv.fr/sites/default/files/document/exemplesmiseenoeuvre6e-mathpdf-111549.pdf
- **Fichier consulté** : 1 382 806 octets ; SHA-256 `d385a3014833688facea2c07b1371952b3bb6cba4cd9649113ecf54a9a4678dc`.
- **Lecture** : PDF téléchargé et transcription OCR de 21 pages ; passages cités relus.

| Localisateur | Passage utilisé |
|---|---|
| PDF p. 11, page imprimée 10 | « 1 cm³ est le volume d'un cube d'arête 1 cm » ; comparaison de volumes d’assemblages de cubes identiques ; détermination du volume d’un assemblage de cubes d’arête 1 cm. |
| PDF p. 17, page imprimée 16 | Interprétation de représentations planes ; vues de dessus, de face, de gauche et de droite ; raisonnement inverse des vues vers l’assemblage ; dénombrement des cubes d’un empilement. |

Cette ressource lève la limite M175.1 : l’ancien PDF `64878`, qui avait renvoyé 502/403, **n’est plus utilisé comme preuve**. La nouvelle URL ci-dessus est celle effectivement lue pour M177.

### Limites documentaires conservées

- Les 393 pages du BO et les 21 pages Éduscol n’ont pas été inspectées visuellement une par une ; les passages textuels cités ont été lus par OCR, pas toutes les figures.
- L’OCR peut introduire des erreurs. Le relecteur doit ouvrir les pages PDF originales avant de valider les citations et les items.
- Les sources secondaires S3/S4, lues le 2026-12-30 pendant M175.1, servent uniquement de contre-vérification mathématique. Elles ne sont ni des autorités de programme ni des preuves de droits :
  - S3 : https://www.mathematiques-college-lycee.fr/sixieme/grandeurs-et-mesures/volumes/cours/
  - S4 : https://www.maths-college.fr/cours-maths-6eme/solides-vocabulaire-patrons-cube-pave-6e.html
- Les mentions légales n’ont pas été lues. Aucune licence n’est déduite de la consultation d’une source.
- Les formules générales du cube/pavé et `1 L = 1 dm³` ne sont pas explicites dans les objectifs 6e lus. Elles ne sont ni utilisées dans cette candidate ni déclarées interdites.

Le mapping détaillé est dans [`MAPPING-PROGRAMME.md`](./MAPPING-PROGRAMME.md).

## 3. Grille de contrôle de la candidate M177

La candidate contient **sept questions proposées** : Q01, Q02, Q03, Q04, Q05, Q06 et Q08. Q07 est explicitement exclue. Les énoncés intégraux, identifiants de choix, feedbacks, sources, provenance et champs humains sont dans le JSON ; le tableau ci-dessous est la grille de revue, pas une validation.

| Item | Exactitude vérifiée | Programme, compétence et difficulté — recommandation | Ambiguïté et distracteurs — recommandation | Explication et schéma | Décision humaine / droits |
|---|---|---|---|---|---|
| **Q01** `m177-solides-q01` | Cube d’arête 1 cm : volume `1 cm³`. Choix `1 cm`, `1 cm²`, `1 cm³` ; bonne réponse index 2. | `cm3-unit` ; associer le cube unité à son unité ; très facile. Prérequis : lire des cm et distinguer longueur/aire/volume. | Énoncé autonome. `1 cm` confond longueur/volume ; `1 cm²` confuse aire/volume. L’ancien `1 m³`, qui déplaçait la difficulté vers une conversion, a été retiré. | Explication relie `1 cm³` au comptage dans un assemblage. Aucun schéma requis. Feedback ciblé pour les deux erreurs. | `pending_human_review` ; tout contrôle humain `null` ; droits `false`. |
| **Q02** `m177-solides-q02` | Deux couches de `2 × 2` cubes : 8 cubes, donc `8 cm³`. Choix `4`, `6`, `8`, `12 cm³` ; index 2. | `determine-volume`, `cm3-unit` ; dénombrer couche par couche ; facile à moyen. | Deux couches identiques, superposées sans décalage. `4` = une couche ; `6` = addition incorrecte ; `12` = trois couches. | `4 + 4 = 8`, chaque cube valant `1 cm³`. [SVG](./schemas/q02-couches.svg) et [PNG](./schemas/q02-couches.png) générés depuis 8 coordonnées ; revue visuelle humaine requise. | Idem : aucun champ humain renseigné. |
| **Q03** `m177-solides-q03` | Trois couches de `3 × 3` cubes : 27 cubes, donc `27 cm³`. Choix `9`, `18`, `27`, `54 cm³` ; index 2. | `determine-volume`, `cm3-unit` ; structurer un dénombrement plus grand ; moyen. | Trois couches identiques sans décalage. `9` = une couche ; `18` = deux ; `54` = double du total. | `9 + 9 + 9 = 27`. [SVG](./schemas/q03-couches.svg) et [PNG](./schemas/q03-couches.png), 27 coordonnées ; relecture humaine requise. | Idem. |
| **Q04** `m177-solides-q04` | Deux couches de `4 × 3` cubes : 24 cubes, donc `24 cm³`. Choix `9`, `12`, `24`, `48 cm³` ; index 2. | `determine-volume`, `cm3-unit` ; dénombrer rangées/colonnes/couches sans présupposer la formule générale du pavé ; moyen. | Alignement sans décalage explicite. `9 = 4 + 3 + 2` ; `12` = une couche ; `48` = double. L’ancien distracteur `7`, peu diagnostique, a été remplacé par `9`. | `12 + 12 = 24`. [SVG](./schemas/q04-couches.svg) et [PNG](./schemas/q04-couches.png), 24 coordonnées ; relecture humaine requise. | Idem. |
| **Q05** `m177-solides-q05` | A = `1 × 3 × 2 = 6` cubes ; B = `1 × 6 × 1 = 6` ; volumes égaux à `6 cm³`. Bonne réponse index 2. | `compare-volumes`, `determine-volume` ; comparer malgré des formes différentes ; moyen. | Une rangée en profondeur et l’absence d’autres cubes sont explicites. Les distracteurs privilégient hauteur, longueur ou prétendue impossibilité de comparer. | `3 + 3 = 6` et `6 = 6`. [SVG](./schemas/q05-comparaison.svg) et [PNG](./schemas/q05-comparaison.png). Spécification précise en section 4. | Idem ; la figure et son accessibilité restent à valider humainement. |
| **Q06** `m177-solides-q06` | Unique solution parmi les 16 grilles 2 × 2 à hauteurs 1 ou 2 : hauteurs `[[2,1],[1,1]]`, total **5 cubes**. Choix `4`, `5`, `6`, `8` ; index 1. | `vision-space`, `determine-volume` ; passer de vues 2D à un assemblage 3D unique ; moyen à soutenu. Prérequis : vue de dessus et hauteur maximale. | Quatre cases occupées, axes A/B et rangées 1/2, maxima et empilements verticaux explicites. `4` ignore la hauteur 2 ; `6` ajoute une seconde pile haute incompatible ; `8` suppose un bloc 2 × 2 × 2. | L’intersection A1 est déduite des deux maxima, puis `2 + 1 + 1 + 1 = 5`. [Vues SVG](./schemas/q06-vues.svg) / [PNG](./schemas/q06-vues.png) ; [solution SVG](./schemas/q06-assemblage-solution.svg) / [PNG](./schemas/q06-assemblage-solution.png), réservée à la revue. Transfert distinct, non noté. | Idem ; unicité automatique ≠ validation pédagogique ou visuelle humaine. |
| **Q07** `m177-solides-q07` | Le triplet `(6 faces, 12 arêtes, 8 sommets)` est exact ; Euler : `6 − 12 + 8 = 2`. | **Exclue du cœur de la leçon volumes.** Les pages lues entretiennent la connaissance des solides mais ne font pas de ce triplet un objectif central des volumes. | La fusion de trois vocabulaires augmente aussi la charge mnésique. | `includedInM174Payload: false`. Une réactivation facultative exigerait une justification écrite et une validation humaine. | `excluded_from_candidate` ; décision humaine toujours `null` ; droits `false`. |
| **Q08** `m177-solides-q08` | Le volume correspond à l’espace occupé. Choix contour / espace occupé / surface / masse ; bonne réponse index 1. | Introduction conceptuelle reliée à `cm3-unit` et `determine-volume` ; facile. | Contour = périmètre ; enveloppe = aire ; masse = quantité de matière. Le sens d’« espace occupé » doit être confirmé pour des élèves de 6e. | Définition reliée au comptage de cubes unité. Aucun schéma. **Arbitrage restant** : conserver ou fusionner avec Q01 si le relecteur juge la redondance trop forte. | Idem ; aucune fusion automatique effectuée. |

## 4. Schémas précis et vérification géométrique

Tous les schémas sont générés par [`geometry.mjs`](./geometry.mjs) et [`generate-schemas.mjs`](./generate-schemas.mjs), sans image tierce. Les empreintes et dimensions sont dans [`schema-manifest.json`](./schema-manifest.json) ; les contrôles dans [`geometry-verification.json`](./geometry-verification.json).

### Q02 à Q04 — couches explicites

- Q02 : `layerCubes(rows=2, columns=2, layers=2)` produit 8 cubes `(x,y,z)`.
- Q03 : `layerCubes(3,3,3)` produit 27 cubes.
- Q04 : `layerCubes(4,3,2)` produit 24 cubes.
- Chaque SVG contient un élément `data-cube` par cube ; les tests comparent les coordonnées réelles aux ensembles attendus, avec des comptes respectifs de 8, 27 et 24. Les couches sont étiquetées `z = 0`, etc., et la légende précise que chaque carré représente un cube de 1 cm de côté.

### Q05 — comparaison sans ambiguïté de profondeur

Spécification : cubes unitaires, `y = 0` pour tous, bases à `z = 0`.

- **A** : `x ∈ {0,1,2}`, `z ∈ {0,1}` : `(0,0,0) (1,0,0) (2,0,0) (0,0,1) (1,0,1) (2,0,1)`.
- **B** : `x ∈ {0,1,2,3,4,5}`, `z = 0` : six cubes alignés.
- Le SVG contient 12 symboles `data-cube` au total, six pour A et six pour B. Il ne affirme pas que les formes sont identiques ; il montre précisément pourquoi leurs volumes le sont.

### Q06 — vues et solution uniques

Grille 2 × 2 entièrement occupée, hauteurs minimales 1 et maximales 2 dans l’énumération :

```text
Hauteurs solution       Vue de dessus       Face (max par x)     Droite (max par y)
[[2, 1],                [[1, 1],            [2, 1]               [2, 1]
 [1, 1]]                 [1, 1]]
```

Coordonnées de la solution, avec `(x,y,z)` et `z = 0` à la base :

```text
(0,0,0) (1,0,0) (0,1,0) (1,1,0) (0,0,1)
```

- A1 = `(x=0,y=0)` a deux cubes ; B1, A2 et B2 en ont un.
- `projections()` calcule dessus `[[1,1],[1,1]]`, face `[2,1]`, droite `[2,1]`.
- `enumerateQ06Assemblies()` énumère les 16 combinaisons de hauteurs 1/2 : **exactement une** satisfait les trois vues.
- Le SVG de question contient 10 symboles de vues (`data-cube` ou repères de vues), **pas** le total de l’assemblage. Le SVG de solution contient 5 cubes et n’est pas transporté à l’enfant.
- Distracteurs : 4 = une hauteur partout ; 6 = deux piles de hauteur 2 ; 8 = bloc complet.

Une inspection d’image automatisée a été utilisée pendant le développement pour chercher chevauchements ou contradictions évidentes. Elle ne remplit aucun champ `humanVisualReview`, qui reste `null`.

## 5. Anomalies corrigées depuis M175.1 et réserves restantes

| Anomalie antérieure | Correction M177 | Réserve humaine |
|---|---|---|
| Q06 ne demandait que `2 + 1 + 2` sur une vue de face | Véritable inférence 3D à partir de dessus/face/droite, unicité énumérée, schéma et transfert distinct | Difficulté « moyen à soutenu » et lecture des maxima à valider en 6e |
| Q05 laissait la profondeur implicite | Une rangée, aucun autre cube, coordonnées et figure explicite | Vérifier que la perspective ne suggère pas de cubes supplémentaires |
| Q02 à Q04 n’avaient pas de support généré | SVG/PNG coordonnés et comptes automatiques | Relecture visuelle et accessibilité |
| Q07 était présentée comme révision conditionnelle au cœur du lot | Exclue du payload M174 | Réintroduction seulement sur justification et décision humaines |
| Médias et feedback ciblés perdus par la chaîne | Contrat versionné transporté jusqu’au moteur ; voir les deux contrats | Relecture du rendu réel et des textes par le validateur |
| Q08 potentiellement redondante avec Q01 | Distinction concept/valeur du cube unité documentée | Conserver ou fusionner : arbitrage humain obligatoire |
| PNG trop lourds pour le transport inline | SVG bornés dans le payload ; PNG réservés à la revue | Ne pas augmenter les limites sans nouvelle analyse de performance/sécurité |

## 6. Sources manquantes et droits à confirmer

### Sources/preuves encore manquantes

1. Relecture humaine des pages PDF originales et des figures citées, pour confirmer la transcription OCR.
2. Revue visuelle humaine de chaque SVG/PNG Q02 à Q06, de la solution Q06 et de leur texte alternatif.
3. Décision nominative et indépendante pour chaque item, avec date et réserves réelles.
4. Licence ou autorisation de la banque historique C1–C8 et de ses adaptations ; aucun `LICENSE` de projet n’a été trouvé.
5. Confirmation de l’originalité, du contributeur et du droit de publication de Q01, Q05, Q06 et des schémas générés.
6. Analyse séparée de toute citation ou illustration tierce future ; aucune réutilisation n’est présumée pour S1–S4.
7. Si une validation automatisée M174 est envisagée, deux sources de domaine indépendantes et intégralement exploitées restent nécessaires ; les preuves actuelles ne suffisent pas à l’inventer.

### Droits, élément par élément

- **C1–C8 et adaptations Q02/Q03/Q04/Q05/Q08** : droit d’adaptation et de publication à confirmer par le propriétaire.
- **Q01/Q06 et schémas** : originalité, identité du contributeur, absence d’image tierce et droit de publication à confirmer.
- **Q07 exclue** : aucun droit n’est acquis du fait de son exclusion ; toute réintroduction nécessitera une nouvelle revue.
- **Attestation M174** : `rights.basis`, note et `rights.confirmed=true` seulement après preuve juridique réelle. Dans la candidate réelle, tous ces droits restent non confirmés.

## 7. Conditions exactes nécessaires à une soumission M174

La candidate est **techniquement structurée mais pas prête à être soumise**. Toutes les conditions suivantes sont bloquantes :

1. Pour chaque question retenue, un relecteur qualifié et indépendant renseigne exactitude, adéquation 6e, difficulté, ambiguïté, distracteurs, explication, sources et schéma ; décision, identité et date réelles.
2. Revue visuelle humaine de Q02 à Q06 et de la solution Q06 ; correspondance énoncé/figure/réponse/explication/alt confirmée.
3. Arbitrage écrit sur Q08 : conservation ou fusion avec Q01. Toute modification impose une nouvelle version et de nouveaux hashes.
4. Q07 reste exclue sauf justification pédagogique écrite, nouvelle revue et nouvelle version.
5. Droits écrits pour chaque item, adaptation et schéma ; attestation M174 sincère par le contributeur habilité.
6. Preuves M174 réellement consultées par le validateur. Ne pas utiliser le mode automatisé sans les sources indépendantes requises.
7. Contributeur authentifié avec permission `contribute`, validateur humain indépendant et administrateur distinct pour toute publication ultérieure ; conflit d’intérêts examiné.
8. Utiliser uniquement `m174Payload` après arbitrages, pas le JSON de revue complet. Vérifier les sept questions, les `choiceIds`, les index `answer`, les médias liés à leur `questionVersion`, les feedbacks et le transfert Q06.
9. Recalculer les empreintes après toute modification et vérifier la limite HTTP de 65 536 octets de `readJson`. Le payload candidat actuel fait 34 325 octets selon le générateur, mais ce chiffre doit être recalculé après tout arbitrage.
10. Soumission, revue question par question, validation, autorisation et publication restent distinctes. Aucune promotion automatique ; aucune soumission ne doit être déclenchée par ce dossier ou par les tests.

## 8. Séparation avec les fixtures techniques

Les tests M177 utilisent exclusivement une fixture indépendante intitulée `TEST SYNTHÉTIQUE M177 — NE PAS PUBLIER`, des comptes `@example.test` et une stack loopback jetable. Son `rights.confirmed=true` vaut uniquement pour ce contenu synthétique original de test. Aucune question réelle Q01–Q08 n’est soumise, approuvée ou publiée, y compris dans les tests. La destruction de la stack efface la variante synthétique et ses données de test.

**Statut pédagogique M177 : non clôturé. Statut juridique : non clôturé. Publication : interdite en l’état.**
