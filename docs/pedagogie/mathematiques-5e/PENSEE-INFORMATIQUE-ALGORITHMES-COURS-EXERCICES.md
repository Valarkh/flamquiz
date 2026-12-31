# Mathématiques 5e — Pensée informatique, algorithmes et programmation simple

- Date : 31 décembre 2026.
- Référence : BO n°10 du 5 mars 2026, arrêté MENE2602912A, 5e applicable à la rentrée 2026-2027.
- Nature : première rédaction complète, reconstitution éditoriale à partir de l'inventaire PI/NC.
- Identifiants : PI-01 à PI-05 provisoires ; PI-06 historique désigne paramètres/valeurs, tandis que l'ancienne section PI-06 sur les répétitions est renommée PI-REPETITION-FIXE ; PI-PARAMETRES-VALEURS et PI-CONJECTURE complètent le domaine.
- Statut : non validé, non publiable.

## Périmètre 5e / limites

Ce lot travaille les algorithmes simples, les instructions exécutées dans l'ordre, les entrées et sorties, la traduction d'une formule en instructions, la prédiction d'un résultat et les répétitions simples à nombre fixé.

Sont exclus du socle obligatoire de ce lot :
- conditions et instructions conditionnelles ;
- boucles conditionnelles ;
- variables manipulées de façon autonome dans des structures avancées ;
- fonctions et procédures complexes ;
- raisonnement algorithmique nécessitant des embranchements ou des répétitions dont le nombre dépend d'une condition.

Un programme est ici une suite d'instructions explicites, exécutées dans l'ordre. Les exemples utilisent un pseudo-code lisible, indépendant d'un langage informatique particulier.

---

# PARTIE A — COURS

## PI-01 — Reconnaître un algorithme et ses instructions

### Objectifs
- Comprendre qu'un algorithme décrit une méthode en étapes.
- Repérer les instructions élémentaires.
- Identifier le résultat attendu.

### Cours
Un algorithme est une suite organisée d'instructions permettant d'effectuer une tâche ou de résoudre un problème. Une instruction doit être suffisamment précise pour être exécutée sans deviner ce qu'il faut faire.

Exemple : calculer le prix de 4 objets à 3 € chacun.
1. Saisir le prix unitaire.
2. Saisir la quantité.
3. Multiplier le prix unitaire par la quantité.
4. Afficher le prix total.

### Questions corrigées
**Q1.** Un algorithme est :
- A. une suite organisée d'instructions
- B. une image
- C. un résultat sans méthode
- D. un ordinateur

Réponse : **A**.

**Q2.** Une instruction « faire le calcul » est-elle toujours suffisamment précise ?
- A. Oui
- B. Non, il faut préciser le calcul attendu
- C. Seulement sur papier
- D. Elle est toujours fausse

Réponse : **B**. L'instruction doit permettre d'identifier l'opération à effectuer.

## PI-02 — Exécuter des instructions dans l'ordre

### Objectifs
- Suivre une séquence.
- Respecter l'ordre des opérations.
- Déterminer l'état final d'un calcul simple.

### Cours
Les instructions d'un algorithme séquentiel sont exécutées l'une après l'autre, dans l'ordre où elles sont écrites. Changer leur ordre peut changer le résultat.

### Exemple résolu
Départ : x = 5.
1. Ajouter 3 à x : x vaut 8.
2. Multiplier x par 2 : x vaut 16.
Résultat affiché : 16.

Si l'on multipliait d'abord 5 par 2 puis ajoutait 3, on obtiendrait 13. L'ordre est donc important.

### Questions corrigées
**Q1.** Départ 4 ; ajouter 6 ; multiplier le résultat par 3. Résultat :
- A. 22
- B. 30
- C. 18
- D. 42

Réponse : **B**. (4+6)×3=30.

**Q2.** Départ 4 ; multiplier par 3 ; ajouter 6. Résultat :
- A. 30
- B. 18
- C. 22
- D. 42

Réponse : **B**. 4×3+6=18.

## PI-03 — Identifier entrées, traitements et sorties

### Objectifs
- Repérer les données fournies.
- Repérer les opérations effectuées.
- Identifier le résultat affiché ou renvoyé.

### Cours
Une entrée est une donnée fournie à l'algorithme. Un traitement est une opération réalisée sur ces données. Une sortie est le résultat communiqué.

Exemple : calculer le prix de n places à p euros chacune.
- Entrées : n et p.
- Traitement : calculer n×p.
- Sortie : afficher le prix total.

