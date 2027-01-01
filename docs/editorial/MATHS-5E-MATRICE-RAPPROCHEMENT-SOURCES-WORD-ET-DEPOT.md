# Matrice de rapprochement — lots Word 5e et corpus GitHub

- Date : 1er janvier 2027
- Branche de travail : `docs/maths-5e-consolidation-20270101`
- Objet : éviter de créer de nouvelles leçons alors que les mêmes contenus existent déjà sous d'autres identifiants éditoriaux ; retrouver les exercices et évaluations éventuellement réutilisables.
- Statut : rapprochement thématique réalisé ; comparaison item par item du lot statistiques/probabilités/proportionnalité documentée ; comparaison item par item du lot repérage/espace/symétrie/volumes encore nécessaire.

## 1. Inventaire des trois documents Word retrouvés dans la Library

| Document source | Contenu déclaré / retrouvé | Statut source |
|---|---|---|
| `FlamQuiz_Maths_5e_Lot_complementaire_Reperage_Espace_Symetrie.docx` | 4 leçons provisoires, 34 exercices, 4 mini-évaluations sur 10 | Brouillon IA, contrôle interne déclaré, pas de validation enseignant |
| `FlamQuiz_Maths_5e_Lot_Statistiques_Probabilites_Proportionnalite.docx` | 3 leçons provisoires, 32 exercices, 3 mini-évaluations sur 10 | Brouillon IA, contrôle interne déclaré, pas de validation enseignant |
| `FlamQuiz_Maths_5e_Complement_Angles_Parallelisme_Reciproques.docx` | 1 complément provisoire, 14 exercices, 5 automatismes, 1 mini-évaluation sur 10 | Complément ciblé, contrôle interne déclaré, figures et validation enseignant encore nécessaires |

Ces trois documents représentent 8 identifiants provisoires, 80 exercices et 8 mini-évaluations, auxquels s'ajoutent 5 automatismes dans le complément sur les angles. Ils ne constituent pas huit nouvelles leçons à ajouter au catalogue.

## 2. Rapprochement du lot repérage / espace / symétrie / volumes

| Identifiant provisoire Word | Sujet | Contenu GitHub déjà présent | Décision |
|---|---|---|---|
| M5-REP-01 | Lire et placer des coordonnées dans un repère orthogonal | `REPERAGE-SYMETRIE-CENTRALE-ANGLES-AUTOMATISMES.md`, leçon RSP-01 ; le registre de fusions GEO-67/68 signale déjà le repérage | Ne pas créer de leçon distincte. Garder les exercices Word comme source complémentaire à comparer avec la banque RSP-01. |
| M5-ESP-01 | Perspective cavalière, vues, patrons | `LECONS-ESPACE-SOLIDES-PERSPECTIVES-VUES-PATRONS.md`, leçons ES-01, ES-02 et ES-03 | Recouvrement de périmètre direct. Ne pas créer de leçon distincte. Comparer les 8 exercices Word à ES-01/02/03 avant tout ajout. |
| M5-SYM-01 | Symétrie centrale / demi-tour | `REPERAGE-SYMETRIE-CENTRALE-ANGLES-AUTOMATISMES.md`, leçon RSP-02 ; le registre de fusions GEO-64/65 signale la fusion des doublons | Ne pas créer de leçon distincte. Comparer les exercices Word à RSP-02 avant tout ajout. |
| M5-GM-SOL-01 | Volumes cube/pavé/prisme/cylindre, conversions et capacités | `GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md`, leçons GM-03 à GM-07, avec GM-02 et GM-08 pour les prérequis/réinvestissements | Ne pas créer de leçon distincte. Le corpus GM existant est plus large et a déjà fait l'objet de l'audit indépendant M169 ; examiner les 10 exercices Word uniquement pour repérer des items réellement nouveaux. |

Le document Word de ce lot ne doit donc pas être importé tel quel comme quatre leçons supplémentaires. Ses 34 exercices et quatre mini-évaluations constituent une banque candidate ; les doublons exacts et les apports nouveaux doivent être identifiés avant rattachement aux leçons existantes. Les schémas de repérage, patrons et solides restent un besoin de support visuel, non résolu par les seules consignes textuelles.

## 3. Rapprochement du lot statistiques / probabilités / proportionnalité

