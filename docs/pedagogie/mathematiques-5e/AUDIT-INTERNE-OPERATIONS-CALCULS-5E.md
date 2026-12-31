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

Le corpus comporte 33 questions de leçon dans OPS-01 à OPS-10 (OPS-07 en comporte six), 5 QCM dans OPS-11, 10 problèmes corrigés, 10 automatismes, 12 QCM de révision, 8 exercices OPS-11 et une évaluation de synthèse en cinq exercices.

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

## 5. Proposition de titres canoniques

| Référence de travail | Titre canonique proposé | Arbitrage |
|---|---|---|
| OPS-01 / NC01 | Choisir l'opération adaptée à un problème | Conserver |
| OPS-02 / NC02 | Traduire un problème en expression numérique | Conserver |
| OPS-03 / NC03 | Respecter les priorités opératoires | Conserver |
| OPS-04 / NC04 | Enchaîner plusieurs opérations | Conserver |
| OPS-05 / NC05 | Nommer les opérations et distinguer termes et facteurs | Conserver |
| OPS-06 + NC33 | Développer et factoriser par distributivité simple | Fusion obligatoire |
| OPS-07 / NC07 | Reconnaître multiples, diviseurs et division euclidienne | Conserver, avec quotient/reste et factorisation simple |
| OPS-08 / NC08 | Utiliser les critères de divisibilité par 3 et 9 | Conserver |
| OPS-09 / NC09 | Diviser un nombre décimal par un nombre décimal | Conserver |
| OPS-10 / NC10 | Estimer et contrôler la vraisemblance d'un résultat | Conserver |
| OPS-11 | Multiplier et diviser par 10, 100 et 1 000 et calculer des produits décimaux simples | Conserver |

Après fusion, les onze thèmes OPS représentent dix leçons autonomes du bloc opérations, tandis que le contenu fusionné est porté par NC-03 du bloc calcul littéral. Les onze IDs précédemment calculés ne sont pas valides en l'état : l'ID OPS-06 est annulé et la canonicalisation doit être recalculée sur les titres finaux. Aucun ID du bloc opérations n'est réputé enregistré dans le catalogue applicatif.

## 6. Statut et suite

- Rédaction des contenus OPS-01 à OPS-11 : effectuée.
- Premier contrôle arithmétique et structurel : effectué, aucun défaut de calcul certain relevé dans le périmètre examiné.
- Fusion NC-03 / OPS-06 / NC33 / NC34 / ALG-FACTORISER : effectuée dans les sources documentaires.
- Clarification OPS-05 / OPS-07 : effectuée.
- Correspondance algorithmique, automatismes, IDs finaux et audit pédagogique exhaustif : à effectuer.
- IDs canoniques : à générer et vérifier.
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
- 30 questions de leçon et 10 questions correctives, soit 40 questions candidates.
- Contrôle structurel local du JSON : 20 contentIds uniques, 120 choiceIds uniques, 40 prompts uniques, sourceIds présents, une seule bonne réponse par question et liens de remédiation résolus.
- Provenance « undefined » absente des 20 contenus.
- Les contrôles arithmétiques des 30 QCM ont été effectués à la rédaction ; le test d'import automatisé avec le catalogue applicatif reste à exécuter.

Statut : lot en brouillon. Droits non confirmés ; 30 bindings correctifs manquants ; aucune soumission ni publication. Le lot est accessible à une première revue professionnelle, mais ne doit pas être qualifié de validé professionnellement ni de pédagogiquement exhaustif.
