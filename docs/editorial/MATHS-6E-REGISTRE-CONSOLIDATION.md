# Registre de consolidation — Mathématiques 6e

- Date de consolidation : 1er janvier 2027
- Référence de programme : programme de mathématiques du cycle 3, BOENJS du 17 avril 2025, applicable en 6e depuis la rentrée 2025-2026.
- Branche de travail : `docs/maths-5e-consolidation-20270101`
- Statut global : **inventaire récupéré et structuré ; audit détaillé en cours ; aucun contenu déclaré validé pour publication**.
- Périmètre : dépôt GitHub et classeurs éditoriaux retrouvés dans la Library ChatGPT. Ce registre ne prétend pas inventorier exhaustivement tous les échanges historiques.

## 1. Identités canoniques 6e Maths dans le catalogue applicatif

Le catalogue contient 11 identifiants canoniques de mathématiques 6e. Leur présence garantit une identité de suivi, pas l’existence d’un cours complet ni l’activation effective de chaque contenu dans l’application.

| Identifiant canonique | Titre catalogue | État du contenu retrouvé |
|---|---|---|
| `6e.maths.nombres-et-calculs.calcul` | Calcul | Cours M6-CAL-01 récupéré ; portée plus étroite que le titre catalogue |
| `6e.maths.nombres-et-calculs.nombres-entiers` | Nombres entiers | Cours M6-NUM-01 récupéré |
| `6e.maths.nombres-et-calculs.nombres-decimaux` | Nombres décimaux | Cours M6-DEC-01 récupéré |
| `6e.maths.nombres-et-calculs.fractions` | Fractions | Cours M6-FRA-01 récupéré |
| `6e.maths.nombres-et-calculs.division-et-reste` | Division et reste | Parcours cartographié ; cours complet non retrouvé dans le lot 02 |
| `6e.maths.geometrie-et-mesures.angles-figures-perimetres-et-aires` | Angles, figures, périmètres et aires | Parcours cartographiés ; aucun cours intégral de ce périmètre retrouvé dans le lot 02 |
| `6e.maths.geometrie-et-mesures.symetrie-axiale` | Symétrie axiale | Attendus à distinguer des automatismes de cycle 3 ; cours intégral non retrouvé dans le lot 02 |
| `6e.maths.geometrie-et-mesures.solides-et-volumes` | Solides et volumes | Dossiers candidats M175/M177 ; pas de cours complet validé |
| `6e.maths.grandeurs-et-proportions.conversions` | Conversions | Cartographie partielle ; cours intégral non retrouvé |
| `6e.maths.grandeurs-et-proportions.proportionnalite` | Proportionnalité | Parcours cartographié ; cours intégral non retrouvé |
| `6e.maths.donnees-et-hasard.probabilites-et-tableaux` | Probabilités et tableaux | Parcours cartographiés ; cours intégral non retrouvé |

## 2. Sources 6e effectivement retrouvées

### 2.1 Cours intégraux récupérés du classeur Library lot 02

| ID éditorial | Fichier versionné | Contenu retrouvé | Statut |
|---|---|---|---|
| M6-NUM-01 | `docs/pedagogie/mathematiques-6e/M6-NUM-01.md` | Classes/rangs, grands nombres, décomposition, comparaison, encadrement, droite graduée | Brouillon ; couverture à compléter |
| M6-DEC-01 | `docs/pedagogie/mathematiques-6e/M6-DEC-01.md` | Valeur positionnelle, fractions décimales, équivalences, comparaison | Brouillon ; couverture à compléter |
| M6-FRA-01 | `docs/pedagogie/mathematiques-6e/M6-FRA-01.md` | Sens partie/mesure/nombre, fractions supérieures à 1, droite graduée, équivalences usuelles | Brouillon ; couverture à compléter |
| M6-CAL-01 | `docs/pedagogie/mathematiques-6e/M6-CAL-01.md` | Sens des opérations, calcul décimal, estimation et contrôle | Brouillon ; couverture à compléter |

### 2.2 Questions et contrat M182

