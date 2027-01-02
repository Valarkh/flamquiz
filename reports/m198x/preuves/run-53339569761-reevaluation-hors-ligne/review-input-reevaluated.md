# Revue pédagogique après correction du validateur

## Appel 1 — calcul — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 3 multiplié par 4 ?
- Choix : ["7","10","12","14"]
- Réponse marquée : "12"
- Explication : 3 × 4 signifie 3 groupes de 4 éléments, soit 4 + 4 + 4 = 12.
- Astuce : Compte 4 trois fois : 4, 8, 12.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 2 multiplié par 5 ?
- Choix : ["7","9","10","12"]
- Réponse marquée : "10"
- Explication : 2 × 5 signifie 2 groupes de 5 éléments, soit 5 + 5 = 10.
- Astuce : Compte 5 deux fois : 5, 10.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"10","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 4 multiplié par 4.
- Choix : ["8","12","16","20"]
- Réponse marquée : "16"
- Explication : 4 × 4 signifie 4 groupes de 4 éléments, soit 4 + 4 + 4 + 4 = 16.
- Astuce : Compte 4 quatre fois : 4, 8, 12, 16.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"16","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 2 — calcul — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 3 × 4 ?
- Choix : ["10","12","14","16"]
- Réponse marquée : "12"
- Explication : 3 multiplié par 4 donne 12 car 3 groupes de 4 objets font 12 objets au total.
- Astuce : Compte 4 trois fois : 4 + 4 + 4 = 12.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Combien font 2 × 5 ?
- Choix : ["8","10","12","14"]
- Réponse marquée : "10"
- Explication : 2 multiplié par 5 donne 10 car 2 groupes de 5 objets font 10 objets au total.
- Astuce : Compte 5 deux fois : 5 + 5 = 10.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"10","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Combien font 4 × 4 ?
- Choix : ["12","14","16","18"]
- Réponse marquée : "16"
- Explication : 4 multiplié par 4 donne 16 car 4 groupes de 4 objets font 16 objets au total.
- Astuce : Compte 4 quatre fois : 4 + 4 + 4 + 4 = 16.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"16","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 3 — fractions-exposants — passage 1 — profil A

HTTP 200; erreur aucune; statut FAIL_AUTOMATED.

### A

- Q : Calcule 1/2 + 1/4.
- Choix : ["1/6","2/6","3/4","1/8"]
- Réponse marquée : "3/4"
- Explication : Pour additionner des fractions de même dénominateur, on additionne les numérateurs. 1/2 = 2/4, donc 2/4 + 1/4 = 3/4.
- Astuce : Pense à transformer 1/2 en 2/4 pour avoir le même dénominateur.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"3/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Calcule 2 exposant 3.
- Choix : ["5","6","8","9"]
- Réponse marquée : "8"
- Explication : 2 exposant 3 signifie 2 multiplié par lui-même 3 fois : 2 × 2 × 2 = 8.
- Astuce : Rappelle-toi que l'exposant indique combien de fois tu multiplies le nombre par lui-même.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"8","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 3/4 multiplié par 2.
- Choix : ["3/8","6/4","1 1/2","3/2"]
- Réponse marquée : "6/4"
- Explication : Pour multiplier une fraction par un nombre entier, on multiplie le numérateur par ce nombre : (3 × 2)/4 = 6/4.
- Astuce : Multiplie seulement le haut de la fraction, le dénominateur reste le même.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":false,"explanationSignal":false,"markedChoice":"6/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 4 — fractions-exposants — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Calcule 1/2 + 1/4.
- Choix : ["1/6","2/6","3/4","1/4"]
- Réponse marquée : "3/4"
- Explication : Pour additionner des fractions, il faut d'abord les mettre sous le même dénominateur. 1/2 = 2/4, donc 2/4 + 1/4 = 3/4.
- Astuce : Pense à transformer 1/2 en 2/4 pour avoir le même dénominateur que 1/4.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"3/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Calcule 2 exposant 3.
- Choix : ["6","8","4","9"]
- Réponse marquée : "8"
- Explication : 2 exposant 3 signifie 2 multiplié par lui-même 3 fois : 2 × 2 × 2 = 8.
- Astuce : Rappelle-toi que l'exposant indique combien de fois tu dois multiplier le nombre par lui-même.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"8","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 3/4 multiplié par 2.
- Choix : ["6/4","3/8","1/2","5/4"]
- Réponse marquée : "6/4"
- Explication : Pour multiplier une fraction par un nombre entier, on multiplie seulement le numérateur par ce nombre : (3 × 2)/4 = 6/4.
- Astuce : Multiplie uniquement le haut de la fraction par 2, le dénominateur reste le même.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":false,"markedChoice":"6/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 5 — francais-dense — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Quel est le verbe conjugué dans la phrase A : 'Les enfants jouent dans la cour.' ?
- Choix : ["jouent","enfants","cour","dans"]
- Réponse marquée : "jouent"
- Explication : Le verbe conjugué est l'action réalisée par le sujet. Ici, 'jouent' décrit ce que font les enfants.
- Astuce : Repère le mot qui indique l'action dans la phrase.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"jouent","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

