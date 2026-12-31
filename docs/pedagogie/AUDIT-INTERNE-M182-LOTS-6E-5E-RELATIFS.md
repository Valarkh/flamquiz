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
