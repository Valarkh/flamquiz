# Référentiel canonique — nombres et calculs — mathématiques 5e

- Date de l'audit : 31 décembre 2026.
- Programme applicable : arrêté MENE2602912A du 18 février 2026, BO n°10 du 5 mars 2026 ; application en 5e à la rentrée 2026-2027.
- Statut : référentiel de rapprochement et d'arbitrage ; les 11 IDs canoniques du domaine nombres relatifs sont maintenant enregistrés dans le catalogue applicatif comme entrées éditoriales. Les autres domaines restent à canonicaliser.
- Objectif : préserver les textes récupérés, éviter les doublons, résoudre les collisions d'identifiants et préparer des lots M182 cohérents.

## 1. Règle de canonicalisation

Les codes historiques NC/F sont des repères de corpus, pas des identifiants applicatifs fiables. Plusieurs fichiers ont réutilisé les mêmes numéros pour des notions différentes. L'application doit employer des IDs déterministes dérivés de (niveau, matière, chapitre, titre), par exemple :

`5e.maths.nombres-et-calculs.<slug-du-titre>`

Les IDs définitifs sont produits par `makeLessonId` à partir du titre canonique approuvé. Les 11 titres du domaine relatifs sont déjà enregistrés ; les titres des autres domaines restent à arbitrer. Les codes historiques et provisoires resteront dans les champs de provenance et de correspondance, jamais comme source unique de vérité.

Chaque ligne doit distinguer :
- **historique exact récupéré** : corps d'origine retrouvé et vérifié ;
- **attesté en conversation** : sujet/ID attesté, corps historique non récupéré ;
- **reconstitution éditoriale** : contenu réécrit à partir de l'inventaire ou d'un résumé ;
- **consolidation éditoriale** : fusion ou réorganisation de contenus disponibles ;
- **gap** : attendu officiel sans leçon complète identifiée.

## 2. Référentiel officiel applicable en 5e

Le BO 2026 organise les nombres et calculs de 5e en opérations, nombres relatifs, nombres rationnels, puissances et calcul littéral/algébrique.

Attendus 5e utilisés pour l'audit :
- **Opérations** : choisir et effectuer les opérations, diviser par un nombre décimal, enchaîner des opérations, traduire une situation en expression, nommer les calculs, respecter les priorités, utiliser la distributivité simple numérique, les multiples/diviseurs, les critères par 3 et 9, et un algorithme de calcul numérique. Automatismes : quotient/reste euclidien, produits décimaux simples, multiplication/division par 10, 100, 1 000.
- **Nombres relatifs** : définir relatifs/opposé/valeur absolue ; représenter des grandeurs ; lire et placer une abscisse ; comparer/ranger ; additionner un ou plusieurs relatifs ; soustraire ; parenthèses et simplification des sommes ; enchaînements ; problèmes.
- **Nombres rationnels** : interpréter les fractions comme nombres/quotients/opérateurs ; comparer ; additionner et soustraire des fractions de dénominateurs quelconques ; problèmes ; automatismes de fractions usuelles, fractions égales, décomposition d'une fraction supérieure à 1 en entier + fraction, fraction d'une quantité, 1 %, 10 %, 50 % et écritures multiples d'un même nombre.
- **Puissances** : carré et cube ; carrés de 0 à 12 ; cube de 10 ; écrire un nombre sous forme de puissance 2 ou 3 ; calculer des expressions numériques et littérales contenant des puissances simples.
- **Calcul littéral** : produire des formules ; substitution ; tester une égalité avec variable ; distinguer somme/produit ; distributivité simple pour développer et factoriser ; réduire ax+b ; démontrer une propriété générale par calcul littéral ; utiliser un contre-exemple ; conjecturer avec langage algorithmique/tableur ; inconnue ; équations ax=c et x+b=c.

### Limites de niveau confirmées

À maintenir hors du socle obligatoire de 5e :
- simplifier une fraction jusqu'à une forme irréductible ;
- multiplier/diviser des fractions ;
- multiplier/diviser des nombres relatifs ;
- résoudre ax+b=c.

