# Géométrie 5e — leçons C01 à C03 (reconstitution éditoriale)

- Date : 31/12/2026.
- Origine : les recherches de contexte attestent que des textes complets C01, C02 et C03 ont été rédigés le 31/12/2026 vers 13:19 UTC. Leur corps intégral n'a pas été restitué dans les résultats accessibles.
- Statut de ce fichier : **nouvelle reconstitution éditoriale**, produite à partir des objectifs et notions attestés. Ce n'est pas une copie ni une récupération verbatim des leçons historiques.
- Usage : base de travail à relire et contrôler au regard du programme 5e 2026-2027, notamment les figures, les constructions et les justifications.

---

## M5-GEO-C01 — Construire une hauteur dans un triangle et repérer l'orthocentre

### Objectifs
- Reconnaître une hauteur dans un triangle.
- Construire les trois hauteurs, y compris lorsqu'il faut prolonger un côté.
- Repérer leur point de concours : l'orthocentre.

### Prérequis
Droites perpendiculaires, angle droit, côtés et sommets d'un triangle, usage de l'équerre.

### Cours
Dans un triangle, une **hauteur** est une droite qui passe par un sommet et qui est perpendiculaire à la droite portant le côté opposé.

Par exemple, dans le triangle ABC :
- la hauteur issue de A passe par A et est perpendiculaire à (BC) ;
- la hauteur issue de B passe par B et est perpendiculaire à (AC) ;
- la hauteur issue de C passe par C et est perpendiculaire à (AB).

Attention : si le triangle est obtus, la hauteur peut rencontrer le prolongement d'un côté, en dehors du segment. Il faut donc parfois prolonger le côté à la règle avant de tracer la perpendiculaire.

Les trois hauteurs d'un triangle se coupent en un même point : **l'orthocentre**, souvent noté H.

Position de l'orthocentre :
- triangle aigu : H est à l'intérieur ;
- triangle rectangle : H est le sommet de l'angle droit ;
- triangle obtus : H est à l'extérieur.

### Exemple résolu
On considère un triangle ABC obtus en A.
1. Tracer la droite (BC) et la prolonger si nécessaire.
2. Placer l'équerre le long de (BC), faire glisser jusqu'à ce que le bord perpendiculaire passe par A.
3. Tracer la hauteur issue de A.
4. Recommencer depuis B, perpendiculairement à (AC), puis depuis C, perpendiculairement à (AB).
5. Les trois droites se rencontrent en H : c'est l'orthocentre. Dans ce cas obtus, H se trouve à l'extérieur du triangle.

### Méthode
1. Identifier le sommet d'où part la hauteur.
2. Repérer le côté opposé et, si nécessaire, sa droite prolongée.
3. Tracer par le sommet la perpendiculaire à cette droite.
4. Recommencer depuis un autre sommet pour repérer l'orthocentre.
5. Vérifier les angles droits avec l'équerre.

### Erreurs fréquentes
- Tracer une hauteur depuis le milieu du côté opposé : c'est confondre hauteur et médiane.
- Tracer une perpendiculaire au segment sans prolonger le côté alors que le pied de la hauteur est à l'extérieur.
- Croire que les trois hauteurs doivent toujours être à l'intérieur du triangle.
- Confondre l'orthocentre avec le centre du cercle circonscrit.

### QCM corrigés
**Q1.** Une hauteur d'un triangle est :
- A. une droite passant par un sommet et perpendiculaire au côté opposé ou à son prolongement ;
- B. un segment reliant deux milieux ;
- C. une droite passant par le milieu d'un côté.
  
Réponse : **A**. La perpendicularité au côté opposé est la propriété déterminante.

**Q2.** Dans un triangle obtus, une hauteur :
- A. est toujours entièrement à l'intérieur ;
- B. peut rencontrer le prolongement d'un côté ;
- C. est parallèle au côté opposé.
  
Réponse : **B**. Le pied de la hauteur peut se trouver hors du segment opposé.

**Q3.** Le point commun aux trois hauteurs s'appelle :
- A. le centre du cercle circonscrit ;
- B. le milieu du triangle ;
- C. l'orthocentre.
  
Réponse : **C**. L'orthocentre est le point de concours des hauteurs.