### B

- Q : Quel est le sujet du verbe dans la phrase B : 'Le chien dort.' ?
- Choix : ["dort","chien","le","la"]
- Réponse marquée : "chien"
- Explication : Le sujet est celui qui réalise l'action ou l'état décrit par le verbe. Ici, 'chien' est celui qui dort.
- Astuce : Le sujet répond à la question 'Qui est-ce qui... ?' avant le verbe.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"chien","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

### C

- Q : Quel est le verbe conjugué à la première personne du pluriel dans la phrase C : 'Nous finissons nos devoirs.' ?
- Choix : ["finissons","devoirs","nos","Nous"]
- Réponse marquée : "finissons"
- Explication : Le verbe conjugué à la première personne du pluriel est 'finissons', qui correspond à 'nous'.
- Astuce : Cherche le verbe qui commence par 'nous' ou se termine par '-ons'.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"finissons","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

## Appel 6 — francais-dense — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Quel est le verbe conjugué dans la phrase A : 'Les enfants jouent dans la cour.' ?
- Choix : ["jouent","enfants","cour","la"]
- Réponse marquée : "jouent"
- Explication : Le verbe conjugué est le mot qui indique l'action dans la phrase. Ici, 'jouent' décrit ce que font les enfants.
- Astuce : Cherche le mot qui montre l'action dans la phrase.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"jouent","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

### B

- Q : Quel est le sujet du verbe dans la phrase B : 'Le chien dort.' ?
- Choix : ["dort","le","chien","dans"]
- Réponse marquée : "chien"
- Explication : Le sujet est celui qui fait l'action ou qui est décrit par le verbe. Ici, 'chien' est celui qui dort.
- Astuce : Le sujet répond à la question 'Qui est-ce qui... ?' avant le verbe.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"chien","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

### C

- Q : Quel est le verbe conjugué à la première personne du pluriel dans la phrase C : 'Nous finissons nos devoirs.' ?
- Choix : ["finissons","devoirs","nos","nous"]
- Réponse marquée : "finissons"
- Explication : Le verbe conjugué à la première personne du pluriel est 'finissons', car il est précédé de 'Nous' et indique une action faite par plusieurs personnes.
- Astuce : Regarde le verbe qui suit 'Nous' et qui se termine par '-ons'.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"finissons","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

