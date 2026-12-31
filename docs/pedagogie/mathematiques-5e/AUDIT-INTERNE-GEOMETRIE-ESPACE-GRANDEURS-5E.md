# Audit de consolidation — géométrie, espace, grandeurs et mesures — mathématiques 5e

- Date : 31 décembre 2026.
- Programme de référence : arrêté MENE2602912A du 18 février 2026, BO n°10 du 5 mars 2026 ; application en 5e à la rentrée 2026-2027.
- Nature : inventaire, arbitrage anti-doublon, contrôle de périmètre et préparation à la canonicalisation M182. Ce rapport ne vaut pas validation pédagogique professionnelle.
- Sources examinées : audit GEO-01 à GEO-100, consolidation GEO-90 à GEO-100, reconstitutions GEO-90 à GEO-98, C01-C03, RSP-01 à RSP-03, ES-01 à ES-03, GM-01 à GM-08, registre de récupération partielle et révisions GE01-GE03.

## 1. Résultat exécutif

Le corpus existant permet de préparer un lot consolidé de **26 leçons autonomes** :
- 13 leçons de géométrie plane et triangles ;
- 2 leçons de repérage et transformation ;
- 3 leçons d'espace/solides ;
- 8 leçons de grandeurs, mesures et volumes.

Le bloc RSP-03 (angles, bissectrice, symétrie axiale) est un recueil d'automatismes, pas une leçon autonome. Les révisions GE01-GE03 et les questions partiellement récupérées sont des ressources de révision/provenance, pas des leçons supplémentaires.

Le contenu GM-01 à GM-08 a déjà fait l'objet d'un audit indépendant M169 : 8/8 leçons, 24/24 questions, 15 problèmes, 10 automatismes, 12 QCM de révision et 6 exercices d'évaluation recalculés ; 169 assertions numériques ont réussi. Verdict du rapport : **VALIDABLE APRÈS CORRECTIONS**. Les corrections documentaires M169 ont été appliquées. Cette revue indépendante n'est toutefois pas une validation par un enseignant qualifié ni une autorisation de publication.

Les leçons GEO-90 à GEO-98, C01-C03, RSP-01/02 et ES-01/03 sont des reconstitutions éditoriales. Les figures et certains contrôles visuels restent à produire. Les textes historiques intégraux GEO-01 à GEO-89 n'ont pas été retrouvés ; ne jamais présenter les nouvelles rédactions comme des récupérations exactes.

## 2. Cartographie des 26 leçons canoniques proposées

| # | Code source principal | Titre canonique de travail | Fusion / alias / remarque |
|---:|---|---|---|
| 1 | GEO-90 | Reconnaître et caractériser un parallélogramme | Leçon de base de la famille |
| 2 | GEO-91 | Reconnaître un rectangle et utiliser ses propriétés | Cas particulier ; conserver distinct |
| 3 | GEO-92 | Reconnaître un losange et utiliser ses propriétés | Cas particulier ; conserver distinct |
| 4 | GEO-93 | Reconnaître un carré et organiser les propriétés des quadrilatères | Synthèse rectangle/losange/carré |
| 5 | GEO-94 | Construire un parallélogramme | Construction et contrôle par propriétés |
| 6 | GEO-95 | Calculer l'aire d'un parallélogramme | Ne pas confondre hauteur et côté oblique |
| 7 | GEO-96 | Construire un triangle à partir de données | Données, instruments, ordre des constructions |
| 8 | GEO-97 | Utiliser et démontrer la somme des angles d'un triangle | La démonstration par parallèle doit rester présente |
| 9 | GEO-98 | Utiliser les médiatrices et le cercle circonscrit dans des triangles particuliers | Limiter aux cas particuliers prévus en 5e |
| 10 | GEO-A07 | Calculer l'aire d'un triangle | Leçon distincte, reliée aux hauteurs |
| 11 | M5-GEO-C01 | Construire les hauteurs d'un triangle et repérer l'orthocentre | Alias de GEO-99 ; ne pas dupliquer |
| 12 | M5-GEO-C02 | Démontrer qu'une médiane partage un triangle en deux aires égales | Alias de GEO-100 ; distinct de la hauteur |
| 13 | M5-GEO-C03 | Caractériser le parallélisme avec les angles | Alias thématique GEO-50/GEO-81 ; une seule leçon |
| 14 | RSP-01 | Lire et placer des points dans un repère orthogonal | Rapproché de GEO-67 |
| 15 | RSP-02 | Construire une symétrie centrale comme demi-tour | Fusionne les doublons GEO-64/GEO-65 |
| 16 | ES-01 | Lire et construire une perspective cavalière | Pavé, cube, prisme et cylindre |
| 17 | ES-02 | Lire les vues et dénombrer un empilement de cubes | Fusionne GEO-62/GEO-87 |
| 18 | ES-03 | Comprendre et vérifier les patrons des solides | Cube, pavé, prisme, cylindre ; GEO-56 et GEO-88 en provenance |
| 19 | GM-01 | Mesurer et convertir des longueurs et des aires dans les problèmes | Conversions et choix des unités |
| 20 | GM-02 | Comprendre le volume et compter des unités cubiques | Dénombrement, assemblages et unité cubique |
| 21 | GM-03 | Calculer le volume d'un cube et d'un pavé droit | Formules et dimensions |
| 22 | GM-04 | Calculer le volume d'un prisme droit | Fusion thématique de GEO-58 ; calcul distinct du patron ES-03 |
| 23 | GM-05 | Convertir les unités de volume et de capacité | GEO-61 en provenance |
| 24 | GM-06 | Calculer l'aire d'un disque | GEO-59 en provenance ; ne pas confondre avec le patron du cylindre |
| 25 | GM-07 | Calculer le volume d'un cylindre de révolution | Formule et conversions en capacité |
| 26 | GM-08 | Résoudre des problèmes de volumes composés et choisir une stratégie | Réinvestissement, pas une formule nouvelle |