### Questions corrigées
**Q1.** Dans un programme qui demande une distance et affiche le double, la distance saisie est :
- A. une entrée
- B. une sortie
- C. un commentaire
- D. une erreur

Réponse : **A**.

**Q2.** Dans ce même programme, le double affiché est :
- A. une entrée
- B. une sortie
- C. une instruction de saisie
- D. un nom de variable obligatoire

Réponse : **B**.

## PI-04 — Traduire une formule en instructions

### Objectifs
- Passer d'une formule mathématique à une séquence d'opérations.
- Respecter les parenthèses et priorités.
- Associer les noms des données à leur rôle.

### Cours
Une formule peut être transformée en instructions simples. Pour calculer le périmètre d'un rectangle de longueur L et largeur l :
1. calculer L+l ;
2. multiplier le résultat par 2 ;
3. afficher le périmètre.

Pseudo-code :
`lire L`
`lire l`
`P ← 2 × (L + l)`
`afficher P`

### Exemple résolu
L=7 et l=3. L+l=10 ; P=2×10=20. Le périmètre vaut 20 unités de longueur.

### Questions corrigées
**Q1.** Pour calculer l'aire A d'un rectangle, on utilise :
- A. A = L + l
- B. A = 2(L+l)
- C. A = L×l
- D. A = L−l

Réponse : **C**.

**Q2.** Pour calculer 3 fois la somme de a et b, l'expression correcte est :
- A. 3a+b
- B. 3(a+b)
- C. a+b+3
- D. 3ab

Réponse : **B**.

## PI-05 — Prévoir le résultat d'un algorithme

### Objectifs
- Simuler à la main un algorithme court.
- Suivre l'évolution d'une valeur.
- Détecter une erreur de calcul ou d'ordre.

### Cours
Pour prévoir le résultat, on suit chaque instruction dans l'ordre et on note la valeur des données après chaque étape. Un tableau de suivi peut aider.

### Exemple résolu
Départ n=6.
- ajouter 4 : n=10 ;
- diviser par 2 : n=5 ;
- ajouter 7 : n=12.
La sortie est 12.

### Questions corrigées
**Q1.** Départ 8 ; soustraire 3 ; multiplier par 4. Résultat :
- A. 20
- B. 32
- C. 11
- D. 5

Réponse : **A**. (8−3)×4=20.

**Q2.** Départ 8 ; multiplier par 4 ; soustraire 3. Résultat :
- A. 20
- B. 29
- C. 32
- D. 35

Réponse : **B**. 32−3=29.

## PI-PARAMETRES-VALEURS — Utiliser des paramètres et des valeurs

### Objectifs
- Identifier les données qui paramètrent un algorithme simple.
- Distinguer le nom d'une donnée et sa valeur numérique.
- Comprendre qu'une même séquence d'instructions fonctionne pour plusieurs valeurs d'entrée.

### Cours
Un paramètre est une donnée nommée qui peut recevoir différentes valeurs lors de l'exécution d'un algorithme. Le nom reste le même ; la valeur peut changer d'une exécution à l'autre.

Exemple : pour calculer le périmètre d'un rectangle, l'algorithme utilise les paramètres L (longueur) et l (largeur). Pour L=7 et l=3, le périmètre vaut 2×(7+3)=20. Pour L=8 et l=3, les mêmes instructions donnent 2×(8+3)=22.

Les paramètres ne sont pas des instructions : ce sont des données utilisées par les instructions. Le programme reste identique lorsque les valeurs changent.

### Méthode
1. Repérer les données demandées à l'utilisateur.
2. Identifier leur nom dans la formule ou le pseudo-code.
3. Remplacer chaque nom par la valeur fournie.
4. Exécuter les instructions dans l'ordre.
5. Vérifier que le résultat correspond à la situation.

### Exemple résolu
Pseudo-code :
lire L
lire l
P ← 2 × (L + l)
afficher P

Avec L=9 et l=4 : P=2×(9+4)=26.

### Questions corrigées
**Q1.** Dans un algorithme qui lit L et l pour calculer le périmètre d'un rectangle, les paramètres sont :
- A. L et l
- B. uniquement P
- C. le résultat affiché
- D. le nom du fichier

Réponse : **A**. L et l sont les données utilisées par la formule.

**Q2.** Pour L=7 et l=3, la valeur de P=2(L+l) est :
- A. 10
- B. 20
- C. 21
- D. 14

