# Audit complet du corpus pédagogique Flam’Quiz — mathématiques 6e et 5e

- Date : 31 décembre 2026
- Dépôt : `Valarkh/flamquiz`
- Branche documentaire examinée : `docs/methode-production-pedagogique`
- HEAD au moment de l’audit : `397ef04a6a63058566e09a8e8294bc675552ddd4`
- Branche principale : `main` à `7c66278daa1d6be77b0b0ef79eaebc4660657147`
- Périmètre : dépôt GitHub, branches pertinentes, fichiers de la Library ChatGPT retrouvés, ancien HTML de quiz et conformité des plans au programme officiel.
- Nature : audit d’inventaire et de couverture ; ce document n’est ni une validation pédagogique qualifiée ni une autorisation de publication.

## 1. Conclusion sans ambiguïté

Il existe davantage de travail que ce que le précédent audit limité à GitHub avait relevé, mais **le corpus scolaire est très loin d’être complet et une partie du travail n’est pas dans GitHub**.

### État réel des livrables

| Niveau | Contenu existant | Présence | Statut |
|---|---|---|---|
| Mathématiques 6e | Cartographie de 21 unités détaillées et 17 parcours de cours | Classeur Library lot 02, cartographie versionnée | Plans / cartographie |
| Mathématiques 6e | 4 cours rédigés : grands nombres, décimaux, fractions, calcul décimal | 4 fichiers Markdown et lot M182 versionnés | Brouillons éditoriaux, couverture incomplète |
| Mathématiques 6e | 24 questions (6 par cours), distracteurs, corrections et transferts | Banque Markdown et lot M182 JSON versionnés | Brouillons ; contrôle structurel passé, revue pédagogique à faire |
| Mathématiques 6e | Solides et volumes : 8 questions M175, puis 7 candidates M177 et une exclue | GitHub, dossiers M175/M177 | Candidate en revue humaine, non validée |
| Mathématiques 6e | Autres cours, révisions et évaluations | Cartographie présente ; pas de corpus complet retrouvé pour tous les domaines | À compléter / récupérer |
| Mathématiques 5e | 37 identifiants canoniques et 37 entrées de leçon structurées M182, 260 questions principales, 209 références d'exercices | Catalogue et quatre lots JSON versionnés | Brouillons ; audit disciplinaire et compléments requis |
| Mathématiques 5e | 3 leçons longues NC-11, NC-16, NC-17 et nombreux autres documents de cours, révisions, problèmes, évaluations et audits | GitHub, fichiers pédagogiques multiples | Sources versionnées, fusion et contrôle à poursuivre |
| Mathématiques 5e | 3 lots Word complémentaires (repérage/espace/symétrie ; statistiques/probabilités/proportionnalité ; angles/parallélisme) | Library ChatGPT, désormais classés | Sources de travail à rapprocher des lots JSON et IDs canoniques |
| 6e + 5e | Métadonnées de recherche normalisées et audit croisé | Pas encore intégrés | Phase ultérieure convenue |

**Correction de périmètre :** les quatre cours 6e et les 24 questions ont depuis été récupérés du classeur `FlamQuiz_referentiel_editorial_lot02.xlsx` et versionnés dans GitHub, notamment dans le lot M182 `MATHS-6E-LOT02.json`. Pour la 5e, les quatre lots M182 contiennent déjà 37 entrées structurées correspondant exactement aux 37 identifiants canoniques du catalogue. Les versions initiales de cet audit ne reflétaient pas encore ce niveau de récupération.

## 2. Inventaire des sources et fichiers retrouvés

### 2.1 GitHub

La branche `main` a été inspectée : elle conserve le HTML historique et le code de l’application, mais aucun corpus de cours scolaires versionnés par leçons n’a été identifié.

La branche documentaire contient notamment :
- `docs/METHODE-PRODUCTION-PEDAGOGIQUE.md` : méthode de production ;
- `docs/ROADMAP.md` : feuille de route ;
- `docs/pedagogie/MATHEMATIQUES-5E-SUIVI.md` : inventaire et suivi 5e ;
- `docs/pedagogie/MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md` : trois leçons intégrales 5e ;
- `reports/m175/` et `reports/m177/` : dossier de revue de la candidate 6e « Solides et volumes » ;
- `backend/test/fixtures/M168-CORPUS-PEDAGOGIQUE.md` : grille de 24 cas de test de génération de quiz, **pas** un catalogue de 24 leçons.

