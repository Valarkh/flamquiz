# Préparation — limitation des réponses fournisseur IA

## Objectif

Limiter la mémoire consommée par une réponse HTTP fournisseur anormalement volumineuse. La limite s'applique au corps de réponse fournisseur, indépendamment de la taille des images envoyées.

## Changement

Dans `backend/src/ai.js`, le corps de réponse Fetch est lu progressivement :
- vérification anticipée de `Content-Length` lorsqu'il est fourni ;
- comptage des octets réellement reçus, même si l'en-tête est absent ou mensonger ;
- annulation du flux dès dépassement ;
- plafond technique de 1 Mio ;
- décodage UTF-8 strict après lecture complète : les octets invalides sont refusés au lieu d'être remplacés silencieusement par U+FFFD ;\n- parsing JSON après lecture complète seulement.

Le plafond ne modifie ni les limites des images entrantes, ni le format du quiz. Une réponse trop volumineuse est refusée avec `AI_RESPONSE_INVALID`, sans exposer son contenu.

Les doubles de test historiques qui exposent seulement `json()` restent supportés ; les réponses Fetch réelles utilisent le flux borné.

## Tests

- réponse JSON valide reçue en fragments ;
- rejet anticipé d'un `Content-Length` supérieur au plafond, sans lecture du flux ;
- dépassement réel sans en-tête : annulation du flux et refus ;\n- séquence UTF-8 invalide répartie entre fragments : refus ;\n- texte UTF-8 valide multi-octets découpé octet par octet : acceptation.
- workflow dédié exécutant toute la suite backend.

## Validation CI

Après ajout du décodage UTF-8 strict, run final `52550950469` : succès, suite backend complète 80/80, zéro échec et zéro skip. Run intermédiaire après changement du décodeur mais avant le test additionnel : `52550918155`, 79/79. Les premières exécutions avaient révélé une prélecture automatique des flux par le banc de test ; les fixtures ont été corrigées pour contrôler explicitement le backpressure.

## Périmètre et limites

- Branche basée sur M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Aucun changement de route, Auth, quota, repository, schéma, migration, outbox ou P9.
- Aucun appel à un fournisseur IA réel ; comportement testé avec flux synthétiques.
- Le plafond de 1 Mio est un garde-fou technique, pas une limite de produit ou une garantie de qualité du fournisseur.
- Contribution isolée, sans PR, merge ou déploiement.