Ces notions apparaissent dans le programme de 4e. En revanche, la factorisation simple par distributivité, la preuve d'une propriété générale et le contre-exemple appartiennent bien aux attendus de 5e : ils ne doivent pas être écartés comme contenus de 4e.

## 3. Correspondance canonique — opérations NC01 à NC10

Les thèmes historiques NC01–NC10 sont attestés dans l'inventaire, mais leurs corps historiques complets ne sont pas tous récupérés. Le fichier OPS-01 à OPS-10 est une reconstitution éditoriale et doit alimenter les leçons canoniques après fusion.

| Référence historique | Source actuelle | Titre canonique proposé | État / action |
|---|---|---|---|
| NC01 | OPS-01 | Choisir l'opération adaptée à un problème | Reconstitution ; contrôler les situations et distracteurs |
| NC02 | OPS-02 | Traduire un problème en expression numérique | Reconstitution ; conserver les parenthèses et la traduction inverse |
| NC03 | OPS-03 | Respecter les priorités opératoires | Reconstitution ; contrôler calculs et exemples |
| NC04 | OPS-04 | Enchaîner plusieurs opérations | Reconstitution ; contrôler les expressions et les priorités |
| NC05 | OPS-05 | Nommer les opérations et distinguer termes/facteurs | Reconstitution ; quotient/reste traité dans OPS-07, sans doublon |
| NC06 + NC33 + NC34 | NC-03 du fichier fractions/littéral (OPS-06 et ALG-FACTORISER sont des renvois) | Réduire, développer et factoriser par distributivité simple | **Fusion réalisée dans une seule leçon NC-03** ; aucun ID autonome OPS-06/ALG-FACTORISER |
| NC07 | OPS-07 | Reconnaître multiples, diviseurs et division euclidienne | Reconstitution ; quotient/reste et factorisation simple d'entiers regroupés ici |
| NC08 | OPS-08 | Utiliser les critères de divisibilité par 3 et 9 | Reconstitution ; contrôler les exemples |
| NC09 | OPS-09 | Diviser un nombre décimal par un nombre décimal | Reconstitution ; contrôler les transformations équivalentes |
| NC10 | OPS-10 | Estimer et contrôler la vraisemblance d'un résultat | Reconstitution ; conserver l'estimation distincte du résultat exact |

**Points de contrôle du lot opérations :**
1. OPS-07 contient le quotient/reste euclidien, la condition 0≤r<b et la factorisation simple d'entiers.
2. OPS-11 est intégré dans la leçon canonique existante `multiplier-et-diviser-par-10-100-et-1-000-et-calculer-des-produits-decimaux-simples` du lot M182 ; ne pas créer une 11e leçon OPS.
3. Le lien avec les algorithmes de calcul numérique est rapproché de PI-02/PI-04/PI-05 ; audit croisé des exercices restant à faire.
4. Contrôler que les critères 2/5/10 sont traités comme acquis antérieurs et que les critères 3/9 sont enseignés en 5e.

## 4. Correspondance canonique — nombres relatifs NC11 à NC21