La branche `backup/v5-v6-export-20261225` contient une archive technique de sauvegarde et des sources de l’application. Aucun fichier de cours 6e/5e autonome n’est identifié dans son arborescence. L’archive ne doit pas être comptée comme un référentiel pédagogique sans inspection de son contenu.

### 2.2 Fichiers conservés dans la Library ChatGPT

Trois versions du classeur ont été retrouvées :
- `FlamQuiz_referentiel_editorial_initial(1).xlsx` : ancienne version de travail, 5 feuilles ;
- `FlamQuiz_referentiel_editorial_initial.xlsx` : version ultérieure, 10 feuilles ;
- `FlamQuiz_referentiel_editorial_lot02.xlsx` : version enrichie, 13 feuilles.

Le lot 02 est le dernier classeur pédagogique 6e identifié. Il contient :
- 21 lignes d’attendus détaillés ;
- 17 parcours de cours décrits ;
- 5 séquences transversales (probabilités, proportionnalité, médiatrice, résolution de problèmes, automatismes) ;
- 4 cours rédigés ;
- 24 questions corrigées et leurs tâches de transfert ;
- un journal de production qui indique explicitement que les contenus restent des brouillons à contrôler.

Ces classeurs sont dans la Library, **pas dans GitHub**. Leur présence dans la Library ne signifie ni qu’ils sont publiés ni qu’ils sont validés.

### 2.3 Ancien HTML de l’application

`FlamQuiz-vivante.html` contient des générateurs de quiz pour six thèmes mathématiques : calcul, nombres décimaux, fractions, géométrie, conversions et proportionnalité. Ces thèmes produisent des séries de questions à partir de fonctions et de banques courtes. Il s’agit d’un moteur/ensemble de quiz historiques, pas de cours complets structurés, versionnés et alignés sur le programme actuel.

Le fichier Library `quiz-du-cahier.html` est une ancienne application de création de quiz à partir d’une photo de leçon. Il ne constitue pas un référentiel éditorial de cours 6e.

## 3. Audit détaillé des quatre cours 6e du lot 02

| ID | Leçon rédigée | Couverture présente | Manques principaux |
|---|---|---|---|
| M6-NUM-01 | Lire, écrire et décomposer les grands nombres | Classes, rangs, milliard, décomposition, comparaison, encadrement, droite graduée | Arrondis, ordonner/intercaler de manière systématique, pourcentages, lien complet avec fractions décimales, banque d’automatismes |
| M6-DEC-01 | Comprendre la valeur des chiffres dans un nombre décimal | Rangs, décomposition, fractions décimales, équivalences, comparaison, placement | Arrondis, ordonner et encadrer/intercaler, pourcentages, multiplications/divisions par 10/100/1000 et par 0,1/0,01/0,001 |
| M6-FRA-01 | Comprendre une fraction comme nombre et comme mesure | Parts égales, mesure, fractions > 1, droite graduée, équivalences usuelles, comparaison à dénominateur égal | Sens quotient approfondi, égalités à trous, graduer un segment, fraction opérateur sur un entier, addition/soustraction, multiplication par entier, encadrement et ordre de nombres mixtes, pourcentages, problèmes variés |
| M6-CAL-01 | Calculer avec les nombres décimaux et contrôler un résultat | Choix d’opération, addition/soustraction, sens et calcul de produits décimaux, estimation | Division décimale par entier < 10, problèmes de division, division euclidienne d’entiers avec diviseur < 100, calculs et automatismes de multiplication/division par puissances de 10 |

Chaque cours possède six questions. Les 24 questions ont des distracteurs, une correction expliquée, un transfert et le statut `Préproduction — à contrôler avant publication`. Elles ne forment pas encore une couverture complète des objectifs de leurs propres leçons.

### Correction déjà détectée

Dans `M6-DEC-01-Q05`, l’explication initiale du classeur disait à tort que les dixièmes étaient égaux. **Correction déjà présente dans le payload M182** : `3,8 = 3,80`, puis `4/10 < 8/10`. La banque Markdown a également été harmonisée dans cette branche avec la formulation explicite « 4 dixièmes est inférieur à 8 dixièmes ». La bonne réponse reste inchangée.