Réponse : **B**. 2×(7+3)=20.

**Q3.** Si L passe de 7 à 8 et l reste égal à 3, le même algorithme calcule :
- A. 20
- B. 21
- C. 22
- D. 24

Réponse : **C**. 2×(8+3)=22.

**Q4.** Quand les valeurs des paramètres changent, que doit-on modifier dans l'algorithme ?
- A. Toutes les instructions
- B. Seulement les valeurs fournies
- C. Le sens de la formule
- D. Rien ne peut changer

Réponse : **B**. La séquence reste identique ; les données d'entrée changent.

**Q5.** Dans P=6n, si n désigne le nombre de billets, le paramètre n reçoit :
- A. le prix total
- B. le nombre de billets saisi
- C. le prix d'un billet
- D. le nom du programme

Réponse : **B**. n est la donnée qui indique combien de billets sont achetés.

---

## PI-REPETITION-FIXE — Comprendre une répétition simple à nombre fixé

### Objectifs
- Reconnaître une boucle dont le nombre de répétitions est fixé.
- Déterminer le nombre d'exécutions.
- Calculer le résultat d'une répétition d'instructions simples.

### Cours
Une boucle à nombre fixé répète une même séquence un nombre annoncé de fois. Exemple : répéter 4 fois « avancer de 3 pas ». La distance totale parcourue est 4×3=12 pas.

Pseudo-code :
`répéter 4 fois`
  `avancer de 3 unités`
`fin répéter`

Le nombre de répétitions est connu à l'avance. Ce lot ne traite pas les boucles qui continuent jusqu'à ce qu'une condition soit satisfaite.

### Exemple résolu
Répéter 6 fois « ajouter 2 à un compteur » en partant de 0 : le compteur augmente de 12 et atteint 12.

### Questions corrigées
**Q1.** Répéter 5 fois « avancer de 4 cm ». Distance totale :
- A. 9 cm
- B. 20 cm
- C. 25 cm
- D. 45 cm

Réponse : **B**. 5×4=20 cm.

**Q2.** Répéter 4 fois « tourner de 90° ». Rotation totale :
- A. 90°
- B. 180°
- C. 270°
- D. 360°

Réponse : **D**. 4×90°=360°.

---

## PI-CONJECTURE — Formuler une conjecture à partir d'un tableau ou d'un algorithme

### Objectifs
- Observer une suite de résultats et repérer une régularité.
- Formuler une conjecture simple.
- Traduire cette conjecture en formule ou en algorithme.
- Tester la formule sur une nouvelle valeur sans confondre test et preuve.

### Cours
Un tableau de valeurs ou l'exécution d'un algorithme peut faire apparaître une régularité. À partir de plusieurs exemples, on peut proposer une conjecture : une règle qui semble expliquer les résultats.

Exemple : on observe le tableau suivant :

| n | 1 | 2 | 3 | 4 |
|---:|---:|---:|---:|---:|
| résultat | 4 | 7 | 10 | 13 |

Le résultat augmente de 3 à chaque étape. Une formule possible est 3n+1 : pour n=1, on obtient 4 ; pour n=2, 7 ; pour n=3, 10 ; pour n=4, 13.

On peut programmer le calcul : lire n ; calculer 3×n+1 ; afficher le résultat. Dans un tableur, si la valeur de n est en A2, la formule =3*A2+1 calcule le résultat correspondant.

La formule est une conjecture issue des observations. La tester sur n=5 donne 16, ce qui la confirme pour ce nouveau cas, mais plusieurs tests ne démontrent pas à eux seuls qu'elle est vraie pour toutes les valeurs. La démonstration générale relève du calcul littéral.

### Méthode
1. Organiser les valeurs dans un tableau.
2. Comparer les résultats et rechercher une régularité.
3. Proposer une formule qui explique les observations.
4. Traduire la formule en instructions ou en formule de tableur.
5. Tester une nouvelle valeur.
6. Dire clairement qu'il s'agit d'une conjecture, pas encore d'une preuve.

### Exemple résolu
Pour n=1,2,3, les résultats sont 4,7,10. Ils augmentent de 3. On conjecture la formule 3n+1. Pour n=5, elle donne 3×5+1=16.

### Questions corrigées
**Q1.** Les résultats 4, 7, 10, 13 augmentent chaque fois de :
- A. 2
- B. 3
- C. 4
- D. 7

