# Audit indépendant M169 — Grandeurs et mesures, volumes 5e

- **Date de revue :** 31 décembre 2026.
- **Branche auditée :** `docs/methode-production-pedagogique`.
- **Commit initial de la revue :** `0c9002cff69d75842ed4dca56c572a158ac16c02`.
- **Base après intégration des 14 commits concurrents :** `be570b35ab8caed39ad786b2c22de1d03d8fdfbb` ; le blob du document audité est strictement inchangé entre ces deux commits (`ab370a1b5061144862c78b7fb201fb66c1a49592`).
- **Document audité :** `docs/pedagogie/mathematiques-5e/GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md`.
- **Empreinte du document audité :** SHA-256 `4d71011a1cd043eca93596407cab565407ee05bfeb40669fc63e1af1b70ad289` ; 1 295 lignes, 39 823 octets.
- **Nature de cette revue :** audit documentaire, mathématique et éditorial indépendant. Elle ne constitue ni une validation par un enseignant qualifié, ni une autorisation de publication.

## 1. Résultat global

### Verdict : **VALIDABLE APRÈS CORRECTIONS**

Le lot est mathématiquement solide dans sa très grande majorité et les notions centrales sont bien placées en 5e dans le programme 2026. En revanche, des ambiguïtés de contenance, une convention d'arrondi, une affirmation de récupération historique trop forte et plusieurs défauts de l'évaluation empêchent de le déclarer validé en l'état.

| Contrôle | Résultat |
|---|---|
| Leçons | 8/8 lues intégralement |
| Questions de compréhension | 24/24 examinées ; une seule bonne réponse dans chaque QCM |
| Transferts de leçon | 8/8 examinés |
| Problèmes corrigés | 15/15 recalculés et relus |
| Automatismes | 10/10 recalculés |
| QCM de révision | 12/12 examinés ; une seule bonne réponse dans chaque QCM |
| Évaluation | 6/6 exercices recalculés ; total de 20 points exact |
| Contrôle algorithmique indépendant | 169 assertions numériques réussies |
| Erreurs certaines de formule, opération, conversion ou unité de la bonne réponse | Aucune détectée |
| Anomalies ouvertes | 0 BLOQUANT, 9 IMPORTANT, 11 MINEUR, 3 SUGGESTION |

**Précision essentielle :** les 169 assertions vérifient notamment les calculs avec `π = 3,14` et, lorsque c'est pertinent, la valeur avec `π` exact. Elles ne valident pas automatiquement la clarté d'un énoncé, la pertinence d'un distracteur, la progressivité ou l'adéquation à des élèves réels.

### Erreurs mathématiques et ambiguïtés numériques

- Aucune erreur certaine n'a été trouvée dans les formules `L × l × h`, `a³`, `A_base × h`, `πr²` et `πr²h`, ni dans les conversions de longueurs, d'aires, de volumes et de capacités.
- **GM-06, transfert (lignes 672–677) — IMPORTANT :** `9 × 3,14 = 28,26` est exact, mais `9π = 28,274333…` s'arrondit à **28,27 m² au centième**, non à 28,26 m². Le produit affiché est donc correct avec `π = 3,14`, mais il ne répond pas sans ambiguïté à la demande d'arrondi au centième de l'aire exacte.
- **PS-GM-05 (lignes 941–949) :** le résultat final 19,63 m² est correct aussi bien avec `π = 3,14` qu'avec la valeur exacte `6,25π = 19,634954…`. La valeur intermédiaire `19,625` doit être explicitement arrondie ; ce n'est pas une erreur certaine du résultat final.
- Les 36 QCM ont chacun une seule réponse mathématiquement correcte. Certains distracteurs sont toutefois redondants ou peu diagnostiques, sans créer de seconde bonne réponse.

## 2. Périmètre, méthode et sources

### 2.1 Méthode

1. Lecture intégrale des huit leçons, de leurs exemples, erreurs fréquentes, questions et transferts.
2. Recalcul manuel puis second contrôle par script Node.js temporaire, hors dépôt, avec 169 assertions.
3. Examen individuel de chaque QCM : exactitude, unicité, unités, distracteurs et explication.
4. Examen de chaque problème, automatisme et item d'évaluation, y compris le barème et la couverture des compétences.
5. Comparaison aux textes officiels 2026 et aux fichiers de récupération historique du dépôt.
6. Aucune modification du contenu source ; seul le présent rapport est ajouté.

### 2.2 Sources primaires effectivement consultées