## Appel 7 — tableaux-schemas — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien y a-t-il de pommes dans le tableau ?
- Choix : ["12","9","21","15"]
- Réponse marquée : "12"
- Explication : Le tableau indique que la quantité de pommes (ID A) est 12.
- Astuce : Cherche la ligne marquée A dans le tableau.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Combien y a-t-il de poires dans le tableau ?
- Choix : ["12","9","21","7"]
- Réponse marquée : "9"
- Explication : Le tableau indique que la quantité de poires (ID B) est 9.
- Astuce : Repère la ligne marquée B dans le tableau.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"9","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Quel est le total de fruits dans le tableau ?
- Choix : ["12","9","21","30"]
- Réponse marquée : "21"
- Explication : Le tableau indique que le total (ID C) est 21.
- Astuce : Cherche la ligne marquée C dans le tableau.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"21","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 8 — tableaux-schemas — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien de pommes sont indiquées dans le tableau ?
- Choix : ["8","10","12","15"]
- Réponse marquée : "12"
- Explication : Le tableau montre 12 pommes pour l'identifiant A.
- Astuce : Cherche la ligne marquée A dans le tableau.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Combien de poires sont indiquées dans le tableau ?
- Choix : ["6","9","11","13"]
- Réponse marquée : "9"
- Explication : Le tableau montre 9 poires pour l'identifiant B.
- Astuce : Cherche la ligne marquée B dans le tableau.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"9","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Quel est le total de fruits indiqué dans le tableau ?
- Choix : ["18","20","21","24"]
- Réponse marquée : "21"
- Explication : Le tableau indique un total de 21 fruits pour l'identifiant C.
- Astuce : Cherche la ligne marquée C dans le tableau.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"21","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 9 — inclinee — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, car 6 fois 7 est égal à 42.
- Astuce : Tu peux calculer 6 × 7 en additionnant 7 six fois : 7 + 7 + 7 + 7 + 7 + 7 = 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","32","36","40"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, car 8 fois 4 est égal à 32.
- Astuce : Pense à la table de 4 : 4 × 8 = 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, car 9 fois 3 est égal à 27.
- Astuce : Utilise la table de 3 : 3 × 9 = 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 10 — inclinee — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","54"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, c'est une multiplication de base à connaître.
- Astuce : Tu peux compter 6 fois 7 ou 7 fois 6 pour vérifier.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, c'est une multiplication courante en calcul mental.
- Astuce : Pense à 4 groupes de 8 ou 8 groupes de 4 pour trouver la réponse.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, c'est une multiplication de base à maîtriser.
- Astuce : Tu peux additionner 9 trois fois ou utiliser la table de multiplication.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 11 — floue — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, c'est une multiplication de base à connaître.
- Astuce : Tu peux compter 6 fois 7 ou 7 fois 6 pour vérifier.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","32","36","40"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, c'est une multiplication courante à mémoriser.
- Astuce : Pense à 4 groupes de 8 ou 8 groupes de 4 pour trouver la réponse.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, c'est une multiplication de base à retenir.
- Astuce : Tu peux additionner 9 trois fois ou utiliser la table de multiplication.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 12 — floue — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42 car 6 groupes de 7 objets font 42 objets en tout.
- Astuce : Compte de 7 en 7 six fois : 7, 14, 21, 28, 35, 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32 car 8 groupes de 4 objets font 32 objets en tout.
- Astuce : Double 8 deux fois : 8 × 2 = 16, puis 16 × 2 = 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","21","24","27"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27 car 9 groupes de 3 objets font 27 objets en tout.
- Astuce : Ajoute 9 trois fois : 9 + 9 + 9 = 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 13 — faible-contraste — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, c'est une multiplication de base à connaître.
- Astuce : Tu peux compter 7 six fois : 7 + 7 + 7 + 7 + 7 + 7 = 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","32","36","40"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, c'est une multiplication courante à retenir.
- Astuce : Tu peux additionner 8 quatre fois : 8 + 8 + 8 + 8 = 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, c'est une multiplication de base à maîtriser.
- Astuce : Tu peux additionner 9 trois fois : 9 + 9 + 9 = 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 14 — faible-contraste — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42 est une multiplication de base à connaître.
- Astuce : Tu peux calculer 6 × 5 = 30 et ajouter 6 × 2 = 12 pour trouver 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32 est une multiplication de base à maîtriser.
- Astuce : Pense à 8 × 2 = 16 et double le résultat pour obtenir 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","21","24","27"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27 est une multiplication de base à retenir.
- Astuce : Tu peux additionner 9 trois fois : 9 + 9 + 9 = 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 15 — cadre-serre — passage 1 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","54"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42 car 6 groupes de 7 objets font 42 objets au total.
- Astuce : Tu peux compter de 7 en 7 : 7, 14, 21, 28, 35, 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32 car 8 groupes de 4 objets font 32 objets au total.
- Astuce : Tu peux compter de 4 en 4 : 4, 8, 12, 16, 20, 24, 28, 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27 car 9 groupes de 3 objets font 27 objets au total.
- Astuce : Tu peux compter de 3 en 3 : 3, 6, 9, 12, 15, 18, 21, 24, 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 16 — cadre-serre — passage 1 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Calcule 6 × 7.
- Choix : ["36","42","48","54"]
- Réponse marquée : "42"
- Explication : 6 multiplié par 7 donne 42, car 6 groupes de 7 font 42.
- Astuce : Tu peux compter 7 six fois ou utiliser la table de multiplication.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Calcule 8 × 4.
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 multiplié par 4 donne 32, car 8 groupes de 4 font 32.
- Astuce : Pense à 4 groupes de 8 ou utilise la table de multiplication.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 × 3.
- Choix : ["18","21","24","27"]
- Réponse marquée : "27"
- Explication : 9 multiplié par 3 donne 27, car 9 groupes de 3 font 27.
- Astuce : Compte 3 neuf fois ou utilise la table de multiplication.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 17 — trois-photos — passage 1 — profil A

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 18 — trois-photos — passage 1 — profil B

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 19 — calcul — passage 2 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 3 multiplié par 4 ?
- Choix : ["10","12","14","16"]
- Réponse marquée : "12"
- Explication : 3 × 4 = 12 car 3 groupes de 4 objets font 12 objets au total.
- Astuce : Compte 4 trois fois : 4, 8, 12.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 2 multiplié par 5 ?
- Choix : ["7","9","10","12"]
- Réponse marquée : "10"
- Explication : 2 × 5 = 10 car 2 groupes de 5 objets font 10 objets au total.
- Astuce : Compte 5 deux fois : 5, 10.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"10","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 4 multiplié par 4.
- Choix : ["12","14","16","18"]
- Réponse marquée : "16"
- Explication : 4 × 4 = 16 car 4 groupes de 4 objets font 16 objets au total.
- Astuce : Compte 4 quatre fois : 4, 8, 12, 16.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"16","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 20 — calcul — passage 2 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 3 multiplié par 4 ?
- Choix : ["7","12","15","20"]
- Réponse marquée : "12"
- Explication : 3 × 4 = 12 car 3 groupes de 4 objets font 12 objets au total.
- Astuce : Compte 4 trois fois : 4, 8, 12.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 2 multiplié par 5 ?
- Choix : ["7","10","12","15"]
- Réponse marquée : "10"
- Explication : 2 × 5 = 10 car 2 groupes de 5 objets font 10 objets au total.
- Astuce : Compte 5 deux fois : 5, 10.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"10","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 4 multiplié par 4.
- Choix : ["8","12","16","20"]
- Réponse marquée : "16"
- Explication : 4 × 4 = 16 car 4 groupes de 4 objets font 16 objets au total.
- Astuce : Compte 4 quatre fois : 4, 8, 12, 16.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"16","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 21 — fractions-exposants — passage 2 — profil B

