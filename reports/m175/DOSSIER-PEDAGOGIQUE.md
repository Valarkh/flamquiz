# M175 — Dossier de revue humaine : Mathématiques, 6e, Solides et volumes

- **Leçon canonique** : `6e.maths.geometrie-et-mesures.solides-et-volumes`
- **Date de consultation des sources** : 2026-12-30
- **Statut du dossier** : `pending_human_review`
- **Validation pédagogique** : non effectuée
- **Droits de réutilisation** : `à_confirmer_par_propriétaire`
- **Soumission au processus curateur** : non
- **Publication officielle** : non

Ce document prépare une revue humaine. Il ne valide aucune question et n'autorise aucune publication. Les propositions ci-dessous ne doivent pas être copiées dans une contribution M174 tant que la justesse, l'adéquation à la 6e, les distracteurs, les explications, les sources et les droits n'ont pas été contrôlés puis acceptés nommément par un relecteur habilité.

La version structurée et exploitable par le relecteur est [`solides-volumes.revue-humaine.json`](./solides-volumes.revue-humaine.json).

## 1. Référentiel et nuance de calendrier

Source primaire : **Programme officiel de mathématiques du cycle 3**, BO n° 16 du 17 avril 2025, NOR `MENE2504620A`.

- Page d'article : https://www.education.gouv.fr/bo/2025/Hebdo16/MENE2504620A
- PDF consulté : https://www.education.gouv.fr/sites/default/files/programme-de-math-matiques-pour-le-cycle-3-439827.pdf
- Article 3 : le programme s'applique aux classes de CM1 et de 6e à la rentrée 2025-2026, puis au CM2 à la rentrée 2026-2027.
- Page Éduscol des ressources : https://eduscol.education.gouv.fr/5712/ressources-d-accompagnement-du-programme-de-mathematiques-au-cycle-3 — elle présente les ressources pour une application à tous les niveaux à la rentrée 2026-2027.

**Conséquence** : la formulation de la mission « applicable en 6e à la rentrée 2026-2027 » ne doit pas être reproduite comme date propre à la 6e dans le BO. Le présent dossier retient le texte du BO pour la 6e et conserve la formulation Éduscol comme information distincte.

### Attendus explicitement pertinents dans le PDF

- Page 19 : découverte de l'unité `cm³`, lien avec le dénombrement d'assemblages de cubes et détermination de volumes.
- Page 20 : objectifs « Connaître l'unité centimètre cube », « Comparer des volumes » et « Déterminer un volume ».
- Pages 23-24, « La vision dans l'espace » : assemblages de cubes, Passage entre objets 3D et représentations 2D, dénombrements et objectif « Voir dans l'espace des assemblages de cubes ».

Les formules générales `côté³` et `longueur × largeur × hauteur`, ainsi que `1 L = 1 dm³`, ne figurent pas explicitement dans ces objectifs 6e. Cela ne démontre pas qu'elles sont interdites ; cela impose une décision de relecture pédagogique plutôt que de les présenter comme des attendus explicitement écrits.

## 2. Sources et limites de corroboration

| Réf. | Source | Usage retenu | Limite |
|---|---|---|---|
| S1 | BO cycle 3, article et PDF ci-dessus, pages 19-20 et 23-24 | Autorité de programme et objectifs | Ne valide pas à lui seul la justesse de chaque item |
| S2 | Éduscol, exemples d'activités, https://eduscol.education.fr/document/64878/download | Pistes sur le cube unité, les comparaisons et les représentations | PDF complet non lisible dans l'environnement ; extraits de recherche seulement, vérification humaine requise |
| S3 | https://www.mathematiques-college-lycee.fr/sixieme/grandeurs-et-mesures/volumes/cours/ | Contrôle mathématique du cube unité, du dénombrement et de la conservation du volume | Source secondaire, pas une autorité de programme |
| S4 | https://www.maths-college.fr/cours-maths-6eme/solides-vocabulaire-patrons-cube-pave-6e.html | Contrôle du vocabulaire : 6 faces, 12 arêtes, 8 sommets | Source secondaire ; auteur affiché Hélène Marvier, page marquée mise à jour en septembre 2026 |
| S5 | https://www.kartable.fr/ressources/mathematiques/cours/les-volumes-et-les-contenances/60175 | Contre-vérification factuelle des formules et de `1 L = 1 dm³` | Contient des éléments d'anciens programmes ; ne tranche pas l'adéquation au BO 2025 |