| Référence historique | Source actuelle | Titre canonique | ID applicatif enregistré | État / action |
|---|---|---|---|---|
| NC11 | MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md | Comprendre les nombres relatifs | `5e.maths.nombres-et-calculs.comprendre-les-nombres-relatifs` | Entrée éditoriale ; M182 lot 01 ; corps historique exact non démontré |
| NC12 | COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md, REL-PLACEMENT | Lire et placer un nombre relatif sur une droite graduée | `5e.maths.nombres-et-calculs.lire-et-placer-un-nombre-relatif-sur-une-droite-graduee` | Entrée éditoriale ; M182 lot 01 ; reconstitution à auditer |
| NC13 | LECONS-RELATIFS-RECONSTITUEES-SANS-ID-CANONIQUE.md ; `MATHS-5E-RELATIFS-LOT02.json` | Comparer et ranger des nombres relatifs décimaux | `5e.maths.nombres-et-calculs.comparer-et-ranger-des-nombres-relatifs-decimaux` | Entrée éditoriale structurée dans M182 lot 02 ; 5 questions ; brouillon à auditer |
| NC14 | même source ; `MATHS-5E-RELATIFS-LOT02.json` | Déterminer l'opposé d'un nombre relatif | `5e.maths.nombres-et-calculs.determiner-l-oppose-d-un-nombre-relatif` | Entrée éditoriale structurée dans M182 lot 02 ; 5 questions ; brouillon à auditer |
| NC15 | même source ; `MATHS-5E-RELATIFS-LOT02.json` | Comprendre la distance à zéro et la valeur absolue | `5e.maths.nombres-et-calculs.comprendre-la-distance-a-zero-et-la-valeur-absolue` | Entrée éditoriale structurée dans M182 lot 02 ; 5 questions ; brouillon à auditer |
| NC16 | MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md | Additionner deux nombres relatifs décimaux de même signe | `5e.maths.nombres-et-calculs.additionner-deux-nombres-relatifs-decimaux-de-meme-signe` | Entrée éditoriale ; M182 lot 01 ; calculs initiaux contrôlés |
| NC17 | même fichier | Additionner deux nombres relatifs décimaux de signes différents | `5e.maths.nombres-et-calculs.additionner-deux-nombres-relatifs-decimaux-de-signes-differents` | Entrée éditoriale ; M182 lot 01 ; calculs initiaux contrôlés |
| NC18 | NOMBRES-RELATIFS-SOUSTRACTION-ENCHAINEMENTS-PROBLEMES.md ; `MATHS-5E-RELATIFS-LOT02.json` | Soustraire deux nombres relatifs | `5e.maths.nombres-et-calculs.soustraire-deux-nombres-relatifs` | Entrée éditoriale structurée dans M182 lot 02 ; 17 questions ; brouillon à auditer |
| NC19 | même source ; `MATHS-5E-RELATIFS-LOT02.json` | Simplifier une somme de nombres relatifs avec des parenthèses | `5e.maths.nombres-et-calculs.simplifier-une-somme-de-nombres-relatifs-avec-des-parentheses` | Entrée éditoriale structurée dans M182 lot 02 ; 11 questions ; brouillon à auditer |
| NC20 | même source ; `MATHS-5E-RELATIFS-LOT02.json` | Enchaîner additions et soustractions de nombres relatifs | `5e.maths.nombres-et-calculs.enchainer-additions-et-soustractions-de-nombres-relatifs` | Entrée éditoriale structurée dans M182 lot 02 ; 12 questions ; brouillon à auditer |
| NC21 | même source ; `MATHS-5E-RELATIFS-LOT02.json` | Résoudre des problèmes avec des nombres relatifs | `5e.maths.nombres-et-calculs.resoudre-des-problemes-avec-des-nombres-relatifs` | Entrée éditoriale structurée dans M182 lot 02 ; 16 questions ; brouillon à auditer |

Les codes L-REL-* et les codes de travail NC restent des références de provenance. Les 11 IDs applicatifs ci-dessus sont les identifiants canoniques enregistrés. Les contenus NC13–15 et NC18–21 sont désormais représentés dans M182 lot 02 : 7 leçons et 71 questions principales. Cette intégration structurelle ne vaut pas validation pédagogique ; le contrôle des cours complets, calculs, distracteurs, progression et évaluations reste à faire.

## 5. Correspondance canonique — fractions F01 à F13

**Collision majeure :** le code F-04 du fichier principal désigne aujourd'hui « Calculer une fraction d'une quantité », alors que l'inventaire historique F04 désigne « Simplifier une fraction », notion reclassée en 4e. Le code F-04 du fichier ne doit donc pas être traité comme l'ID historique F04. De même, F-12/F-13 du fichier de compléments ne correspondent pas automatiquement aux codes historiques F12/F13.

