# Préparation — limitation des réponses fournisseur IA

## Objectif

Limiter la mémoire consommée par une réponse HTTP fournisseur anormalement volumineuse. La limite s'applique au corps de réponse fournisseur, indépendamment de la taille des images envoyées.

## Changement

Dans `backend/src/ai.js`, le corps de réponse Fetch est lu progressivement :
- vérification anticipée de `Content-Length` lorsqu'il est fourni ;
- comptage des octets réellement reçus, même si l'en-tête est absent ou mensonger ;
- annulation du flux dès dépassement ;
- plafond technique de 1 Mio ;
- parsing JSON après lecture complète seulement.

Le plafond ne modifie ni les limites des images entrantes, ni le format du quiz. Une réponse trop volumineuse est refusée avec `AI_RESPONSE_INVALID`, sans exposer son contenu.

Les doubles de test historiques qui exposent seulement `json()` restent supportés ; les réponses Fetch réelles utilisent le flux borné.

## Tests

- réponse JSON valide reçue en fragments ;
- rejet anticipé d'un `Content-Length` supérieur au plafond, sans lecture du flux ;
- dépassement réel sans en-tête : annulation du flux et refus ;
- workflow dédié exécutant toute la suite backend.

## Validation CI

Run final `52550291448` : succès, suite backend complète 79/79, zéro échec et zéro skip. Les premières exécutions ont révélé une prélecture automatique des flux par le banc de test ; les fixtures ont été corrigées pour contrôler explicitement le backpressure, puis la suite complète a été rejouée avec succès.

## Périmètre et limites

- Branche basée sur M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Aucun changement de route, Auth, quota, repository, schéma, migration, outbox ou P9.
- Aucun appel à un fournisseur IA réel ; comportement testé avec flux synthétiques.
- Le plafond de 1 Mio est un garde-fou technique, pas une limite de produit ou une garantie de qualité du fournisseur.
- Contribution isolée, sans PR, merge ou déploiement.
