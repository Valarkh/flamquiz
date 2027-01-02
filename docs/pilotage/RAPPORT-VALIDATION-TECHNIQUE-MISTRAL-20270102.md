# Rapport de validation technique — adaptateur Mistral

Date : 2 janvier 2027  
Branche : `feat/ai-mistral-primary-20270102`  
SHA validé par CI : `f23da880ba8d839f9bb4001aaa9bea82ff2c3645`  
Workflow : [M201 AI quota contract — run 53313266580](https://github.com/Valarkh/flamquiz/actions/runs/53313266580)  
Conclusion GitHub Actions : **SUCCESS**

## 1. Résultats automatisés

La campagne CI est passée sur le SHA exact ci-dessus.

| Suite | Tests | Réussis | Échecs |
|---|---:|---:|---:|
| Tests IA (contrats fournisseurs et erreurs) | 38 | 38 | 0 |
| L3 M170-B2 | 7 | 7 | 0 |
| M180 E2E intégré | 11 | 11 | 0 |
| Parcours enfant intégré | 5 | 5 | 0 |
| M175 intégré | 6 | 6 | 0 |
| **Total des suites rapportées** | **67** | **67** | **0** |

Les 38 tests IA comprennent les nouveaux cas Mistral : endpoint UE par défaut, authentification Bearer côté backend, images data URL, JSON mode, lecture de l'usage, endpoint UE explicite, rejet d'un fournisseur inconnu et normalisation d'une erreur 429 sans divulguer le corps fournisseur.

La CI a également démarré une stack Supabase native jetable, construit et démarré le backend et le frontend sur loopback, exécuté les suites E2E intégrées, puis détruit la stack et nettoyé les fichiers de configuration sensibles.

Artefact de preuve : `m201-quota-proof-53313266580-1` (871 octets ; contient le résumé et les sommes SHA256).

## 2. Ce que cette réussite prouve

- L'adaptateur Mistral est compatible avec le contrat interne simulé.
- Le format de requête construit par le backend est vérifié par tests automatisés.
- Les contrôles existants de validation du quiz, les erreurs fournisseur et les parcours intégrés passent dans la CI.
- Aucun secret Mistral n'est nécessaire pour exécuter la CI.

## 3. Ce que cette réussite ne prouve pas

- Aucun appel réel à Mistral n'a été exécuté.
- Aucun modèle n'a été authentifié ou facturé.
- La vision de `mistral-small-2603` n'a pas été vérifiée sur l'API.
- La disponibilité effective de chaque modèle sur `api.eu.mistral.ai` n'a pas été vérifiée.
- La qualité pédagogique, les corrections et la lecture de photos de leçons ne sont pas validées par ces tests mockés.
- Les conditions contractuelles et réglementaires relatives aux mineurs ne sont pas levées.

## 4. Point de vigilance modèle Small 4

La fiche officielle Mistral Small 4 le décrit comme un modèle GA avec entrée multimodale et Structured Outputs. La page générale Vision de Mistral ne le liste toutefois pas parmi les modèles recommandés pour Vision. Il faut donc effectuer un test API contrôlé avec une image synthétique avant de déclarer sa compatibilité vision opérationnelle. Si ce test échoue, comparer Large 4 et Ministral 3 14B sur le même endpoint régional, sans rouvrir le choix de Mistral comme fournisseur.

## 5. Étapes suivantes

1. Vérifier de façon sécurisée l'allowance API incluse et le maintien de PAYG désactivé.
2. Configurer la clé uniquement comme secret backend, jamais dans le dépôt ou le frontend.
3. Exécuter un seul test d'image synthétique avec Small 4 sur l'endpoint UE.
4. Si succès, contrôler ensuite un test à trois images synthétiques.
5. Mesurer tokens, latence, qualité et coût théorique ; arrêter en cas d'incertitude sur le budget.
6. Tester Large 4 et Ministral 3 14B seulement si le test comparatif apporte une information utile.

## 6. Statut de livraison

**Code + CI mockée et intégrée : validés sur le SHA indiqué.**  
**Appel réel Mistral : non réalisé.**  
**Bêta familiale, déploiement et production : non autorisés par ce rapport.**
