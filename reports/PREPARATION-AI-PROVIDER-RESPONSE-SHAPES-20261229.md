# Préparation — formes de réponse des fournisseurs IA

Branche : `prep/ai-provider-response-shapes-20261229`
Base : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` (M171).

## Défaut observé
Après un HTTP 200, le corps JSON du fournisseur était supposé avoir une structure correcte. Un JSON valide mais de forme inattendue (null, tableau, contenu Anthropic non-tableau ou texte non-chaîne) pouvait provoquer une TypeError et être classé à tort comme indisponibilité réseau/fournisseur réessayable.

## Correction
L'extraction OpenAI/Anthropic tolère désormais les enveloppes absentes ou mal formées et les classe comme `AI_RESPONSE_INVALID`. Les blocs texte Anthropic non textuels sont ignorés ; en l'absence de texte exploitable, la validation JSON renvoie l'erreur canonique.

Aucune route, règle P9, authentification, quota ou persistance n'a été modifiée.

## Tests
9 cas ciblés couvrent enveloppes OpenAI null/tableau/chaîne/choices absents et enveloppes Anthropic null/tableau/chaîne/content invalide/bloc texte non chaîne. CI configurée pour lancer toute la suite backend L1 (`npm run test:unit`).

## Limites
Les tests utilisent des réponses simulées. Aucun appel à un compte fournisseur réel ni évaluation de qualité pédagogique réelle.