Les autres calculs et réponses des 24 questions ont fait l’objet d’un premier contrôle arithmétique ; cela ne remplace pas une revue pédagogique complète des distracteurs, formulations, niveaux et transferts.

## 4. Mathématiques 6e — couverture manquante selon le BO 2025

Référence : programme de mathématiques du cycle 3, BO n°16 du 17 avril 2025, arrêté MENE2504620A. Pour la 6e, l’article 3 prévoit l’application à la rentrée 2025-2026. La page Éduscol actualisée en décembre 2026 indique une généralisation à tous les niveaux du cycle 3 en 2026-2027 ; ces deux formulations doivent rester distinguées.

### 4.1 Nombres, calcul et résolution de problèmes

À compléter :
- arrondir un décimal à l’unité, au dixième et au centième ; arrondir certains nombres non décimaux ;
- ordonner, encadrer et intercaler des décimaux ;
- relier écritures décimales, fractions décimales, nombres mixtes et pourcentages ;
- automatismes sur les fractions décimales et les relations entre dixièmes, centièmes, millièmes ;
- multiplier/diviser par 10, 100, 1 000 ; multiplier par 0,1, 0,01, 0,001 ;
- division d’un décimal par un entier non nul inférieur à 10 ;
- division euclidienne d’un entier par un entier inférieur à 100 ;
- problèmes utilisant ces opérations et interprétation du quotient/reste ;
- fractions : sens quotient, égalités à trous, fraction opérateur, addition/soustraction, multiplication par un entier, comparaison, encadrement, ordre de fractions et nombres mixtes, problèmes et invention de problèmes ;
- pourcentages : sens, calcul d’une proportion, expression en pourcentage, application d’un pourcentage ;
- algèbre pré-formelle : modèles visuels et schémas en barres pour inconnues, égalités à trous, régularités et motifs évolutifs. Ne pas enseigner la manipulation littérale formelle de cycle 4.

### 4.2 Grandeurs et mesures

À compléter :
- longueurs : unités du millimètre au kilomètre, relations, choix d’unité, comparaison, références, estimation, compas comme outil de report ;
- périmètres : contour, polygones, carré, rectangle, périmètre du disque, proportionnalité au diamètre, figures composées ;
- aires : comparaison sans mesure, unités cm²/dm²/m², relations entre unités, conversions, aire du carré et du rectangle ;
- volumes : unité cm³, comparer et déterminer des volumes ; dénombrement organisé des assemblages de cubes ;
- temps : lecture analogique et digitale, unités jour/heure/minute/seconde, relations, calculs d’horaires/durées, conversions, problèmes, automatismes de demi-heure/quart d’heure et calendrier.

Le parcours 6e contient bien une ligne « Temps et durées », mais aucun cours complet n’a été rédigé dans le lot 02.

### 4.3 Espace et géométrie

À produire en leçons et constructions complètes :
- distance entre deux points et milieu d’un segment ;
- cercle/disque, rayon, diamètre, corde, ensemble de points à distance donnée ;
- médiatrice : définition, propriété caractéristique, constructions et problèmes ;
- angles : droit, plat, plein, nul, aigu, obtus, opposés par le sommet, adjacents, supplémentaires ; mesure et construction ;
- bissectrice d’un angle saillant : définition, construction et problèmes ;
- triangles : constructions, propriétés angulaires des triangles rectangle/isocèle/équilatéral, somme des angles, médiatrices concourantes, cercle circonscrit ;
- symétrie axiale : définition du symétrique d’un point et propriétés pour construire ;
- automatismes sur les solides étudiés au CM ;
- vision dans l’espace : passage dans les deux sens entre assemblage 3D et représentations 2D, vues et dénombrement de cubes.

Le plan initial « configurations planes » est trop général : il faut distinguer les acquis du cours moyen entretenus en automatismes des nouveaux objectifs explicitement travaillés en 6e. Ne pas créer de leçon de coordonnées cartésiennes, de parallélogrammes ou de transformations non explicitement attendues en 6e sans fondement programmatique.

### 4.4 Données et probabilités

