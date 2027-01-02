# M199-B — Contrôle du corpus synthétique v1

Date : 2 janvier 2027

## Résultat de construction

- Workflow hors ligne : https://github.com/Valarkh/flamquiz/actions/runs/53351632616
- Conclusion : success.
- Commit source : `ebedcbc5470f62d456e9316cc57e5fb587b20796`.
- Artefact : `m199-b-synthetic-corpus`, 768 905 octets.
- SHA-256 de l'archive : `b1aa8425f7b3641508573e77c22eb267f74ca43429544c1afdba42062f204b62`.
- 24 images, 24 identifiants uniques, 1600 × 1100, RGB.
- Familles : 6 imprimées, 4 écriture simulée, 4 tableaux, 4 schémas, 6 dégradations.
- 18 supports sources et 6 dérivés dégradés.
- Corrigés de référence et affirmations interdites inclus dans le manifeste, pas dans les images.

## Contrôle visuel exploratoire

Une planche contact des 24 images a été générée et inspectée. Les titres, énoncés et tableaux sont visibles. Les variantes dégradées ont été produites à partir de leur parent sans ajout de contenu.

Limites importantes :
1. « Écriture simulée » utilise une police italique ; ce n'est pas une vraie écriture manuscrite et cela ne mesure pas la reconnaissance de manuscrits.
2. Les supports sont des compositions numériques propres, pas des photos prises au téléphone.
3. Les dégradations sont synthétiques et simples ; elles ne reproduisent pas les ombres, reflets, perspective, plis, bruit ou arrière-plans d'une prise de vue réelle.
4. Le jeu reste majoritairement textuel. Les schémas sont des boîtes et flèches textuelles, pas des diagrammes visuels complexes.
5. Les images sources sont 1600 × 1100 et ne valident pas encore la chaîne complète du sanitizer photo applicatif.

## Décision de contrôle

Le corpus est **techniquement exploitable pour un pilote de comparaison de prompts**, mais pas représentatif de photos d'élèves ni suffisant pour conclure sur l'OCR manuscrit ou les schémas complexes.

Avant toute campagne de 48 appels :
- corriger/compléter les supports pour introduire de vrais schémas géométriques et scientifiques dessinés ;
- ajouter des captures synthétiques avec perspective, ombres et bruit, sans prétendre qu'elles représentent des photos d'élèves ;
- maintenir explicitement l'étiquette « italique simulant une écriture » ;
- commencer par un pilote limité à 12 appels (6 supports × 2 variantes), avec seuil d'arrêt après 12 ;
- examiner les réponses avant d'autoriser l'extension aux 24 supports.

Aucun appel réel Small 4 n'a été exécuté dans le workflow de construction. Le prompt compact reste candidat et le prompt actuel reste la référence applicative.
