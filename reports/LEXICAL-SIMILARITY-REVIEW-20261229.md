# Revue — Détecteur lexical indépendant de questions similaires

- **Date :** 2026-12-29
- **Contribution examinée :** `prep/quiz-lexical-similarity-20261229` @ `9b0391c759cc9062fe50916879c015ed638a99c5`
- **Base commune :** R5 @ `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- **Branche de revue :** `vibe/quiz-lexical-review-634a74`
- **Correctif revue :** `4e6aa24179f6a32c566b6676e1e4e31b702e0ec5`

## Verdict

**Conserver le module isolé après les corrections ci-dessous.** Ne pas l’intégrer à M171 ou à la génération dans cette mission. Le Dice calculé sur des ensembles de tokens uniques est correct, mais le score reste une proximité lexicale, jamais une équivalence sémantique.

## Défauts confirmés et corrections

| Constat sur la contribution | Correction livrée |
|---|---|
| Les deux API imposaient un seuil implicite `0.82`, contredisant l’absence de seuil produit. | Suppression des valeurs par défaut. Le seuil est maintenant obligatoire ; absence, `NaN`, infinity ou valeur hors `[0,1]` lèvent `RangeError`. |
| `2,5` et `2,50` produisaient les marqueurs trompés `5`/`50`, car la tokenisation cassait les décimales avant le regex numérique. | Extraction numérique sur le texte NFKC, valeur décimale conservée et séparateur canonisé : `contrastDifferences = ['2,5','2,50']` et côtés exacts dans `contrastBySide`. `2,5` et `2.5` ont les mêmes marqueurs. |
| `Œuf` et `oeuf` avaient un score de 0 : NFKC/NFD ne plie pas les ligatures françaises. | Normalisation de `œ → oe` et `æ → ae`, avec test Unicode de compatibilité. |
| `findSimilarQuestionPairs(['chat', null, 'chat'], …)` ignorait silencieusement `null` et comparait les index 0 et 2. | Tout élément non textuel lève `TypeError`. Les chaînes vides/blanches restent ignorées comme prévu. |
| Les répétitions et l’ordre des mots pouvaient donner 1 : `très très grand`/`très grand` et `Le chat chasse la souris`/`La souris chasse le chat`. | Formule Dice sur tokens uniques conservée et documentée ; tests explicites ajoutés. Ces scores ne prouvent ni répétition identique ni équivalence de sens. |

La négation `n'… pas`, les entiers et la répartition gauche/droite des marqueurs étaient corrects et sont préservés. Le seuil 0 conserve sa règle documentée : recouvrement lexical non vide obligatoire ; chaîne vide toujours exclue. Le seuil 1 exige les mêmes ensembles de tokens uniques.

## Limites confirmées, non corrigées artificiellement

- Les nombres en lettres ne sont pas convertis en chiffres : `quatre plus cinq` et `4 plus 5` peuvent échapper à la détection.
- Les unités attachées (`12km`/`12 km`) peuvent échapper à la tokenisation ; `12 km`/`12 m` peut être candidate sans marqueur d’unité dans `contrastDifferences`.
- Synonymes, paraphrases, négations lexicalisées et sens dépendant de l’ordre peuvent produire faux négatifs ou faux positifs.
- Aucun parseur de nombres, dictionnaire d’unités ou modèle sémantique n’a été ajouté : cela introduirait des ambiguïtés et une portée supplémentaire non justifiée.

Le corpus couvre maintenant **13 cas**, dont ces limites, les décimales, les ligatures, les répétitions et l’inversion par ordre des mots.

## Tests et CI

Avant correction, les tests locaux étaient verts mais incomplets : **11/11 tests ciblés** et **76/76 tests backend**. La CI préparatoire `52523313474` était également verte sur `3efc9cb`.

Après correction :

- **16/16 tests ciblés** avec `node --test --test-concurrency=1 test/question-similarity.test.js` ;
- **81/81 tests backend** avec `npm run test:unit`, 0 échec et 0 skip ;
- `node --check` du module et de son test, `npm run check`, JSON et YAML validés ;
- **CI `52534663504` réussie** sur `4e6aa24179f6a32c566b6676e1e4e31b702e0ec5` : **81/81**, 0 échec, 0 skip.

Cinq tests ciblés et six cas de corpus ont été ajoutés. Le workflow vérifie désormais directement la syntaxe du module et déclenche aussi la branche de revue.

## Recommandation pour une éventuelle suite M171

Une intégration ultérieure pourrait seulement **signaler des candidates à régénération ou à revue**, avec le texte source, la réponse, les choix, les nombres, les unités et les marqueurs de contraste. Elle ne devrait jamais supprimer une question uniquement sur la base du score lexical. Aucun seuil produit n’est recommandé ici et aucune intégration n’a été faite.

## Périmètre

Quatre fichiers isolés modifiés : module, test, corpus et workflow. Aucune dépendance, aucun import dans la génération, aucun changement de `main`, `preserved/`, M171 ou fichiers P9. Aucune PR, fusion ou déploiement. Le présent rapport et la mise à jour du registre font l’objet d’un commit documentaire séparé ; son run final est indiqué dans le message de livraison.
