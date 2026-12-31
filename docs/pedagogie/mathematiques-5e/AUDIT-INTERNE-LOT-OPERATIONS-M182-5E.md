# Audit interne du lot M182 — opérations et calculs 5e

Date : 1er janvier 2027  
Branche de travail : `docs/methode-production-pedagogique`  
Lot : `docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json`  
Test associé : `backend/test/m182-real-corpus-5e-operations.test.js`

## 1. Périmètre

Premier audit interne du lot éditorial structuré, après consolidation anti-doublon des sources OPS et du calcul littéral.

- 10 leçons autonomes : OPS-01 à OPS-05, OPS-07 à OPS-11.
- 10 ressources de remédiation associées.
- 35 questions de leçon et 10 questions correctives, soit 45 questions.
- 3 sources : programme officiel 2026, corpus OPS reconstitué et complément OPS-11.
- OPS-06 n'est pas importé comme une leçon autonome : son contenu distributivité est fusionné dans NC-03 avec NC33, NC34 et ALG-FACTORISER.

## 2. Contrôles effectués

### Structure et intégrité

- 10 identifiants de leçons et 10 identifiants de ressources distincts.
- 45 identifiants de questions distincts et 135 identifiants de choix distincts.
- Une seule réponse correcte par question ; chaque identifiant de réponse correcte correspond à un choix présent.
- Chaque question possède des sources déclarées et toutes les références pointent vers une source du lot.
- Chaque question de leçon référence une ressource corrective existante ; les identifiants de questions correctives référencés correspondent au contenu de la ressource.
- Les champs de provenance sont renseignés ; aucune valeur littérale `undefined` n'a été détectée.
- Les 10 leçons correspondent aux identifiants canoniques déjà présents dans le catalogue applicatif 5e.

### Relecture des questions et calculs

Les 35 questions de leçon et les 10 questions de remédiation ont été relues lors de ce premier passage. Les calculs vérifiés couvrent notamment :
- traduction de situations en expressions numériques ;
- priorités et enchaînements d'opérations ;
- divisions euclidiennes, quotient et reste ;
- multiples, diviseurs et critères de divisibilité ;
- divisions décimales ;
- estimations et contrôles par opérations inverses ;
- multiplications/divisions par 10, 100 et 1 000 et produits décimaux.

Aucune erreur de calcul ou réponse correcte contradictoire n'a été détectée dans ces 45 questions lors de ce premier passage. Ce constat ne remplace pas une expertise pédagogique indépendante ni une relecture intégrale des explications, méthodes et progressions par des enseignants.

## 3. Arbitrages documentaires

1. **OPS-06 / NC-03 / NC33 / NC34 / ALG-FACTORISER :** fusion effectuée dans NC-03 du fichier fractions-calcul littéral. OPS-06 et ALG-FACTORISER sont des renvois, sans ID autonome.
2. **OPS-05 / OPS-07 :** OPS-05 porte le vocabulaire des opérations ; OPS-07 regroupe multiples/diviseurs, division euclidienne, quotient/reste et factorisation simple d'entiers.
3. **Pensée informatique :** NC42–NC45 sont rapprochés de PI-01/PI-02/PI-04/PI-05 et PI-REPETITION-FIXE. La vérification détaillée de couverture des exercices dans le corpus PI reste à faire.
4. **OPS-11 :** conservé comme leçon de calcul décimal et de valeur de position, sans dupliquer les cours de distributivité.

## 4. État de validation et blocages

- Contrôle interne structurel : favorable.
- Premier contrôle des questions et calculs : favorable.
- Audit pédagogique exhaustif des notions, méthodes, erreurs, exemples et alignement détaillé au programme : en attente.
- Revue professionnelle indépendante : en attente.
- Confirmation des droits : en attente.
- Bindings de remédiation : en attente de liaison technique ; 35 questions de leçon signalent un binding manquant dans le rapport de compilation attendu.
- Soumission et publication : non effectuées.

Le lot demeure au statut `draft`. La présence dans GitHub ou le catalogue technique ne vaut ni validation professionnelle ni autorisation de diffusion aux élèves.

## 5. Test automatisé

Le test `backend/test/m182-real-corpus-5e-operations.test.js` vérifie la compilation sans soumission/publication, les volumes, l'unicité des identifiants, les réponses, les sources, les liaisons de remédiation, les droits non confirmés et un ensemble de calculs représentatifs. Le résultat CI sera consigné après synchronisation dans la branche applicative.


## 6. Contrôle croisé du payload NC-03 — 1er janvier 2027

Le contrôle croisé du lot opérations avec le lot fractions/calcul littéral a révélé un défaut de structuration dans le payload JSON de NC-03 : le texte des exercices, du transfert et du critère de maîtrise était accidentellement inclus dans l'explication de la question NC03-Q06, et le corps du cours ne reprenait pas encore l'ensemble des éléments consolidés.

Correction effectuée dans `MATHS-5E-FRACTIONS-LITTERAL-LOT01.json` :
- cours, réduction avec coefficients décimaux, six exercices corrigés, transfert et critère de maîtrise replacés dans le corps du cours ;
- explication de NC03-Q06 limitée à la justification de la réponse ;
- test de non-régression renforcé pour vérifier les éléments attendus du cours et l'absence de texte parasite dans l'explication.

Ce correctif ne modifie ni le nombre de leçons ni le nombre de questions. Il est synchronisé entre la branche documentaire et la branche applicative. La CI applicative doit être relancée/confirmée sur le HEAD intégrant ce correctif avant de déclarer cette correction techniquement vérifiée.


## 7. Limite de complétude du payload — à traiter dans le lot suivant

Le fichier source OPS contient aussi une banque de 10 problèmes, 10 automatismes, 12 QCM et une évaluation de synthèse sur 20 points. Le lot JSON actuel contient 35 questions de leçon et 10 questions correctives, mais ne transpose pas encore intégralement ces banques et l'évaluation dans les structures éditoriales applicatives.

En conséquence :
- le lot M182 actuel est un premier lot structuré de leçons et de questions de contrôle, pas une migration exhaustive de tous les exercices/révisions/évaluations du document source ;
- les banques et l'évaluation restent consultables dans le document pédagogique, mais leur structuration complète dans les payloads M182 doit être réalisée avant de considérer le domaine comme intégralement migré ;
- le statut de complétude pédagogique du domaine opérations reste ouvert, même si les 45 questions déjà structurées ont passé le premier contrôle.

Cette limite est explicitement inscrite pour éviter de confondre présence du document source, intégration partielle au JSON, et disponibilité effective dans l'application.