| Identifiant provisoire Word | Sujet | Contenu GitHub déjà présent | Décision |
|---|---|---|---|
| M5-STAT-01 | Données, effectifs, fréquences, graphiques, moyenne | `DONNEES-STATISTIQUES-PROBABILITES-COURS-EXERCICES.md`, leçons ST-01 à ST-06 et banque STPB-01 à STPB-20 | Ne pas créer de leçon distincte. Le document Word est un condensé ; comparer ses 10 exercices et sa mini-évaluation à la banque STPB avant d'ajouter quoi que ce soit. |
| M5-PROB-01 | Hasard, issues, équiprobabilité, probabilités et fréquence observée | Même document, leçons PB-01 à PB-05 et questions STPB-08 à STPB-13 / STPB-19 / STPB-20 | Ne pas créer de leçon distincte. Comparaison item par item nécessaire pour éviter la duplication. |
| M5-PROP-01 | Proportionnalité, coefficients, pourcentages, graphiques et dépendances | `PROPORTIONNALITE-FONCTIONS-COURS-EXERCICES.md`, leçons PF-01 à PF-07 et banque PFEX-01 à PFEX-20 | Ne pas créer de leçon distincte. Le corpus GitHub est plus détaillé ; examiner les 12 exercices Word comme candidats à fusion, pas comme nouveau chapitre. |

La phrase du document Word selon laquelle aucune leçon existante n'aurait été trouvée sur ces trois blocs est désormais obsolète au regard du corpus GitHub inspecté. Les leçons ST/PB/PF et leurs banques d'exercices existent déjà. Le document Word ne doit pas servir de preuve d'absence de contenu.

## 4. Rapprochement du complément angles / parallélisme

| Identifiant provisoire Word | Contenu GitHub existant | Décision |
|---|---|---|
| M5-EG-ANG-REC-01 | `LECONS-GEOMETRIE-C01-C03-RECONSTITUTION-EDITORIALE.md`, leçon M5-GEO-C03 — Caractériser le parallélisme avec les angles | Fusion éditoriale réalisée dans M5-GEO-C03 ; aucun nouvel identifiant de leçon. |

La leçon M5-GEO-C03 présentait déjà la propriété directe des angles alternes-internes et la réciproque des angles correspondants, mais ne formulait pas explicitement les quatre sens de raisonnement. Le complément Word a permis de compléter le cours avec :
- la propriété directe des angles correspondants ;
- la réciproque des angles alternes-internes ;
- la distinction explicite entre les quatre propriétés et la nécessité d'identifier la paire d'angles.

Les 14 exercices, les 5 automatismes et la mini-évaluation sur 10 points du document Word ont été ajoutés comme banque complémentaire dans M5-GEO-C03. Les exercices et les répétitions de compétence restent à dédoublonner au niveau du futur catalogue question par question. Les figures annotées nécessaires à la lecture des positions angulaires ne sont pas encore produites.

## 5. Règles de consolidation à appliquer

1. Ne pas activer les identifiants provisoires M5-REP-01, M5-ESP-01, M5-SYM-01, M5-GM-SOL-01, M5-STAT-01, M5-PROB-01, M5-PROP-01 ou M5-EG-ANG-REC-01.
2. Ne pas créer de nouvelle leçon si un identifiant ou un contenu existant couvre déjà le même objectif.
3. Conserver les documents Word comme sources ; rattacher chaque exercice et chaque mini-évaluation à une leçon existante ou à une lacune précise après comparaison.
4. Distinguer une répétition utile pour l'entraînement d'un doublon exact inutile.
5. Conserver les évaluations papier et leur barème tant que le contrat M182 ne permet pas de représenter les réponses rédigées et les points partiels.
6. Ne pas déclarer une validation enseignant ou une autorisation de publication sur la seule base du contrôle interne.

## 6. Statut

- Rapprochement thématique des 8 identifiants provisoires : effectué.
- Fusion du complément angles dans M5-GEO-C03 : effectuée dans la branche de documentation.
- Intégration des autres 7 identifiants provisoires comme nouvelles leçons : non effectuée, car le corpus existant couvre déjà leurs périmètres.
- Comparaison exhaustive des exercices et mini-évaluations des deux premiers documents Word avec toutes les banques existantes : à poursuivre.
- Création de figures, revue indépendante et validation enseignant : en attente.


## 7. Comparaison item par item — document Word statistiques / probabilités / proportionnalité

