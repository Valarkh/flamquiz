# M199-B — Rapport du pilote contrôlé 12 appels (2 janvier 2027)

## Verdict

**Le prompt compact n'est pas promu.** Le pilote montre une réduction mesurable des tokens sur les cinq paires comparables, mais il présente un échec structurel et au moins deux défauts pédagogiques/sémantiques repérés dans les réponses compactes. Le prompt actuel reste la référence applicative.

## Exécution vérifiée

- Workflow : `M199-B controlled 12-call prompt pilot (EU)`
- Run : [53352122492](https://github.com/Valarkh/flamquiz/actions/runs/53352122492)
- Commit : `88b6a396cd301da53d2d52b2fdc078609811336f`
- Job : `Six synthetic supports × current and compact prompt` — success.
- Modèle : `mistral-small-2603`, endpoint EU.
- Appels tentés : 12 exactement (6 supports × 2 variantes).
- Timeouts : 0.
- Artefact : `m199b-pilot-12-results`, ID `18487212534`, 3 790 octets, SHA-256 `8eb7ccdcb4cab5bcc632eb63ce73db833e413149a731551d5c5b0dcc69202c49`.
- Résultats bruts conservés dans l'artefact du workflow ; aucune image, clé, donnée personnelle ou manifeste de corrigés n'a été transmis dans le résultat publié.

## Résultats quantitatifs

| Indicateur | Prompt actuel | Prompt compact |
|---|---:|---:|
| Appels | 6 | 6 |
| Réponses structurellement valides | 6/6 | 5/6 |
| Timeouts | 0 | 0 |
| Tokens entrée observés | 16 836 | 12 915 (5 réponses valides seulement) |
| Tokens sortie observés | 1 712 | 1 467 (5 réponses valides seulement) |
| Latence médiane des réponses valides | 3 916 ms | 5 737 ms |

La tentative compacte invalide (`hand-water`) n'a pas fourni de métriques de tokens. Les totaux globaux des deux variantes ne sont donc pas directement comparables.

Sur les **cinq paires où les deux variantes ont fourni une réponse structurellement valide** :

- tokens totaux : 15 475 actuel contre 14 382 compact, soit **−7,06 %** ;
- tokens d'entrée : 14 030 contre 12 915, soit **−7,95 %** ;
- tokens de sortie : 1 445 contre 1 467, soit **+1,52 %** ;
- médiane des latences appariées : 3 918 ms contre 5 737 ms ; le compact est ici plus lent sur la médiane de cet échantillon.

Échantillon trop petit pour conclure à un gain général de latence ou de coût par quiz valide. Le coût d'une tentative rejetée doit rester dans le dénominateur économique.

## Revue pédagogique exploratoire

Relecture manuelle des 22 questions retournées. Ce n'est pas une revue indépendante ni une évaluation à l'aveugle ; les observations sont donc des signaux à confirmer.

### Défauts observés dans le compact

1. **Sciences — cycle de l'eau, question 2 (`diagram-water`) : défaut sémantique bloquant.** La question demande « Que forment les nuages avant de provoquer des précipitations ? » et donne « De la condensation » comme réponse. L'explication dit pourtant que la vapeur se condense pour former les nuages. La relation est inversée : ce n'est pas une simple imprécision de formulation.
2. **Tableau météo, question 1 (`table-weather`) : question ambiguë.** « Quelle est la température la plus basse enregistrée le matin dans cette ville ? » alors que le tableau compare plusieurs villes et que la question ne nomme aucune ville. L'explication identifie ensuite Pin, sans que la question ait désigné Pin.
3. **Sciences — changements d'état (`hand-water`) : échec de validation structurelle.** Le backend a renvoyé `AI_QUIZ_INVALID`. Aucun quiz publiable ne peut être compté pour cette variante, même sans timeout.

### Prompt actuel

Les six réponses ont passé la validation structurelle. La revue rapide n'a pas relevé de réponse manifestement fausse sur cet échantillon. Quelques distracteurs sont perfectibles (par exemple « Ville » dans le tableau météo), mais aucun autre défaut bloquant n'a été confirmé dans cette revue exploratoire.

## Décision et suite

- Garder le prompt actuel comme valeur par défaut.
- Garder le compact comme variante expérimentale uniquement.
- Ne pas étendre directement à 48 appels : corriger d'abord la génération des questions sur tableaux (référent explicite) et la préservation du sens des relations/étapes dans les schémas.
- Diagnostiquer `AI_QUIZ_INVALID` sur `hand-water` à partir du code d'erreur et des validations, sans journaliser prompt, image ou contenu sensible.
- Ajouter des tests ciblés offline pour les deux défauts sémantiques observés.
- Après corrections, effectuer une nouvelle petite comparaison contrôlée, avec revue pédagogique indépendante et à l'aveugle avant toute promotion.

Aucun changement du prompt par défaut, des quotas, du parcours utilisateur ou de la production. Aucun merge ni déploiement.