### Transfert
Construis un triangle obtus ABC, puis ses trois hauteurs. Indique où se trouve l'orthocentre.
  
**Correction attendue :** prolonger les côtés nécessaires, tracer chaque perpendiculaire depuis le sommet opposé ; les trois hauteurs se coupent à l'extérieur du triangle. Le point obtenu est H, l'orthocentre.

### Critère de maîtrise
L'élève construit correctement une hauteur issue de chacun des sommets, y compris avec un côté prolongé, et identifie l'orthocentre sans le confondre avec un autre centre.

---

## M5-GEO-C02 — Démontrer qu'une médiane partage un triangle en deux aires égales

### Objectifs
- Définir et construire une médiane.
- Comprendre pourquoi une médiane partage un triangle en deux triangles de même aire.
- Justifier cette égalité à partir des bases et d'une hauteur commune.

### Prérequis
Milieu d'un segment, triangle, formule de l'aire d'un triangle.

### Cours
Dans un triangle ABC, la **médiane issue de A** est le segment qui relie le sommet A au milieu M du côté opposé [BC]. Ainsi, M appartient à [BC] et BM = MC.

Les triangles ABM et ACM ont :
- des bases BM et MC de même longueur ;
- la même hauteur, celle issue de A relative à la droite (BC).

Or l'aire d'un triangle se calcule par :
  
Aire = (base × hauteur) ÷ 2.

Les deux aires sont donc égales. Une médiane partage toujours un triangle en deux triangles de même aire.

Attention : cela ne signifie pas que les deux triangles ont forcément le même périmètre, ni qu'ils sont superposables ou isométriques.

### Exemple résolu
Dans ABC, M est le milieu de [BC]. On sait que BC = 10 cm et que la hauteur issue de A mesure 6 cm.
- BM = MC = 10 ÷ 2 = 5 cm.
- Aire(ABM) = (5 × 6) ÷ 2 = 15 cm².
- Aire(ACM) = (5 × 6) ÷ 2 = 15 cm².
- Aire(ABC) = (10 × 6) ÷ 2 = 30 cm².

Chaque moitié a donc une aire de 15 cm².

### Méthode
1. Identifier le sommet de départ de la médiane.
2. Construire le milieu du côté opposé.
3. Relier le sommet à ce milieu.
4. Pour justifier l'égalité des aires, repérer les deux bases égales et la hauteur commune.
5. Utiliser la formule de l'aire du triangle si une valeur numérique est demandée.

### Erreurs fréquentes
- Confondre médiane et hauteur : une médiane passe par un sommet et le milieu du côté opposé ; elle n'est pas nécessairement perpendiculaire.
- Affirmer que les deux triangles sont égaux en forme : seule l'égalité des aires est garantie.
- Oublier que les deux triangles ont la même hauteur relative à la droite portant le côté opposé.
- Utiliser des bases de longueurs différentes sans vérifier qu'elles correspondent au milieu.

### QCM corrigés
**Q1.** Une médiane issue de A rejoint :
- A. le pied de la hauteur issue de A ;
- B. le milieu du côté opposé à A ;
- C. le centre du cercle circonscrit.
  
Réponse : **B**. C'est la définition d'une médiane.

**Q2.** Si M est le milieu de [BC], alors :
- A. BM = MC ;
- B. AM est perpendiculaire à BC dans tous les triangles ;
- C. AB = AC.
  
Réponse : **A**. Être milieu signifie être sur le segment et à égale distance de ses extrémités.

**Q3.** Une médiane partage un triangle en deux triangles :
- A. de même périmètre dans tous les cas ;
- B. rectangles dans tous les cas ;
- C. de même aire.
  
Réponse : **C**. Ils ont des bases égales et une hauteur commune.

### Transfert
Un triangle a une base BC de 14 cm et une hauteur issue de A de 5 cm. M est le milieu de [BC]. Calcule l'aire de chacun des triangles ABM et ACM.
  
**Correction :** BM = MC = 7 cm. Chaque aire vaut (7 × 5) ÷ 2 = **17,5 cm²**. L'aire totale vaut 35 cm².

### Critère de maîtrise
L'élève construit une médiane et explique l'égalité des deux aires en citant explicitement les bases égales et la hauteur commune.

