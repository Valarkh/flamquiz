# Audit interne initial — lots M182 de mathématiques 6e et 5e

- Date : 31 décembre 2026.
- Périmètre : MATHS-6E-LOT02, MATHS-5E-RELATIFS-LOT01 et MATHS-5E-RELATIFS-LOT02.
- Nature : audit interne initial de structure, traçabilité, cohérence des réponses et calculs des questions M182.
- Statut : **audit interne initial réussi sur le périmètre décrit ci-dessous** ; ce document ne constitue pas une validation professionnelle exhaustive, ni une autorisation de publication publique.

## 1. Corpus audité

| Lot | Leçons | Ressources correctives | Questions de leçon | Questions de révision | Total |
|---|---:|---:|---:|---:|---:|
| Mathématiques 6e — lot 02 | 4 | 4 | 24 | 4 | 28 |
| Mathématiques 5e — relatifs lot 01 | 4 | 4 | 20 | 4 | 24 |
| Mathématiques 5e — relatifs lot 02 | 7 | 7 | 35 | 7 | 42 |
| **Total** | **15** | **15** | **79** | **15** | **94** |

## 2. Contrôles effectués

- Parsing JSON et vérification de la structure générale des trois lots.
- Vérification des nombres de leçons, ressources et questions annoncés.
- Unicité des identifiants de questions dans chaque lot.
- Exactement une réponse correcte par question ; chaque identifiant de bonne réponse existe dans les choix.
- Absence d'identifiants de choix dupliqués.
- Résolution des sourceIds de toutes les questions vers les sources déclarées dans le lot.
- Résolution de chaque lien de remédiation vers une ressource existante et vers une question corrective existante dans cette ressource.
- Vérification manuelle des 79 questions candidates et de leurs corrections : calculs de relatifs, comparaison/rangement, opposés, distance à zéro, priorités opératoires, grands nombres, décimaux, fractions et calcul décimal.
- Contrôle ciblé de la frontière de programme 5e/4e : aucune multiplication ou division de deux nombres relatifs n'est introduite dans les lots relatifs 5e. NC20-Q04 utilise des facteurs positifs pour vérifier les priorités opératoires.
- Vérification que les lots restent en brouillon, sans soumission ni publication, avec droits non confirmés et bindings de remédiation en attente.

## 3. Anomalie détectée et corrigée

L'audit a détecté 22 champs `provenance` contenant littéralement « undefined » dans les lots relatifs : 8 objets dans le lot 01 et 14 dans le lot 02. Les sourceIds étaient présents, mais le libellé généré était défectueux.

Correction appliquée : reconstruction des 22 libellés à partir des identifiants de sources réellement attachés à chaque leçon ou ressource, en utilisant les titres exacts déclarés dans le lot. Aucun historique ni source n'a été inventé. Les tests des deux lots ont été renforcés pour refuser les libellés contenant « undefined » et exiger le préfixe « Sources de provenance : ».

Le lot 6e ne présentait pas cette anomalie.

## 4. Résultats et limites

L'audit initial ne relève plus de défaut structurel dans les trois lots sur les contrôles listés. Les réponses et explications des questions candidates ont été vérifiées dans le périmètre de cet audit.

Ce résultat ne permet pas de déclarer les leçons pédagogiquement parfaites ou validées par un enseignant. Restent à effectuer :
1. revue approfondie de la progression, des prérequis, de la clarté des cours et de la charge cognitive ;
2. contrôle de couverture intégrale du programme officiel et des attendus par niveau ;
3. vérification de tous les exemples, exercices, problèmes, évaluations et barèmes dans les documents sources complets ;
4. revue professionnelle par un enseignant compétent, lot par lot ;
5. confirmation des droits par le propriétaire ;
6. création et validation des bindings de remédiation requis avant toute soumission M174 ;
7. autorisation explicite et contrôles finaux avant publication publique.

## 5. Statut à conserver

- **6e — lot 02 :** audit interne initial de structure/questions réussi ; revue professionnelle à organiser ; droits et bindings en attente.
- **5e — relatifs lot 01 :** audit interne initial de structure/questions réussi ; revue professionnelle à organiser ; droits et bindings en attente.
- **5e — relatifs lot 02 :** audit interne initial de structure/questions réussi ; revue professionnelle à organiser ; droits et bindings en attente.

Les trois lots sont utilisables comme base de travail et peuvent être transmis dès maintenant à des professionnels pour revue. Ils ne doivent pas être présentés comme « validés par un enseignant », « autorisés » ou « publiés au public ».


## 6. Mise à jour après consolidation des sources — 1er janvier 2027

Le tableau de la section 1 décrit l'audit initial du 31 décembre 2026 et conserve donc les volumes de cette date. Depuis cet audit, le lot `MATHS-5E-RELATIFS-LOT02.json` a été enrichi à partir de la source Markdown NC-18 à NC-21 : 12 exercices, 12 automatismes et 12 QCM de révision ont été adaptés au format single-choice M182 v1 et ajoutés aux structures de leçons. Le nombre de questions principales du lot 02 est passé de 35 à 71.

État actualisé des deux lots relatifs 5e :
- lot 01 : 4 leçons, 20 questions principales, 4 ressources correctives ;
- lot 02 : 7 leçons, 71 questions principales, 7 ressources correctives ;
- total : 11 leçons, 91 questions principales, 11 ressources correctives et 11 questions correctives ;
- 102 identifiants de question uniques et 373 identifiants de choix uniques ;
- 67 références d'exercices et 24 références de révision ;
- aucune évaluation structurée dans `structure.evaluation` ;
- 91 liens `revisionLink` présents et 0 binding M180 publié.

Les 36 nouveaux items proviennent des parties B/C/D de `NOMBRES-RELATIFS-SOUSTRACTION-ENCHAINEMENTS-PROBLEMES.md`. L'évaluation de synthèse sur 20 points (partie E) demeure dans la source Markdown : ses réponses rédigées et son barème à points partiels ne sont pas représentables par le contrat M182 v1, qui n'accepte que des questions à choix unique.

Un premier contrôle arithmétique et structurel des 91 questions principales et des 11 questions correctives n'a pas relevé de réponse attendue erronée, de choix correct orphelin ni de doublon exact. Les adaptations restent des brouillons ; revue indépendante, validation enseignant, confirmation des droits et bindings M180 sont toujours requis. Le rapport détaillé est `docs/pedagogie/mathematiques-5e/AUDIT-QUESTION-PAR-QUESTION-RELATIFS-5E.md`.
