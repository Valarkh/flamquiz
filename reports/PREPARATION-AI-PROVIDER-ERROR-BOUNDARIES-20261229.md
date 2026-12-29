# Préparation — frontières d'erreurs fournisseurs IA

Branche : `prep/ai-provider-error-boundaries-20261229`
Base : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` (M171).

## Périmètre
Tests supplémentaires de l'adaptateur fournisseur existant. Aucun changement de code applicatif, de contrat, de configuration réelle ou de mécanisme P9.

## Couverture
- Refus HTTP fournisseur 400/401/403/404 : erreur canonique non réessayable.
- Erreurs HTTP fournisseur 500/502/503/599 : erreur canonique réessayable et assainie.
- Réponse 429 Anthropic : même normalisation et Retry-After numérique que l'adaptateur OpenAI.
- Retry-After invalide, négatif, nul ou date HTTP : aucune durée non sûre transmise.
- Retry-After décimal : arrondi inférieur ; délais supérieurs à cinq minutes plafonnés à 300 secondes.
- Exception réseau : erreur canonique réessayable sans divulgation du message fournisseur.
- Absence de fuite du corps fournisseur et des secrets dans les erreurs.

## Limites
Les tests utilisent un fournisseur simulé. Ils ne valident ni disponibilité ni comportement d'un compte OpenAI/Anthropic réel, ni la politique de retry d'un ordonnanceur externe.