À produire :
- enquête : planifier, recueillir, réaliser des mesures, consigner dans un tableau simple, filtrer selon un critère ;
- lecture immédiate de tableaux, diagrammes en barres, diagrammes circulaires et courbes ;
- problèmes en une ou deux étapes à partir de ces représentations ;
- probabilités : passer de « a chances sur b » au quotient a/b, sous forme fractionnaire, décimale ou pourcentage ; probabilité entre 0 et 1 ; calculs en équiprobabilité simple ; comparaison des fréquences d’expériences répétées à une probabilité calculée.

Ne pas présenter comme nouveaux attendus autonomes de 6e les formalismes que le BO indique comme acquis du CM2. Le vocabulaire probabiliste spécifique peut être utilisé par l’enseignant sans être exigé de façon autonome de l’élève.

### 4.5 Proportionnalité

À produire :
- définition entre deux grandeurs, vocabulaire et situations de vie courante ;
- reconnaître les situations proportionnelles et non proportionnelles ;
- résoudre par linéarité multiplicative, linéarité additive et retour à l’unité ;
- tableaux et notations symboliques avec nom et unité de chaque grandeur ;
- échelles ;
- automatismes double, quadruple, moitié, tiers, quart.

Le produit en croix n’est pas enseigné. Éviter de transformer le coefficient en procédure mécanique ou de travailler des suites numériques hors contexte de grandeurs.

### 4.6 Pensée informatique

À produire :
- identifier une instruction et une séquence ;
- produire et exécuter une séquence ;
- répéter manuellement une séquence pour accomplir une tâche ;
- programmer un chemin simple ;
- exercices débranchés et variantes par blocs/tableur si utiles.

Les conditions et les boucles conditionnelles ne sont pas des objectifs d’apprentissage 6e explicites dans le BO ; les retirer du référentiel 6e si elles y sont présentées comme attendus.

## 5. Dossier « Solides et volumes » M175/M177

Une candidate 6e existe réellement sur GitHub :
- M175 : huit questions initiales ;
- M175.1 : révision structurée et grille de revue ;
- M177 : sept questions proposées, Q07 exclue, schémas et mapping du programme ;
- candidate `pending_human_review`, non soumise au curateur, non validée pédagogiquement, droits non confirmés, non publiée.

M177 apporte une documentation technique substantielle et une vérification géométrique des assemblages. Cela ne doit pas être confondu avec un cours complet de volumes, ni avec une validation humaine. Les formules générales du cube/pavé et les conversions de capacité ne doivent pas être présentées comme objectifs explicitement écrits du programme 6e sans arbitrage pédagogique documenté.

## 6. Mathématiques 5e — état GitHub réel

Le dépôt ne contient pas seulement un registre d'identifiants. Quatre lots JSON M182 sont présents :
- `MATHS-5E-RELATIFS-LOT01.json` : 4 leçons, 20 questions ;
- `MATHS-5E-RELATIFS-LOT02.json` : 7 leçons, 71 questions ;
- `MATHS-5E-OPERATIONS-LOT01.json` : 10 leçons, 35 questions ;
- `MATHS-5E-FRACTIONS-LITTERAL-LOT01.json` : 16 leçons, 134 questions.

Le rapprochement automatisé confirme 37 entrées de leçon, 37 identifiants distincts et une correspondance exacte avec les 37 identifiants 5e Maths du catalogue. Les quatre lots contiennent au total 260 questions principales et 209 références d'exercices, auxquels s'ajoutent 37 questions correctives. Chaque leçon dispose d'un bloc de cours et d'une définition ; 38 blocs de méthode, 39 exemples et 51 références de révision sont présents. Aucune évaluation n'est renseignée dans le champ structuré correspondant. Tous les lots restent au statut `draft`. Aucune évaluation n'est renseignée dans le champ structuré correspondant. Tous les lots restent au statut `draft`.

Un contrôle structurel des 260 questions principales n'a détecté ni identifiant dupliqué, ni énoncé/explication manquant, ni bonne réponse multiple ou orpheline, ni doublon d'identifiant de choix, ni source référencée non résolue. Ce contrôle ne constitue pas une vérification des calculs ni une validation pédagogique.

Trois leçons longues sont également versionnées dans `MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md` : M5-NC-11, M5-NC-16 et M5-NC-17. De nombreux autres fichiers de cours, reconstitutions, révisions, problèmes, évaluations et audits existent sous `docs/pedagogie/mathematiques-5e/`. Ils doivent être rapprochés des lots M182 et des identifiants canoniques afin d'éviter les doublons et de préserver les sources historiques.