---

## M5-GEO-C03 — Caractériser le parallélisme avec les angles

### Objectifs
- Identifier des angles alternes-internes et des angles correspondants.
- Utiliser une propriété d'angles pour justifier que deux droites sont parallèles.
- Distinguer une propriété directe et sa réciproque.

### Prérequis
Droites, sécante, angles, égalité d'angles, vocabulaire intérieur/extérieur.

### Cours
Une **sécante** est une droite qui coupe deux autres droites.

Lorsque deux droites sont coupées par une sécante :
- les angles **alternes-internes** sont situés entre les deux droites et de part et d'autre de la sécante ;
- les angles **correspondants** occupent la même position autour des deux points d'intersection.

Quatre propriétés permettent de raisonner dans les deux sens :
1. **Propriété directe des alternes-internes :** si deux droites sont parallèles, alors les angles alternes-internes qu'elles déterminent avec une sécante ont la même mesure.
2. **Propriété directe des correspondants :** si deux droites sont parallèles, alors les angles correspondants qu'elles déterminent avec une sécante ont la même mesure.
3. **Réciproque des alternes-internes :** si une paire d'angles alternes-internes formés par deux droites et une même sécante a la même mesure, alors ces deux droites sont parallèles.
4. **Réciproque des correspondants :** si une paire d'angles correspondants formés par deux droites et une même sécante a la même mesure, alors ces deux droites sont parallèles.