Ces titres sont des titres de travail ; les IDs applicatifs seront calculés avec `makeLessonId` uniquement après validation des titres exacts et de la progression.

## 3. Décisions anti-doublons et provenance

### Géométrie plane et triangles
- GEO-50 et GEO-81 pointent vers M5-GEO-C03 ; aucune leçon distincte sur le parallélisme ne doit être créée.
- GEO-99 pointe vers M5-GEO-C01 ; GEO-100 pointe vers M5-GEO-C02.
- GEO-48/GEO-83/GEO-84 se répartissent entre hauteur et médiane ; ne pas fusionner ces deux notions en une seule leçon.
- GEO-79/GEO-85/GEO-98 sont réunis dans une seule progression sur les médiatrices et le cercle circonscrit dans les triangles particuliers.
- GEO-A07 reste distinct de GEO-95 : aire du triangle versus aire du parallélogramme.
- GEO-A09 à GEO-A11 n'ont pas de corps intégral retrouvé ; ne pas les déclarer livrés ni créer de leçons autonomes sur la seule base de leurs identifiants.

### Repérage et transformations
- GEO-67 est couvert par RSP-01.
- GEO-64/GEO-65 sont fusionnés dans RSP-02.
- GEO-66 et le contenu RSP-03 sur la symétrie axiale restent dans les automatismes ; ne pas créer une leçon de symétrie axiale qui ferait doublon.
- La translation GEO-68 est exclue du socle 5e et reclassée en 4e.

### Espace, solides et grandeurs
- GEO-62/GEO-87 sont fusionnés dans ES-02.
- GEO-56 (patron du cube) et les items de patrons de prisme/cylindre sont traités dans ES-03.
- GEO-58 (prisme à base parallélogramme) est relié à ES-03 pour la reconnaissance du solide et à GM-04 pour le calcul de volume ; ne pas confondre ces deux tâches.
- GEO-61 (conversions volume/capacité) est couvert par GM-05.
- GEO-59 (aire du disque) est couvert par GM-06 ; GEO-88 (patron du cylindre) reste dans ES-03. Ce sont deux notions différentes.
- GM-02 (unité cubique et dénombrement) reste distinct d'ES-02 (lecture des vues) : l'un travaille la mesure du volume, l'autre la représentation spatiale.
- GM-08 (volumes composés) reste distinct de GM-02 : calculer et décomposer des volumes n'est pas le même objectif que compter des cubes unités.
- Les questions partielles du complément GEOMETRIE sont rattachées à leurs leçons : Q5 → C03, Q6 → GEO-97, Q7 → C01, Q8 → GM-04. Elles ne constituent pas une évaluation autonome récupérée.
- Les révisions GE01-GE03 et RSP-03 sont des ressources de révision/automatismes ; ne pas les importer comme nouvelles leçons.

## 4. Limites de programme à maintenir