| Référence historique | Source actuelle | Titre canonique proposé | État / action |
|---|---|---|---|
| F01 | FRACTIONS-CALCUL-LITTERAL-COURS-EXERCICES.md, F-01 | Comprendre une fraction comme quotient et comme nombre | Consolidation ; QCM et exemple présents |
| F02 | même fichier, F-02 | Placer une fraction sur une droite graduée | Consolidation ; vérifier le placement au-delà de 1 |
| F03 | même fichier, F-03 | Reconnaître et produire des fractions équivalentes | Consolidation ; ne pas enseigner l'irréductibilité |
| F04 | aucun cours 5e requis | Simplifier une fraction jusqu'à l'irréductibilité | **4e** ; ne pas importer comme attendu 5e |
| F05 | même fichier, F-04 | Calculer une fraction d'une quantité | Renommer le code provisoire ; le contenu est sémantiquement F05 |
| F06 | même fichier, F-05 | Comparer des fractions | Renommer le code provisoire ; contrôler les comparaisons de dénominateurs différents |
| F07 | même fichier, F-06 | Encadrer une fraction par deux entiers consécutifs | Renommer le code provisoire ; le cas entier exact est correctement distingué |
| F08 + F09 | fichier principal, F-07 + COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md, F-PCT | Relier fractions, écritures décimales et pourcentages ; calculer 1 %, 10 % et 50 % d'une quantité | Fusion éditoriale ; automatismes de pourcentage rédigés, audit interne à effectuer |
| F10 | même fichier, F-08 et F-09 | Additionner des fractions de même ou de différents dénominateurs | Deux étapes de progression ; corrections de dénominateur commun à conserver |
| F11 | même fichier, F-10 | Soustraire des fractions | Renommer le code provisoire ; QCM et méthode présents |
| F12 | même fichier, F-11 | Résoudre des problèmes avec des fractions | Renommer le code provisoire ; contrôler total/utilisé/reste/quantité inconnue |
| F13 | COMPLEMENTS..., F-12 | Calcul mental avec les fractions usuelles | Correspondance probable avec l'ancien automatisme F13 ; vérifier la trace historique |
| Extension | COMPLEMENTS..., F-13 | Décomposer et recomposer des fractions pour calculer | Complément éditorial ; à conserver si la progression le justifie, sans l'étiqueter F13 historique |

Le fichier principal contient 11 leçons de fractions (F-01 à F-11) et 4 leçons de puissances/calcul littéral (NC-01 à NC-04), soit **15 sections de leçon**, et non 12. Le nombre indiqué dans son bilan doit être corrigé.

## 6. Correspondance canonique — puissances et calcul littéral NC25 à NC41

Les codes NC-01 à NC-04 du fichier FRACTIONS-CALCUL-LITTERAL sont en collision avec les historiques NC01 à NC04 des opérations. Ils ne doivent jamais être utilisés comme IDs canoniques. Les correspondances suivantes sont sémantiques :

| Référence historique | Source actuelle | Titre canonique proposé | État / action |
|---|---|---|---|
| NC25 + NC27 | fichier fractions/littéral, NC-01 | Comprendre le carré et le cube d'un nombre | Consolider avec NC-C05 ; ne pas compter deux leçons |
| NC26 | COMPLEMENTS..., NC-C05 | Connaître les carrés de 0 à 12 | Automatismes à intégrer dans le cours/sa révision, pas une leçon dupliquée |
| NC28 | COMPLEMENTS..., NC-C06 + COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md, ALG-POWERS | Calculer des expressions numériques et littérales contenant des puissances simples | Reconstitution rédigée ; audit interne à effectuer |
| NC29 + NC30 | fichier fractions/littéral, NC-02 | Utiliser une lettre et calculer par substitution | Contenu disponible ; contrôler statut de la lettre et exemples |
| NC31 + NC32 | fichier fractions/littéral, NC-03 | Réduire une expression littérale de la forme ax+b | Contenu disponible ; clarifier sommes/produits et termes de même nature |
| NC33 | fichier fractions/littéral, NC-03 | Développer et factoriser par distributivité simple | Fusion réalisée dans NC-03 avec OPS-06 et ALG-FACTORISER ; pas de leçon distincte |
| NC34 | fichier fractions/littéral, NC-03 (ancien ALG-FACTORISER) | Factoriser une expression simple par distributivité | Contenu intégré dans NC-03 ; ancien bloc ALG-FACTORISER transformé en renvoi, aucun ID séparé |
| NC35 + NC36 | COMPLEMENTS..., NC-C07 | Tester une égalité et vérifier une solution | Contenu partiel ; relier aux formes d'équations simples |
| NC37 + NC38 | fichier fractions/littéral, NC-04 | Résoudre x+b=c et ax=c par opérations inverses | Contenu disponible ; rester strictement dans ces formes |
| NC39 | COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md, ALG-PREUVE | Démontrer une propriété générale par calcul littéral | Reconstitution rédigée ; audit interne à effectuer |
| NC40 | COMPLEMENTS..., NC-C07 | Réfuter une affirmation par un contre-exemple | Contenu partiel ; garder un exemple valide et distinguer preuve/contre-exemple |
| NC41 | COMPLEMENTS..., NC-C08 | Produire une formule simple et l'utiliser | Contenu disponible ; vérifier les grandeurs, unités et substitutions |

