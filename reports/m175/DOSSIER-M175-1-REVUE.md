# M175.1 — Revue pédagogique et juridique préparatoire

- **Version examinée** : M175 `2026-12-30-draft-1`
- **Version candidate créée** : `2026-12-30-m175-1-draft-2`
- **Date de l’analyse documentaire** : 2026-12-30
- **Statut** : `pending_human_review`
- **Validation humaine effective** : aucune
- **Confirmation des droits** : aucune
- **Soumission M174** : non
- **Publication officielle** : non

Ce dossier distingue quatre opérations qui ne doivent jamais être confondues :

1. **Vérification mathématique** : calcul et raisonnement reproductibles ; aucune erreur de réponse n’a été trouvée dans Q01 à Q08.
2. **Recommandation pédagogique** : proposition d’amélioration issue de l’analyse documentaire ; ce n’est pas une validation par un enseignant.
3. **Validation humaine effective** : décision nominative d’un relecteur habilité, encore absente pour chaque question.
4. **Confirmation des droits** : autorisation juridique du propriétaire ou du titulaire concerné, encore absente.

Le candidat structuré est [`solides-volumes.m175-1.candidate.json`](./solides-volumes.m175-1.candidate.json). Les fichiers M175 initiaux sont conservés inchangés pour permettre la comparaison.

## 1. Audit des sources

| Réf. | Ressource | Accès et lecture effectivement réalisés | Usage autorisé dans ce dossier |
|---|---|---|---|
| S1-BO | https://www.education.gouv.fr/bo/2025/Hebdo16/MENE2504620A | Page lue via le connecteur : NOR, arrêt du 10 avril 2025 et articles 1 à 4. L’article 3 confirme CM1/6e en 2025-2026 et CM2 en 2026-2027. | Source primaire pour le référentiel et le calendrier. |
| S1-PDF | https://www.education.gouv.fr/sites/default/files/programme-de-math-matiques-pour-le-cycle-3-439827.pdf | Texte OCR lu intégralement, pages 1 à 28. Pages 19-20 pour les volumes, 21-24 pour les solides et la vision dans l’espace, page 3 pour les automatismes en 6e. | Source primaire pour les objectifs. Limite : toutes les figures incorporées n’ont pas fait l’objet d’une inspection visuelle individuelle. |
| S2-PAGE | https://eduscol.education.gouv.fr/5712/ressources-d-accompagnement-du-programme-de-mathematiques-au-cycle-3 | Connecteur : section « Exemples pour la mise en œuvre » et une grande partie de la transcription lues ; fin tronquée par l’outil. Accès HTML direct : HTTP 403. | Constat de calendrier et repérage des ressources seulement ; page non lue intégralement. |
| S2-PDF | https://eduscol.education.fr/document/64878/download | Échec réseau via le connecteur puis HTTP 502 en téléchargement direct. Aucun PDF complet lu. Les extraits de recherche mentionnent le cube de 1 cm, la comparaison et le dénombrement. | **Indices non intégraux uniquement.** Aucun fait n’est présenté comme corroboré par une lecture complète de ce PDF. |
| S3 | https://www.mathematiques-college-lycee.fr/sixieme/grandeurs-et-mesures/volumes/cours/ | Page lue : cube unité, comptage étage par étage, cubes cachés et conservation du volume. | Contre-vérification mathématique secondaire, pas autorité de programme ni preuve de droits. |
| S4 | https://www.maths-college.fr/cours-maths-6eme/solides-vocabulaire-patrons-cube-pave-6e.html | Sections lues sur les définitions et le dénombrement : 6 faces, 12 arêtes, 8 sommets. | Contre-vérification secondaire du vocabulaire, sans reprise de texte ni preuve de droits. |

### Sources manquantes ou non exploitées comme preuves

- le PDF Éduscol 6e `64878` intégral ;
- la fin de la page Éduscol tronquée par l’outil et son HTML direct refusé ;
- les licences ou autorisations de réutilisation des sources secondaires ;
- une licence explicite du dépôt couvrant la banque historique et ses adaptations ;
- deux sources domaines réellement indépendantes et intégralement lues permettant d’envisager une validation automatisée M174 ;
- une validation humaine nominative et une confirmation juridique effective.

Les anciennes ressources Éduscol sur les formules et `1 L = 1 dm³` appartiennent à d’autres référentiels. Elles ne sont pas utilisées pour interpréter le BO 2025.

