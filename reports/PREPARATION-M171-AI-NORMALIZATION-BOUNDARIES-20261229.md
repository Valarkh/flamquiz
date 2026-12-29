# Préparation — frontières de normalisation M171

Branche : `prep/m171-ai-normalization-boundaries-20261229`
Base : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` (M171 livré).

## Périmètre
Tests supplémentaires uniquement, sans changement du moteur, des contrats, du registre de génération, de l'authentification ou des données.

## Cas couverts
- Doublons de questions insensibles à la casse.
- Espaces répétés et espaces périphériques.
- Équivalence Unicode canonique des accents (NFC).
- Choix de réponse équivalents après normalisation de casse/espaces.
- Comptages intermédiaires 3, 4 et 6, complémentaires aux valeurs déjà testées par M171.

## Limites
Ces tests vérifient la normalisation lexicale déjà implémentée ; ils ne détectent pas les paraphrases sémantiques ni les questions proches mais réellement distinctes. Ils ne constituent pas une validation de la qualité d'un modèle IA réel.

Contribution de tests isolée, sans intégration applicative.