Une réciproque ne s'applique pas à deux angles quelconques. Il faut d'abord identifier la position des angles : alternes-internes (entre les deux droites et de part et d'autre de la sécante) ou correspondants (même position relative aux deux intersections).

### Exemple résolu
Les droites (d) et (e) sont coupées par une sécante. Deux angles correspondants mesurent chacun 72°.
- Les angles sont dans la même position relative aux deux intersections.
- Ils ont la même mesure.
- D'après la réciproque de la propriété des angles correspondants, (d) et (e) sont parallèles.

On peut aussi exploiter des angles alternes-internes égaux lorsque la configuration et la propriété réciproque correspondante sont explicitement établies dans le cours.

### Méthode
1. Repérer les deux droites et la sécante.
2. Identifier précisément la paire d'angles utilisée.
3. Vérifier leur position : correspondants ou alternes-internes.
4. Comparer leurs mesures.
5. Énoncer la propriété ou sa réciproque, puis conclure avec les noms des droites.

### Erreurs fréquentes
- Conclure au parallélisme parce que deux angles quelconques sont égaux.
- Confondre angles adjacents, opposés par le sommet, correspondants et alternes-internes.
- Oublier de nommer la propriété utilisée.
- Inverser propriété et réciproque : « parallèles donc angles égaux » n'a pas le même sens logique que « angles correspondants égaux donc parallèles ».

### QCM corrigés
**Q1.** Deux droites parallèles sont coupées par une sécante. Deux angles alternes-internes ont pour mesure :
- A. toujours des mesures égales ;
- B. toujours une somme de 90° ;
- C. toujours une somme de 180°.
  
Réponse : **A**. Dans cette configuration, les angles alternes-internes sont égaux.

**Q2.** Deux angles correspondants mesurent 68° chacun. Que peut-on conclure si ces angles sont formés par les mêmes deux droites et une sécante ?
- A. Les droites sont perpendiculaires ;
- B. Les droites sont parallèles ;
- C. Les droites sont confondues.
  
Réponse : **B**. On applique la réciproque de la propriété des angles correspondants.

**Q3.** Pour justifier un parallélisme, il faut :
- A. comparer deux angles choisis au hasard ;
- B. regarder seulement l'apparence du dessin ;
- C. identifier une configuration d'angles adaptée et citer la propriété correspondante.
  
Réponse : **C**. Une figure à l'échelle ou son apparence ne remplace pas une justification.

### Transfert
Deux droites (d) et (e) sont coupées par une sécante. Une paire d'angles correspondants mesure 112° et 112°. Rédige une justification du parallélisme.
  
**Correction attendue :** les deux angles sont correspondants et de même mesure. D'après la réciproque de la propriété des angles correspondants, les droites (d) et (e) sont parallèles.

### Banque complémentaire d'exercices — intégration du lot Word du 1er janvier 2027

Les exercices ci-dessous sont rattachés à M5-GEO-C03 ; ils ne constituent pas une nouvelle leçon ni un nouvel identifiant canonique. Ils complètent les trois QCM et le transfert déjà présents. Les répétitions de compétence sont conservées comme entraînement progressif, mais doivent être dédoublonnées au niveau du futur catalogue question par question.

**Exercice 1 — Reconnaître des angles alternes-internes**

Deux droites sont coupées par une sécante. Comment reconnaît-on une paire d'angles alternes-internes ?

**Correction :** ils sont situés entre les deux droites et de part et d'autre de la sécante. Leur position suffit à les identifier ; il n'est pas nécessaire de mesurer les angles.

**Exercice 2 — Reconnaître des angles correspondants**

Comment reconnaît-on deux angles correspondants ?

**Correction :** ils occupent la même position relative autour des deux points d'intersection : même côté de la sécante et même position autour de chaque intersection.

**Exercice 3 — Propriété directe des correspondants**

Les droites (d) et (e) sont parallèles. Deux angles correspondants sont formés par une sécante. Le premier mesure 47°. Combien mesure le second ?

**Correction :** 47°, car les angles correspondants sont égaux lorsque les droites sont parallèles.

**Exercice 4 — Propriété directe des alternes-internes**

Deux droites parallèles sont coupées par une sécante. Un angle alterne-interne mesure 132°. Détermine son angle alterne-interne associé.

**Correction :** 132°, car les angles alternes-internes sont égaux lorsque les droites sont parallèles.

**Exercice 5 — Réciproque des correspondants**

Deux angles correspondants mesurent 75° chacun. Que peut-on conclure si ces angles sont formés par les mêmes deux droites et une sécante ?

**Correction :** les deux droites sont parallèles, d'après la réciproque de la propriété des angles correspondants.

**Exercice 6 — Réciproque des alternes-internes**

Deux angles alternes-internes mesurent 109° et 109°. Peut-on conclure que les deux droites sont parallèles ? Justifie.

**Correction :** oui, à condition que les angles soient bien alternes-internes par rapport aux deux droites et à la sécante. Ils sont égaux ; la réciproque permet de conclure au parallélisme.

**Exercice 7 — Attention à la position**

Deux angles de 60° sont indiqués sur une figure, mais ils sont tous les deux du même côté de la sécante et à l'intérieur des deux droites. Peut-on appliquer la réciproque des angles alternes-internes ?

**Correction :** non. Ils ne sont pas alternes-internes puisqu'ils sont du même côté de la sécante. Leur égalité ne suffit pas à appliquer cette réciproque.

**Exercice 8 — Calcul d'angle correspondant**

Deux droites parallèles sont coupées par une sécante. Un angle correspondant mesure 124°. Calcule l'autre angle correspondant.

**Correction :** 124°, par la propriété directe des angles correspondants.

**Exercice 9 — Calcul d'angle**

Un angle correspondant à un angle de 68° est recherché. Les deux droites sont parallèles. Quelle est sa mesure ?

**Correction :** 68°. Les angles correspondants sont égaux lorsque les droites sont parallèles ; il ne faut pas soustraire à 180°.

**Exercice 10 — Rédiger une démonstration**

Sur une figure, les angles A et B sont alternes-internes. On sait que A = 83° et B = 83°. Rédige une conclusion complète.

**Correction :** les angles A et B sont alternes-internes et ont la même mesure. D'après la réciproque de la propriété des angles alternes-internes, les deux droites coupées par la sécante sont parallèles.

**Exercice 11 — Calculer puis démontrer**

Deux angles correspondants mesurent 3x + 20° et 5x − 30°. On sait qu'ils sont égaux. Calcule x puis indique la conclusion géométrique.

**Correction :** 3x + 20 = 5x − 30, donc 50 = 2x et x = 25. Chaque angle mesure 95°. Comme ils sont correspondants et égaux, les deux droites sont parallèles par la réciproque.

**Exercice 12 — Repérer une justification incomplète**

Malo écrit : « Les angles sont égaux, donc les droites sont parallèles. » Pourquoi cette justification est-elle incomplète ?

**Correction :** il n'identifie pas la position des angles. Il faut préciser qu'il s'agit d'angles alternes-internes ou correspondants, formés par les deux droites et une même sécante. Une égalité quelconque ne suffit pas.

**Exercice 13 — Choisir le bon raisonnement**

On sait que deux droites sont parallèles et qu'une paire d'angles alternes-internes est formée. Faut-il utiliser une propriété ou une réciproque pour calculer le second angle ?

**Correction :** la propriété directe : les droites sont parallèles, donc les angles alternes-internes sont égaux.

**Exercice 14 — Problème de synthèse**

Une sécante coupe deux droites. Une paire d'angles correspondants vaut 2x + 15° et 3x − 25°. Les angles sont égaux. Calcule x et explique ce que cela permet d'affirmer.

**Correction :** 2x + 15 = 3x − 25, donc x = 40. Les deux angles mesurent 95°. Puisqu'ils sont correspondants et égaux, la réciproque permet d'affirmer que les deux droites sont parallèles.

### Automatismes complémentaires

1. Si deux droites parallèles sont coupées par une sécante, que peut-on dire des angles correspondants ? **Ils sont égaux.**
2. Quelle réciproque permet de prouver que deux droites sont parallèles à partir d'une paire d'angles alternes-internes égaux ? **La réciproque de la propriété des angles alternes-internes.**
3. Deux angles correspondants mesurent 91° et 89°. Peut-on conclure au parallélisme ? **Non, ils ne sont pas égaux.**
4. Une paire d'angles alternes-internes est égale à 125°. Quelle est la conclusion ? **Les deux droites sont parallèles.**
5. La propriété directe part-elle du parallélisme ou de l'égalité des angles ? **Du parallélisme.**

### Mini-évaluation complémentaire (sur 10 points)

a) Définis deux angles alternes-internes. (2 points)

