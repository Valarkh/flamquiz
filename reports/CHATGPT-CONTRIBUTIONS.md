# Registre des contributions ChatGPT — branche de préparation

Ce registre décrit les contributions propres à cette branche. Il ne constitue pas un inventaire exhaustif des autres branches de préparation.

## Validation des longueurs de sortie IA — 2026-12-29

- **Branche :** `prep/ai-output-length-validation-20261229`
- **Base :** M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`
- **Fichiers :** `backend/src/ai.js`, `backend/test/ai.test.js`, `.github/workflows/ai-output-length-validation.yml`, `reports/PREPARATION-AI-OUTPUT-LENGTH-VALIDATION-20261229.md`, ce registre.
- **Objectif :** rejeter les champs IA au-delà des limites de taille plutôt que tronquer silencieusement leur contenu avant publication ; refuser aussi les sorties dont le fournisseur signale une troncature, un filtrage ou un refus même si le JSON est syntaxiquement valide.
- **Limites conservées :** titre 120, question 600, choix 240, explication 600, astuce 400 caractères.
- **Tests :** dépassement individuel des cinq champs, acceptation aux limites exactes, OpenAI `length`/`content_filter`, Anthropic `max_tokens`/`refusal`.
- **CI :** runs initiaux `52548841558` et `52548848933`, succès (83/83) ; une nouvelle exécution complète est requise après ajout des tests de terminaison fournisseur.
- **Risques / limites :** validation structurelle seulement ; aucun fournisseur IA réel ni qualité pédagogique évalués. Une sortie trop longue est refusée et n'est pas automatiquement raccourcie/régénérée.
- **Périmètre exclu :** aucune route, Auth, quota, repository, schéma, migration, outbox ou P9 modifiés.
- **Statut :** contribution isolée, non intégrée ; revue Vibe non effectuée.