| Source | Passages utilisés | Accès et limite |
|---|---|---|
| [BO n°10 du 5 mars 2026, MENE2602912A](https://www.education.gouv.fr/bo/2026/Hebdo10/MENE2602912A) | Arrêté du 18 février 2026 ; article 3 : 5e à la rentrée 2026-2027, 4e en 2027-2028, 3e en 2028-2029 | Page HTML officielle lue |
| [Annexe 2 — Programme de mathématiques du cycle 4, copie de l'académie de Bordeaux](https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/wp-content/uploads/sites/3/2025/12/Annexe-2-%E2%80%93-Programme-de-mathematiques-pour-le-cycle-4-480716.pdf) | Page 12, 5e, « Représentation de l'espace » : vues, empilements, perspectives, patrons, volumes, conversions, disque et cylindre | PDF de 20 pages téléchargé et texte intégral extrait par OCR ; SHA-256 `e20a05da6c68a08c4487fc63a3345c902f5249b4bf6e950765bfb9c2da0aadb9` |
| [Programme de mathématiques 5e, copie de l'académie de Bordeaux](https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/wp-content/uploads/sites/3/2025/12/Programme_mathematiques_5e.pdf) | Page 2 : unités d'aires/volume et puissances ; page 4 : représentation de l'espace ; page 5 : aires et conversions de longueurs/aires | PDF de 8 pages téléchargé et texte intégral extrait par OCR ; SHA-256 `2962fcd688e7e38a93f07d9f6729bc50878e9c9a084de425dbf5af2f1b1d1895` |
| [Automatismes officiels 5e, copie de l'académie de Bordeaux](https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/programmes-et-docs-daccompagnement-college-cycle4/) | Page 2 : vues d'empilements, dénombrement, perspective cavalière et patron du cube | PDF de 3 pages téléchargé et lu par OCR ; SHA-256 `203c49eec7e74dd26ab6c9da6a731707b1376465d0326901cbbcfd7b7cddb705` |
| [Exemples de mise en œuvre officiels 5e, copie de l'académie de Bordeaux](https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/programmes-et-docs-daccompagnement-college-cycle4/) | Pages 6–7 : dénombrement, construction de la formule du pavé, prisme, `1 L = 1 dm³`, disque et cylindre ; page 10 : parallélogramme et conversions | PDF de 18 pages téléchargé et lu par OCR ; SHA-256 `4b886a4485b948effbb2c77bbe945675d0dd5c0cd4c015eebbbb8016f4c50681` |
| [Éduscol — Ressources d'accompagnement du programme de mathématiques au cycle 4](https://eduscol.education.gouv.fr/5736/ressources-d-accompagnement-du-programme-de-mathematiques-au-cycle-4) | Calendrier progressif d'entrée en application | Page lue ; cohérente avec l'article 3 du BO |

Les copies PDF ont été intégralement extraites par OCR ; les passages cités ont été relus dans les transcriptions. Cette revue ne prétend pas avoir contrôlé visuellement chaque figure ou chaque élément de mise en page des PDF sources.

### 2.3 Ressources non accessibles ou non exploitées comme lectures intégrales

- Le téléchargement direct de l'annexe sur `education.gouv.fr` a répondu **HTTP 403**, y compris avec en-têtes de navigateur.
- Le PDF intégral du BO sur `education.gouv.fr` a également répondu **HTTP 403**.
- La copie de l'académie de Toulouse testée a répondu **HTTP 502**.
- Des extractions `open_url` tronquées n'ont pas été considérées comme des lectures intégrales.
- Une nouvelle tentative de consultation de l'index Bordeaux pendant la présente revue a été interrompue par le serveur (`RemoteDisconnected`) ; les passages cités ont pu être revérifiés dans les transcriptions des quatre PDF déjà téléchargés et identifiés par leurs empreintes ci-dessus.
- Les textes historiques intégraux GM01–GM07 et GM-A01–A10 n'ont pas été retrouvés. Les énoncés intégraux et options de PS-GM-13 à PS-GM-15 ne sont pas récupérés.

## 3. Conformité au programme officiel 5e

Le calendrier annoncé dans le document audité est exact : le BO place bien la 5e à la rentrée 2026-2027.

| Attendu officiel | Présence dans le lot | Appréciation |
|---|---|---|
| Reconnaître des vues d'empilements et dénombrer des cubes | GM-02 ; dépendance déclarée à ES-02 | Notion bien de 5e, mais la tâche visuelle n'est pas démontrée dans le présent fichier : **IMP-05** |
| Construire/relier perspectives cavalières et patrons | Renvoi à ES-01 à ES-03 | Délégation cohérente ; ces leçons externes n'ont pas été auditées dans M169 |
| Calculer le volume du cube et du pavé droit | GM-03, PS-GM-01/02/07/11/13/15, évaluation Ex2 | Conforme ; exemples officiels pages 6–7 |
| Calculer le volume du prisme droit | GM-04, PS-GM-03, évaluation Ex3 | Conforme ; un pavé droit est bien un prisme particulier |
| Connaître et convertir les unités usuelles de volume et de capacité | GM-05, nombreux problèmes, R2/R8/R11, évaluation Ex1 | Conforme ; `1 L = 1 dm³` est explicitement donné dans les exemples officiels page 6 |
| Calculer l'aire du disque | GM-06, PS-GM-05, A8, R6, évaluation Ex4 | Conforme |
| Calculer le volume du cylindre de révolution | GM-07, PS-GM-04/08/12/14, A9, R7, évaluation Ex5 | Conforme ; ne pas reclasser cette notion en 4e |
| Résoudre des problèmes avec conversions de longueurs et d'aires | GM-01, PS-GM-06, évaluation Ex1 pour les aires | Conforme à la page 5 du programme 5e |
| Calculer les aires du triangle et du parallélogramme | Prérequis mobilisés dans GM-04 ; renvoi à GEO-A07 et GEO-95 | Attendus de 5e ; qualité des leçons externes non auditée ici |
| Volumes composés et stratégie de décomposition | GM-08, PS-GM-10, transfert GM-08 | Réinvestissement pertinent des volumes au programme, mais pas objectif officiel autonome explicitement formulé : **MIN-11** |
| Pyramide, cône, sphère, aires latérales/totales | Explicitement hors périmètre | Exclusion cohérente avec le niveau 5e |

**Conclusion de niveau :** aucune notion centrale du lot n'est à reclasser hors 5e. La conformité d'une notion ne valide toutefois ni la formulation ni la qualité pédagogique de chaque question.

## 4. Registre des anomalies et corrections recommandées

La colonne « nature » distingue les constats certains des appréciations pédagogiques et des limites de preuve.

| ID | Sévérité | Nature | Localisation | Constat et correction recommandée |
|---|---|---|---|---|
| **IMP-01** | **IMPORTANT** | Anomalie certaine de traçabilité | GM-04 Q1, lignes 430–435 | La note dit « Question historique […] conservée ». Or `GEOMETRIE-COMPLEMENT-QUESTIONS-ET-FUSIONS-RECUPERATION.md`, Q8, ne conserve que les données 18 cm²/7 cm, le résultat 126 cm³ et l'ancienne lettre **C** ; formulation et distracteurs sont non restitués. La nouvelle lettre **B** et les options sont donc une reconstitution. Remplacer la note par « reconstitution à partir de données et résultat historiques partiels ; formulation, choix et lettre B nouveaux ». Ne pas restaurer C sans les options sources. |
| **IMP-02** | **IMPORTANT** | Ambiguïté certaine de convention d'arrondi | GM-06 transfert, lignes 672–677 | L'énoncé demande l'arrondi au centième sans imposer `π = 3,14`. Soit écrire « avec `π = 3,14`, on obtient 28,26 m² » et ne pas confondre avec l'arrondi de la valeur exacte, soit conserver la demande actuelle et donner **28,27 m²**, avec 28,26 m² seulement comme variante explicitement fondée sur 3,14. |
| **IMP-03** | **IMPORTANT** | Contradiction conceptuelle certaine | GM-07 transfert, lignes 788–795 | Le rayon et la hauteur **intérieurs** définissent déjà le volume intérieur cylindrique. L'épaisseur des parois ne doit pas le réduire une seconde fois. Supprimer cette réserve ou écrire : « en supposant l'intérieur cylindrique, sans obstacle intérieur ; les dimensions intérieures sont déjà prises en compte ». |
| **IMP-04** | **IMPORTANT** | Ambiguïté certaine entre volume extérieur et contenance | GM-03 transfert, lignes 340–347 ; PS-GM-09, lignes 985–996 | Les corrections parlent de volumes « intérieurs » alors que les énoncés ne le précisent pas. Pour GM-03, spécifier « dimensions intérieures » et « contenance théorique ». Pour PS-GM-09, soit comparer des volumes géométriques extérieurs et supprimer « intérieurs », soit donner des dimensions intérieures et comparer des contenances théoriques. |
| **IMP-05** | **IMPORTANT** | Limite de preuve pédagogique | GM-02, notamment lignes 161–236 | Les items texte décrivent des quantités mais ne font jamais interpréter une représentation avec cubes visibles et cachés. L'automatisme officiel « dénombrer des cubes dans des empilements » n'est donc pas démontré par ce seul fichier. Ajouter une figure non ambiguë et vérifiée, ou subordonner explicitement cette couverture à un audit validé d'ES-02. |
| **IMP-06** | **IMPORTANT** | Anomalie certaine du barème | Évaluation, lignes 1193–1204 et 1251–1261 | « Convertir longueurs d'aire, volumes et capacités » contient une coquille et annonce les longueurs, mais Ex1 ne contient aucune conversion de longueur. Correction minimale : « Convertir des aires, des volumes et des capacités ». Sinon, ajouter un item de longueur et rééquilibrer les points. |
| **IMP-07** | **IMPORTANT** | Défaut certain d'opérationnalisation | Évaluation Ex2 à Ex6, lignes 1206–1261 | Ex3–Ex6 attribuent chacun 3 points globalement, sans critères ; Ex2 donne 2 points par item sans ventilation méthode/résultat/unité. Ajouter un barème analytique ; proposition détaillée en section 9. |
| **IMP-08** | **IMPORTANT** | Limite certaine de couverture de « l'évaluation de synthèse » | Partie D | Aucun item ne vérifie le dénombrement d'assemblages de GM-02 ni les volumes composés de GM-08. Soit renommer en « évaluation ciblée des formules et conversions », soit rééquilibrer les 20 points pour échantillonner ces acquis. Les perspectives/patrons peuvent rester évalués dans ES, sans gonfler artificiellement cette évaluation. |
| **IMP-09** | **IMPORTANT** | Duplication certaine nuisant à l'indépendance de l'évaluation | GM-03 exemple résolu ; GM-08 transfert ; évaluation Ex2.2 | Le pavé `12 × 5 × 4 = 240 cm³` est déjà l'exemple de GM-03 et une partie du transfert de GM-08 avant de réapparaître à l'évaluation. Remplacer Ex2.2 par des données inédites, par exemple `11 × 4 × 3 = 132 cm³`, et vérifier l'absence de nouvelle collision. |
| **MIN-01** | **MINEUR** | Imprécisions de formulation | GM-02 lignes 167 et 195–200 | Compter des « cubes identiques » ne donne leur volume que s'ils sont des cubes unités ou si leur volume unitaire est connu ; écrire « cubes unités ». Remplacer « une couche de 5 colonnes de 4 cubes » par « 5 rangées de 4 cubes » ou fournir une grille pour éviter la confusion entre colonnes verticales et couches. |
| **MIN-02** | **MINEUR** | Appréciation pédagogique répétitive | GM-04 Q1/Q3, GM-07 Q3, R4, R5 | Cinq distracteurs reprennent le bon nombre avec `cm²` au lieu de `cm³`. Pris isolément, ils enseignent l'unité ; répétés, ils sont éliminables sans calculer. Conserver les questions d'unités intentionnelles GM-01 Q3/GM-02 Q1, mais diversifier ces cinq distracteurs avec des erreurs numériques documentées. |
| **MIN-03** | **MINEUR** | Qualité diagnostique perfectible, pas erreur de calcul | GM-02 Q2/Q3 ; GM-03 Q1/Q3 ; GM-04 Q2 ; GM-07 Q1 ; GM-08 Q2 ; R7 | Plusieurs options (`20`, `32`, `2 cm`, `4 cm`, `10 cm`, `25π`, `175 cm³`, `32π`) n'ont pas d'erreur cible évidente. Documenter l'erreur conceptuelle visée ou remplacer. Exemples : GM-03 Q3 avec `12 cm = 96 ÷ 8` et `24 cm = 96 ÷ 4` ; GM-08 Q2 avec `35 cm³` (volume de la cavité au lieu du restant) ; R7 avec `64π cm³` (diamètre de 4 cm pris pour le rayon). Pour les items GE03 historiques, ne pas les réécrire silencieusement : créer une version révisée distincte ou ajouter un item parallèle. |
| **MIN-04** | **MINEUR** | Défaut certain de discrimination | GM-06 Q1 et Q3, lignes 649–668 | Pour `r = 2`, `πr² = 2πr = 4π` : un élève confondant aire et circonférence peut retrouver le bon coefficient. Choisir `r ≠ 2` et dédoublonner avec R6. Dans Q3, `2πr` et `πd` sont équivalents puisque `d = 2r` ; remplacer par exemple `πd` par `πr` (carré oublié). |
| **MIN-05** | **MINEUR** | Répétitions certaines, utilité pédagogique à justifier | GM-04 section 6/Q2 ; GM-07 section 4/Q1 ; A8/R6 | Les deux premiers couples répètent immédiatement les mêmes données et réponses ; A8 et R6 demandent tous deux `π × 3² = 9π cm²`. Les répétitions guidées peuvent être utiles, mais elles ne constituent pas des preuves indépendantes de transfert. Ajouter des items parallèles ou documenter l'espacement visé. |
| **MIN-06** | **MINEUR** | Convention à expliciter | PS-GM-05 lignes 941–949 ; GM-07 section 6 | Pour PS-GM-05, annoncer le choix de `π`, la règle d'arrondi et éviter de présenter `19,625` comme résultat final arrondi. Pour le réservoir GM-07, écrire explicitement « 226,08 L avec `π = 3,14` ; 226,2 L avec une valeur plus précise de `π` » dans la même étape. |
| **MIN-07** | **MINEUR** | Explication absente | R10, lignes 1169–1173 | La bonne réponse B est exacte mais seule la lettre est donnée. Ajouter : « Le volume d'un prisme droit est l'aire de sa base multipliée par sa hauteur ; le périmètre et l'addition ne conviennent pas. » |
| **MIN-08** | **MINEUR** | Progressivité annoncée non respectée sur toute la banque | Partie B, surtout PS-GM-12 à PS-GM-15 | PS-GM-13 et PS-GM-15, plus élémentaires, suivent les problèmes composés/cylindriques PS-GM-09 à PS-GM-12. Conserver les identifiants stables mais réordonner les étapes, ou renommer « banque de problèmes corrigés » sans prétendre à une progression stricte. |
| **MIN-09** | **MINEUR** | Contradiction éditoriale certaine | Partie B, lignes 895–897, avec PS-GM-13 à 15 | « Les problèmes suivants sont des créations nouvelles » contredit les trois reconstitutions partielles qui suivent. Écrire : « PS-GM-01 à 12 sont nouveaux ; PS-GM-13 à 15 reconstituent des énoncés à partir de données historiques partielles. » |
| **MIN-10** | **MINEUR** | Synchronisation documentaire perfectible | `AUDIT-GRANDEURS-MESURES-5E.md`, sections 4, 6 et 7 vs section 9 ; `MATHEMATIQUES-5E-SUIVI.md`, section 20 « Nouveau lot rédigé » vs « Complément au lot GM » ; `docs/ROADMAP.md`, « grand lot grandeurs, mesures et volumes » vs « Extension du lot » | Les sections initiales annoncent 12 problèmes alors que les compléments en annoncent 15. Ce n'est pas une contradiction si les premières sections décrivent la version initiale, mais il faut les libeller « version initiale : 12 » pour éviter une lecture contradictoire. |
| **MIN-11** | **MINEUR** | Précision de rattachement au programme | GM-08 et section 0.2 | Présenter les volumes composés comme un **réinvestissement en résolution de problèmes** des volumes du cube/pavé/prisme/cylindre, et non comme un attendu officiel 5e autonome explicite. |
| **SUG-01** | **SUGGESTION** | Amélioration pédagogique | GM-02, GM-04, GM-07, GM-08 et problèmes de cavité/assemblage | Ajouter des figures utiles et vérifiables : par exemple une grille 2 × 2 de hauteurs `2, 1, 1, 1` avec total `5` cubes pour GM-02 ; deux hauteurs clairement distinguées pour le prisme ; position et profondeur de la cavité pour GM-08. Ne pas ajouter de décor sans fonction. |
| **SUG-02** | **SUGGESTION** | Harmonisation, pas erreur certaine dans chaque cas | GM-05 piscine ; PS-GM-01/07/13/15 ; évaluation Ex6 | Employer systématiquement « dimensions intérieures » pour une contenance ou « solide géométrique idéalisé » pour un volume, afin de généraliser les bonnes pratiques déjà présentes dans PS-GM-08 et PS-GM-14. |
| **SUG-03** | **SUGGESTION** | Aide à la révision et à la différenciation | Ensemble du lot | Associer à chaque item difficulté, prérequis, compétence et erreur cible du distracteur. Conserver ces métadonnées dans les versions révisées pour faciliter une relecture enseignante et l'analyse des résultats. |

## 5. Vérification des huit leçons

| Leçon | Recalculs et contrôle des corrections | Programme, difficulté et qualité | Constats |
|---|---|---|---|
| **GM-01** | `2,35 m = 235 cm` ; `2,4 m² = 240 dm²` ; tapis `2,5 × 0,80 = 2 m²` ; Q1 `320 cm` ; Q2 `150 dm²` ; transfert `4,2 × 3,5 = 14,7 m²`. Tous exacts. | Conversions et distinction longueur/aire adaptées ; progression exemple → QCM → transfert claire. | Aucun constat bloquant ou important. |
| **GM-02** | `4 × 3 × 2 = 24` ; `20 + 20 + 10 = 50` ; Q2 `24` ; Q3 `36` ; transfert `42 cm³`. Tous exacts. | Les calculs sont accessibles, mais la lecture spatiale et les cubes cachés ne sont pas réellement sollicités par une figure. | **IMP-05**, **MIN-01**, **MIN-03**, **SUG-01**. |
| **GM-03** | `12 × 5 × 4 = 240` ; `3,5³ = 42,875` ; `180 ÷ 60 = 3 cm` ; Q1 `30` ; Q2 `64` ; Q3 `3 cm` ; aquarium `72 000 cm³ = 72 dm³`. Tous exacts. | Formules bien de 5e et lien avec le dénombrement pertinent. La contenance de l'aquarium est mal spécifiée ; le pavé 12 × 5 × 4 réapparaît dans l'évaluation. | **IMP-04**, **IMP-09**, **MIN-03**. |
| **GM-04** | Base triangle `12 cm²`, volume `120 cm³` ; base parallélogramme `40 cm²`, volume `480 cm³` ; hauteurs `6 cm` ; Q1 `126 cm³` ; Q3 `120 cm³` ; transfert `540 cm³`. Tous exacts. | Formule du prisme conforme. Distinction des deux hauteurs utile. Provenance de Q1 à corriger et répétition immédiate de Q2. | **IMP-01**, **MIN-02**, **MIN-03**, **MIN-05**, **SUG-01**. |
| **GM-05** | `24 000 cm³ = 24 dm³ = 24 L` ; piscine `4,8 m³ = 4 800 L` ; Q2 `3,5 dm³` ; Q3 `600 L` ; transfert `18 L = 18 000 mL`. Tous exacts. | Conversions et équivalence litre/dm³ conformes ; distracteurs de facteurs 10/100/1 000 généralement pertinents. | **SUG-02** pour le vocabulaire intérieur/extérieur de la piscine. |
| **GM-06** | `16π ≈ 50,24 cm²` ; `25π ≈ 78,5 cm²` ; Q1 `4π cm²` ; Q2 `4 cm` ; transfert exact `9π m²`. Calculs exacts sous la convention annoncée. | Formule bien de 5e. Deux QCM discriminent mal aire/circonférence ; l'arrondi du transfert est ambigu. | **IMP-02**, **MIN-04** ; **MIN-06** pour PS-GM-05. |
| **GM-07** | `20π ≈ 62,8 cm³` ; `160π ≈ 502,4 cm³` ; `72π dm³ = 72π L`, `226,08 L` avec 3,14 et `226,2 L` avec π plus précis ; Q1 `20π` ; Q3 `84 cm³` ; transfert `192π ≈ 602,88 cm³ ≈ 603 mL`. Tous cohérents avec les conventions indiquées. | Formule et conversion conformes. La réserve sur les parois est conceptuellement fautive ; Q1 répète l'exemple. | **IMP-03**, **MIN-02**, **MIN-03**, **MIN-05**, **MIN-06**. |
| **GM-08** | `96 + 40 = 136 cm³` ; `480 − 24 = 456 cm³` ; Q1 `75 cm³` ; Q2 `165 cm³` ; transfert `240 + 27 = 267 cm³`. Tous exacts. | Addition/soustraction correctement conditionnées à l'absence de chevauchement et à l'inclusion de la cavité. Bon réinvestissement, à ne pas présenter comme nouvel attendu officiel autonome. | **MIN-03**, **MIN-11**, **SUG-01** ; **IMP-09** pour la réutilisation du pavé en évaluation. |

## 6. Contrôle exhaustif des 24 QCM de leçon et des 8 transferts

### 6.1 QCM de compréhension

| Item | Bonne réponse recalculée | Unicité et qualité des distracteurs / explication | Constats |
|---|---|---|---|
| GM-01 Q1 | **B — 320 cm** | Unique ; 32 et 3 200 correspondent à des facteurs 10/1 000 ; explication suffisante. | RAS |
| GM-01 Q2 | **B — 150 dm²** | Unique ; facteurs 10/1 000 pertinents. | RAS |
| GM-01 Q3 | **A — cm²** | Unique ; question conceptuelle sur les unités, exclue du constat de répétition **MIN-02**. | RAS |
| GM-02 Q1 | **C — 1 cm³** | Unique ; question intentionnelle sur l'unité cubique. | RAS |
| GM-02 Q2 | **B — 24 cubes** | Unique ; `10 = 6 + 4` est pertinent ; la cible de `20` doit être explicitée. | **MIN-03** |
| GM-02 Q3 | **B — 36 cubes** | Unique ; `15 = 3 + 12` pertinent ; `32` peu diagnostique. Peut être remplacé par `24 = 2 × 12` (couche oubliée). | **MIN-03** |
| GM-03 Q1 | **B — 30 cm³** | Unique ; item GE03 récupéré. `10` peut venir de la somme ou de `2 × 5` ; `20` est peu explicite. Toute modification doit créer une version révisée, pas réécrire l'historique. | **MIN-03** |
| GM-03 Q2 | **C — 64 cm³** | Unique ; `16 = 4²` et `48 = 4² × 3` sont des erreurs identifiables. | RAS |
| GM-03 Q3 | **B — 3 cm** | Unique ; `2 cm` et `4 cm` ne correspondent pas à des erreurs cibles claires. Proposition : `12 cm` et `24 cm` pour n'utiliser qu'une dimension. | **MIN-03** |
| GM-04 Q1 | **B — 126 cm³** | Unique mathématiquement ; `25 = 18 + 7` pertinent, `126 cm²` fondé sur la seule unité. Surtout, la provenance est mal déclarée. | **IMP-01**, **MIN-02** |
| GM-04 Q2 | **B — 6 cm** | Unique ; options historiques GE03 exactes, mais `4` et `10` peu diagnostiques et item identique à l'exemple de la section 6. | **MIN-03**, **MIN-05** |
| GM-04 Q3 | **B — 120 cm³** | Unique ; `23 = 15 + 8` pertinent, `120 cm²` fondé sur la seule unité et répétitif. | **MIN-02** |
| GM-05 Q1 | **A — 1 dm³** | Unique ; item GE03 récupéré, distracteurs cohérents. | RAS |
| GM-05 Q2 | **A — 3,5 dm³** | Unique ; `35` et `0,35` ciblent des erreurs de facteur/décimale. | RAS |
| GM-05 Q3 | **B — 600 L** | Unique ; `60` et `6 000` ciblent des facteurs erronés. | RAS |
| GM-06 Q1 | **A — 4π cm²** | Unique, mais pour `r = 2` la circonférence `2πr` donne aussi le coefficient `4π` ; mauvaise raison possible vers la bonne réponse. | **MIN-04** |
| GM-06 Q2 | **B — 4 cm** | Unique ; `8` et `16` ciblent diamètre/double du diamètre. | RAS |
| GM-06 Q3 | **B — πr²** | Unique bonne réponse, mais `2πr` et `πd` sont deux écritures équivalentes de la circonférence ; explication ne traite que la première. | **MIN-04** |
| GM-07 Q1 | **B — 20π cm³** | Unique ; item GE03 récupéré. `10π = πrh` cible l'oubli du carré ; `25π` est peu explicite ; répétition de l'exemple. | **MIN-03**, **MIN-05** |
| GM-07 Q2 | **A — 3 cm** | Unique ; `6` et `12` ciblent diamètre/double. | RAS |
| GM-07 Q3 | **B — 84 cm³** | Unique ; `19 = 12 + 7` pertinent, `84 cm²` fondé sur la seule unité et répétitif. | **MIN-02** |
| GM-08 Q1 | **B — 75 cm³** | Unique ; `15 = 45 − 30` et `1 350 = 30 × 45` sont de bonnes erreurs cibles. | RAS |
| GM-08 Q2 | **B — 165 cm³** | Unique ; `235 = 200 + 35` pertinent ; `175` peu explicite. `35 cm³` ciblerait la cavité au lieu du restant. | **MIN-03** |
| GM-08 Q3 | **B — tenir compte de la partie commune** | Unique ; question conceptuelle claire et explication exacte. | RAS |

### 6.2 Transferts

| Item | Résultat vérifié | Appréciation | Constats |
|---|---|---|---|
| GM-01 | `350 cm = 3,5 m` ; `4,2 × 3,5 = 14,7 m²` | Correction complète et transfert réel de conversion dans une aire. | RAS |
| GM-02 | `7 × 2 × 3 = 42 cm³` | Calcul exact, mais toujours sans représentation spatiale à interpréter. | **IMP-05** |
| GM-03 | `60 × 30 × 40 = 72 000 cm³ = 72 dm³` | Calcul exact ; passage à `72 L` et « volume intérieur » non fondé par l'énoncé. | **IMP-04** |
| GM-04 | Base `9 × 4 = 36 cm²` ; volume `36 × 15 = 540 cm³` | Transfert pertinent mobilisant aire du parallélogramme et volume du prisme. | RAS, sous réserve de l'audit externe de GEO-95 |
| GM-05 | `18 dm³ = 18 L = 18 000 mL` | Double conversion exacte et clairement expliquée. | RAS |
| GM-06 | Exact `9π m²` ; avec 3,14 `28,26 m²` ; arrondi de la valeur exacte au centième `28,27 m²` | La distinction entre approximation de π et arrondi final doit être rendue explicite. | **IMP-02** |
| GM-07 | `192π cm³` ; `602,88 cm³` avec 3,14 ; environ `603 mL` | Calculs exacts ; réserve sur les parois à supprimer ou reformuler. | **IMP-03** |
| GM-08 | Pavé `240 cm³`, cube `27 cm³`, total `267 cm³` | Addition justifiée par l'absence de chevauchement ; réutilisation du pavé 12 × 5 × 4 à dédoublonner pour l'évaluation. | **IMP-09**, **SUG-01** |

## 7. Contrôle exhaustif des 15 problèmes corrigés

| Problème | Recalcul indépendant | Résultat et qualité | Constats |
|---|---|---|---|
| **PS-GM-01** | `35 × 20 × 15 = 10 500 cm³` ; `10,5 dm³ = 10,5 L` | Exact. Préciser s'il s'agit de dimensions intérieures pour parler de contenance. | **SUG-02** |
| **PS-GM-02** | `25³ = 15 625 cm³ = 15,625 dm³` | Exact, unités cohérentes. | RAS |
| **PS-GM-03** | Aire `(8 × 5) ÷ 2 = 20 cm²` ; volume `20 × 12 = 240 cm³` | Exact ; enchaînement aire de base → volume clair. | RAS |
| **PS-GM-04** | `π × 4² × 10 = 160π dm³ = 160π L ≈ 502,4 L` avec 3,14 | Exact avec la convention écrite ; le changement d'unités et le passage à la contenance distinguent ce réinvestissement de l'exemple GM-07. | RAS |
| **PS-GM-05** | Rayon `2,5 m` ; `6,25π m²` ; `19,625` avec 3,14 ; final `19,63 m²` ; valeur exacte `19,634954…` | Résultat final exact au centième dans les deux conventions. Il faut expliciter l'arrondi de `19,625` et le choix de π. | **MIN-06** |
| **PS-GM-06** | `4,2 m² = 420 dm²` ; `4,2 m³ = 4 200 dm³ = 4 200 L` | Trois conversions exactes et utiles pour distinguer facteurs 100/1 000. | RAS |
| **PS-GM-07** | `8 × 4 × 1,25 = 40 m³ = 40 000 L` | Exact pour le modèle géométrique ; préciser les dimensions intérieures si une contenance réelle est visée. | **SUG-02** |
| **PS-GM-08** | Rayon `10 cm` ; `3 000π cm³` ; `9 420 cm³ = 9,42 L` avec 3,14 | Exact ; « diamètre intérieur / hauteur intérieure » est une formulation à généraliser. | RAS, modèle pour **SUG-02** |
| **PS-GM-09** | A `3 000 cm³` ; B `490π ≈ 1 538,6 cm³` ; différence `1 461,4 cm³` avec 3,14 | Calculs exacts ; comparaison présentée comme intérieure sans données intérieures dans l'énoncé. | **IMP-04** |
| **PS-GM-10** | `240 + 72 = 312 cm³ = 0,312 dm³` | Exact ; absence de chevauchement explicitement indiquée. | **SUG-01** pour le schéma |
| **PS-GM-11** | `15 × 8 = 120 cm²` ; `1 440 ÷ 120 = 12 cm` | Exact ; rétro-conception d'une dimension bien expliquée. | RAS |
| **PS-GM-12** | Eau `π × 2² × 7 = 28π dm³ = 28π L ≈ 87,92 L` avec 3,14 | Exact ; utilisation correcte de la hauteur d'eau et non de la hauteur totale. | RAS |
| **PS-GM-13** | `40 × 30 × 25 = 30 000 cm³ = 30 dm³ = 30 L` | Exact ; reconstitution historique partiellement documentée, mais contredite par l'introduction générale de la partie B. | **MIN-08**, **MIN-09**, **SUG-02** |
| **PS-GM-14** | Rayon `2 m` ; `4,8π m³` ; `15,072 m³ = 15 072 L` avec 3,14 | Exact ; diamètre intérieur explicitement donné et traçabilité partielle correctement détaillée dans l'item. | **MIN-09** pour l'introduction générale |
| **PS-GM-15** | `50³ = 125 000 cm³ = 125 dm³ = 125 L` | Exact ; même réserve de formulation générale et de place dans une banque dite progressive. | **MIN-08**, **MIN-09**, **SUG-02** |

## 8. Contrôle des 10 automatismes et des 12 QCM de révision

### 8.1 Automatismes

| Item | Réponse recalculée | Contrôle | Constats |
|---|---|---|---|
| A1 | `2,4 m = 240 cm` | Exact | RAS |
| A2 | `0,75 m² = 75 dm²` | Exact | RAS |
| A3 | `3 dm³ = 3 000 cm³` | Exact | RAS |
| A4 | `1,8 m³ = 1 800 L` | Exact | RAS |
| A5 | `2³ = 8 cm³` | Exact | RAS |
| A6 | `2 × 3 × 4 = 24 cm³` | Exact | RAS |
| A7 | `12 × 5 = 60 cm³` | Exact | RAS |
| A8 | `π × 3² = 9π cm²` | Exact, mais strictement identique à R6 | **MIN-05** |
| A9 | `π × 2² × 3 = 12π cm³` | Exact ; proche de R7 sans être identique | RAS |
| A10 | `1 cm³ = 1 mL` | Exact | RAS |

Ces dix rappels sont nouveaux et ne sont pas présentés comme les anciens GM-A01–A10 : cette prudence de traçabilité est correcte.

### 8.2 Révision générale

| Item | Bonne réponse recalculée | Distracteurs et explication | Constats |
|---|---|---|---|
| R1 | **B — 260 dm²** | Unique ; facteurs 10/100/1 000 bien discriminés. | RAS |
| R2 | **B — 3 000 L** | Unique ; erreurs de facteur pertinentes. | RAS |
| R3 | **C — 125 cm³** | Unique ; `25 = 5²` et `75 = 3 × 25` sont exploitables diagnostiquement. | RAS |
| R4 | **B — 24 cm³** | Unique ; `9 = 4 + 3 + 2` pertinent ; `24 cm²` fondé sur la seule unité et répétitif. | **MIN-02** |
| R5 | **B — 70 cm³** | Unique ; `19 = 14 + 5` pertinent ; `70 cm²` fondé sur la seule unité et répétitif. | **MIN-02** |
| R6 | **B — 9π cm²** | Unique ; `6π` circonférence et `3π` carré oublié pertinents ; doublon exact d'A8. | **MIN-05** |
| R7 | **B — 16π cm³** | Unique ; `8π = πrh` pertinent ; `32π` peu explicite. Proposition `64π` pour un diamètre de 4 cm pris comme rayon. | **MIN-03** |
| R8 | **A — 750 mL** | Unique ; `75 mL` et `7,5 L` ciblent des erreurs de facteur 10. | RAS |
| R9 | **A — 5 cm** | Unique ; rayon/diamètre correctement discriminés. | RAS |
| R10 | **B — aire de base × hauteur** | Unique et exacte, mais correction sans explication. | **MIN-07** |
| R11 | **B — 250 L** | Unique ; facteurs 100/1 000/10 000 bien discriminés. | RAS |
| R12 | **A — 6 cm** | Unique ; `60` reprend l'aire de base et `300 = 360 − 60` cible une mauvaise opération. | RAS |

## 9. Contrôle de l'évaluation de synthèse sur 20 points

### 9.1 Exercices et corrigés

| Exercice | Points | Recalcul | Contrôle pédagogique et barème | Constats |
|---|---:|---|---|---|
| **Ex1 — Conversions** | 4 | `370 dm²` ; `2 400 dm³` ; `2 400 L` ; `850 mL` | Quatre résultats exacts et un point par item. Aucune conversion de longueur malgré le libellé du barème. | **IMP-06** |
| **Ex2 — Cube et pavé** | 4 | `6³ = 216 cm³` ; `12 × 5 × 4 = 240 cm³` | Résultats exacts. Le second calcul duplique un exemple et un transfert ; 2 points par item sans critères analytiques. | **IMP-07**, **IMP-09** |
| **Ex3 — Prisme droit** | 3 | Base `(10 × 6) ÷ 2 = 30 cm²` ; volume `30 × 9 = 270 cm³` | Exact et bien de 5e ; 3 points globaux sans ventilation. | **IMP-07** |
| **Ex4 — Aire du disque** | 3 | Rayon `6 cm` ; `36π cm²` ; `113,04 cm²` avec 3,14 | Exact, convention π donnée dans la consigne générale ; 3 points globaux. | **IMP-07** |
| **Ex5 — Volume du cylindre** | 3 | `72π cm³` ; `226,08 cm³` avec 3,14 | Exact, convention π donnée ; 3 points globaux. | **IMP-07** |
| **Ex6 — Contenance** | 3 | Total `1,5 × 0,8 × 0,5 = 0,6 m³` ; trois quarts `0,45 m³` ; `450 L` | Exact pour un réservoir rectangulaire idéal ; 3 points globaux et dimensions intérieures à clarifier. | **IMP-07**, **SUG-02** |
| **Total** | **20** | `4 + 4 + 3 + 3 + 3 + 3 = 20` | Addition du barème exacte. | Total validé arithmétiquement seulement |

### 9.2 Proposition de barème analytique à points constants

Cette proposition conserve les 20 points et ne change pas les exercices :

- **Ex1 — 4 points :** 1 point par conversion exacte avec unité ; si une ventilation fine est souhaitée, 0,5 point pour le facteur/calcul et 0,5 point pour le résultat avec unité.
- **Ex2 — 4 points :** pour chacune des deux questions, 1 point pour la formule ou la démarche et 1 point pour le résultat exact avec unité.
- **Ex3 — 3 points :** 1 point pour l'aire triangulaire `30 cm²`, 1 point pour `A_base × h = 270`, 1 point pour `270 cm³` avec unité.
- **Ex4 — 3 points :** 1 point pour le rayon `6 cm`, 1 point pour `36π cm²`, 1 point pour `113,04 cm²` avec la convention `π = 3,14`.
- **Ex5 — 3 points :** 1 point pour l'aire de base `9π cm²`, 1 point pour `72π cm³`, 1 point pour `226,08 cm³` avec la convention `π = 3,14`.
- **Ex6 — 3 points :** 1 point pour `0,6 m³`, 1 point pour les trois quarts `0,45 m³`, 1 point pour `450 L`.

### 9.3 Couverture des compétences — **IMP-08** pour GM-02/GM-08 et **IMP-06** pour les longueurs

- Les formules cube/pavé/prisme/disque/cylindre et les conversions sont effectivement évaluées.
- **GM-02 :** aucun dénombrement d'assemblage ou de cubes cachés.
- **GM-08 :** aucun volume composé ou soustraction de cavité.
- **Longueurs :** aucune conversion bien que le barème les annonce.
- **Perspectives, vues et patrons :** absentes de cette évaluation GM, ce qui n'est pas en soi une erreur si elles sont réellement évaluées dans ES-01 à ES-03. Il ne faut donc pas conclure à une couverture globale du programme à partir de ces 20 points.

## 10. Qualité pédagogique transversale

### Points positifs

- Progression générale cohérente : conversions et sens du volume, formules simples, prisme, capacité, disque, cylindre, puis composition.
- Distinction explicite entre aire et volume, entre hauteur d'une base et hauteur du prisme, entre volume géométrique et quantité versée.
- Présence de résultats exacts en fonction de π et de valeurs approchées.
- Corrections généralement courtes, avec calculs et unités.
- Conditions de non-chevauchement et d'inclusion pour les volumes composés correctement rappelées.
- Prudence globale sur le statut non validé et non publiable.

### Points à corriger avant une validation humaine

1. Lever les ambiguïtés **IMP-01 à IMP-04**, qui portent sur la preuve historique, l'arrondi et le sens physique des grandeurs.
2. Démontrer réellement le dénombrement spatial **IMP-05**, avec une figure ou une dépendance externe auditée.
3. Réparer le contrat d'évaluation **IMP-06 à IMP-09** : libellé, barème analytique, couverture et indépendance des items.
4. Traiter les distracteurs et répétitions **MIN-02 à MIN-05** sans réécrire silencieusement les items historiques.
5. Harmoniser les conventions d'arrondi, les introductions historiques et les comptes documentaires **MIN-06 à MIN-10**.

La durée indicative de 35 à 45 minutes et la difficulté réelle pour des élèves de 5e n'ont pas été mesurées en classe. Elles restent des hypothèses pédagogiques à confronter à une relecture enseignante et, si possible, à une passation.

## 11. Traçabilité historique et dépendances restantes

### Récupération effectivement étayée

- `REVISION-GEOMETRIE-GE01-GE03-RECUPERATION.md` documente les cinq QCM GE03 et le transfert cylindrique avec leurs options ; les reprises correspondantes dans GM-03 Q1/Q2, GM-04 Q2, GM-05 Q1 et GM-07 Q1 sont cohérentes avec cette source partielle.
- `GEOMETRIE-COMPLEMENT-QUESTIONS-ET-FUSIONS-RECUPERATION.md`, Q8, documente seulement les données, le calcul, le résultat et la lettre C de l'item 18 cm²/7 cm → 126 cm³. Il ne documente pas le QCM GM-04 Q1 actuel mot pour mot : **IMP-01**.
- PS-GM-13 à PS-GM-15 sont explicitement des reconstitutions à partir de données/résultats partiels ; leurs calculs sont exacts, mais l'introduction générale de la partie B doit être alignée : **MIN-09**.

### Sources toujours manquantes

- Textes intégraux GM01–GM07 et GM-A01–A10.
- Énoncés intégraux et options historiques de GM-ET01 à GM-ET03.
- Formulation et distracteurs historiques du Q8 du complément de 12 questions.
- Éventuels textes sources permettant de qualifier d'autres items de « conservés » sans reconstitution.

### Dépendances externes non auditées dans M169

- `LECONS-ESPACE-SOLIDES-PERSPECTIVES-VUES-PATRONS.md` (ES-01 à ES-03), y compris ses figures encore à produire.
- GEO-A07 pour l'aire du triangle et GEO-95 pour l'aire du parallélogramme.
- La cohérence des identifiants provisoires GM avec le registre canonique.

Ces dépendances ne sont pas des erreurs du présent lot. Elles interdisent seulement de déclarer la couverture globale du programme 5e terminée sur la seule base de ce fichier.

## 12. Verdict final et conditions de validation

### Verdict : **VALIDABLE APRÈS CORRECTIONS — NON VALIDÉ ET NON PUBLIABLE EN L'ÉTAT**

Le lot ne nécessite pas une reprise mathématique générale : les formules, opérations, conversions et réponses ont été revérifiés par 169 contrôles numériques. Les réserves portent sur les conventions d'arrondi, la formulation et la qualité pédagogique, non sur une refonte des formules. Des corrections éditoriales et pédagogiques ciblées restent nécessaires avant validation.

Conditions minimales pour une revue ultérieure :

1. Corriger et revérifier **IMP-01 à IMP-09**.
2. Traiter ou accepter explicitement, avec justification, les points **MIN-01 à MIN-11**.
3. Ajouter et vérifier toute figure nécessaire au dénombrement spatial et aux solides composés.
4. Conserver une distinction stricte entre item historique récupéré, donnée historique partielle et reconstitution éditoriale nouvelle.
5. Faire relire la version corrigée par un relecteur qualifié de mathématiques 5e ; le présent audit algorithmique et documentaire ne remplace pas cette validation.
6. Auditer les dépendances ES/GEO avant toute affirmation de couverture complète du programme.
7. Ne modifier le statut de publication qu'après les validations humaines et éditoriales effectivement requises ; aucune n'est présumée dans ce rapport.

**Aucun contenu source n'a été modifié et aucune publication n'est recommandée en l'état.**
