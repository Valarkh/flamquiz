# Préparation — validation des horodatages de session

Branche : `prep/session-timestamp-validation-20261229`
Base : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` (M171).

## Constat
Le protocole de session vérifiait que `updatedAt` était une chaîne non vide, mais acceptait aussi des valeurs non interprétables comme dates. Ces valeurs peuvent ensuite être utilisées par `sessionStamp` pour comparer la fraîcheur de sessions.

## Correction isolée
La validation du message exige désormais que `updatedAt` soit interprétable par `Date.parse`. Les timestamps UTC et les timestamps ISO avec décalage horaire restent acceptés. `sessionStamp` normalise maintenant ces représentations en UTC avant toute comparaison, afin que l'ordre chronologique ne dépende pas du texte du fuseau.

## Tests
Cas valides UTC/offset, valeurs vides et dates mal formées ; ordre chronologique de timestamps à décalages différents ; normalisation de `pausedAt` ; enveloppe de message protégée contre les remplacements de version, type et profil par le payload. La CI exécute toute la suite `runtime/test/*.test.js`.

## Limites
Cette contribution concerne la validation des messages du protocole. Elle ne modifie pas la stratégie de réconciliation du store local/distant, ni la persistance ou l'authentification.
