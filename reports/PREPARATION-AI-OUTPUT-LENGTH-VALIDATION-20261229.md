# Préparation — validation des longueurs de sortie IA

## Objectif

Empêcher qu'une réponse fournisseur soit silencieusement tronquée avant publication. Une troncature peut changer le sens d'une question, d'un choix ou d'une explication ; elle peut aussi créer une collision ou masquer une sortie anormale.

## Changement

Dans `backend/src/ai.js`, la validation des sorties quiz rejette désormais les champs texte dépassant leurs limites documentées au lieu de les couper avec `slice()`.

Limites conservées :
- titre : 120 caractères ;
- question : 600 caractères ;
- choix : 240 caractères ;
- explication : 600 caractères ;
- astuce : 400 caractères.

Les valeurs égales aux limites restent acceptées. Les dépassements produisent `AI_QUIZ_INVALID` avant publication. Aucun contenu n'est tronqué silencieusement.\n\nLa validation vérifie aussi la terminaison fournisseur : OpenAI `length`/`content_filter` et Anthropic `max_tokens`/`refusal` sont refusés avec `AI_RESPONSE_INVALID`, même si le contenu retourné est un JSON syntaxiquement valide.

## Tests

- Un test par champ en dépassement.
- Un test combiné des cinq limites exactes.\n- Quatre cas de terminaison fournisseur (troncature, filtre ou refus) avec JSON valide mais statut final non acceptable.
- Workflow dédié exécutant toute la suite backend `npm run test:unit`.

## Validation CI

Deux exécutions du workflow dédié ont été vérifiées :
- run `52548841558` : succès ;
- run `52548848933` : succès sur le HEAD final.

Chaque exécution a installé les dépendances puis exécuté toute la suite backend : Après le durcissement des métadonnées de terminaison fournisseur, les runs finaux `52549205920` et `52549231001` ont réussi : 88 tests, 88 réussites, zéro échec et zéro test ignoré. Toutes les étapes de la CI sont vertes.

## Périmètre et limites

- Branche basée sur M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Aucun changement de route, Auth, quota, repository, schéma, migration, outbox ou P9.
- Aucun appel à un fournisseur IA réel ; validation structurelle seulement.
- Aucune intégration ou fusion effectuée.