Les trois documents Word complémentaires sont conservés dans la Library, dans `/FlamQuiz/Mathématiques/5e/01-Sources-de-travail`. Ils restent des sources de travail distinctes des lots M182, jusqu'à leur rattachement et leur dédoublonnage.





### Vérification des dépendances de remédiation M180 — deux niveaux

L'inspection directe des cinq lots M182 versionnés confirme que les liens correctifs éditoriaux ne sont pas encore reliés à des ressources publiées : les champs `revisionLink` sont présents, mais aucun des cinq lots ne déclare de tableau `resourceBindings`.

| Lot | Questions de leçon avec lien correctif | Ressources correctives internes | Bindings M180 publiés déclarés |
|---|---:|---:|---:|
| 5e relatifs lot 01 | 20 | 4 | 0 |
| 5e relatifs lot 02 | 71 | 7 | 0 |
| 5e opérations | 35 | 10 | 0 |
| 5e fractions/calcul littéral | 134 | 16 | 0 |
| **Total 5e** | **260** | **37** | **0** |
| 6e lot 02 | 24 | 4 | 0 |

Le besoin actuel est donc de **260 bindings M180 en 5e et 24 en 6e**, soit **284 bindings** au total. Ces valeurs comptent les liens correctifs de questions de leçon ; elles ne représentent pas un nombre de quiz publiés. Aucun binding ne peut être inventé à partir du seul `contentId` éditorial : le contrat exige les `quizId` et `quizVersion` réels retournés par le parcours M174 de publication des ressources. La création de ces identifiants dépend de l'autorisation de publication, des droits confirmés et des contrôles de soumission. À ce stade, aucun lot n'est déclaré soumissible ni publié.

### Vérification complémentaire — mathématiques 6e (lot 02)

Les quatre cours et les 24 questions ont été relus dans leur version Markdown, puis rapprochés du payload JSON M182. Les résultats des 24 questions et leurs explications numériques principales ont été recalculés ; aucun autre résultat mathématique faux n'a été identifié lors de ce passage. Deux incohérences de cohérence éditoriale ont été traitées : M6-DEC-01-Q05 (explication de comparaison) est harmonisée entre payload et banque ; M6-CAL-01-Q05 est formulée comme une vérification d'un résultat exact, et non comme une erreur à corriger. Les 24 liens de révision du payload JSON, dont les formulations étaient tronquées en fin de phrase, ont été remplacés par des consignes complètes et propres à chaque cours.

Cette passe ne vaut pas revue didactique exhaustive : les distracteurs, la progression, la couverture de chaque attendu et la qualité des transferts restent à examiner. Les lacunes de couverture déjà recensées (division, opérations sur fractions dans les cas attendus, géométrie, grandeurs, données, probabilités, proportionnalité, pensée informatique) restent ouvertes.

## 7. Corrections à apporter aux référentiels

1. Conserver la correction déjà appliquée à `M6-DEC-01-Q05` dans le payload M182 et la banque Markdown : écrire `3,8 = 3,80`, puis comparer les dixièmes (`4/10 < 8/10`).
2. Dans le référentiel 6e, distinguer strictement objectifs de 6e, acquis du CM à entretenir, automatismes et approfondissements.
3. Ne pas traiter masses et monnaie comme des chapitres autonomes du programme 6e ; elles peuvent servir de contextes transversaux.
4. Ne pas introduire un coefficient de proportionnalité comme recette ou le produit en croix.
5. Retirer les conditions informatiques des attendus 6e ; conserver instructions, séquences, répétition manuelle et chemin simple.
6. Séparer la géométrie plane explicite de 6e des automatismes de reconnaissance/construction hérités du CM.
7. Corriger le calendrier d’application 6e selon l’article 3 du BO : rentrée 2025-2026. Mentionner séparément la généralisation cycle 3 indiquée par Éduscol pour 2026-2027.
8. Ne pas mélanger le programme cycle 3 2025 de 6e et le programme cycle 4 2026 de 5e.

## 8. Plan de remise en ordre

L’ordre de travail déjà validé reste applicable : terminer d’abord le socle complet de mathématiques 5e, puis réaliser l’audit croisé 6e/5e et ajouter les métadonnées de recherche.