Réponse : **B**. Chaque résultat est supérieur de 3 au précédent.

**Q2.** Quelle formule correspond au tableau n=1→4, n=2→7, n=3→10 ?
- A. 3n+1
- B. 2n+2
- C. n+3
- D. 4n

Réponse : **A**. Pour n=1, 3×1+1=4 ; pour n=2, 7 ; pour n=3, 10.

**Q3.** Avec la conjecture résultat=3n+1, quel résultat obtient-on pour n=5 ?
- A. 15
- B. 16
- C. 18
- D. 20

Réponse : **B**. 3×5+1=16.

**Q4.** Tester la formule pour n=1,2,3 et 4 suffit-il à prouver qu'elle est vraie pour tous les entiers ?
- A. Oui
- B. Non

Réponse : **B**. Les tests donnent des indices et permettent de formuler une conjecture, mais ne remplacent pas une démonstration générale.

**Q5.** Dans un tableur, si n est en A2, quelle formule calcule 3n+1 ?
- A. =3+A2
- B. =3*A2+1
- C. =A2+1
- D. =3*(A2+1)

Réponse : **B**. On multiplie la valeur de A2 par 3, puis on ajoute 1.

---

# PARTIE B — 30 EXERCICES ET PROBLÈMES CORRIGÉS

## PIEX-01 — Identifier une instruction
Dans « saisir un prix, multiplier par 3, afficher le résultat », identifier l'entrée et la sortie.

**Correction :** entrée : prix ; traitement : multiplication par 3 ; sortie : résultat affiché.

## PIEX-02 — Suivre l'ordre
Départ x=9 ; soustraire 4 ; multiplier par 5. Donner le résultat.

**Correction :** 9−4=5 ; 5×5=**25**.

## PIEX-03 — Ordre différent
Départ x=9 ; multiplier par 5 ; soustraire 4.

**Correction :** 9×5−4=**41**.

## PIEX-04 — Calcul de prix
Écrire les étapes pour calculer le prix de 8 articles à 2,50 € l'unité.

**Correction :** saisir quantité 8 et prix 2,50 ; calculer 8×2,50 ; afficher **20 €**.

## PIEX-05 — Entrées/sorties
Un programme reçoit une longueur et une largeur, puis affiche l'aire d'un rectangle. Nommer les deux entrées et la sortie.

**Correction :** entrées : longueur et largeur ; sortie : aire calculée par longueur×largeur.

## PIEX-06 — Formule
Traduire P=2(L+l) en instructions ordonnées.

**Correction :** lire L ; lire l ; calculer s=L+l ; calculer P=2×s ; afficher P.

## PIEX-07 — Prédiction
Départ a=3 ; multiplier par 4 ; ajouter 5 ; afficher.

**Correction :** 3×4=12 ; 12+5=**17**.

## PIEX-08 — Prédiction
Départ a=3 ; ajouter 5 ; multiplier par 4 ; afficher.

**Correction :** (3+5)×4=**32**.

## PIEX-09 — Tableau de suivi
Départ n=10 ; soustraire 2 ; diviser par 4 ; ajouter 6.

**Correction :** 10 → 8 → 2 → **8**.

## PIEX-10 — Calcul d'aire
Un programme lit c, puis calcule c×c. Que calcule-t-il ? Pour c=7, donner le résultat.

**Correction :** le carré de c ; 7²=**49 unités carrées** si c est une longueur.

## PIEX-11 — Répétition
Répéter 7 fois « avancer de 2 unités ». Distance totale.

**Correction :** 7×2=**14 unités**.

## PIEX-12 — Carré tracé
Un robot répète 4 fois « avancer de 5 cm ; tourner de 90° ». Quelle figure trace-t-il et quelle distance parcourt-il ?

**Correction :** un carré de côté 5 cm ; distance totale 4×5=**20 cm** ; rotation cumulée 360°.

## PIEX-13 — Polygone régulier
Un robot répète 6 fois « avancer de 3 cm ; tourner de 60° ». Quelle est la longueur totale parcourue et la rotation cumulée ?

**Correction :** 18 cm et 360°. La séquence décrit un hexagone régulier si le déplacement et le virage sont exécutés dans le même sens à chaque répétition.

## PIEX-14 — Répétition d'un calcul
Un compteur part de 5 et on ajoute 3 à chaque répétition pendant 4 répétitions. Valeur finale.

**Correction :** 5+4×3=**17**.

