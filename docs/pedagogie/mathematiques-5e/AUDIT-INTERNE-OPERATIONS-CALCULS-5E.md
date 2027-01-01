# Audit interne initial — opérations et calculs — mathématiques 5e

- Date : 31 décembre 2026.
- Sources de travail : `OPERATIONS-CALCULS-DIVISIBILITE-DIVISIONS-DECIMALES.md` (OPS-01 à OPS-10) et `COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md` (OPS-11).
- Référentiel : BO n°10 du 5 mars 2026, arrêté MENE2602912A, applicable en 5e à la rentrée 2026-2027.
- Nature : audit interne initial de cohérence mathématique, structure de progression, doublons et frontières de programme.
- Statut : **premier contrôle arithmétique favorable ; consolidation anti-doublon effectuée le 31/12/2026 ; audit pédagogique exhaustif et canonicalisation finale encore requis**. Ce rapport ne vaut pas validation pédagogique exhaustive ni validation professionnelle.

## 1. Corpus examiné

Le bloc comprend 11 thèmes provisoires :
- OPS-01 à OPS-05 : choix d'opération, traduction d'énoncé, priorités, enchaînements, vocabulaire ;
- OPS-06 : distributivité simple numérique ;
- OPS-07 : multiples, diviseurs, division euclidienne et factorisation simple d'entiers ;
- OPS-08 : critères de divisibilité par 3 et 9 ;
- OPS-09 : division d'un décimal par un décimal ;
- OPS-10 : estimation et contrôle de vraisemblance ;
- OPS-11 : multiplication/division par 10, 100 et 1 000, produits décimaux simples.

Après fusion d'OPS-06 dans NC-03, les dix leçons OPS autonomes comportent 35 questions de leçon : OPS-01 à OPS-05 (15), OPS-07 (6), OPS-08 à OPS-10 (9) et OPS-11 (5). Le lot M182 importe ces 35 questions. Le corpus comprend également 10 problèmes corrigés, 10 automatismes, 12 QCM de révision, 8 exercices OPS-11 et une évaluation de synthèse en cinq exercices. NC-03, qui porte la distributivité/factorisation fusionnée, reste une leçon distincte du bloc calcul littéral et n'est pas comptée parmi les dix leçons OPS.

## 2. Contrôles effectués

- Lecture du cours, des méthodes, exemples, questions et corrections des 11 thèmes.
- Recalcul des opérations numériques visibles dans les exemples, questions, automatismes, problèmes et évaluations.
- Contrôle des conditions de la division euclidienne : égalité exacte et reste (0\le r<b).
- Contrôle des transformations de division par un décimal : multiplication du dividende et du diviseur par une même puissance de 10.
- Contrôle des critères de divisibilité par 3 et 9.
- Contrôle de la distinction entre estimation et résultat exact.
- Contrôle de la valeur de position dans les multiplications/divisions par 10, 100 et 1 000.
- Comparaison avec le référentiel canonique nombres/calculs 5e et identification des doublons et correspondances sémantiques.
- Vérification des limites de niveau : aucune multiplication ou division de deux nombres relatifs n'est introduite dans ce bloc.

## 3. Résultats mathématiques

Aucune erreur arithmétique certaine n'a été relevée dans les exemples et corrections contrôlés.

Points vérifiés notamment :
- (42\div(5+2)+3\times4=18) ;
- (43\div3=14\frac13) ;
- (53=7\times7+4), avec (4<7) ;
- (41=6\times6+5), avec (5<6) ;
- (4\,572) est divisible par 3 et par 9 car la somme de ses chiffres vaut 18 ;
- (7,56\div0,6=75,6\div6=12,6) ;
- (3,24\div0,12=324\div12=27) ;
- (39,8\times21,2=843,76), cohérent avec l'estimation (40\times20\approx800) ;
- (0,6\times7=4,2), (40\times0,03=1,2), (3,45\times10=34,5), (7,2\div100=0,072), (0,048\times1\,000=48).

La question OPS-04 qui donne (43/3=14\frac13) est mathématiquement correcte. Son maintien dans une séquence de calcul 5e devra toutefois être relu pour vérifier la cohérence avec les représentations fractionnaires attendues et la progression retenue.

## 4. Consolidations obligatoires avant M182

