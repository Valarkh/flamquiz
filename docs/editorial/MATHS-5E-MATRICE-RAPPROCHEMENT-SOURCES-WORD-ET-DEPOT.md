# Matrice de rapprochement — lots Word 5e et corpus GitHub

- Date : 1er janvier 2027
- Branche de travail : `docs/maths-5e-consolidation-20270101`
- Objet : éviter de créer de nouvelles leçons alors que les mêmes contenus existent déjà sous d'autres identifiants éditoriaux ; retrouver les exercices et évaluations éventuellement réutilisables.
- Statut : rapprochement thématique réalisé ; comparaison exhaustive item par item encore nécessaire pour les deux premiers lots Word.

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