## 2. Conséquences du programme pour la candidate

- **Q01 à Q06 et Q08** peuvent être reliées aux objectifs explicites de 6e : connaître le centimètre cube, comparer des volumes, déterminer un volume et voir dans l’espace des assemblages de cubes.
- **Q07** ne doit pas être présentée comme un nouvel objectif détaillé de 6e. Le nombre et la nature des faces sont explicitement travaillés au cours moyen ; en 6e, les connaissances des solides sont entretenues sous forme d’automatismes. La question est donc une **révision conditionnelle** des acquis, à confirmer par le relecteur.
- Les formules générales du cube et du pavé ainsi que `1 L = 1 dm³` ne sont pas explicites dans les objectifs 6e lus. Elles ne sont pas déclarées interdites, mais ne sont pas utilisées dans la candidate.
- Q06 version texte seul mesure surtout un dénombrement à partir de hauteurs données. La variante avec schéma est nécessaire pour évaluer plus directement le passage d’une représentation 2D à l’objet 3D.

## 3. Grille de contrôle question par question

Légende : « math. » = vérification mathématique outillée ; « péd. » = recommandation pédagogique non humaine ; « humain/droits » = validations encore obligatoires.

| Question | Math. | Programme et difficulté — péd. | Ambiguïté, distracteurs, explication — péd. | Correction draft-2 | Schéma | Humain / droits |
|---|---|---|---|---|---|---|
| Q01 | 1 cm³ exact | Objectif direct ; très facile | `1 m³` introduit une conversion inutile ; explication à relier au comptage | Supprimer `1 m³`, garder trois choix et préciser l’usage du cube unité | Non requis | À valider |
| Q02 | 2 × 2 × 2 = 8 | Objectif direct ; facile à moyen | Préciser l’empilement ; `16` peu diagnostique | Alignement sans décalage ; remplacer `16` par `12` | Grille de couches recommandée | À valider |
| Q03 | 3 × 3 × 3 = 27 | Objectif direct ; moyen | « Carré de 3 rangées » est lourd ; distracteurs cohérents | Trois couches identiques sans décalage | Grille de couches recommandée | À valider |
| Q04 | 2 × 4 × 3 = 24 | Objectif direct ; moyen | `7` ne correspond pas clairement à une erreur attendue | Remplacer `7` par `9` = 2 + 4 + 3 ; préciser les couches | Grille de couches recommandée | À valider |
| Q05 | A = 6 et B = 6 | Comparaison directe ; moyen | Formes et profondeur initialement sous-définies | Énoncé autonome + coordonnées + schéma ; explication par comptage | **Fourni, SVG et PNG** | À valider |
| Q06 | 2 + 1 + 2 = 5 | Vision dans l’espace ; facile à moyen | Risque de cubes cachés ; texte seul ne prouve qu’un dénombrement | Trois positions explicites + schéma ; limite de l’objectif documentée | **Fourni, SVG et PNG** | À valider |
| Q07 | 6, 12, 8 ; Euler 6 − 12 + 8 = 2 | **Révision conditionnelle**, pas nouvel objectif 6e explicite ; moyen | Triple information en mémoire de travail ; vocabulaire préalable requis | Statut pédagogique corrigé ; contenu conservé sous condition | Cube manipulable ou perspective annotée conseillée | À valider |
| Q08 | Concept exact | Objectif direct ; facile | Explication trop générale | Relier la définition au comptage de cubes unité | Non requis | À valider |

## 4. Anomalies et corrections proposées

### Q01 — Unité centimètre cube

- **Mathématique** : la réponse `1 cm³` est exacte.
- **Anomalie** : `1 m³` déplace la difficulté vers une conversion d’échelle qui n’est pas l’objectif.
- **Candidate** : choix `1 cm`, `1 cm²`, `1 cm³`. Explication : le cube de 1 cm de côté compte pour 1 cm³ dans un assemblage.
- **Reste humain** : vérifier que les trois grandeurs longueur/aire/volume sont distinguées sans introduire de conversion.

### Q02 — Huit cubes

- **Mathématique** : deux couches de quatre cubes donnent 8 cm³.
- **Anomalies** : empilement à préciser ; `16 cm³` est peu lisible comme erreur d’élève.
- **Candidate** : deux couches identiques superposées sans décalage ; choix `4`, `6`, `8`, `12 cm³`. `4` = une couche, `6` = addition des trois nombres 2, `12` = trois couches comptées.
- **Schéma recommandé** : deux grilles 2 × 2 étiquetées « couche inférieure » et « couche supérieure », à superposer sans décalage.