b) Deux angles correspondants sont formés par une sécante à deux droites parallèles. Le premier mesure 116°. Donne la mesure du second et la propriété utilisée. (2 points)

c) Deux angles alternes-internes mesurent 72° chacun. Que peut-on conclure ? (2 points)

d) Deux angles correspondants mesurent 4x + 8° et 6x − 22°. Ils sont égaux. Calcule x. (2 points)

e) Pourquoi faut-il identifier la position des angles avant d'utiliser une réciproque ? (2 points)

**Corrigé :** a) ils sont situés entre les deux droites et de part et d'autre de la sécante ; b) 116°, propriété directe des angles correspondants ; c) les deux droites sont parallèles, par la réciproque des alternes-internes ; d) 4x + 8 = 6x − 22, donc 30 = 2x et x = 15 ; e) la réciproque ne s'applique qu'à une paire d'angles alternes-internes ou correspondants formée par les deux droites et une même sécante.

**Limite de support :** les descriptions textuelles ne remplacent pas des figures annotées. Avant utilisation élève, ajouter des schémas exacts pour identifier les positions des angles, sans suggérer visuellement une propriété qui n'est pas donnée.

### Critère de maîtrise
L'élève identifie sans ambiguïté une paire d'angles correspondants ou alternes-internes, distingue propriété et réciproque, et rédige une conclusion correctement justifiée.

---

## Contrôles éditoriaux à effectuer avant intégration

1. Vérifier dans le programme officiel applicable à la 5e 2026-2027 le niveau de formalisation attendu pour les propriétés et réciproques d'angles.
2. Ajouter des figures géométriques exactes et lisibles pour chaque leçon ; les figures ne doivent pas suggérer une propriété qui n'est pas donnée.
3. Vérifier les constructions avec une équerre, une règle et, selon les exercices, un compas.
4. Contrôler que les QCM n'ont qu'une seule réponse correcte et que les distracteurs ciblent une erreur réelle.
5. Harmoniser les identifiants avec le catalogue GEO existant et fusionner les répétitions avant publication.
6. Faire relire les justifications et les constructions par une personne compétente en enseignement des mathématiques.

**Statut final :** reconstitution éditoriale complète pour C01–C03 ; contrôle programme, harmonisation avec le corpus et validation pédagogique encore nécessaires.