Pendant cette phase, conserver cet audit comme backlog de la 6e :
1. conserver les quatre cours et les 24 questions du classeur lot 02 comme brouillons récupérables ;
2. corriger les erreurs identifiées sans écraser les versions sources ;
3. compléter les objectifs manquants de chaque cours 6e ;
4. produire les autres leçons, exercices, révisions, automatismes, problèmes et évaluations ;
5. finaliser le dossier M177 après revue humaine et juridique, sans le présenter comme validé avant décision effective ;
6. versionner les contenus complets par domaine dans GitHub ;
7. seulement ensuite faire l’audit croisé 6e/5e, les fusions, les identifiants et les métadonnées de recherche.

## 9. Règle de comptage pour les prochains rapports

- **Cartographié** : unité/attendu décrit dans un plan.
- **Rédigé** : cours intégral présent dans un fichier versionné.
- **Entraîné** : questions et exercices présents avec réponses, explications et transferts.
- **Revu** : contrôles arithmétiques, disciplinaires et éditoriaux consignés.
- **Corroboré** : vérification indépendante documentée.
- **Validé humainement** : décision réelle et nominative d’un relecteur qualifié.
- **Publié** : contenu effectivement accepté par le processus curateur.

Un identifiant dans un registre, une question dans le HTML historique, une candidate technique ou un texte dans une conversation ne vaut pas à lui seul une leçon complète versionnée.

## 10. Périmètre Git

Ce rapport et les registres associés sont maintenus sur la branche documentaire `docs/maths-5e-consolidation-20270101`, proposée dans la PR brouillon #72. La branche ne modifie ni `main`, ni `preserved/`. Aucun merge ni déploiement n'a été effectué.


## Mise à jour après récupération des conversations et du classeur — 31/12/2026

Depuis la rédaction de cet audit, les quatre cours rédigés du lot 02 et les 24 questions ont été récupérés depuis le classeur Library et enregistrés dans GitHub :
- `docs/pedagogie/mathematiques-6e/M6-NUM-01.md`
- `docs/pedagogie/mathematiques-6e/M6-DEC-01.md`
- `docs/pedagogie/mathematiques-6e/M6-FRA-01.md`
- `docs/pedagogie/mathematiques-6e/M6-CAL-01.md`
- `docs/pedagogie/mathematiques-6e/BANQUE-QUESTIONS-LOT02.md`
- `docs/pedagogie/mathematiques-6e/CARTOGRAPHIE-ET-PARCOURS-LOT02.md`

La cartographie récupérée contient les 17 parcours de cours, 21 unités d'attendus et cinq séquences transversales. Les quatre cours sont désormais versionnés, mais restent des brouillons et leur couverture est partielle. La banque de questions conserve les 24 items et leurs transferts ; M6-DEC-01-Q05 a reçu une correction d'explication, et M6-CAL-01-Q05 doit être reformulée car la réponse source était déjà correcte malgré un énoncé demandant de corriger l'erreur.

Pour la 5e, un registre de récupération conversationnelle a été créé : `docs/pedagogie/MATHEMATIQUES-5E-RECUPERATION-CONVERSATIONS.md`. Il conserve les identifiants, données, résultats de problèmes, révisions et corrections retrouvés dans le contexte disponible. Il ne remplace pas les textes intégraux manquants. Les trois leçons NC-11/16/17 restent les seuls cours 5e intégraux confirmés dans GitHub à ce stade.


### Complément de récupération 5e — révisions et contrôles

Les cinq révisions de nombres et calculs NC01–NC05 ont maintenant été récupérées dans `docs/pedagogie/mathematiques-5e/REVISION-NOMBRES-CALCULS-NC01-NC05.md`, avec leurs cinq questions, choix, réponses, explications et transferts. Deux défauts ont été consignés/corrigés dans la version de travail : NC03 Q3 proposait deux réponses équivalentes (5/10 et 1/2), et le transfert NC05 conduisait à une équation (ax+b=c) de 4e ; il est conservé comme source historique et remplacé par un calcul de périmètre avec dimensions connues.

Un relevé complémentaire `RECUPERATION-REVISION-ET-GEO-PARTIELLE.md` préserve les éléments récupérés des révisions GE01–GE03, DP01, PR01, PF01, PI01 et des drafts GEO-C01/C02/C03/GEO-81. Les textes/distracteurs non restitués ne sont pas inventés et ne sont pas comptés comme fichiers intégraux. Les textes complets des révisions restantes et des drafts géométriques doivent encore être récupérés depuis leur conversation source ou réécrits.


