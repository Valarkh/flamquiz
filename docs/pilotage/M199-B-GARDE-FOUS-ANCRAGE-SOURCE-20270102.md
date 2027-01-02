# M199-B — Garde-fous d'ancrage au support

## Constat du pilote

Le pilote contrôlé de 12 appels a révélé deux risques dans les réponses compactes :
- une question de tableau dont le référent (« cette ville ») n'était pas désigné dans la question ;
- une question de schéma qui confondait le processus de condensation avec le résultat (formation des nuages).

Une troisième génération compacte a été rejetée par le validateur avec le code public `AI_QUIZ_INVALID`. Le détail de la validation interne n'était pas présent dans l'artefact expurgé ; aucune cause plus précise n'est affirmée.

## Correctif candidat

Une troisième variante de prompt, `grounded`, est ajoutée en opt-in. Elle complète le prompt actuel avec :
- référent explicite pour les questions de tableaux ;
- respect de l'ordre des flèches et des relations cause-effet des schémas ;
- contrôle question par question de l'objet demandé et de son contexte.

Le prompt courant et le prompt compact ne sont pas modifiés. Le comportement par défaut reste inchangé.

## Limites

Ces consignes sont des garde-fous de génération, pas une preuve de correction sémantique. Les tests unitaires vérifient leur présence dans le prompt envoyé, pas leur respect par le modèle. Toute promotion exige un benchmark réel contrôlé et une revue pédagogique indépendante.

Aucun appel Mistral réel n'est déclenché par cette branche. Aucun changement de quotas, parcours utilisateur, production, `main` ou `preserved/`.