1. **Fusion distributivité OPS-06 / NC33 / NC34 / ALG-FACTORISER. — EFFECTUÉE.** NC-03 du fichier fractions-calcul-littéral réunit désormais réduction, distributivité numérique et littérale, factorisation simple, six exercices et un transfert. OPS-06 et ALG-FACTORISER sont devenus des renvois, sans ID ni import distinct.
2. **Vocabulaire OPS-05 et division euclidienne OPS-07. — EFFECTUÉ.** OPS-05 couvre maintenant les termes/somme, différence, facteurs/produit, dividende/diviseur/quotient. OPS-07 conserve multiples/diviseurs, quotient/reste euclidien et factorisation simple d'entiers.
3. **Algorithme de calcul numérique. — CORRESPONDANCE DE TRAVAIL ÉTABLIE.** NC42–NC45 sont rapprochés de PI-02, PI-04, PI-05 et PI-REPETITION-FIXE. La couverture des exercices doit encore être confirmée dans l'audit pédagogique croisé, sans créer de leçon OPS supplémentaire.
4. **Automatismes. — À FINALISER.** Relier OPS-11 aux automatismes de produits décimaux et de multiplication/division par 10, 100 et 1 000 ; éviter une seconde leçon autonome qui répéterait les mêmes automatismes.
5. **Identifiants. — À REVOIR APRÈS FUSION.** OPS-01 à OPS-11 sont des codes provisoires. L'ID proposé pour OPS-06 est annulé ; NC-03 est la leçon existante de fusion. Générer les IDs des autres leçons à partir des titres finaux approuvés.
6. **Couverture.** Vérifier les correspondances aux attendus officiels, les prérequis, les exercices de transfert et la couverture de chaque objectif. Le présent audit n'est pas une preuve de couverture exhaustive du programme.

## 5. Titres et identifiants canoniques du lot

Les identifiants ci-dessous sont calculés avec `makeLessonId` du runtime à partir du niveau `5e`, de la matière `Maths`, du chapitre `Nombres et calculs` et du titre canonique exact. Ils sont ceux portés par le lot M182 opérations.

| Référence de travail | Titre canonique | lessonId |
|---|---|---|
| OPS-01 | Choisir l'opération adaptée à un problème | `5e.maths.nombres-et-calculs.choisir-l-operation-adaptee-a-un-probleme` |
| OPS-02 | Traduire un problème en expression numérique | `5e.maths.nombres-et-calculs.traduire-un-probleme-en-expression-numerique` |
| OPS-03 | Respecter les priorités opératoires | `5e.maths.nombres-et-calculs.respecter-les-priorites-operatoires` |
| OPS-04 | Enchaîner plusieurs opérations | `5e.maths.nombres-et-calculs.enchainer-plusieurs-operations` |
| OPS-05 | Nommer les opérations et distinguer termes et facteurs | `5e.maths.nombres-et-calculs.nommer-les-operations-et-distinguer-termes-et-facteurs` |
| OPS-07 | Reconnaître multiples, diviseurs et division euclidienne | `5e.maths.nombres-et-calculs.reconnaitre-multiples-diviseurs-et-division-euclidienne` |
| OPS-08 | Utiliser les critères de divisibilité par 3 et 9 | `5e.maths.nombres-et-calculs.utiliser-les-criteres-de-divisibilite-par-3-et-9` |
| OPS-09 | Diviser un nombre décimal par un nombre décimal | `5e.maths.nombres-et-calculs.diviser-un-nombre-decimal-par-un-nombre-decimal` |
| OPS-10 | Estimer et contrôler la vraisemblance d'un résultat | `5e.maths.nombres-et-calculs.estimer-et-controler-la-vraisemblance-d-un-resultat` |
| OPS-11 | Multiplier et diviser par 10, 100 et 1 000 et calculer des produits décimaux simples | `5e.maths.nombres-et-calculs.multiplier-et-diviser-par-10-100-et-1-000-et-calculer-des-produits-decimaux-simples` |

OPS-06 n'a pas d'ID ni de contenu autonome : sa distributivité numérique est fusionnée dans NC-03 du fichier calcul littéral, dont l'identifiant sera calculé séparément à partir du titre exact « Réduire une expression simple et utiliser la distributivité ». Les anciens repères NC33, NC34 et ALG-FACTORISER renvoient à cette même leçon fusionnée.


### Contrôle ciblé des distracteurs M182 — correction complémentaire

La relecture question par question du lot `MATHS-5E-OPERATIONS-LOT01.json` a détecté une contradiction dans `M5-OPS-07-Q01` : le distracteur « Non, car 45÷5=9 » démontrait en réalité que 45 est divisible par 5, donc confirmait la bonne réponse. Le texte du distracteur a été remplacé par « Non, car un multiple de 5 doit se terminer par 0 », qui exprime une confusion fréquente entre les multiples de 5 et ceux de 10. La bonne réponse et l'explication correcte `45=5×9` sont inchangées. Cette correction illustre pourquoi le contrôle structurel automatisé ne suffit pas à valider les distracteurs.

