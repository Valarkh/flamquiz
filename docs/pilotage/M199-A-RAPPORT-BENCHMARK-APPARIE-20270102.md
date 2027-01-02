# M199-A — Rapport de répétition appariée (2 janvier 2027)

## Périmètre

- Modèle : `mistral-small-2603`
- Endpoint : EU
- 3 fiches synthétiques : fractions CM1, grammaire CE2, états de l'eau CM1
- 2 répétitions par fiche, ordre des variantes alterné
- 12 appels réels au total : 6 prompt actuel, 6 prompt compact
- Aucune donnée personnelle ou document d'élève

Source brute : artefact GitHub Actions `m199-paired-prompt-results`, run 53350940966.

## Résultats techniques

| Mesure | Actuel | Compact |
|---|---:|---:|
| Tentatives | 6 | 6 |
| Réponses structurellement valides | 5/6 | 6/6 |
| Timeouts | 1 | 0 |
| Tokens d'entrée observés | 9 550 | 10 122 |
| Tokens de sortie observés | 1 537 | 1 740 |
| Tokens totaux observés | 11 087 | 11 862 |
| Tokens par génération valide | 2 217 | 1 977 |
| Latence médiane, appels réussis appariés | 4 747 ms | 3 705 ms |

Attention : le total brut du compact couvre six réponses, contre cinq pour le prompt actuel. Il ne faut donc pas comparer directement 11 862 et 11 087 comme si les deux variantes avaient produit le même nombre de quiz valides.

Sur les cinq paires où les deux variantes ont répondu, le compact consomme 10 110 tokens contre 11 087 pour l'actuel, soit environ 8,8 % de moins sur cet échantillon apparié. La réduction des tokens d'entrée est constante : 1 687 contre 1 910 par appel (-11,7 %). Les tokens de sortie varient selon le quiz.

Le prompt actuel a expiré sur la première répétition de la fiche Sciences (60 s) ; le compact a réussi sur cette même fiche. Ce résultat est intéressant, mais un seul timeout ne prouve pas une meilleure fiabilité générale.

## Contrôle pédagogique exploratoire

Les 11 quiz retournés contiennent 22 questions. Relecture manuelle exploratoire des réponses attendues, des explications, astuces et distracteurs au regard des trois fiches synthétiques : aucune erreur de réponse ou équivalence manifeste détectée.

Cette revue n'est pas une validation indépendante ni une preuve de qualité sur des leçons variées. Les fiches sont simples, textuelles et ne couvrent ni écriture manuscrite, ni schémas, tableaux, photos difficiles ou ambiguïtés pédagogiques.

## Décision

- Le prompt compact reste candidat expérimental ; il n'est pas promu comme prompt par défaut.
- Le prompt actuel reste la référence applicative.
- Résultat suffisamment encourageant pour élargir le benchmark à des supports synthétiques plus variés, notamment manuscrits simulés, schémas, tableaux, photos dégradées et leçons multi-notions.
- Ajouter une grille de notation pédagogique indépendante avant toute promotion.
- Ne pas modifier le parcours utilisateur, les quotas, le modèle, la facturation ou la production.

## Coûts indicatifs

La tarification publique Mistral consultée indique Small 4 à 0,15 $/million de tokens d'entrée et 0,60 $/million de tokens de sortie. La page affiche un supplément de 10 % pour l'inférence régionale. Sous réserve de confirmation des conditions exactes applicables au compte et à la facturation :

- Hypothèse 2 000 tokens entrée + 1 000 sortie : 0,00099 $ par génération EU, soit environ 0,99 $ pour 1 000 générations.
- 600 tokens d'entrée supplémentaires : environ 0,099 $ pour 1 000 générations en EU, et non 0,36 $.
- OCR 3 : 2 $/1 000 pages au tarif affiché ; OCR 4.1 : 4 $/1 000 pages. Vérifier l'éventuel supplément régional et les conditions du compte avant de figer un coût budgétaire.

Ces montants sont des estimations unitaires, pas une facture ni une projection de consommation réelle.

## Références

- Benchmark : https://github.com/Valarkh/flamquiz/actions/runs/53350940966
- CI contrat compact : https://github.com/Valarkh/flamquiz/actions/runs/53350941213
- Tarification : https://docs.mistral.ai/fr/inference/pricing
- Modèle Small 4 : https://docs.mistral.ai/fr/models/mistral-small-4-0-26-03