Les recherches ont aussi rencontré des pages aux formulations contradictoires sur les formules de volume. Elles n'ont pas été utilisées pour arbitrer le programme. Les mentions légales n'ont pas pu être lues : aucun droit de reprise de ces sources secondaires n'est déduit de leur consultation.

## 3. Inventaire des huit questions candidates existantes

Source applicative : `runtime-app/public/legacy/index.html:1046-1053`. Une copie existe dans `FlamQuiz-vivante.html:992-999` et dans `preserved/` ; aucune n'a été modifiée. Dans cette banque, la première cellule après l'énoncé est la bonne réponse.

**Nature du contenu** : les huit items sont des contenus explicites de type A dans le jeu historique, et non le résultat d'un générateur. Aucun contenu de type B n'est utilisé. Le `lessonId` canonique reste une référence de type C tant qu'aucune autorisation officielle n'existe. Tous les items sont de type D tant que leur revue pédagogique et leurs droits ne sont pas confirmés. Huit candidates existent donc réellement, mais zéro leçon officielle validée n'est démontrée.

| N° | Candidate existante | Constats | Décision proposée |
|---|---|---|---|
| C1 | Volume d'un cube de 2 cm de côté ; réponse 8 cm³ | Exact mathématiquement, mais demande une formule non explicite dans les objectifs 6e retenus | **Réviser** en assemblage de 8 cubes unité |
| C2 | Volume d'un cube de 3 cm de côté ; réponse 27 cm³ | Exact, même réserve sur la formule ; redondant avec C1 | **Réviser** en assemblage de 27 cubes unité |
| C3 | Volume d'un pavé 4 × 3 × 2 cm ; réponse 24 cm³ | Exact, mais formule et simple application numérique ; ne fait pas voir la structuration en cubes | **Réviser** en deux couches de 12 cubes unité |
| C4 | 1 litre correspond à 1 dm³ | Exact mathématiquement, mais conversion absente des objectifs explicitement cités et hors de la progression `cm³`/comparaison retenue | **Écarter de ce lot**, sans conclure à son interdiction générale |
| C5 | Nombre de faces d'un cube ; réponse 6 | Exact mais item de vocabulaire isolé | **Fusionner** avec C6/C7 en un item de vocabulaire |
| C6 | Nombre d'arêtes d'un cube ; réponse 12 | Exact mais redondant avec C5 | **Fusionner** avec C5/C7 |
| C7 | Nombre de sommets d'un pavé droit ; réponse 8 | Exact ; changer de solide ajoute une variation inutile pour un premier lot | **Fusionner** et harmoniser sur le cube |
| C8 | Le volume mesure l'espace occupé | Pertinent, mais distracteurs à préciser pour distinguer volume, contour et aire | **Conserver en clarifiant** |

La banque candidate ne contient pas d'item explicite de **comparaison de volumes** ni de **vision dans l'espace / assemblage représenté**. Les propositions Q5 et Q6 comblent ces deux manques au lieu de conserver huit items uniquement parce que la banque en contient huit.

## 4. Proposition soumise à revue humaine

Toutes les questions ont la version de brouillon `2026-12-30-draft-1`, le statut `pending_human_review` et des droits non confirmés. Les identifiants de choix sont stables dans le JSON. Les explications doivent être relues avec l'énoncé et les distracteurs, pas séparément.

### Q01 — Connaître le cube unité

- **Énoncé** : « Quel est le volume d'un cube dont chaque arête mesure 1 cm ? »
- **Choix** : `1 cm` ; `1 cm²` ; `1 cm³` ; `1 m³`.
- **Réponse** : `1 cm³`.
- **Explication proposée** : « Un cube de 1 cm de côté est le cube unité qui sert à mesurer les volumes. Son volume est 1 centimètre cube, écrit 1 cm³. »
- **Objectif** : connaître l'unité centimètre cube (S1, p. 19-20) ; contrôle S3.
- **Réserve** : faire vérifier que les trois unités voisines sont comprises comme distracteurs et non comme une introduction prématurée de conversions.

### Q02 — Dénombrer un assemblage de 8 cubes

