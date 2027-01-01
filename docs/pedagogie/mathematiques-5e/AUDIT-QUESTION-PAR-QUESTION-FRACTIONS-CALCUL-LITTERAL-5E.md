# Audit de fond — lot M182 fractions et calcul littéral 5e

- Date : 1er janvier 2027
- Lot : `docs/editorial/batches/MATHS-5E-FRACTIONS-LITTERAL-LOT01.json`
- Révision de départ : `3f58d999dee09ff759c00b03e4e222ff0a446a9b`
- Révision contenant les corrections de ce premier passage : `25a6c9cbca02dd46a561e4e96d9a2bd29b42e3ce`
- Statut : **premier audit interne question par question ; non validé par un relecteur indépendant ni par un enseignant ; non publiable**.

## 1. Périmètre effectivement examiné

Le lot contient 16 leçons canoniques de travail et 134 questions :
- F-01 à F-11 : fractions, 66 questions ;
- NC-01 à NC-05 : puissances et calcul littéral, 68 questions.

Les 134 questions ont été parcourues avec leurs choix, réponses attendues et explications. Le contrôle structurel préalable reste favorable : identifiants de question et de choix présents, une seule bonne réponse déclarée et reliée à un choix existant, liens de révision éditoriaux présents. Ce contrôle n'est pas une preuve de qualité pédagogique.

## 2. Corrections intégrées dans le JSON

### 2.1 Réintégration de contenus au bon niveau

Sept explications de QCM contenaient des blocs de cours, des méthodes ou des exercices complets. Ces éléments ont été déplacés dans les structures de leçon, et les explications des QCM ont été recentrées sur la justification de la réponse :

| Question | Défaut constaté | Correction |
|---|---|---|
| F04-Q02 | Le calcul mental des fractions usuelles était inclus dans l'explication | Ajout au cours et à la méthode de F-04 |
| F07-Q02 | Le cours sur 1 %, 10 % et 50 % était inclus dans l'explication | Ajout au cours et à la méthode de F-07 ; explication précisée avec le symbole % |
| F07-Q07 | Une série d'exercices et un transfert corrigé étaient inclus dans l'explication | Déplacement vers les exemples de F-07 |
| F08-Q02 | Le cours sur la décomposition et le complément à l'unité était inclus dans l'explication | Ajout au cours et à la méthode de F-08 ; calcul de 9/8 explicité |
| F08-Q07 | Un transfert corrigé était inclus dans l'explication | Déplacement vers les exemples de F-08 |
| NC01-Q02 | Le tableau des carrés usuels et les priorités opératoires étaient inclus dans l'explication | Ajout au cours, à la méthode et aux exemples de NC-01 |
| NC02-Q02 | Le cours sur la construction des formules et l'évaluation littérale était inclus dans l'explication | Ajout au cours et à la méthode de NC-02 |

Après ce déplacement, les 16 leçons possèdent au moins un bloc de méthode et au moins un exemple structuré. Cela corrige une lacune de structure du lot ; cela ne certifie pas que chaque leçon est suffisamment développée pour l'élève.

### 2.2 Doublons et distracteurs

- `F10-REV-09` répétait exactement le calcul de `F10-AUTO-03` : il porte désormais sur (7/10 - 1/4 = 9/20), avec quatre choix et une correction recalculée.
- `ALG-PR-EX01` répétait presque intégralement `ALGPREUVE-Q01` : il demande maintenant de déterminer les trois entiers consécutifs lorsque (n=8).
- `ALG-PR-EX02` répétait exactement `ALGPREUVE-Q02` : il demande maintenant de calculer la somme des trois entiers consécutifs pour (n=4).
- Le distracteur `5/0` de `F10-Q01` était une fraction non définie, peu pertinente pour la compétence visée ; il a été remplacé par `5/18`, qui représente l'erreur classique consistant à additionner les dénominateurs.

Le nombre de questions reste de 134 ; les identifiants des questions et des choix ont été conservés.

## 3. Contrôle mathématique de premier passage

Les opérations, équivalences, comparaisons, encadrements, calculs de fractions d'une quantité, pourcentages, puissances, substitutions, réductions, distributivités, équations simples et raisonnements de preuve ont été relus avec les réponses et les explications. **Aucune réponse attendue erronée n'a été identifiée dans ce premier passage.** Les corrections ci-dessus concernent principalement l'organisation éditoriale, la redondance et la qualité d'un distracteur, et non le remplacement d'une réponse correcte.