## Mise à jour — leçons relatives 5e reconstituées

Un nouveau fichier a été créé sur la branche documentaire :
`docs/pedagogie/mathematiques-5e/LECONS-RELATIFS-RECONSTITUEES-SANS-ID-CANONIQUE.md`

Il contient trois leçons complètes nouvellement rédigées (opposé, distance à zéro/valeur absolue, comparaison/rangement), avec cours, méthodes, exemples, erreurs fréquentes, cinq QCM corrigés et un transfert corrigé par leçon.

Ce lot augmente le nombre de leçons 5e intégrales versionnées, mais il ne s'agit pas d'une récupération verbatim des conversations. Les identifiants numériques NC-13/14/15 sont contradictoires entre les sources : les leçons conservent donc des identifiants sémantiques provisoires. Aucune fusion avec le registre canonique ni import/publication n'est autorisé sur la seule base de ce lot.

**Comptage documentaire actualisé :** trois leçons historiques déjà versionnées (NC-11, NC-16, NC-17) et trois leçons de remplacement nouvellement rédigées (opposé, distance à zéro/valeur absolue, comparaison/rangement). Toutes restent à contrôler dans la progression complète ; les nouvelles rédactions ne sont ni corroborées indépendamment ni validées par un enseignant.


## Mise à jour — révisions 5e DP01 et PR01

Le fichier `docs/pedagogie/mathematiques-5e/REVISION-STATISTIQUES-PROBABILITES-DP01-PR01-RECUPERATION.md` versionne les éléments retrouvés de M5-REV-DP01 et M5-REV-PR01.

DP01 : cinq questions/choix/réponses et consigne de transfert retrouvés ; explications détaillées et corrigé historique du transfert absents. PR01 : cinq questions/choix/réponses, explication historique Q5 et consigne de transfert retrouvés ; explications Q1–Q4 et corrigé historique du transfert absents. Les compléments de correction rédigés lors de la consolidation sont identifiés séparément.

Ce lot ne doit pas être compté comme deux révisions historiquement intégrales : DP01 est partiellement récupérée et PR01 conserve des lacunes de corrigé historique.


## Mise à jour — révisions 5e PF01 et PI01

Le fichier `docs/pedagogie/mathematiques-5e/REVISION-PROPORTIONNALITE-ALGORITHMES-PF01-PI01-RECUPERATION.md` versionne les éléments retrouvés de M5-REV-PF01 et M5-REV-PI01.

PF01 : cinq questions/choix/réponses et transfert retrouvés ; seule une indication historique accompagne Q1. PI01 : cinq questions/choix/réponses et transfert retrouvés. Les explications historiques détaillées manquantes et les solutions historiques des transferts ne sont pas inventées ; les compléments de correction sont séparés. Ces deux révisions restent des récupérations partielles quant à leur corrigé historique.


### Mise à jour du 1er janvier 2027 — consolidation question par question des relatifs 5e

Le lot 02 a été enrichi à partir de la source Markdown NC-18 à NC-21 : 12 exercices, 12 automatismes et 12 QCM de révision ont été intégrés au format QCM M182 v1. L'évaluation source sur 20 points reste dans le Markdown, car elle contient des réponses rédigées et un barème partiel que le contrat M182 v1 (single-choice uniquement) ne représente pas.

Contrôle des deux lots relatifs après consolidation :
- 11 leçons, 91 questions principales et 11 ressources correctives avec 11 questions ;
- 102 identifiants de question uniques et 373 identifiants de choix uniques ;
- 67 références d'exercices, 24 références de révision, aucune évaluation structurée ;
- toutes les leçons ont une méthode et un exemple ;
- aucune réponse correcte orpheline, aucun doublon exact ;
- 91 liens `revisionLink` présents, aucun binding M180 publié.

Les 36 nouveaux items sont des adaptations QCM ; les sources originales restent conservées. Les réponses et corrections ont été recalculées dans un premier passage interne, sans erreur attendue identifiée. Le rapport détaillé est `docs/pedagogie/mathematiques-5e/AUDIT-QUESTION-PAR-QUESTION-RELATIFS-5E.md`. Cette passe ne constitue ni revue indépendante ni validation enseignant.