- **Énoncé** : « Un assemblage est formé de deux couches. Chaque couche contient 2 rangées de 2 cubes identiques de 1 cm de côté. Quel est le volume total de l'assemblage ? »
- **Choix** : `4 cm³` ; `6 cm³` ; `8 cm³` ; `16 cm³`.
- **Réponse** : `8 cm³`.
- **Explication proposée** : « Une couche contient 2 × 2 = 4 cubes. Il y a deux couches, donc 4 + 4 = 8 cubes. Chaque cube a un volume de 1 cm³ : le volume total est 8 cm³. »
- **Objectif** : déterminer un volume par dénombrement d'assemblages de cubes (S1, p. 19-20) ; contrôle S3.
- **Provenance** : adaptation pédagogique de C1, sans reprise d'un texte externe.
- **Réserve** : valider qu'une représentation accompagnant l'item en revue rend les deux couches non ambiguës.

### Q03 — Dénombrer un assemblage de 27 cubes

- **Énoncé** : « Un assemblage comporte trois couches. Chaque couche est un carré de 3 rangées de 3 cubes de 1 cm de côté. Quel est le volume total ? »
- **Choix** : `9 cm³` ; `18 cm³` ; `27 cm³` ; `54 cm³`.
- **Réponse** : `27 cm³`.
- **Explication proposée** : « Chaque couche contient 3 × 3 = 9 cubes. Les trois couches contiennent 9 + 9 + 9 = 27 cubes. Comme chaque cube occupe 1 cm³, le volume total est 27 cm³. »
- **Objectif** : déterminer un volume par dénombrement (S1, p. 19-20) ; contrôle S3.
- **Provenance** : adaptation de C2.
- **Réserve** : vérifier que « carré de 3 rangées de 3 cubes » est compris sans formule générale du cube.

### Q04 — Structurer un dénombrement en couches et rangées

- **Énoncé** : « Un assemblage possède deux couches identiques. Dans chaque couche, il y a 4 rangées de 3 cubes de 1 cm de côté. Quel est le volume total ? »
- **Choix** : `7 cm³` ; `12 cm³` ; `24 cm³` ; `48 cm³`.
- **Réponse** : `24 cm³`.
- **Explication proposée** : « Dans une couche, il y a 4 rangées de 3 cubes, soit 12 cubes. Les deux couches contiennent 12 + 12 = 24 cubes. Le volume total est donc 24 cm³. »
- **Objectif** : déterminer un volume (S1, p. 19-20) ; contrôle S3.
- **Provenance** : adaptation de C3.
- **Réserve** : le distracteur `7 cm³` correspond à une addition des nombres affichés ; le relecteur doit confirmer qu'il reste plausible sans prêter à confusion sur l'énoncé.

### Q05 — Comparer deux volumes de même mesure

- **Énoncé** : « Le solide A est formé de deux couches de 3 cubes. Le solide B est formé d'une seule couche de 6 cubes. Tous ces cubes sont identiques et ont un volume de 1 cm³. Que peut-on dire des volumes des deux solides ? »
- **Choix** : « A a un volume plus grand » ; « B a un volume plus grand » ; « Les deux solides ont le même volume » ; « On ne peut pas comparer sans connaître leur forme ».
- **Réponse** : « Les deux solides ont le même volume » (`6 cm³`).
- **Explication proposée** : « A contient 2 × 3 = 6 cubes et B contient 6 cubes. Ils ont donc le même nombre de cubes unité et le même volume, 6 cm³, même si leur forme est différente. »
- **Objectif** : comparer des volumes (S1, p. 20) ; contrôle S3 sur la conservation du volume lorsque la disposition change.
- **Provenance** : nouvel item de brouillon remplaçant C4 dans ce lot.
- **Réserve** : fournir un schéma en revue pour que les deux constructions soient parfaitement définies.

### Q06 — Voir dans l'espace un assemblage représenté

- **Énoncé** : « Sur une vue de face, un assemblage montre trois piles côte à côte. Leur hauteur est respectivement de 2, 1 et 2 cubes. Il n'y a pas d'autre rangée derrière ces piles. Combien de cubes contient l'assemblage ? »
- **Choix** : `3` ; `4` ; `5` ; `6`.
- **Réponse** : `5`.
- **Explication proposée** : « La première pile contient 2 cubes, la deuxième 1 cube et la troisième 2 cubes. Le total est 2 + 1 + 2 = 5 cubes. »
- **Objectif** : voir dans l'espace des assemblages de cubes et passer d'une représentation à l'objet (S1, p. 23-24).
- **Provenance** : nouvel item de brouillon ; aucune question existante ne couvrait cet objectif.
- **Réserve** : l'absence de rangée arrière doit être illustrée ; sans schéma, l'item reste à considérer comme ambigu pour des cubes cachés.