- `docs/pedagogie/mathematiques-6e/BANQUE-QUESTIONS-LOT02.md` : 24 questions, six par cours, avec réponse, distracteurs, correction et transfert.
- `docs/editorial/batches/MATHS-6E-LOT02.json` : lot M182 `maths-6e-lot02-m182-v1`, 4 leçons, 24 questions, 6 sources déclarées.
- Statut du lot : `draft`. Les droits sont explicitement non confirmés ; revue professionnelle en attente. Un contrôle structurel automatisé des 24 questions confirme des identifiants uniques, des énoncés/explications présents et une seule bonne réponse reliée à un choix existant ; aucun défaut structurel n'a été détecté dans ces contrôles. Les quatre leçons disposent d'un bloc de cours, d'une définition, d'une méthode et d'un exemple, mais aucune ne comporte encore de révision ni d'évaluation structurée. Ce contrôle ne valide pas les calculs, les distracteurs, la didactique ni la conformité exhaustive au programme. L’existence d’un payload conforme au contrat ne vaut ni validation pédagogique ni publication.

### 2.3 Contrôle éditorial et corrections de cohérence effectués

- Lecture des quatre cours et des 24 questions de la banque Markdown ; recalcul des résultats et vérification des explications numériques principales. Aucun autre résultat mathématique faux n'a été identifié dans ces 24 items lors de ce passage, mais la revue didactique complète reste ouverte.
- M6-CAL-01-Q05 : la banque Markdown a été corrigée pour correspondre au payload M182. L'item demande maintenant si le résultat de Sami est correct ; la réponse « Oui : 2,40 + 0,56 = 2,96 » est cohérente.
- Les 24 liens de révision du JSON M182 contenaient des extraits de méthode tronqués en fin de phrase. Ils ont été remplacés par des consignes courtes et complètes, adaptées à chacun des quatre cours. Les identifiants, réponses et corrections des questions sont conservés.
- Contrôle M180 : les 24 questions disposent d'un `revisionLink` éditorial vers l'une des quatre ressources du lot, mais le JSON ne déclare aucun `resourceBindings`. Les 24 bindings M180 publiés manquent donc encore ; ils devront provenir des identifiants réels de quiz/version retournés par M174, après publication autorisée des ressources.
- M6-DEC-01-Q05 conserve la correction mathématique déjà appliquée dans le payload et est maintenant alignée dans la banque Markdown.

Ces corrections sont des harmonisations de source et de consignes de remédiation. Elles ne changent pas les statuts draft et ne constituent pas une validation professionnelle.

### 2.3 Cartographie

- `docs/pedagogie/mathematiques-6e/CARTOGRAPHIE-ET-PARCOURS-LOT02.md` : 17 parcours de cours et 21 unités d’attendus détaillés.
- Les 17 parcours ne sont pas 17 cours rédigés : seuls les quatre cours ci-dessus sont retrouvés comme textes intégraux dans le lot 02.

### 2.4 Solides et volumes

- Dossiers M175/M177 : huit questions initiales M175, puis sept candidates proposées par M177, avec une question exclue.
- Statut documenté : candidate en revue humaine, non validée pédagogiquement, droits non confirmés, non publiée.
- Ce dossier ne doit pas être compté comme un cours complet de volumes.

## 2.4 Matrice de couverture par rapport au programme officiel 2025

**Référence applicable :** arrêté du 10 avril 2025, BO n°16 du 17 avril 2025, programme de mathématiques du cycle 3. Application en 6e à partir de la rentrée 2025-2026. La cartographie ci-dessous suit les rubriques propres à la 6e du texte officiel, et non une liste générique de notions de cycle 3.