- Symétrie axiale : automatisme ; symétrie centrale/demi-tour : objectif d'apprentissage 5e.
- Angles usuels, opposés par le sommet, adjacents, supplémentaires et bissectrice : automatismes. Caractériser le parallélisme par les angles alternes-internes/correspondants : objectif d'apprentissage.
- Triangles : démontrer la somme des angles ; construire à partir de données ; médiatrices/cercle circonscrit dans les triangles particuliers ; aire, hauteurs et concours, médianes et égalité des aires.
- Quadrilatères : propriétés caractéristiques des côtés opposés et diagonales ; construire et déterminer la nature ; rectangle, losange et carré ; aire du parallélogramme et figures complexes.
- Espace : perspectives cavalières de pavé/cube/cylindre/prisme ; patrons de pavé/prisme/cylindre ; volumes cube/pavé/prisme ; conversions volume/capacité ; aire du disque ; volume du cylindre.
- Translation, triangle rectangle inscrit dans un demi-cercle, Pythagore, Thalès, vecteurs et droite des milieux ne doivent pas être importés dans le socle 5e.
- L'inégalité triangulaire reste un approfondissement facultatif dans l'arbitrage de niveau, pas un attendu central à imposer.

## 5. Contrôles de qualité et limites documentaires

| Corpus | État du contrôle | Limites restantes |
|---|---|---|
| GEO-90 à GEO-98, GEO-A07 | Leçons complètes reconstituées, QCM et transferts présents | Audit indépendant question par question, figures et contrôle des preuves à faire |
| C01-C03 | Trois leçons complètes, 9 QCM et transferts | Audit indépendant, figures et harmonisation des IDs à faire |
| RSP-01/02/03 | Deux leçons, automatismes, 8 exercices, 10 automatismes, 12 QCM, évaluation 20 points | Contrôle indépendant des questions et figures de repérage/symétrie à faire |
| ES-01/02/03 | Trois leçons, questions de compréhension et transferts | Figures/patrons à produire ; vérifier que les vues ne supposent pas un solide unique |
| GM-01 à GM-08 | Audit indépendant M169, 169 assertions numériques ; corrections documentaires appliquées | Relecture professionnelle, figures et dépendances ES/GEO à finaliser |
| GEO-01 à GEO-89 historiques | Inventaires, fragments, résumés et décisions de fusion | Textes intégraux non retrouvés ; aucune comparaison ligne à ligne possible |

Le rapport M169 sur GM a identifié 9 anomalies importantes, 11 mineures et 3 suggestions après sa première revue ; les corrections documentaires ont été appliquées dans le recueil. Cela ne transforme pas le lot en validation professionnelle par un enseignant.

### Figures et médias

- Les constructions de triangles, hauteurs, médianes, parallélogrammes et symétries ont un bénéfice visuel évident ; les figures devront être créées ou intégrées en seconde passe.
- Les perspectives, vues et patrons de solides nécessitent des représentations visuelles pour plusieurs tâches ; les questions concernées ne doivent pas être publiées sans leurs figures.
- Les calculs de volumes, conversions, aires et démonstrations simples peuvent rester textuels lorsque les données suffisent.
- Ne pas générer d'illustrations décoratives ; produire uniquement les schémas nécessaires à la compréhension ou à l'évaluation.

## 6. Statut et prochaine étape

- Inventaire des sources et des doublons : effectué.
- Cartographie de 26 leçons canoniques de travail : effectuée.
- Arbitrages de fusion et frontières de programme : établis.
- Audit indépendant GM M169 : effectué et corrections documentaires appliquées.
- Audit indépendant GEO/C01/RSP/ES : à effectuer.
- Recalcul et contrôle de toutes les questions des 18 leçons géométrie/espace : à effectuer.
- Canonicalisation des 26 IDs : à effectuer après validation des titres.
- Lot M182 géométrie/espace/grandeurs : à construire après les contrôles de contenu.
- Revue professionnelle et droits : en attente.
- Bindings correctifs et médias géométriques : à construire et tester.
- Soumission/publication : non autorisées et non effectuées.

**Conclusion :** le corpus existant permet de préparer un lot de 26 leçons sans recréer les doublons déjà identifiés. La partie GM dispose d'un audit indépendant après corrections ; les autres leçons restent des reconstitutions éditoriales à auditer et à illustrer lorsque nécessaire. Aucun contenu n'est prêt à être déclaré publiable.
