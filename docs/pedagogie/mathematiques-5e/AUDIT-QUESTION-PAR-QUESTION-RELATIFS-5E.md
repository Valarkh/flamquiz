# Audit de fond — nombres relatifs 5e

- Date : 1er janvier 2027
- Lots : `MATHS-5E-RELATIFS-LOT01.json` et `MATHS-5E-RELATIFS-LOT02.json`
- Révision examinée : `1cf68942907d015ae46ef6ee1c4443cbc183a32f`
- Statut : **premier audit interne question par question et consolidation des sources ; non validé par un relecteur indépendant ni par un enseignant ; non publiable**.

## 1. Périmètre et correspondance des sources

Les deux lots contiennent désormais 11 leçons canoniques de travail, 91 questions principales et 11 ressources correctives avec une question chacune.

| Source conservée | Contenu retrouvé | Rattachement / action |
|---|---|---|
| `MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md` | Leçons M5-NC-11, M5-NC-16 et M5-NC-17, 15 questions corrigées et transferts | Les 15 questions sont présentes dans le lot 01 ; les leçons ont été rapprochées des identifiants canoniques |
| `NOMBRES-RELATIFS-SOUSTRACTION-ENCHAINEMENTS-PROBLEMES.md` | Leçons NC-18 à NC-21, 20 questions, 12 exercices, 12 automatismes, 12 QCM de révision et une évaluation de synthèse sur 20 points | Les 20 questions des leçons étaient déjà dans le lot 02 ; les 36 items des parties B/C/D ont été intégrés au lot au format QCM M182 v1 |
| Sources éditoriales de comparaison, opposé et valeur absolue | Trois leçons supplémentaires, 15 questions | Conservées dans le lot 02 ; ne pas recréer de leçons distinctes |

Le lot 01 contient également la leçon de placement sur droite graduée et ses cinq questions. Elle reste une leçon distincte de la compréhension générale des nombres relatifs.

## 2. Contrôle mathématique de premier passage

Les 55 questions principales initiales des deux lots ont été parcourues avec leurs choix, réponses attendues et explications. Les 36 items adaptés du document NC-18 à NC-21 ont été recalculés. **Aucune réponse attendue erronée n'a été identifiée dans cette passe.**

Contrôles numériques représentatifs :
- additions de relatifs de même signe : (−3,5+(−2,4)=−5,9) ;
- additions de signes différents : (−9,1+4,6=−4,5), (7,35+(−7,35)=0) ;
- comparaison : (−3,08>−3,80) ;
- soustraction : (−7−(−2)=−5), (4,7−(−2,6)=7,3) ;
- parenthèses : (−5−(+7)−(−4)=−8) ;
- priorités : (−3+4\times2−(−5)=10) ;
- variations : (−6,5+8=+1,5), (−32+50−27=−9) ;
- écart : (4,6−(−3,8)=8,4).

La relecture est interne et ne constitue pas une validation indépendante. Les distracteurs, les prérequis, la progression et les contextes doivent encore faire l'objet d'une revue pédagogique.

## 3. Intégration des contenus de la source NC-18 à NC-21

Les contenus source ont été conservés dans le fichier Markdown. Les 36 items des parties B, C et D ont été adaptés en questions à choix unique, seul type de réponse pris en charge par le contrat M182 v1 :

- **12 exercices** de la partie B ajoutés aux tableaux `structure.exercises` ;
- **12 automatismes** de la partie C ajoutés aux tableaux `structure.revisions` ;
- **12 QCM de révision** de la partie D ajoutés aux tableaux `structure.revisions`.

L'automatisme source n°3 répétait exactement NC-18-Q03 ((−7−(−2))). Pour éviter un doublon exact dans le lot importable, son adaptation QCM porte sur (−9−(−4)), qui vérifie la même règle et donne également (−5). L'énoncé source initial reste conservé dans le Markdown.

L'évaluation de synthèse sur **20 points** (partie E) reste dans le document Markdown. Elle comporte des réponses rédigées, plusieurs sous-questions et un barème à points partiels. Le contrat M182 v1 n'accepte que des questions `single-choice` ; transformer cette évaluation en QCM sans arbitrage ferait perdre sa modalité et son barème. Elle n'a donc pas été artificiellement importée dans `structure.evaluation`.

## 4. Contrôle structurel après intégration

| Contrôle | Résultat |
|---|---:|
| Leçons | 11 |
| Questions principales | 91 |
| Ressources correctives | 11 |
| Questions correctives | 11 |
| Questions au total | 102 |
| Identifiants de question uniques | 102 |
| Identifiants de choix uniques | 373 |
| Références dans `structure.exercises` | 67 |
| Références dans `structure.revisions` | 24 |
| Références dans `structure.evaluation` | 0 |
| Leçons avec méthode et exemple | 11/11 |
| Questions principales avec `revisionLink` | 91/91 |
| Bindings M180 publiés | 0/91 |

Les contrôles ont vérifié que chaque question possède un énoncé, une explication, exactement une réponse correcte reliée à un choix existant, des identifiants de question/choix uniques et des sources déclarées. Aucun doublon exact prompt + choix + réponse + explication n'a été détecté dans les deux lots et leurs ressources correctives.

Les 12 exercices convertis et les 24 questions de révision sont des adaptations éditoriales au format M182 ; les formulations ouvertes d'origine restent dans le fichier source. Les 11 questions correctives des ressources sont des rappels ciblés, et non des évaluations de synthèse.

## 5. Dépendances M180 et statut

Les 91 questions principales ont un `revisionLink` éditorial vers une ressource corrective interne. Aucun des deux lots ne déclare de `resourceBindings`. Il manque donc **91 bindings M180** pour ces deux lots. Les bindings ne peuvent être créés qu'avec les vrais `quizId` et `quizVersion` retournés par M174, après confirmation des droits et autorisation de publication.

Les 11 leçons et les 11 ressources restent au statut `draft`. Aucun contenu n'a été soumis ou publié. L'évaluation de synthèse sur 20 points reste une source Markdown à rattacher au futur dispositif d'évaluation compatible.

## 6. Suite obligatoire

1. Relecture indépendante des 91 questions principales et des 11 questions correctives.
2. Revue des 36 adaptations QCM pour confirmer que les distracteurs ciblent les erreurs pertinentes.
3. Vérification des prérequis et de la progression entre les 11 leçons.
4. Décision produit/technique sur la prise en charge des réponses rédigées et des barèmes partiels afin d'intégrer correctement l'évaluation sur 20 points.
5. Contrôle exhaustif de conformité au programme officiel 5e 2026 et des limites du programme.
6. Confirmation des droits, revue professionnelle et validation enseignant avant publication.
7. Création des bindings M180 uniquement après publication autorisée des ressources M174.

**Conclusion :** les sources existantes ont été rapprochées et une part importante des exercices/révisions jusque-là conservés uniquement en Markdown est maintenant structurée dans le lot M182. Le corpus reste un brouillon interne, non validé et non publiable.