| Domaine officiel 6e | Attendus/objets à couvrir | Sources retrouvées | État actuel |
|---|---|---|---|
| Nombres entiers et décimaux | Milliard ; numération et écritures ; pourcentages ; placement, comparaison, ordre, arrondis, encadrement/intercalation ; addition/soustraction ; multiplication de décimaux ; division décimale par entier non nul inférieur à 10 ; division euclidienne ; estimation et problèmes | M6-NUM-01, M6-DEC-01, M6-CAL-01 et 24 questions | **Partiel.** Les cours existent mais les arrondis, encadrements, multiplications/divisions et problèmes ne sont pas couverts de façon suffisante. |
| Fractions | Sens et représentations ; comparaison/ordre ; fractions équivalentes ; fractions comme nombres et opérateurs ; calculs et problèmes dans les cas explicitement prévus en 6e | M6-FRA-01 et 6 questions | **Partiel.** Sens quotient/opérateur, opérations et problèmes à contrôler/compléter à partir du texte officiel. |
| Algèbre | Nombres inconnus, égalités à trous, schémas/modèles pré-algébriques, programmes de calcul et généralisation adaptée au niveau | Cartographie et contenus dispersés à retrouver | **Non démontré.** Aucun cours complet dédié retrouvé dans le lot 6e. |
| Grandeurs et mesures — longueurs | Mesure, unités, périmètres, cercle/disque, formule du périmètre du disque, figures composées et problèmes | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Grandeurs et mesures — aires | Conversions d'aires ; formules et calculs d'aires du carré et du rectangle ; problèmes | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Grandeurs et mesures — volumes | Unité cm³ ; comparaison/détermination de volumes, notamment par assemblages de cubes | Dossier M175/M177 candidat | **Partiel / candidat.** Rattachement au cours et audit des attendus encore nécessaires. |
| Grandeurs et mesures — temps/durées | Lire/placer l'heure ; unités et relations ; calendrier ; calculs d'horaires et durées ; conversions et problèmes | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Espace et géométrie — configurations planes | Distance, milieu, cercle/disque, médiatrice, angles et mesures, bissectrice, triangles et propriétés, somme des angles, médiatrices/cercle circonscrit, symétrie axiale, constructions et raisonnement | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Espace et géométrie — vision dans l'espace | Reconnaissance/représentation de solides et assemblages de cubes, vues et dénombrement | M175/M177 et éléments dispersés | **Partiel / candidat.** Distinguer les automatismes de solides du CM et les attendus spécifiques de 6e. |
| Organisation et gestion de données | Planifier une enquête, recueillir/mesurer, consigner en tableau, construire un tableau simple, filtrer selon un critère, lire graphiques | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Probabilités | Issues/événements, équiprobabilité, « a chances sur b », comparaison, indépendance et expérience à deux étapes selon la progression du cycle 3 | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Proportionnalité | Définition entre deux grandeurs, modèle, linéarité additive/multiplicative, retour à l'unité, tableaux/notations ; pas de produit en croix | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |
| Pensée informatique | Instructions, séquences, entrées/sorties, répétitions ; exécuter/produire une séquence ; répéter une séquence pour un chemin simple | Aucun cours 6e dédié retrouvé | **Absent du corpus structuré retrouvé.** |

**Règle de lecture :** « absent du corpus structuré retrouvé » signifie que la recherche actuelle du dépôt et de la Library n'a pas permis d'identifier un contenu complet et rattaché à un ID ; cela ne prouve pas qu'aucun fragment historique n'existe. Les automatismes de 6e portent sur des connaissances et procédures déjà étudiées au cours moyen : ils ne doivent pas servir à introduire par erreur de nouvelles notions.

**Sources officielles :**
- Arrêté et date d'application : https://www.education.gouv.fr/bo/2025/Hebdo16/MENE2504620A
- Programme intégral de mathématiques cycle 3 (PDF officiel) : https://www.education.gouv.fr/sites/default/files/programme-de-math-matiques-pour-le-cycle-3-439827.pdf
- Ressources d'accompagnement Éduscol, mises à jour en décembre 2026 : https://eduscol.education.gouv.fr/5712/ressources-d-accompagnement-du-programme-de-mathematiques-au-cycle-3

## 3. Contrôles déjà identifiés