Source lue intégralement : `FlamQuiz_Maths_5e_Lot_Statistiques_Probabilites_Proportionnalite.docx` (11 pages). Comparaison avec les leçons et la banque du fichier `DONNEES-STATISTIQUES-PROBABILITES-COURS-EXERCICES.md` et avec `PROPORTIONNALITE-FONCTIONS-COURS-EXERCICES.md`. « Même compétence » ne signifie pas « doublon textuel exact » : les nombres et contextes changent souvent, mais le savoir-faire évalué est déjà couvert.

### 7.1 Statistiques — 10 exercices Word

| Word | Objet de l'exercice | Correspondance GitHub existante | Décision |
|---|---|---|---|
| STAT-01 | Additionner les catégories pour obtenir l'effectif total | STPB-01, STPB-14 | Même compétence ; ne pas ajouter en bloc. |
| STAT-02 | Écrire une fréquence sous forme fractionnaire, décimale et en pourcentage | STPB-02, STPB-17 | Même compétence ; données différentes. |
| STAT-03 | Calculer la fréquence complémentaire d'une catégorie | ST-02 ; réinvestissement possible de STPB-02/14 | Variante utile de complément ; pas de nouvelle leçon. À garder comme candidat seulement si le contrôle de la banque confirme l'absence de question équivalente. |
| STAT-04 | Détecter un total annoncé erroné dans un tableau | STPB-01, STPB-14 | Même contrôle de cohérence des effectifs, avec un distracteur de vérification supplémentaire ; candidat à fusion si absent de la banque de questions. |
| STAT-05 | Convertir 120/400 en pourcentage | STPB-02, STPB-17 | Même compétence ; variation numérique. |
| STAT-06 | Calculer une moyenne simple sur cinq valeurs | STPB-04, STPB-16 | Même compétence ; variation de données. |
| STAT-07 | Interpréter une moyenne de buts par match | ST-05, STPB-16 | Même compétence ; contexte différent. |
| STAT-08 | Choisir un diagramme en barres pour comparer des catégories | ST-03, STPB-03 | Même compétence. |
| STAT-09 | Expliquer le risque d'un axe tronqué | ST-04, STPB-07 | Même compétence ; valeurs différentes. |
| STAT-10 | Déduire l'effectif et la fréquence d'une catégorie restante | ST-06, STPB-01, STPB-14 | Même famille de résolution de problème ; la fréquence du reste peut enrichir une banque si aucun item équivalent n'existe. |