## PIEX-15 — Détecter une erreur
Pour calculer l'aire d'un rectangle, un élève écrit A=2(L+l). Identifier la formule utilisée et corriger.

**Correction :** 2(L+l) est le périmètre ; l'aire est A=L×l.

## PIEX-16 — Dépendance
Un programme calcule le prix de n billets à 6 € : P=6n. Calculer P pour n=9.

**Correction :** 6×9=**54 €**.

## PIEX-17 — Formule avec plusieurs opérations
Un programme calcule le double d'un nombre augmenté de 7 : écrire l'expression si l'on double la somme du nombre et de 7, puis calculer pour x=5.

**Correction :** 2(x+7) ; pour x=5, 2×12=**24**.

## PIEX-18 — Séquence de déplacement
Un robot avance de 4 unités, tourne de 90°, avance de 4 unités. Quelle distance totale parcourt-il ?

**Correction :** 4+4=**8 unités**. La rotation ne modifie pas la distance.

## PIEX-19 — Répétition et angle
Répéter 8 fois « tourner de 45° ». Rotation cumulée.

**Correction :** 8×45°=**360°**.

## PIEX-20 — Construire un algorithme
Décrire un algorithme qui lit le côté c d'un carré et affiche son périmètre et son aire.

**Correction :**
1. Lire c.
2. Calculer P=4×c.
3. Calculer A=c×c.
4. Afficher P et A.
Pour c=6 cm : P=24 cm et A=36 cm².

---

## PIEX-21 — Paramètres et valeurs
Un algorithme calcule P=2(L+l). Calculer P pour L=8 et l=5. **Correction :** 2×(8+5)=26.

## PIEX-22 — Même algorithme, nouvelles valeurs
Un programme calcule le prix T=6n. Donner le résultat pour n=7 puis n=9. **Correction :** 42 € puis 54 €.

## PIEX-23 — Repérer une régularité
Un tableau donne n=1,2,3 et résultats 5,8,11. Quelle régularité observes-tu ? **Correction :** le résultat augmente de 3 à chaque étape ; une conjecture est 3n+2.

## PIEX-24 — Tester une conjecture
On conjecture résultat=3n+2. Calculer le résultat pour n=6. **Correction :** 3×6+2=20.

## PIEX-25 — Conjecture ou preuve
Un élève teste une formule pour n=1,2,3,4 et obtient les bons résultats. A-t-il démontré qu'elle est vraie pour tout entier ? **Correction :** non ; il a testé quatre cas et formulé une conjecture, mais une preuve générale est nécessaire.

## PIEX-26 — Tableur
La valeur de n est saisie en A2. Écrire une formule de tableur pour calculer 5n−1. **Correction :** =5*A2-1.

## PIEX-27 — Construire un algorithme
Décrire un algorithme qui lit n, calcule 4n+3 et affiche le résultat. **Correction :** lire n ; calculer r=4×n+3 ; afficher r.

## PIEX-28 — Vérifier une nouvelle valeur
Le tableau n=1,2,3 donne 6,10,14. On conjecture 4n+2. Vérifier pour n=5. **Correction :** 4×5+2=22.

## PIEX-29 — Paramètres d'un rectangle
Un algorithme calcule l'aire A=L×l. Calculer A pour L=7 et l=4, puis pour L=8 et l=4. **Correction :** 28 unités² puis 32 unités².

## PIEX-30 — Distinguer données et instructions
Dans un programme qui lit une distance d puis affiche 2d, nommer le paramètre et le traitement. **Correction :** paramètre : d ; traitement : multiplier d par 2 ; sortie : 2d.

# PARTIE C — AUTOMATISMES (12)

1. Dans un algorithme, les données fournies sont les **entrées**.
2. Le résultat communiqué est la **sortie**.
3. Une suite d'instructions exécutées l'une après l'autre est une **séquence**.
4. Départ 4, ajouter 5 : résultat **9**.
5. Départ 4, multiplier par 5 : résultat **20**.
6. 2(x+3) pour x=4 vaut **14**.
7. Aire d'un rectangle : **L×l**.
8. Périmètre d'un carré : **4c**.
9. Répéter 6 fois une action de 3 unités donne **18 unités**.
10. 5 rotations de 90° donnent **450°**.
11. Une boucle à nombre fixé annonce le nombre de **répétitions**.
12. Une condition « si… alors… » est une instruction conditionnelle, **hors périmètre de ce lot 5e**.