### Q03 — Vingt-sept cubes

- **Mathématique** : trois couches de neuf cubes donnent 27 cm³.
- **Anomalie** : « chaque couche est un carré de 3 rangées de 3 cubes » est syntaxiquement lourd.
- **Candidate** : trois couches identiques sans décalage, chacune avec 3 rangées de 3 cubes disposées en carré. Choix inchangés : `9`, `18`, `27`, `54 cm³`.
- **Schéma recommandé** : trois grilles 3 × 3 étiquetées par couche.

### Q04 — Vingt-quatre cubes

- **Mathématique** : deux couches de douze cubes donnent 24 cm³.
- **Anomalie** : `7 cm³` ne diagnostique pas clairement une erreur à partir des nombres 2, 4 et 3.
- **Candidate** : choix `9`, `12`, `24`, `48 cm³`. `9` = 2 + 4 + 3, `12` = une couche, `48` = double du total.
- **Schéma recommandé** : deux grilles identiques de 4 rangées de 3 cubes.

### Q05 — Comparaison de volumes

- **Mathématique** : A contient 2 × 3 = 6 cubes ; B en contient 6. Les volumes sont égaux à 6 cm³.
- **Anomalie initiale** : « deux couches de 3 cubes » et « une couche de 6 cubes » ne fixaient pas assez la disposition et la profondeur.
- **Candidate autonome** : A a deux couches horizontales d’une rangée de 3 cubes ; B a une couche d’une rangée de 6 cubes ; aucun cube caché.
- **Explication corrigée** : compter 3 + 3 dans A et 6 dans B, puis conclure à l’égalité des volumes malgré les formes différentes.
- **Schéma fourni** : [SVG](./schemas-m175-1/q05-comparaison.svg) · [PNG](./schemas-m175-1/q05-comparaison.png).

Spécification non ambiguë, chaque carré étant un cube de 1 cm de côté et une seule rangée en profondeur :

```text
Vue de face — bases alignées
A                 B
■ ■ ■
■ ■ ■             ■ ■ ■ ■ ■ ■
```

Coordonnées `(colonne, hauteur)`, hauteur 0 étant la base :

- A : `(0,0) (1,0) (2,0) (0,1) (1,1) (2,1)` ;
- B : `(0,0) (1,0) (2,0) (3,0) (4,0) (5,0)`.

### Q06 — Vision dans l’espace

- **Mathématique** : 2 + 1 + 2 = 5 cubes.
- **Anomalie initiale** : sans figure, un élève pouvait imaginer des cubes derrière les piles.
- **Candidate autonome** : positions gauche/milieu/droite et absence de tout cube derrière sont explicites.
- **Limite pédagogique** : cette version ne demande pas d’inférer des cubes cachés. La variante avec schéma évalue mieux la représentation, mais ne couvre pas encore les cubes cachés.
- **Schéma fourni** : [SVG](./schemas-m175-1/q06-vue-de-face.svg) · [PNG](./schemas-m175-1/q06-vue-de-face.png).

```text
Vue de face — une seule rangée en profondeur
■       ■
■   ■   ■
```

Hauteurs `(gauche, milieu, droite)` = `(2, 1, 2)` ; profondeur = 1 ; total = 5.

### Q07 — Faces, arêtes et sommets

- **Mathématique** : un cube a 6 faces, 12 arêtes et 8 sommets ; la relation d’Euler donne 6 − 12 + 8 = 2.
- **Anomalie documentaire** : la candidate initiale rattachait trop directement cet item aux objectifs 6e.
- **Candidate** : contenu conservé mais classé `solid-vocabulary-revision`. Il ne devra être retenu que si le relecteur confirme qu’il s’agit d’une révision utile d’acquis du cours moyen. Sinon, le remplacer par un item d’identification de solides correspondant à l’automatisme 6e explicite.
- **Charge cognitive** : demander trois nombres dans un ordre précis est plus exigeant que trois questions isolées ; ce choix doit être assumé par le relecteur.

### Q08 — Sens du volume

- **Mathématique** : le volume correspond bien à l’espace occupé.
- **Anomalie** : l’explication initiale était correcte mais peu opérationnelle.
- **Candidate** : relier la définition au comptage de cubes unité et à la conservation du volume lorsque le même nombre de cubes est disposé autrement.
- **Distracteurs** : contour, aire et masse restent à faire valider comme conceptions erronées utiles, sans ambiguïté de langage.

