# Décision fournisseur IA principal — Mistral

Date : 2 janvier 2027  
Projet : Flam’Quiz  
Statut : décision produit prise ; validation technique et contractuelle de production encore en cours.

## 1. Décision

Mistral est retenu comme fournisseur IA principal de Flam’Quiz. Les comparaisons avec d'autres fournisseurs ne rouvrent pas cette décision ; elles peuvent uniquement servir à une veille ou à préparer une solution de secours.

Le compte Mistral Vibe Pro audité le 2 janvier 2027 dispose d'une allowance API incluse observée à 0 % consommée, d'une allowance Vibe Code consommée à 37,4 %, et du PAYG désactivé. Les montants absolus des allowances n'étaient pas visibles. Le renouvellement indiqué était le 25 janvier 2027 à 00:00 UTC. Ne jamais supposer une capacité ou un montant non exposé dans le compte.

L'API allowance est distincte de l'usage Vibe et documentée pour les appels depuis les applications/outils propres. Le compte audité n'avait aucune dépense PAYG. Le PAYG doit rester désactivé pendant la campagne initiale.

## 2. Modèles

- Modèle de départ demandé : `mistral-small-2603` (Mistral Small 4, GA selon l'audit du compte).
- Comparateur qualité : `mistral-large-4-0` (Mistral Large 4).
- Comparateur économique : `ministral-14b-2512` (Ministral 3 14B).

**Statut vision Small 4 :** sa fiche modèle officielle le décrit comme GA avec entrée multimodale et Structured Outputs, mais la page générale Vision ne le cite pas dans sa liste des modèles recommandés. Le modèle est donc un candidat crédible pour le test image, sans que cela prouve son acceptation effective sur l'endpoint UE utilisé par Flam’Quiz. Cette compatibilité doit être confirmée par un appel API contrôlé avec une image synthétique. Si cet appel échoue, utiliser Large 4 ou Ministral 3 14B pour les tests multimodaux sans changer la décision de fournisseur.

## 3. Configuration backend

L'adaptateur `mistral` utilise le format Chat Completions, envoie les images sous forme de data URL base64 et exige le mode JSON avant la validation métier stricte existante.

- `AI_PROVIDER=mistral`
- `AI_MODEL=mistral-small-2603` (sous réserve du contrôle vision ci-dessus)
- `AI_API_KEY` : secret Mistral uniquement dans l'environnement du backend ; jamais dans Git, le frontend, les logs ou les rapports.
- `AI_BASE_URL=https://api.eu.mistral.ai/v1/chat/completions` (endpoint UE choisi par défaut dans l'adaptateur).
- `AI_MAX_CONCURRENT=1`
- `AI_QUOTA_LIMIT=2` uniquement pour un petit profil de test, si nécessaire.

Le serveur conserve les limites existantes : 1 à 3 images JPEG/PNG/WebP, 4 Mo par image, timeout borné, aucune relance automatique, erreurs fournisseur normalisées, validation des questions et choix avant publication.

L'endpoint UE est retenu par défaut pour les essais. L'audit rapporte une majoration de 10 % et des limitations régionales ; confirmer disponibilité du modèle et de ses fonctionnalités sur cet endpoint avant les essais. Ne jamais basculer silencieusement vers l'endpoint global.

## 4. Périmètre des tests

Autorisé :
- opérateur et testeurs adultes uniquement ;
- environnement local fermé, backend lié à `127.0.0.1` ;
- photos de leçons synthétiques ou sous licence, sans données personnelles ;
- essais d'une, deux et trois images ;
- relevé des tokens d'entrée/sortie, latence, modèle, taux de rejet, coût théorique et statut final ;
- comparaison Small 4 / Large 4 / Ministral 14B sur le même corpus.

Interdit pendant cette phase :
- données réelles d'enfants, photos d'enfants, noms, identifiants scolaires, résultats nominatifs ou données familiales ;
- activation du PAYG, recharge de crédits ou modification de facturation ;
- activation du parcours enfant, bêta externe ou déploiement public ;
- secret dans le dépôt, le frontend, les captures, les artefacts ou les logs.

L'allowance API incluse peut être consommée par les appels de test. L'absence de PAYG doit empêcher toute dépense supplémentaire après épuisement ; interrompre la campagne si l'allowance est épuisée.

## 5. Contrat et protection des mineurs — alerte avant exposition externe

L'audit du 2 janvier 2027 relève notamment :
- restriction sur l'inclusion dans les Customer Data d'informations personnelles concernant les enfants de moins de 13 ans ou de l'âge applicable du consentement numérique ;
- exigence de consentement parental/tuteur approprié pour l'utilisation par les mineurs ;
- opt-out d'entraînement distinct pour Vibe et API ;
- ZDR soumis à demande/approbation et distinct de l'opt-out ;
- endpoint UE qui ne garantit pas à lui seul que le control plane et tous les sous-traitants restent en Europe.

Ces points ne bloquent pas le développement ni les tests internes synthétiques. Ils doivent être levés avant la bêta familiale ou toute publication : confirmation écrite du scénario commercial Flam’Quiz, DPA, sous-traitants/transferts, réglages d'opt-out, rétention/ZDR et revue juridique/DPO. Ne pas présenter l'état actuel comme conforme.

## 6. Mesures obligatoires

Pour chaque appel, relever uniquement les métadonnées minimales :
- fournisseur et identifiant exact du modèle ;
- endpoint/région ;
- tokens d'entrée et de sortie retournés par l'API ;
- durée et statut final ;
- nombre de photos ;
- validation/rejet du quiz ;
- coût calculé selon le tarif daté.

Ne conserver ni image, ni prompt, ni réponse brute dans le registre d'usage. Rapprocher les coûts estimés avec le tableau de consommation Mistral. Inclure les appels échoués ou à issue inconnue lorsqu'ils ont pu être facturés.

## 7. Critères d'acceptation du premier lot

1. Le modèle configuré est disponible et vision-capable sur l'endpoint UE.
2. Une, deux et trois images synthétiques sont acceptées ou les limites sont documentées.
3. Les sorties JSON passent le parseur et le validateur Flam’Quiz ; exactement huit questions lorsque demandé.
4. Aucun secret, prompt, image ou output brut ne fuit dans les logs/artefacts.
5. Les erreurs 401/403/429/5xx, timeout et réponse incomplète sont normalisées.
6. Les tokens et la latence sont mesurés ; le coût par quiz est calculé sans le présenter comme facture constatée.
7. Les tests CI restent entièrement mockés et ne nécessitent aucune clé API.

## 8. Références officielles

- Vision : https://docs.mistral.ai/inference/conversations/vision
- Chat Completions : https://docs.mistral.ai/inference/conversations/chat-completion
- Structured Outputs : https://docs.mistral.ai/inference/conversations/structured-output
- API EU : https://docs.mistral.ai/
- Conditions commerciales : https://mistral.ai/terms/
- DPA / Trust Center : https://trust.mistral.ai/

## 9. État de livraison

La présente décision n'autorise ni activation de secret, ni appel API réel, ni dépense supplémentaire, ni déploiement. L'adaptateur et les tests mockés sont livrés séparément sur la branche `feat/ai-mistral-primary-20270102`. Le résultat CI doit être vérifié sur le SHA final avant de déclarer le code validé.


## 10. Vérification du format Vision et disponibilité régionale — 2 janvier 2027

La documentation Vision officielle montre que Mistral attend `image_url` comme une chaîne contenant l'URL ou la data URL dans le contenu multimodal. L'adaptateur a été corrigé pour envoyer cette chaîne au fournisseur Mistral, tout en conservant la forme `{ url }` pour OpenAI. Les tests correspondants ont été corrigés pour vérifier le payload réel attendu.

La documentation d'inférence régionale confirme l'endpoint `https://api.eu.mistral.ai/v1/chat/completions`, mais précise que les modèles disponibles varient selon la région. La liste régionale doit être interrogée via `GET https://api.eu.mistral.ai/v1/models` avec une authentification déjà disponible, avant toute génération. Ne pas basculer vers l'endpoint global en cas d'indisponibilité.

Sources : [Vision](https://docs.mistral.ai/inference/conversations/vision), [Inférence régionale](https://docs.mistral.ai/inference/regional-inference), [Fiche Small 4](https://docs.mistral.ai/models/mistral-small-4-0-26-03).

La CI du SHA `502f80bdded2065a681075204d4b184a4be611cf` doit être verte avant de considérer cette correction validée. La réussite précédente au SHA `f23da880ba8d839f9bb4001aaa9bea82ff2c3645` ne couvre pas ce changement de payload.


## 11. Mise à jour de validation CI — 2 janvier 2027

La validation du payload image et des suites intégrées est confirmée sur le commit final
`503c018d76c2d006acbfc115d22f9466d5643f05`, via le run GitHub Actions
[53313796108](https://github.com/Valarkh/flamquiz/actions/runs/53313796108)
(`push`, workflow `M201 AI quota contract`, conclusion `success`).

Résultats extraits des logs du job `quota` :
- tests IA mockés : 39/39 ;
- L3 M170-B2 : 7/7 ;
- M180 : 11/11 ;
- Child Path : 5/5 ;
- M175 : 6/6 ;
- total : 68/68, zéro échec, zéro test ignoré.

Le job confirme `CI_HEAD_SHA` égal au SHA ci-dessus, avec `AI_API_KEY` vide,
`AI_PROVIDER` non configuré et `AI_BASE_URL` en loopback. Aucun appel réel à Mistral
n'a été effectué. La stack Supabase de CI est jetable et nettoyée en fin de job.

Le dispatch manuel M203 a été refusé par GitHub avec HTTP 403
`Resource not accessible by integration` sur l'endpoint Actions dispatch.
Aucun run `workflow_dispatch` n'a donc été créé. Le run push réussi constitue
la preuve CI sur le SHA final ; il ne faut pas le présenter comme un dispatch manuel.

La phrase de la section 9 demandant encore une CI sur le SHA final est historique et
est remplacée par cette section 11. La réserve sur l'absence de test API réel reste
entière.