| Élément | Constat | Traitement |
|---|---|---|
| M6-DEC-01-Q05 | La version initiale du classeur expliquait à tort que les dixièmes étaient égaux. | L’explication du payload M182 a déjà été corrigée : `3,8 = 3,80`, puis `4/10 < 8/10`. La correction est maintenant harmonisée dans le payload M182 et la banque Markdown : 3,8 = 3,80, puis 4/10 < 8/10. |
| M6-NUM-01 | Arrondis, ordre/intercalation systématiques, liens décimaux/fractions/pourcentages et automatismes insuffisants. | À compléter après contrôle du programme. |
| M6-DEC-01 | Arrondis, encadrement/intercalation et multiplications/divisions par puissances de 10 ou par 0,1/0,01/0,001 insuffisamment couverts. | L'énoncé Markdown de Q05 est harmonisé avec le payload JSON ; compléter les notions de division et les situations-problèmes. |
| M6-FRA-01 | Sens quotient, fraction opérateur, opérations dans les cas attendus, comparaison/ordre et problèmes insuffisants. | À compléter. |
| M6-CAL-01 | Divisions décimales et euclidiennes, problèmes et automatismes incomplets. Q05 est une vérification de calcul (2,4 + 0,56 = 2,96), pas une erreur à corriger. | L'énoncé Markdown de Q05 est harmonisé avec le payload JSON ; compléter les notions de division et les situations-problèmes. |
| Géométrie | Médiatrice, bissectrice, angles, triangles, symétrie axiale, constructions et raisonnement à distinguer précisément. | Construire une matrice attendus/contenus avant rédaction. |
| Grandeurs et mesures | Longueurs, périmètres, aires, volumes, temps/durées et conversions à contrôler séparément. | Couverture à produire et auditer. |
| Données/probabilités | Enquête, tableaux, représentations, probabilités simples et fréquence/probabilité à relier au BO. | Couverture à produire et auditer. |
| Proportionnalité | Reconnaissance, contre-exemples, linéarités et retour à l’unité à développer ; pas de produit en croix. | Couverture à produire et auditer. |
| Pensée informatique | Séquences d’instructions, répétitions simples et chemins ; ne pas ajouter des conditions/boucles conditionnelles comme attendus 6e sans fondement. | Couverture à produire et auditer. |

## 4. Règles de consolidation

1. Conserver les quatre cours et les 24 questions retrouvés ; ne pas les réécrire avant audit ciblé.
2. Relier chaque cours à l’identifiant canonique ci-dessus et contrôler que le titre catalogue n’élargit pas artificiellement son périmètre.
3. Corriger les erreurs dans les sources de référence et reporter les corrections dans le payload M182 et les fichiers Markdown concernés.
4. Distinguer cours, questions d’entraînement, révision, problème et évaluation ; ne pas compter une question candidate comme une leçon.
5. Contrôler chaque réponse et chaque correction indépendamment ; vérifier les distracteurs et la progressivité.
6. Cartographier tous les attendus du BO 2025, avec preuve de couverture ou lacune explicite.
7. Ne pas enseigner comme attendus 6e des contenus relevant du cycle 4 ou des approfondissements non requis.
8. Conserver provenance, version, statut de droits et historique de correction.
9. Garder les statuts séparés : brouillon, audit interne, validation interne, revue professionnelle, validation professionnelle, préparation technique, bêta et publication.
10. Ne déclarer aucun contenu validé par un enseignant sans preuve nominative et périmètre de revue documenté.

## 5. Priorités de travail

1. Poursuivre la revue didactique des 24 questions du lot 02 ; les incohérences M6-DEC-01-Q05 et M6-CAL-01-Q05 et les 24 liens de révision tronqués ont été corrigés/harmonisés.
2. Compléter les quatre cours existants à partir des attendus manquants, sans multiplier les leçons redondantes.
3. Construire les cours manquants du programme à partir de la cartographie et des 11 identifiants canoniques.
4. Réconcilier M175/M177 avec le cours « Solides et volumes » sans double comptage.
5. Réaliser ensuite la revue croisée 6e/5e, après clôture du socle 5e, selon l’ordre convenu.

## 6. Limites de cet inventaire

Ce registre s’appuie sur le dépôt GitHub et les classeurs Library retrouvés au 1er janvier 2027. Il ne prouve pas que tous les contenus rédigés dans d’anciens échanges ont été récupérés. Il ne certifie pas la conformité exhaustive au programme, l’exactitude de toutes les corrections, les droits, la validation professionnelle, l’intégration runtime ni la disponibilité dans l’application.
