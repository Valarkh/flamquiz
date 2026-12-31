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

Deux propriétés utiles :
1. Si deux droites sont parallèles, alors les angles alternes-internes qu'elles déterminent avec une sécante ont la même mesure.
2. Si deux droites déterminent avec une sécante une paire d'angles correspondants de même mesure, alors ces deux droites sont parallèles.

La deuxième phrase est une réciproque : elle permet de conclure au parallélisme à partir de l'égalité d'angles correspondants. Il faut identifier correctement les angles et vérifier qu'ils sont bien dans la configuration décrite.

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