HTTP 200; erreur aucune; statut FAIL_AUTOMATED.

### A

- Q : Calcule 1/2 + 1/4.
- Choix : ["1/6","2/6","3/4","1/8"]
- Réponse marquée : "3/4"
- Explication : Pour additionner des fractions, il faut d'abord les mettre sous le même dénominateur. 1/2 = 2/4, donc 2/4 + 1/4 = 3/4.
- Astuce : Pense à transformer 1/2 en 2/4 pour avoir le même dénominateur.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"3/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Calcule 2 exposant 3.
- Choix : ["5","6","8","9"]
- Réponse marquée : "8"
- Explication : 2 exposant 3 signifie 2 multiplié par lui-même 3 fois : 2 × 2 × 2 = 8.
- Astuce : Rappelle-toi que l'exposant indique combien de fois tu dois multiplier le nombre par lui-même.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"8","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 3/4 × 2.
- Choix : ["3/2","6/4","1/2","5/4"]
- Réponse marquée : "6/4"
- Explication : Multiplier une fraction par un nombre entier revient à multiplier le numérateur par ce nombre : (3 × 2)/4 = 6/4.
- Astuce : Multiplie seulement le numérateur par le nombre entier, le dénominateur reste le même.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":false,"explanationSignal":false,"markedChoice":"6/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 22 — fractions-exposants — passage 2 — profil A

HTTP 200; erreur aucune; statut FAIL_AUTOMATED.

### A