## 5. Droit et provenance à confirmer

Aucun champ `rightsConfirmed` ne doit passer à `true` sur la seule base de ce dossier.

| Élément | Confirmation requise |
|---|---|
| Banque historique C1 à C8 | Propriété ou licence permettant adaptation et publication ; absence de `LICENSE` dans le dépôt à faire arbitrer. |
| Q02, Q03, Q04, Q07, Q08 | Droits sur les items applicatifs dont elles sont adaptées ou fusionnées. |
| Q01, Q05, Q06 | Confirmation de l’originalité déclarée, de l’identité du contributeur et du droit de publication. |
| Schémas Q05 et Q06 | Vérification humaine de leur orijinalité ; aucune image tierce ne doit y être ajoutée sans licence. |
| Sources S1 à S4 | Aucune reprise de texte ou figure n’est autorisée par la simple consultation. Toute citation longue ou illustration ultérieure exige une analyse séparée. |
| Attestation M174 | `rights.basis`, note explicite et `rights.confirmed: true` seulement après preuve juridique réelle. |

## 6. Conditions exactes avant une soumission M174

La candidate n’est **pas prête à être soumise**. Les conditions suivantes sont toutes nécessaires :

1. **Revue humaine nominative** pour chaque question : exactitude, adéquation au programme, difficulté, ambiguïté, distracteurs, explication et sources renseignés ; décision réelle, identité réelle du relecteur et date réelle. Aucun champ ne peut être prérempli par l’agent.
2. **Schémas relus** : Q05 et Q06 validés visuellement par le relecteur. Les grilles Q02 à Q04 et le support Q07 doivent être créés et relus si le relecteur les juge nécessaires.
3. **Choix du mode de présentation Q05/Q06** :
   - soit valider les énoncés texte autonomes de la candidate ;
   - soit valider les variantes avec schéma, auquel cas le transport des images doit être résolu séparément. Le contrat M174 actuel normalise du texte et ne transporte pas ces fichiers SVG/PNG ; il ne faut pas soumettre une référence à une image absente du payload.
4. **Q06** : le relecteur doit décider si le texte autonome évalue suffisamment l’objectif « voir dans l’espace ». Sinon, la question reste bloquée plutôt que d’être déclarée conforme sur un simple dénombrement.
5. **Q07** : confirmation écrite qu’il s’agit d’une révision d’acquis appropriée, ou remplacement par un item d’identification de solides.
6. **Droits** : provenance et licence de chaque item et schéma confirmées ; attestation M174 renseignée sincèrement par le contributeur habilité.
7. **Sources** : lectures effectivement effectuées traçables. Le PDF `64878` reste manquant ; il ne doit pas être cité comme lu. Pour une validation automatisée, deux sources domaines indépendantes et intégralement exploitées restent à obtenir. Pour une validation humaine, le relecteur doit documenter les preuves qu’il a réellement utilisées.
8. **Compte et permission** : contributeur authentifié, registrateur actif avec permission `contribute`, identité dérivée du compte serveur, leçon canonique et clé éditoriale unique.
9. **Payload** : appliquer le mapping de `m174PayloadMapping` après validation, sans envoyer le JSON de revue tel quel. `q` = énoncé retenu, `choices` = labels dans l’ordre, `answer` = index basé sur zéro de la bonne réponse (2 pour Q01 à Q06, 0 pour Q07, 1 pour Q08), `why` = explication relue et `choiceIds` = identifiants dans le même ordre. `tip` est optionnel et toute astuce ajoutée doit être relue. Références du contrat : `backend/src/catalogue-authorizations.js:98-109` et `:310-332`. Aucune donnée privée de famille/profil ni statut officiel client n’est accepté.
10. **Séparation des étapes** : soumission, revue indépendante question par question et publication sont trois opérations distinctes. Une soumission ne devra jamais être présentée comme une approbation ou une publication.

## 7. Statut final de cette préparation

- Vérification mathématique outillée : effectuée, sans erreur de réponse détectée.
- Recommandations pédagogiques : proposées dans `draft-2`.
- Validation humaine effective : **absente**.
- Confirmation des droits : **absente**.
- **Aucune soumission ni publication en l’état**.
- M175 pédagogique : **non clôturée**.
