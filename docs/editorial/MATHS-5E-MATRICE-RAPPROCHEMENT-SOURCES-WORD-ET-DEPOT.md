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