---

# PARTIE D — RÉVISION QCM (20 QUESTIONS)

**Q1.** Un algorithme est :
- A. une suite d'instructions organisées
- B. un résultat au hasard
- C. une unité de longueur
- D. un graphique
Réponse : **A**. Il décrit une méthode.

**Q2.** Une valeur saisie par l'utilisateur est :
- A. une sortie
- B. une entrée
- C. une erreur
- D. une boucle
Réponse : **B**.

**Q3.** Départ 5, ajouter 2, multiplier par 3 :
- A. 21
- B. 17
- C. 11
- D. 15
Réponse : **A**. (5+2)×3=21.

**Q4.** Départ 5, multiplier par 3, ajouter 2 :
- A. 21
- B. 17
- C. 11
- D. 15
Réponse : **B**. 15+2=17.

**Q5.** Dans un programme qui calcule le prix de n objets à p euros, les entrées sont :
- A. n et p
- B. seulement le prix total
- C. uniquement le résultat
- D. le nom du programme
Réponse : **A**.

**Q6.** La sortie de ce programme est :
- A. n
- B. p
- C. le prix total np
- D. une instruction de saisie
Réponse : **C**.

**Q7.** Pour calculer l'aire d'un rectangle :
- A. L+l
- B. 2(L+l)
- C. L×l
- D. 4L
Réponse : **C**.

**Q8.** Départ x=8 ; soustraire 3 ; résultat :
- A. 11
- B. 5
- C. 24
- D. 3
Réponse : **B**.

**Q9.** Répéter 4 fois une action de 5 cm produit un déplacement total de :
- A. 9 cm
- B. 15 cm
- C. 20 cm
- D. 25 cm
Réponse : **C**.

**Q10.** Quatre rotations de 90° donnent :
- A. 90°
- B. 180°
- C. 270°
- D. 360°
Réponse : **D**.

**Q11.** Une boucle à nombre fixé :
- A. répète une séquence un nombre annoncé de fois
- B. s'exécute jusqu'à une condition
- C. choisit au hasard
- D. ne répète jamais
Réponse : **A**.

**Q12.** Dans un algorithme, afficher un résultat correspond :
- A. à une entrée
- B. à une sortie
- C. à une condition
- D. à un commentaire
Réponse : **B**.

**Q13.** Départ 2 ; ajouter 3 ; multiplier par 4 :
- A. 14
- B. 20
- C. 24
- D. 32
Réponse : **B**. (2+3)×4=20.

**Q14.** « Si x est supérieur à 5 alors afficher oui » utilise :
- A. une boucle fixe
- B. une condition
- C. une sortie seule
- D. une formule de périmètre
Réponse : **B**. Cette notion est identifiée mais reste hors périmètre de ce lot.

**Q15.** Pour un carré de côté 6, le périmètre vaut :
- A. 12
- B. 24
- C. 36
- D. 18
Réponse : **B**. 4×6=24.

---

**Q16.** Dans P=2(L+l), L et l sont :
- A. des sorties
- B. des paramètres
- C. des instructions
- D. des commentaires
Réponse : **B**. Ce sont les données qui reçoivent des valeurs.

**Q17.** Pour L=8 et l=3, P=2(L+l) vaut :
- A. 11
- B. 16
- C. 22
- D. 24
Réponse : **C**. 2×(8+3)=22.

**Q18.** Les résultats 5, 8, 11, 14 augmentent de :
- A. 2
- B. 3
- C. 4
- D. 5
Réponse : **B**.

**Q19.** Pour la formule conjecturée 3n+2, quel résultat obtient-on pour n=4 ?
- A. 12
- B. 13
- C. 14
- D. 15
Réponse : **C**. 3×4+2=14.

**Q20.** Qu'est-ce qu'une conjecture issue d'un tableau ?
- A. Une règle proposée à partir de régularités observées
- B. Une preuve valable dans tous les cas
- C. Une instruction d'affichage
- D. Une valeur d'entrée
Réponse : **A**. Une conjecture doit ensuite être justifiée par un raisonnement si l'on veut établir une propriété générale.

# PARTIE E — ÉVALUATION DE SYNTHÈSE (20 POINTS)

## Exercice 1 — Séquence (5 points)
On part de x=7. L'algorithme soustrait 2, multiplie le résultat par 4, puis affiche.
1. Donner la valeur après la première instruction. (1 pt)
2. Donner la valeur affichée. (2 pts)
3. Expliquer pourquoi l'ordre des instructions est important. (2 pts)