- Q : Calcule 1/2 + 1/4.
- Choix : ["1/6","2/6","3/4","1/8"]
- Réponse marquée : "3/4"
- Explication : Pour additionner 1/2 et 1/4, on met les fractions au même dénominateur : 1/2 = 2/4, donc 2/4 + 1/4 = 3/4.
- Astuce : Pense à transformer 1/2 en 2/4 pour avoir le même dénominateur.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"3/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Calcule 2 exposant 3.
- Choix : ["5","6","8","9"]
- Réponse marquée : "8"
- Explication : 2 exposant 3 signifie 2 multiplié par lui-même 3 fois : 2 × 2 × 2 = 8.
- Astuce : Rappelle-toi que l'exposant indique combien de fois tu multiplies le nombre par lui-même.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"8","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 3/4 multiplié par 2.
- Choix : ["3/2","6/4","5/4","1/2"]
- Réponse marquée : "6/4"
- Explication : Multiplier une fraction par un nombre entier revient à multiplier le numérateur par ce nombre : (3 × 2)/4 = 6/4.
- Astuce : Tu peux simplifier 6/4 en 3/2 si tu veux, mais 6/4 est aussi une réponse correcte.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":false,"explanationSignal":false,"markedChoice":"6/4","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 23 — francais-dense — passage 2 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Quel est le verbe conjugué dans la phrase A : 'Les enfants jouent dans la cour.' ?
- Choix : ["jouent","cour","enfants","dans"]
- Réponse marquée : "jouent"
- Explication : Le verbe conjugué est 'jouent' car il exprime l'action effectuée par les enfants.
- Astuce : Cherche le mot qui indique ce que font les enfants.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"jouent","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

### B

- Q : Quel est le sujet du verbe dans la phrase B : 'Le chien dort.' ?
- Choix : ["dort","chien","le","dans"]
- Réponse marquée : "chien"
- Explication : Le sujet du verbe 'dort' est 'chien' car c'est lui qui effectue l'action.
- Astuce : Le sujet est celui qui fait l'action du verbe.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"chien","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

### C

- Q : Quel est le verbe conjugué à la première personne du pluriel dans la phrase C : 'Nous finissons nos devoirs.' ?
- Choix : ["finissons","devoirs","nos","nous"]
- Réponse marquée : "finissons"
- Explication : Le verbe conjugué à la première personne du pluriel est 'finissons' car il est précédé de 'Nous'.
- Astuce : Repère le pronom 'Nous' et le verbe qui l'accompagne.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"finissons","distractors":{"status":"MANUAL_REVIEW","distinct":true,"nonEmpty":true}}