## 6. Statut et suite

- Rédaction des contenus OPS-01 à OPS-11 : effectuée.
- Premier contrôle arithmétique et structurel : effectué, aucun défaut de calcul certain relevé dans le périmètre examiné.
- Fusion NC-03 / OPS-06 / NC33 / NC34 / ALG-FACTORISER : effectuée dans les sources documentaires.
- Clarification OPS-05 / OPS-07 : effectuée.
- Correspondance algorithmique : établie au niveau des thèmes ; couverture détaillée des exercices PI à confirmer.
- Automatismes : contenus OPS-11 présents dans le lot ; rapprochement transversal avec les autres automatismes à terminer.
- IDs canoniques des dix leçons OPS : définis dans le lot et à vérifier dans le catalogue applicatif.
- Audit pédagogique exhaustif de progression, prérequis, charge cognitive et couverture : à effectuer.
- Revue professionnelle par un enseignant : en attente.
- Droits : à confirmer par le propriétaire.
- Bindings des ressources correctives M182 : à construire et tester.
- Soumission/publication : non autorisées et non effectuées.

Le bloc peut être transmis à un professionnel comme **version de travail ayant fait l'objet d'un premier contrôle interne**, en signalant explicitement les consolidations encore ouvertes.

## 7. Mise à jour après consolidation — 31 décembre 2026

Les deux doublons identifiés ont été effectivement traités dans les sources :
- `FRACTIONS-CALCUL-LITTERAL-COURS-EXERCICES.md` : NC-03 contient désormais la réduction, le développement numérique/littéral, la factorisation simple, six exercices corrigés et un transfert ;
- `OPERATIONS-CALCULS-DIVISIBILITE-DIVISIONS-DECIMALES.md` : OPS-06 est un renvoi vers NC-03 ; OPS-05 ne répète plus quotient/reste et OPS-07 reste le lieu de référence de la division euclidienne ;
- `COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md` : ALG-FACTORISER est devenu un renvoi vers NC-03.

Le premier audit arithmétique demeure favorable. En revanche, la canonicalisation doit être recalculée : l'ancien ID proposé pour OPS-06 est annulé et aucune leçon distincte ALG-FACTORISER/NC34 ne doit être créée. Le rattachement de l'algorithme de calcul numérique à PI-04 et le contrôle de couverture pédagogique restent à effectuer.


### Rattachement de l'algorithme de calcul numérique — 31/12/2026

Le référentiel associe désormais NC42 à PI-01/PI-02, NC43 à PI-04, NC44 à PI-05 et NC45 à PI-REPETITION-FIXE. Cette correspondance est cohérente au niveau des thèmes ; l'audit croisé des exercices et de la couverture exacte de l'attendu officiel reste requis.


## 8. Premier lot M182 opérations 5e préparé — 31/12/2026

Fichier : `docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json`.

- 10 leçons autonomes : OPS-01 à OPS-05, OPS-07 à OPS-11 ; OPS-06 est fusionnée dans NC-03 et n'est pas importée séparément.
- 10 ressources correctives, une par leçon.
- 35 questions de leçon et 10 questions correctives, soit 45 questions candidates. Les questions complémentaires OPS-07-Q04 à Q06 et OPS-11-Q04 à Q05 couvrent les items manquants de la source pédagogique.
- Contrôle structurel local du JSON : 20 contentIds uniques, 135 choiceIds uniques, 45 prompts uniques, sourceIds présents, une seule bonne réponse par question et liens de remédiation résolus.
- Provenance « undefined » absente des 20 contenus.
- Les 35 questions de leçon et 10 questions correctives ont été contrôlées dans le périmètre du lot ; le test d'import M182, le catalogue et les trois lots M182 existants passent dans la CI backend (53/53 tests). Le workflow HOME-NATIVE-V1 poursuit ses vérifications L2/L3.

Statut : lot en brouillon. Droits non confirmés ; 35 bindings correctifs manquants ; aucune soumission ni publication. Le lot est accessible à une première revue professionnelle, mais ne doit pas être qualifié de validé professionnellement ni de pédagogiquement exhaustif.


### Preuve d'intégration complète M182 — 31/12/2026

Le workflow HOME-NATIVE-V1 `53045101755` a terminé avec succès sur le commit applicatif `66e448efe17fdb8afffa82446259c5627bc8cbe8`. Les contrôles L1, Chromium L2, L3 réels, backend/application intégrés et suites M166/M169/M174/M175/M177/M178/M180 sont tous verts. Le lot opérations est présent dans le même catalogue 5e que les lots relatifs et fractions/calcul littéral.