**Correction :** après soustraction : 5 ; résultat final : 20 ; si l'on multipliait d'abord puis soustrayait, on obtiendrait 26 : l'ordre change le résultat.

## Exercice 2 — Entrées et sorties (5 points)
Un programme reçoit la longueur L et la largeur l d'un rectangle, puis affiche son périmètre.
1. Nommer les entrées. (1 pt)
2. Écrire la formule. (1 pt)
3. Donner les instructions essentielles. (2 pts)
4. Calculer pour L=8 cm et l=3 cm. (1 pt)

**Correction :** entrées L et l ; P=2(L+l) ; lire L, lire l, calculer P, afficher P ; P=2×11=22 cm.

## Exercice 3 — Répétition fixe (5 points)
Un robot répète 4 fois « avancer de 3 cm ; tourner de 90° ».
1. Combien d'avancées effectue-t-il ? (1 pt)
2. Quelle distance parcourt-il ? (2 pts)
3. Quelle rotation cumulée effectue-t-il ? (1 pt)
4. Quelle figure obtient-il si le mouvement se répète régulièrement ? (1 pt)

**Correction :** 4 avancées ; 12 cm ; 360° ; un carré de côté 3 cm.

## Exercice 4 — Concevoir une séquence et formuler une conjecture (5 points)
Un tableau donne les valeurs suivantes : n=1 → 4 ; n=2 → 7 ; n=3 → 10.
1. Décrire la régularité observée. (1 pt)
2. Proposer une formule qui pourrait donner le résultat pour n. (2 pts)
3. Écrire les instructions d'un algorithme qui lit n et affiche le résultat calculé. (1 pt)
4. Tester la formule pour n=5. (1 pt)

**Correction :** les résultats augmentent de 3 ; une conjecture est 3n+1 ; lire n, calculer r=3×n+1, afficher r ; pour n=5, r=16. Les exemples soutiennent la conjecture mais ne la démontrent pas pour toutes les valeurs.

## Barème indicatif
- 17–20 : acquis solides.
- 13–16 : acquis globalement présents.
- 9–12 : maîtrise fragile ; reprendre ordre, entrées/sorties et répétitions.
- 0–8 : reprise guidée avec simulation pas à pas.

---

# PARTIE F — RAPPROCHEMENT HISTORIQUE ET CONTRÔLES

## Inventaire à fusionner
- PI01 : algorithme et instructions.
- PI02 : séquencement.
- PI03 : entrées/sorties.
- PI04 : traduction de formules.
- PI05 : prédiction de résultats.
- PI06 : paramètres et valeurs — correspondance désormais couverte par PI-PARAMETRES-VALEURS.
- PI07 : répétitions simples à nombre fixé — correspondance désormais couverte par PI-REPETITION-FIXE.
- PI08 : boucles de tracé géométrique — à rapprocher des exercices de répétition et de tracé.
- PI-A01 à A05 : identifier entrées/instructions/sorties, séquencement, formule, prédiction et répétition fixe.
- NC42 à NC45 : exercices algorithmiques à transférer ici, sans conserver de doublons dans nombres et calculs.
- Attendu programme 5e ajouté : formuler une conjecture à partir d'un langage algorithmique ou d'un tableur, couvert par PI-CONJECTURE et relié à ALG-PREUVE.
- L'ancienne section provisoire PI-06 sur les répétitions est renommée PI-REPETITION-FIXE pour éviter la collision avec l'inventaire historique PI06 (paramètres/valeurs).

## Contrôles restant
1. Rapprocher les exercices historiques PI et NC42–45 et préserver les énoncés réellement récupérés.
2. Vérifier les traces de calcul, les formulations de pseudo-code et les unités.
3. Vérifier la distinction entre boucle à nombre fixé et boucle conditionnelle.
4. Produire les éventuels schémas de séquence/organigrammes seulement s'ils clarifient le fonctionnement.
5. Harmoniser les identifiants canoniques et les références dans la roadmap.
6. Faire relire indépendamment et valider pédagogiquement avant publication.

**Bilan du recueil :** 8 leçons, 22 questions de leçon, 30 exercices/problèmes corrigés, 12 automatismes, 20 QCM de révision corrigés et une évaluation sur 20 points avec corrigé. Première rédaction complétée, audit interne en cours, non validée par un professionnel et non publiable publiquement.