Points vérifiés explicitement :
- (9/4=2+1/4), (11/4=2+3/4), (7/5=1+2/5) ;
- (2/3>3/5) et (5/6>7/9) ;
- (3/4-1/6=7/12), (7/8-1/3=13/24), (7/10-1/4=9/20) ;
- (3/4+2/3=17/12), (5/6-1/4=7/12) ;
- (0,125=12,5\%), (0,45=45\%), (10\%\) de (3,5\,kg=0,35\,kg) ;
- (12^2=144), (4^3=64), (2\times4^2=32), ((3+2)^2=25) ;
- (2,5x+1,2x=3,7x), (2(x+5)=2x+10), (5a-10=5(a-2)) ;
- les solutions des équations proposées et les vérifications par substitution ;
- (n+(n+1)+(n+2)=3(n+1)), pour tout entier (n).

Cette revue est un contrôle interne par l'auteur du lot. Elle ne remplace pas une seconde lecture indépendante, une revue des distracteurs et des prérequis, ni une validation professionnelle.

## 4. État de structure après correction

| Contrôle | État constaté |
|---|---:|
| Leçons | 16 |
| Questions de leçon, exercices, automatismes et révisions | 134 |
| Ressources correctives internes | 16 |
| Leçons avec bloc méthode | 16/16 |
| Leçons avec exemple structuré | 16/16 |
| Explications contenant encore les sept blocs de cours/exercices identifiés | 0/7 |
| Évaluations structurées dans `structure.evaluation` | 0/16 |
| Liens éditoriaux `revisionLink` présents | 134/134 |
| Bindings M180 publiés `resourceBindings` | 0/134 |

**Attention au dernier point :** les 134 propriétés `revisionLink` relient les questions à des ressources correctives éditoriales internes. Elles ne constituent pas les bindings M180 publiés. Les bindings doivent être construits avec les vrais `quizId` et `quizVersion` retournés par M174 pour chaque ressource publiée. Aucun identifiant de publication n'est inventé ici.

## 5. Travaux encore nécessaires

1. Relecture indépendante de toutes les réponses, explications et distracteurs.
2. Contrôle de la progression et des prérequis entre F-01 et F-11, puis NC-01 à NC-05.
3. Vérification détaillée de la couverture du programme officiel 5e 2026, notamment des limites de calcul littéral et d'équations.
4. Construction ou rattachement d'évaluations structurées par leçon ou chapitre ; aucune évaluation n'est encore déclarée dans le champ dédié.
5. Contrôle des 16 ressources correctives et création des bindings M180 après publication M174 autorisée.
6. Confirmation des droits sur les contenus et revue professionnelle avant toute publication.
7. Compilation/import automatisé du lot enrichi et vérification de non-régression du contrat M182.

## 6. Décision de statut

Le lot a été nettoyé sur des défauts éditoriaux identifiés et ses réponses ont fait l'objet d'un premier contrôle interne. Il reste au statut **draft**. Il n'est ni validé par un enseignant, ni prêt à publier, ni intégré en production. La suite doit porter sur les évaluations, les bindings M180 et la revue indépendante, sans recommencer la rédaction des 16 leçons.


## 7. Contrôle complémentaire des ressources correctives

Les 16 ressources correctives ont également été parcourues. Chacune contient une question corrective ciblée, soit 16 questions supplémentaires, distinctes dans leurs identifiants des 134 questions principales. Deux défauts mineurs ont été corrigés :
- `F10-REM-Q01` conservait le distracteur non défini `5/0` et une explication trop générique ; le distracteur est remplacé par `5/18` et la correction explicite pourquoi le dénominateur est conservé.
- `NC02-REM-Q01` indiquait seulement la lettre de la bonne réponse ; l'explication précise désormais que « le triple de x » est (3x), puis qu'on ajoute 5.

Contrôle structurel de l'ensemble du lot après ces corrections :
- 16 leçons et 16 ressources correctives ;
- 134 questions principales + 16 questions correctives = 150 questions ;
- 150 identifiants de question uniques et 530 identifiants de choix uniques ;
- aucune question avec réponse correcte absente des choix, aucun énoncé ou corrigé vide ;
- toutes les leçons restent au statut `draft`.

Les questions correctives reprennent volontairement une question d'entrée de leur leçon associée pour permettre un rappel ciblé après erreur. Cette répétition entre question principale et ressource corrective n'est pas comptée comme un doublon accidentel ; elle doit néanmoins être confirmée en revue pédagogique. Les deux répétitions internes au lot principal ont, elles, été différenciées.