**Bilan statistiques :** les dix items Word ne justifient aucune leçon supplémentaire. Les items STAT-03, STAT-04 et STAT-10 ont un intérêt possible comme variantes de raisonnement (complément, détection d'erreur, catégorie résiduelle), mais ils doivent être comparés aux questions déjà présentes avant tout ajout. Les sept autres sont couverts au niveau de la compétence et ne doivent pas être réimportés sans raison pédagogique documentée.

### 7.2 Probabilités — 10 exercices Word

| Word | Objet de l'exercice | Correspondance GitHub existante | Décision |
|---|---|---|---|
| PROB-01 | Citer les issues d'un lancer de pièce | PB-01 | Même compétence. |
| PROB-02 | Décrire l'événement « obtenir plus de 4 » avec un dé | PB-01, PB-02 | Même compétence. |
| PROB-03 | Calculer la probabilité d'une face déterminée | PB-03, STPB-09 | Même compétence. |
| PROB-04 | Calculer la probabilité d'un nombre pair | PB-02, PB-03, STPB-09 | Même compétence ; seule la sélection des issues change. |
| PROB-05 | Identifier un événement impossible et un événement certain | PB-02, STPB-10 | Même compétence et même type de support. |
| PROB-06 | Calculer la probabilité d'une couleur dans une urne | PB-03, STPB-08 | Même méthode, données différentes. |
| PROB-07 | Calculer la probabilité de ne pas obtenir une couleur | PB-03, STPB-13 | Même raisonnement sur les issues favorables/non favorables ; vérifier que le vocabulaire d'événement contraire reste adapté au niveau. |
| PROB-08 | Calculer une fréquence observée sur 40 essais | PB-04, STPB-11 | Même compétence ; données différentes. |
| PROB-09 | Expliquer qu'une fréquence de 70 % sur 10 essais ne contredit pas une probabilité théorique de 50 % | PB-04, STPB-12, STPB-19 | Même compétence ; données différentes. |
| PROB-10 | Corriger l'erreur « deux couleurs donc probabilité 1/2 » | PB-02, PB-03, STPB-08, STPB-13 | Même distinction entre nombre de catégories et équiprobabilité des issues ; variante de remédiation. |

**Bilan probabilités :** les dix exercices Word sont couverts par PB-01 à PB-04 et la banque STPB. PROB-10 est une bonne variante de remédiation sur l'équiprobabilité, mais ne constitue pas un nouvel attendu. Ne pas importer les dix items en bloc.

### 7.3 Proportionnalité et dépendances — 12 exercices Word

| Word | Objet de l'exercice | Correspondance GitHub existante | Décision |
|---|---|---|---|
| PROP-01 | Doubler toutes les quantités d'une recette | PF-01, PF-03, PFEX-01/18 | Même compétence de linéarité multiplicative. |
| PROP-02 | Retour à l'unité pour calculer un prix | PF-03, PFEX-03 | Même compétence. |
| PROP-03 | Prix total proportionnel au nombre de places | PF-01, PFEX-01/04 | Même reconnaissance d'une situation proportionnelle. |
| PROP-04 | Frais fixes et coût non proportionnel | PF-06, PFEX-05/15 | Même contre-exemple. |
| PROP-05 | Compléter un tableau de prix au kilogramme | PF-02, PFEX-02/18 | Même compétence. |
| PROP-06 | Utiliser la linéarité additive | PF-03, PFEX-03 | Même compétence ; contexte différent. |
| PROP-07 | Calculer 10 %, 25 % et 50 % d'une quantité | PF-04, PFEX-06 à PFEX-09 | Même compétence. |
| PROP-08 | Convertir 54 voix sur 200 en pourcentage | PF-04, PFEX-08/09/16 | Même compétence ; variation numérique. |
| PROP-09 | Écrire une formule de prix en fonction du nombre de trajets | PF-07, PFEX-12/14 | Même compétence de dépendance et de formule. |
| PROP-10 | Produire un tableau de valeurs d'une formule proportionnelle | PF-02/PF-05/PF-07, PFEX-18/19 | Même compétence ; variation de valeurs. |
| PROP-11 | Vérifier qu'un ensemble de points est aligné avec l'origine | PF-05, PFEX-10 | Même compétence graphique. |
| PROP-12 | Repérer qu'un point aberrant empêche une proportionnalité exacte | PF-06/PF-07, PFEX-11/15 | Même compétence de lecture critique d'un nuage de points. |

**Bilan proportionnalité :** les douze exercices Word recouvrent PF-01 à PF-07 et les vingt exercices PFEX déjà présents. Aucun item ne justifie une nouvelle leçon. Des variantes peuvent être retenues plus tard pour varier les contextes, après contrôle de la banque native.

### 7.4 Mini-évaluations Word — trois évaluations sur 10

| Évaluation | Compétences évaluées | Correspondance GitHub | Décision |
|---|---|---|---|
| Statistiques | Effectifs/fréquences, pourcentage, moyenne, choix et lecture critique d'un graphique | ST-01 à ST-05 ; banque STPB ; évaluation de synthèse sur 20 points dans le document GitHub | Même couverture générale. Conserver l'évaluation Word comme source, sans créer une seconde évaluation avant comparaison des questions et barèmes. |
| Probabilités | Issue/événement, équiprobabilité, calcul, fréquence observée et interprétation | PB-01 à PB-04 ; banque STPB ; évaluation de synthèse sur 20 points | Même couverture générale. Pas de nouvelle évaluation à importer en l'état. |
| Proportionnalité | Reconnaissance, retour à l'unité, pourcentage, formule et représentation graphique | PF-01 à PF-07 ; banque PFEX ; évaluation de synthèse sur 20 points | Même couverture générale. Conserver comme source de variantes, pas comme évaluation supplémentaire immédiate. |

**Conclusion de rapprochement :** 32 exercices et 3 mini-évaluations ont été classés par compétence et rattachés aux banques GitHub existantes. Aucun ne justifie de créer une nouvelle leçon. Les exercices Word ne sont pas déclarés comme 32 doublons textuels exacts : ce sont principalement des variantes de données et de contexte sur des compétences déjà couvertes. Trois candidats de statistiques (fréquence complémentaire, détection d'un total erroné, catégorie résiduelle) et quelques variantes de remédiation en probabilités peuvent être conservés en réserve, sous réserve d'une comparaison finale au niveau des énoncés et des questions natives. Aucun ajout n'est effectué dans les lots M182 à cette étape.



## 8. Comparaison item par item — document Word repérage / espace / symétrie / volumes

Source lue intégralement : `FlamQuiz_Maths_5e_Lot_complementaire_Reperage_Espace_Symetrie.docx` (14 pages). Comparaison avec RSP-01/RSP-02 et la banque d'entraînement de `REPERAGE-SYMETRIE-CENTRALE-ANGLES-AUTOMATISMES.md`, ES-01 à ES-03 et leurs questions de `LECONS-ESPACE-SOLIDES-PERSPECTIVES-VUES-PATRONS.md`, ainsi que GM-02 à GM-08 et la banque PS-GM de `GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md`.

### 8.1 Repérage — 8 exercices Word

| Word | Objet | Correspondance GitHub existante | Décision |
|---|---|---|---|
| REP-01 | Nommer les axes et l'origine | RSP-01, cours et questions de vocabulaire | Même notion ; pas d'ajout nécessaire. |
| REP-02 | Lire les coordonnées d'un point décrit par ses déplacements | RSP-01, exercices 1 et questions corrigées | Même compétence. |
| REP-03 | Respecter l'ordre abscisse/ordonnée | RSP-01, exercice 8 et questions sur l'ordre des coordonnées | Même compétence ; contexte différent. |
| REP-04 | Convertir un nombre de carreaux en abscisse selon l'échelle | RSP-01, exercice 3 « Échelle différente » | Même compétence ; données différentes. |
| REP-05 | Décrire le placement d'un point | RSP-01, exercice 2 « Placer un point » | Même compétence. |
| REP-06 | Distinguer deux couples de coordonnées permutés | RSP-01, exercice 8 « Comparer deux constructions » | Même compétence. |
| REP-07 | Interpréter des coordonnées sur un plan avec échelle métrique | RSP-01, transfert et exercices contextualisés | Même compétence ; variante de contexte. |
| REP-08 | Corriger une inversion d'abscisse et d'ordonnée | RSP-01, erreurs fréquentes et questions corrigées | Même erreur ciblée ; pas de nouvelle notion. |

**Bilan repérage :** les 8 exercices sont couverts par RSP-01. Aucun exercice ne justifie une nouvelle leçon ; les variantes de contexte peuvent rester en réserve si une diversification est souhaitée.

### 8.2 Espace et solides — 8 exercices Word

| Word | Objet | Correspondance GitHub existante | Décision |
|---|---|---|---|
| ESP-01 | Reconnaître un cylindre à ses deux bases circulaires | ES-01 et ES-03, vocabulaire du cylindre et perspective/patron | Même reconnaissance du solide. |
| ESP-02 | Connaître faces, arêtes et sommets du cube | ES-01, description du cube | Même compétence ; vérifier que la banque native comporte le dénombrement explicite. |
| ESP-03 | Identifier les faces latérales rectangulaires d'un prisme droit | ES-01/ES-03 | Même propriété. |
| ESP-04 | Connaître le nombre de carrés d'un patron de cube | ES-03, patrons du cube | Même compétence ; le document GitHub ajoute la validité de la disposition au pliage. |
| ESP-05 | Déterminer les six rectangles du patron d'un pavé 5×3×2 | ES-03, patron du pavé droit | Même compétence ; données différentes. |
| ESP-06 | Comprendre qu'une vue de dessus ne donne pas toujours les hauteurs | ES-02, limite explicite des vues et ambiguïtés | Même compétence. |
| ESP-07 | Additionner les hauteurs de quatre colonnes de cubes | ES-02, dénombrement organisé d'empilements | Même compétence ; valeurs différentes. |
| ESP-08 | Détecter un patron incomplet de cinq rectangles | ES-03, vérifier le nombre et la disposition des faces | Même contrôle de validité. |

**Bilan espace :** les 8 exercices recouvrent ES-01 à ES-03. Les figures réelles restent nécessaires pour enseigner et contrôler les perspectives, vues et patrons ; le doublon de contenu ne supprime pas ce besoin visuel.

### 8.3 Symétrie centrale — 8 exercices Word

| Word | Objet | Correspondance GitHub existante | Décision |
|---|---|---|---|
| SYM-01 | Associer la symétrie centrale à une rotation de 180° | RSP-02, définition du demi-tour | Même définition. |
| SYM-02 | Identifier le centre comme milieu de [AA'] | RSP-02, définition et propriétés | Même propriété. |
| SYM-03 | Utiliser OA = OA' | RSP-02, construction d'une image de point | Même propriété. |
| SYM-04 | Calculer AA' à partir de OA | RSP-02, exercices et transfert de construction | Même raisonnement. |
| SYM-05 | Vérifier l'alignement A, O, A' | RSP-02, définition et questions corrigées | Même propriété. |
| SYM-06 | Utiliser la conservation des longueurs | RSP-02, propriétés et exercice 5 de la banque | Même compétence. |
| SYM-07 | Conserver les longueurs des côtés d'un triangle image | RSP-02, conservation des longueurs et figures | Même compétence ; variation de données. |
| SYM-08 | Distinguer symétrie axiale et centrale | RSP-02 et RSP-03, transformations | Même distinction. |

**Bilan symétrie :** les 8 exercices sont couverts par RSP-02 et les automatismes associés. Pas de nouvel ID ni d'ajout en bloc.

### 8.4 Volumes, capacités et cylindre — 10 exercices Word

| Word | Objet | Correspondance GitHub existante | Décision |
|---|---|---|---|
| GM-SOL-01 | Volume d'un cube d'arête 4 cm | GM-03, questions sur le volume du cube (dont l'item historique 4×4×4) | Compétence déjà présente ; exemple numérique également repris dans la source GitHub. |
| GM-SOL-02 | Volume intérieur d'un pavé droit | GM-03 et problèmes PS-GM-01/02 | Même calcul ; contexte d'aquarium différent. |
| GM-SOL-03 | Volume d'un prisme droit à partir de l'aire de base | GM-04 et problèmes PS-GM-03 | Même formule et même compétence. |
| GM-SOL-04 | Aire exacte et approchée d'un disque | GM-06 | Même compétence ; contrôler l'arrondi demandé. |
| GM-SOL-05 | Volume exact et approché d'un cylindre | GM-07 et PS-GM-04/08 | Même formule ; données différentes. |
| GM-SOL-06 | Passer du diamètre au rayon | GM-06/GM-07, questions sur rayon et diamètre | Même compétence. |
| GM-SOL-07 | Convertir dm³ en litres et cm³ | GM-05, conversions volume/capacité | Même compétence. |
| GM-SOL-08 | Convertir mL en cm³ et litres | GM-05, équivalences 1 mL = 1 cm³ et 1 L = 1 dm³ | Même compétence. |
| GM-SOL-09 | Corriger l'oubli du carré dans la formule du cylindre | GM-07, erreurs fréquentes et contrôle de formule | Même erreur ciblée. |
| GM-SOL-10 | Déduire une capacité en litres à partir des dimensions intérieures | GM-05/GM-07/GM-08 et problèmes PS-GM-04/07/08 | Même chaîne volume-conversion-capacité ; contexte différent. |

**Bilan volumes :** les 10 exercices sont couverts par GM-03 à GM-08 et les problèmes PS-GM. Aucun nouvel enseignement ne doit être créé à partir de ce lot. Les valeurs numériques peuvent servir de variantes seulement si elles apportent un niveau de difficulté ou un contexte non déjà représenté.

### 8.5 Mini-évaluations Word — quatre évaluations sur 10

| Évaluation | Correspondance GitHub existante | Décision |
|---|---|---|
| Repérage | RSP-01 et évaluation RSP de synthèse sur 20 points | Même périmètre ; conserver comme source de variantes, ne pas créer une seconde évaluation avant comparaison des items. |
| Espace | ES-01 à ES-03, questions et transferts | Même périmètre ; une évaluation structurée complète reste à vérifier dans la source ES. |
| Symétrie centrale | RSP-02 et évaluation RSP de synthèse | Même périmètre ; pas de nouvel ID. |
| Volumes/capacités | GM-03 à GM-07 et évaluation GM de synthèse sur 20 points | Même périmètre ; ne pas importer en doublon. |

**Conclusion de rapprochement :** les 34 exercices Word sont rattachés à des leçons et banques GitHub déjà existantes. Aucun nouvel ID de leçon n'est justifié et aucun exercice n'est ajouté dans M182 à cette étape. Il s'agit de recouvrements de compétences et de méthodes ; les énoncés ne sont pas tous textuellement identiques. Les documents Word restent conservés comme sources de variantes. Les supports visuels manquants (repères, perspectives, vues, patrons, configurations de symétrie) constituent un chantier distinct de la déduplication des énoncés.