### Q07 — Relier faces, arêtes et sommets

- **Énoncé** : « Pour un cube, quel triplet donne, dans l'ordre, le nombre de faces, d'arêtes et de sommets ? »
- **Choix** : `(6, 12, 8)` ; `(6, 8, 12)` ; `(8, 12, 6)` ; `(4, 8, 6)`.
- **Réponse** : `(6, 12, 8)`.
- **Explication proposée** : « Un cube a 6 faces : le dessus, le dessous et 4 faces latérales. Il a 12 arêtes : 4 en haut, 4 en bas et 4 verticales. Il a 8 sommets : 4 en haut et 4 en bas. »
- **Objectif** : vocabulaire et représentations des solides, en lien avec S1 p. 23-24 ; contrôle factuel S4.
- **Provenance** : fusion de C5, C6 et C7.
- **Réserve** : vérifier que le vocabulaire « arête » et « sommet » a bien été rencontré par les élèves avant de proposer cet item.

### Q08 — Donner le sens du volume

- **Énoncé** : « Que mesure le volume d'un solide ? »
- **Choix** : « La longueur de son contour » ; « L'espace qu'il occupe » ; « La surface de son enveloppe » ; « Sa masse ».
- **Réponse** : « L'espace qu'il occupe ».
- **Explication proposée** : « Le volume correspond à la place qu'occupe un solide dans l'espace. On le mesure ici en centimètres cubes. Deux solides de formes différentes peuvent occuper le même volume. »
- **Objectif** : donner du sens à la grandeur volume et à son unité (S1, p. 19-20) ; contrôle S3.
- **Provenance** : clarification de C8.
- **Réserve** : faire valider la distinction avec aire et masse pour des élèves de 6e.

## 5. Grille de revue humaine obligatoire

Pour **chaque** Q01 à Q08, le relecteur doit renseigner dans le JSON ou dans une revue traçable :

1. exactitude mathématique de l'énoncé, de la réponse et de l'explication ;
2. adéquation explicite au programme et au niveau 6e ;
3. autonomie et absence d'ambiguïté, schéma relu lorsqu'il est demandé ;
4. pertinence et absence d'ambiguïté de chaque distracteur ;
5. apport réel de l'explication ;
6. perturbation éventuelle introduite par le vocabulaire ou les nombres ;
7. sources effectivement lues et pertinence de chacune ;
8. provenance et droit de réutilisation/modification validés par le propriétaire ;
9. décision nominative : accepter, corriger ou refuser, avec date et réserve.

Tant qu'une ligne n'est pas acceptée, elle reste exclue de toute publication. Une validation technique, un test vert ou la présence dans le catalogue canonique ne constitue pas une validation pédagogique.

## 6. Séparation avec les preuves techniques M175

Les tests M175 utilisent une **fixture synthétique indépendante**, dont le titre et la clé éditoriale contiennent `TEST SYNTHÉTIQUE M175 — NE PAS PUBLIER HORS TEST`. Elle sert uniquement à démontrer, dans une stack PostgreSQL/Supabase jetable et détruite après usage :

- le partage technique d'une même version entre deux familles ;
- l'isolation des tentatives et progressions ;
- le parcours enfant réel en ligne, de la leçon au résultat ;
- hors ligne, l'affichage du catalogue en cache et le refus honnête de démarrer un nouveau quiz officiel sans revalidation serveur ;
- le masquage de la variante après révocation.

**Arbitrage produit du 2026-12-30** : la politique M173/M174 est conservée. Les autorisations officielles ne sont pas mises en cache, sans durée de grâce ni révocation différée. La disponibilité hors ligne de nouveaux quiz officiels est reportée à une décision produit distincte. La reprise et les résultats des quiz personnels restent régis par les mécanismes offline existants, notamment M169.

Cette fixture n'est ni une leçon pédagogique réelle ni un contenu validé ; son enregistrement technique éphémère dans le catalogue de test ne survit pas à la destruction de la stack. Aucune des questions réelles C1-C8 ou Q01-Q08 n'est soumise, approuvée ou publiée par les tests. Les comptes utilisent le domaine réservé `example.test` et aucune donnée de famille réelle n'est utilisée.