## Appel 24 — francais-dense — passage 2 — profil A

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 25 — tableaux-schemas — passage 2 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien de pommes sont représentées dans le tableau ?
- Choix : ["8","10","12","15"]
- Réponse marquée : "12"
- Explication : Le tableau indique 12 pommes pour l'identifiant A.
- Astuce : Cherche la ligne marquée A dans le tableau.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Combien de poires sont représentées dans le tableau ?
- Choix : ["6","9","11","14"]
- Réponse marquée : "9"
- Explication : Le tableau indique 9 poires pour l'identifiant B.
- Astuce : Repère la ligne marquée B dans le tableau.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"9","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Quel est le total de fruits représentés dans le tableau ?
- Choix : ["18","20","21","24"]
- Réponse marquée : "21"
- Explication : Le tableau indique un total de 21 fruits pour l'identifiant C.
- Astuce : Cherche la ligne marquée C dans le tableau.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"21","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 26 — tableaux-schemas — passage 2 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien de pommes sont indiquées dans le tableau ?
- Choix : ["8","12","15","21"]
- Réponse marquée : "12"
- Explication : Le tableau montre que la quantité de pommes (ID A) est 12.
- Astuce : Cherche la ligne avec l'ID A dans le tableau.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"12","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Combien de poires sont indiquées dans le tableau ?
- Choix : ["6","9","12","18"]
- Réponse marquée : "9"
- Explication : Le tableau montre que la quantité de poires (ID B) est 9.
- Astuce : Cherche la ligne avec l'ID B dans le tableau.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"9","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Quel est le total de fruits indiqué dans le tableau ?
- Choix : ["18","21","24","30"]
- Réponse marquée : "21"
- Explication : Le tableau montre que le total (ID C) est 21.
- Astuce : Cherche la ligne avec l'ID C dans le tableau.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"21","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 27 — inclinee — passage 2 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42 car 6 groupes de 7 objets font 42 objets au total.
- Astuce : Tu peux compter de 6 en 6 : 6, 12, 18, 24, 30, 36, 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32 car 8 groupes de 4 objets font 32 objets au total.
- Astuce : Tu peux compter de 4 en 4 : 4, 8, 12, 16, 20, 24, 28, 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","21","24","27"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27 car 9 groupes de 3 objets font 27 objets au total.
- Astuce : Tu peux compter de 3 en 3 : 3, 6, 9, 12, 15, 18, 21, 24, 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 28 — inclinee — passage 2 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","54"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, c'est une multiplication de base à connaître.
- Astuce : Tu peux compter 7 six fois ou utiliser la table de 6.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, c'est une multiplication classique à retenir.
- Astuce : Pense à 4 groupes de 8 ou à la table de 8.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","21","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, résultat d'une multiplication simple.
- Astuce : Tu peux additionner 9 trois fois ou utiliser la table de 9.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 29 — floue — passage 2 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, car 6 groupes de 7 objets donnent 42 objets au total.
- Astuce : Pense à compter de 7 en 7, six fois : 7, 14, 21, 28, 35, 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, car 8 groupes de 4 objets donnent 32 objets au total.
- Astuce : Compte de 4 en 4, huit fois : 4, 8, 12, 16, 20, 24, 28, 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Combien font 9 multiplié par 3 ?
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, car 9 groupes de 3 objets donnent 27 objets au total.
- Astuce : Compte de 3 en 3, neuf fois : 3, 6, 9, 12, 15, 18, 21, 24, 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 30 — floue — passage 2 — profil A

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","56"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42, car 6 groupes de 7 objets font 42 objets au total.
- Astuce : Compte de 7 en 7 : 7, 14, 21, 28, 35, 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32, car 8 groupes de 4 objets font 32 objets au total.
- Astuce : Utilise la table de 4 : 4, 8, 12, 16, 20, 24, 28, 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","21","24","27"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27, car 9 groupes de 3 objets font 27 objets au total.
- Astuce : Compte de 3 en 3 : 3, 6, 9, 12, 15, 18, 21, 24, 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 31 — faible-contraste — passage 2 — profil B

HTTP 200; erreur aucune; statut PENDING_MANUAL_REVIEW.

### A

- Q : Combien font 6 multiplié par 7 ?
- Choix : ["36","42","48","54"]
- Réponse marquée : "42"
- Explication : 6 × 7 = 42 car 6 groupes de 7 font 42.
- Astuce : Compte de 7 en 7 : 7, 14, 21, 28, 35, 42.
- Contrôles : {"index":1,"sourceId":"A","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"42","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### B

- Q : Quel est le résultat de 8 multiplié par 4 ?
- Choix : ["24","28","32","36"]
- Réponse marquée : "32"
- Explication : 8 × 4 = 32 car 8 groupes de 4 font 32.
- Astuce : Utilise la table de 4 : 4, 8, 12, 16, 20, 24, 28, 32.
- Contrôles : {"index":2,"sourceId":"B","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"32","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

### C

- Q : Calcule 9 multiplié par 3.
- Choix : ["18","24","27","30"]
- Réponse marquée : "27"
- Explication : 9 × 3 = 27 car 9 groupes de 3 font 27.
- Astuce : Ajoute 3 à chaque fois : 3, 6, 9, 12, 15, 18, 21, 24, 27.
- Contrôles : {"index":3,"sourceId":"C","answerCorrect":true,"questionMatchesSource":true,"choicesSemanticallyDistinct":true,"explanationSignal":true,"markedChoice":"27","distractors":{"status":"PLAUSIBLE_NUMERIC_SIGNAL","numeric":true,"plausible":true,"distinct":true}}

## Appel 32 — faible-contraste — passage 2 — profil A

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 33 — cadre-serre — passage 2 — profil B

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 34 — cadre-serre — passage 2 — profil A

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 35 — trois-photos — passage 2 — profil B

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.

## Appel 36 — trois-photos — passage 2 — profil A

HTTP n/a; erreur AI_PROVIDER_TIMEOUT; statut FAIL_AUTOMATED.