### Gaps calcul littéral à produire

- La nature d'une expression (somme ou produit), le développement et la factorisation simple sont maintenant réunis dans NC-03 ; l'ancien bloc ALG-FACTORISER est un renvoi et ne doit pas être importé comme leçon distincte.
- Une révision doit distinguer explicitement exemple, conjecture, preuve et contre-exemple.

## 7. Transfert NC42 à NC45 vers pensée informatique

Les thèmes NC42–NC45 sont attestés dans l'inventaire nombres/calculs et doivent être rapprochés sémantiquement des contenus de pensée informatique, sans conserver de doublons. Le corpus PI a été complété dans PENSEE-INFORMATIQUE-ALGORITHMES-COURS-EXERCICES.md :
- PI01–PI05 couvrent algorithme/instructions, séquences, entrées/sorties, formules et prédiction ;
- l'historique PI06 (paramètres/valeurs) est maintenant couvert par PI-PARAMETRES-VALEURS ;
- les répétitions fixes PI07–PI08 sont regroupées sous le code sémantique PI-REPETITION-FIXE (l'ancien code provisoire PI-06 a été renommé pour éviter la collision) ;
- PI-CONJECTURE couvre la formulation d'une conjecture à partir d'un tableau, d'un algorithme ou d'un tableur et renvoie à ALG-PREUVE pour la démonstration générale.
- conserver les séquences simples, les entrées/sorties, la prédiction et la répétition non conditionnelle en 5e ;
- ne pas introduire prématurément les conditions, les boucles conditionnelles ou les structures avancées.
La correspondance exacte de chaque NC42–NC45 avec les exercices historiques reste à vérifier ; les corps historiques ne sont pas tous récupérés.

## 8. Révisions et évaluations : points de contrôle

- M5-REV-NC03 Q3 a été nettoyée : seule la version active à réponse unique (4/10, 5/10, 6/10 ; réponse 5/10) reste dans le document ; la version source à deux réponses équivalentes est exclue du payload et conservée comme provenance.
- M5-REV-NC05 a été nettoyée : le transfert source menant à 2x+8=26 est exclu ; seul le problème numérique de périmètre (rectangle 9 cm × 4 cm, périmètre 26 cm) reste actif.
- Les évaluations de synthèse doivent être reliées aux IDs canoniques et ne pas compter deux fois une même notion fusionnée.
- Chaque question doit avoir une seule bonne réponse, une explication exacte, un niveau de difficulté adapté et une ressource corrective liée pour l'import M182.

## 9. État de validation par lot

| Lot documentaire | État exact au 31/12/2026 | Prochaine action |
|---|---|---|
| Nombres relatifs NC11/16/17 | Rédigé ; contrôle éditorial et calculs initiaux présents ; exactitude historique non démontrée | Comparaison historique et audit interne croisé |
| Relatifs NC11/12/16/17 | 4 IDs canoniques enregistrés ; M182 lot 01 préparé (4 leçons, 4 ressources, 24 questions) ; droits non confirmés, 20 bindings de révision manquants | CI HOME-NATIVE, audit interne croisé et liaison des ressources avant M174 |
| Relatifs NC13–15/18–21 | M182 lot 02 préparé (7 leçons, 7 ressources, 42 questions) ; droits non confirmés, 35 bindings de révision manquants | Synchroniser dans la branche applicative, exécuter la CI, auditer les QCM/évaluations et lier les ressources |
| OPS01–11 | Reconstitutions rédigées ; OPS-05 clarifié, OPS-06 fusionné dans NC-03, OPS-07 porte quotient/reste, OPS-11 ajouté | Audit pédagogique exhaustif, renvoi algorithmique, IDs et bindings |
| Fractions F01–F13 + calcul littéral NC25–41 | Consolidation et compléments rédigés ; collision F04/NC01–04 documentée | Harmoniser IDs, contrôler pourcentages et fusions |
| Compléments F12–13 / NC-C05–08 + NC34/NC39/puissances | Compléments rédigés ; factorisation, preuve générale et puissance littérale ajoutées | Audit interne des raisonnements et QCM |
| Révisions NC01–05 | Récupérées ; NC03 Q3 et NC05 transfert nettoyés dans la version active | Audit final des cinq révisions et payload |

Les deux lots relatifs M182 réunis couvrent les 11 leçons canoniques NC11–NC21 : 11 ressources correctives et 66 questions candidates. Les 55 questions des leçons attendent leurs bindings vers les ressources ; droits non confirmés ; aucune soumission ni publication. Les deux fichiers JSON et tests dédiés sont versionnés dans docs/editorial/batches/ et backend/test/.

Les compléments de rédaction ferment plusieurs gaps, mais aucun de ces lots ne doit être qualifié « validé en interne » avant la réussite des contrôles listés et l'harmonisation des IDs. La revue professionnelle reste un statut distinct, planifiable lot par lot après validation interne.

## 10. Sources officielles

- BO n°10 du 5 mars 2026, arrêté MENE2602912A : https://www.education.gouv.fr/bo/2026/Hebdo10/MENE2602912A
- PDF officiel du Bulletin officiel n°10 : https://www.education.gouv.fr/sites/default/files/document/Bulletin%20officiel%20n%C2%B0%2010%20du%205%20mars%202026-480833.pdf
- Entrée en vigueur : 5e à la rentrée 2026-2027 ; 4e à la rentrée 2027-2028 ; 3e à la rentrée 2028-2029.



### Contrôle de frontière de programme — NC20 (31/12/2026)

Le programme officiel distingue clairement les attendus de 5e et de 4e : en 5e, les objectifs sur les relatifs portent sur l'addition et la soustraction ; la multiplication et la division de deux nombres relatifs sont explicitement placées en 4e (BO 2026, annexe mathématiques, lignes 2061–2074 et 2142–2153 dans la version accessible). En conséquence, une première version du QCM NC20-Q04, d'un exercice d'enchaînement, d'un automatisme et d'un item d'évaluation utilisait une multiplication avec un facteur négatif. Ces quatre occurrences ont été corrigées pour conserver des produits entre nombres positifs tout en évaluant la priorité opératoire. Une recherche sur les quatre fichiers relatifs sources ne retrouve plus de multiplication d'un nombre relatif négatif. Le contrôle arithmétique et la conformité de niveau restent à revalider dans la passe croisée ; revue professionnelle toujours en attente.

### Correction de provenance M182 — 31/12/2026

L'audit structurel des trois lots M182 a détecté des champs de provenance contenant littéralement « undefined » dans les lots relatifs 01 et 02 (8 objets du lot 01, 14 du lot 02). Les identifiants de source existaient, mais le libellé généré était défectueux. Les 22 champs ont été reconstruits à partir des sourceIds réellement attachés aux leçons/ressources, avec les titres exacts des sources ; les deux tests d'import vérifient désormais l'absence de « undefined » et la présence de « Sources de provenance ». Le lot 6e n'avait pas ce défaut. Cela corrige la traçabilité affichée, sans modifier les contenus mathématiques.

## 11. Audit initial du bloc opérations OPS-01 à OPS-11 — 31/12/2026

Le rapport `docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-OPERATIONS-CALCULS-5E.md` documente un premier contrôle mathématique et structurel des onze thèmes provisoires. Aucun défaut arithmétique certain n'a été relevé dans les exemples et corrections contrôlés.

Décisions de consolidation :
- fusionner OPS-06 avec NC33 et le cours de distributivité du fichier fractions/calcul littéral ; la leçon canonique couvre développement numérique/littéral et factorisation simple par distributivité ;
- garder OPS-05 pour le vocabulaire des opérations et OPS-07 pour multiples/diviseurs, quotient/reste euclidien et factorisation simple, sans répéter le même cours ;
- rattacher l'attendu « algorithme de calcul numérique » au corpus de pensée informatique après vérification de correspondance ;
- intégrer les automatismes OPS-11 sans dupliquer les cours ;
- générer et enregistrer les IDs canoniques avant toute préparation M182.

La proposition produit 11 thèmes canoniques après fusion de la distributivité. Les contenus restent des reconstitutions éditoriales, non validées professionnellement. Audit de couverture/progression exhaustif, droits, bindings et validations restent à effectuer.


### Identifiants déterministes calculés — proposition recalculée après fusion

Les identifiants ci-dessous reproduisent la fonction réelle `makeLessonId` de `runtime/src/lesson-id.js` (normalisation NFD, minuscules, remplacement des caractères non alphanumériques, assemblage niveau/matière/chapitre/titre). Ils sont tous inférieurs à 128 caractères. Les dix IDs OPS sont désormais enregistrés dans le catalogue applicatif et portés par le lot M182 opérations.

| Leçon autonome | Titre canonique proposé | ID calculé |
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
| NC-03 fusionnée | Réduire une expression simple et utiliser la distributivité | `5e.maths.nombres-et-calculs.reduire-une-expression-simple-et-utiliser-la-distributivite` |

**Arbitrage :** OPS-06 n'a pas d'ID propre. NC-03 est conservée comme leçon unique de distributivité/factorisation ; les dix autres thèmes OPS forment dix leçons autonomes. Les dix IDs OPS sont enregistrés dans le catalogue applicatif et couverts par le test M182 dédié. L'ID de NC-03 fusionnée est distinct et figure dans le lot fractions/calcul littéral.
 
### Mise à jour anti-doublon — distributivité et vocabulaire (31/12/2026)

La consolidation documentaire est effectuée :
- NC-03 du fichier fractions/calcul littéral est la seule leçon canonique de réduction simple, distributivité numérique et littérale, factorisation simple par facteur commun, avec six exercices et un transfert corrigé.
- OPS-06 n'est plus qu'un renvoi historique vers NC-03.
- ALG-FACTORISER n'est plus une leçon autonome ; son cours, ses exemples et exercices sont intégrés dans NC-03. Aucun ID séparé ne doit être créé pour NC34/ALG-FACTORISER.
- OPS-05 traite le vocabulaire des opérations ; OPS-07 traite multiples/diviseurs, division euclidienne, quotient/reste et factorisation simple d'entiers.
- Les codes historiques NC06, NC33 et NC34 ainsi que le code provisoire OPS-06 sont des références de provenance vers la même leçon NC-03. Attention à la distinction typographique entre NC03 historique (priorités opératoires) et NC-03 du fichier littéral (distributivité).

Les dix IDs déterministes du lot OPS-01 à OPS-05 et OPS-07 à OPS-11 sont désormais figés dans le lot M182 et enregistrés dans le catalogue applicatif. OPS-06 n'a aucun ID autonome. L'ID canonique de NC-03 fusionnée est distinct et sera porté par le futur lot calcul littéral.


### Correspondance algorithmique précisée — NC42 à NC45 (31/12/2026)

Le rapprochement de travail est désormais explicite, sans créer de nouvelles leçons dupliquées :
- NC42 (décrire une suite d'instructions de calcul) → PI-02, exécuter des instructions dans l'ordre, avec PI-01 pour identifier un algorithme ;
- NC43 (traduire une formule en instructions) → PI-04 ;
- NC44 (prévoir le résultat d'un algorithme) → PI-05 ;
- NC45 (répétition simple) → PI-REPETITION-FIXE.

L'attendu d'algorithme de calcul numérique est couvert par la lecture/exécution d'une séquence, la traduction d'une formule en instructions et la prédiction du résultat. Le lien doit être confirmé dans l'audit pédagogique croisé des exercices PI, mais il n'y a pas lieu de créer une leçon OPS supplémentaire qui répéterait PI-02/PI-04/PI-05.


### État du lot M182 opérations après enrichissement — 31/12/2026

Le fichier `docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json` contient 10 leçons, 10 ressources correctives, 35 questions de leçon et 10 questions correctives. Les questions OPS-07-Q04 à Q06 et OPS-11-Q04 à Q05 ont été ajoutées pour ne pas perdre des attendus présents dans les sources. Les dix IDs canoniques ont été enregistrés dans `backend/src/lesson-catalogue.js` sur la branche applicative. Le test d'import dédié et les tests des trois autres lots M182 sont exécutés avec succès dans la CI backend/runtime (53/53 tests). Les contrôles natifs L2/L3 restent en cours. Les droits restent non confirmés et 35 bindings correctifs sont manquants.


## 12. Identifiants canoniques du lot fractions/calcul littéral M182 — 31/12/2026

Les 16 identifiants ci-dessous sont calculés par `makeLessonId("5e", "Maths", "Nombres et calculs", titre)` et enregistrés dans `docs/editorial/batches/MATHS-5E-FRACTIONS-LITTERAL-LOT01.json`. Ils correspondent aux 16 identifiants de leçon fractions/puissances/calcul littéral présents dans les 37 entrées canoniques 5e du catalogue applicatif.

| Code éditorial | Titre canonique | lessonId |
|---|---|---|
| F-01 | Comprendre une fraction comme quotient et comme nombre | `5e.maths.nombres-et-calculs.comprendre-une-fraction-comme-quotient-et-comme-nombre` |
| F-02 | Placer une fraction sur une droite graduée | `5e.maths.nombres-et-calculs.placer-une-fraction-sur-une-droite-graduee` |
| F-03 | Reconnaître des fractions équivalentes | `5e.maths.nombres-et-calculs.reconnaitre-des-fractions-equivalentes` |
| F-04 | Calculer une fraction d'une quantité | `5e.maths.nombres-et-calculs.calculer-une-fraction-d-une-quantite` |
| F-05 | Comparer des fractions | `5e.maths.nombres-et-calculs.comparer-des-fractions` |
| F-06 | Encadrer une fraction par deux entiers consécutifs | `5e.maths.nombres-et-calculs.encadrer-une-fraction-par-deux-entiers-consecutifs` |
| F-07 | Relier fractions, décimaux et pourcentages | `5e.maths.nombres-et-calculs.relier-fractions-decimaux-et-pourcentages` |
| F-08 | Additionner des fractions de même dénominateur | `5e.maths.nombres-et-calculs.additionner-des-fractions-de-meme-denominateur` |
| F-09 | Additionner des fractions de dénominateurs différents | `5e.maths.nombres-et-calculs.additionner-des-fractions-de-denominateurs-differents` |
| F-10 | Soustraire des fractions | `5e.maths.nombres-et-calculs.soustraire-des-fractions` |
| F-11 | Résoudre des problèmes avec des fractions | `5e.maths.nombres-et-calculs.resoudre-des-problemes-avec-des-fractions` |
| NC-01 | Comprendre les puissances simples : carré et cube | `5e.maths.nombres-et-calculs.comprendre-les-puissances-simples-carre-et-cube` |
| NC-02 | Utiliser une lettre pour représenter un nombre | `5e.maths.nombres-et-calculs.utiliser-une-lettre-pour-representer-un-nombre` |
| NC-03 | Réduire une expression simple et utiliser la distributivité | `5e.maths.nombres-et-calculs.reduire-une-expression-simple-et-utiliser-la-distributivite` |
| NC-04 | Comprendre une égalité et résoudre des équations simples | `5e.maths.nombres-et-calculs.comprendre-une-egalite-et-resoudre-des-equations-simples` |
| ALG-PREUVE | Démontrer une propriété générale par calcul littéral | `5e.maths.nombres-et-calculs.demontrer-une-propriete-generale-par-calcul-litteral` |

Aucun identifiant autonome n'est créé pour F-12/F-13/F-PCT/NC-C05 à NC-C08/ALG-FACTORISER/ALG-POWERS : ces codes renvoient aux leçons principales fusionnées.
