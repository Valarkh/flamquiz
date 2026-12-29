# Préparation — validation stricte du base64 des images IA

## Objectif

Durcir l'entrée image du générateur IA contre les encodages base64 non canoniques et les entrées encodées démesurées.

## Changement

Dans `backend/src/ai.js` :
- la taille de la chaîne data URL est bornée avant le décodage base64 ;
- après décodage, le backend réencode les octets et exige une égalité exacte avec la représentation fournie ;
- les représentations malformées ou non canoniques sont refusées avec `AI_IMAGE_INVALID` ;
- une chaîne encodée dépassant la taille maximale est refusée avec `AI_IMAGE_TOO_LARGE` avant allocation du buffer décodé.

Les limites binaires existantes restent inchangées : 4 Mio, dimensions et pixels selon les contrôles M168.

## Tests

- padding base64 malformé ;
- bits de padding non canoniques qui décodent pourtant les mêmes octets avec le décodeur permissif Node ;
- dépassement de longueur encodée avant décodage ;
- suite complète backend dans CI.

## Validation CI

Run final `52549897004` : succès ; suite backend complète 78/78, zéro échec et zéro test ignoré. Les premières exécutions ont révélé un défaut dans les fixtures de test (padding construit incorrectement), corrigé avant cette validation finale.

## Périmètre et limites

- Branche basée sur M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Aucun changement de route, Auth, quota, repository, schéma, migration, outbox ou P9.
- Aucun fournisseur IA réel sollicité.
- Validation d'encodage uniquement ; ne remplace pas un décodeur d'image complet ni la canonicalisation serveur.
- Contribution isolée, sans PR, merge ou déploiement.
