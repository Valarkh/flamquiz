# État et verrou de mission — Flam’Quiz

> Registre documentaire de coordination. Ce fichier n'est pas un verrou transactionnel atomique : vérifier le HEAD et les modifications récentes avant toute mise à jour.

## État connu au 27 décembre 2026
- Mission Mistral « Archives et historique Flam’Quiz » : rapport final reçu, statut PARTIALLY_RESOLVED ; transmission considérée terminée.
- Mission Mistral suivante : aucune mission active confirmée.
- Préservation M136/M138 : préflight de transfert proposé, strictement en lecture seule ; aucun transfert/commit/push autorisé avant examen du rapport et accord explicite du propriétaire. Fiche : `missions/M136-M138-TRANSFERT-PREFLIGHT.md`.
- Mémoire centrale : initialisation documentaire réalisée ; adoption Mistral déclarée après lecture intégrale au commit `b82e98cddaafbd4813bb662931c26916e2dc31a1` ; harmonisation documentaire et archivage M136/M138 restent à faire.

## Règle de verrouillage
Avant de lancer une mission Mistral :
1. vérifier que la mission précédente est terminée et que son rapport final est reçu ;
2. créer/actualiser sa fiche dans `missions/` ;
3. inscrire responsable, branche, commit de départ, périmètre, critères et conditions d'arrêt ;
4. ne déclarer la mission « en cours » qu'après confirmation de son démarrage.

À la fin :
1. recevoir le rapport final ;
2. vérifier branche, commit et fichiers dans GitHub ;
3. enregistrer le rapport ;
4. actualiser l'index et l'état du projet ;
5. réconcilier la roadmap et le registre des anomalies ;
6. marquer la mission terminée.

Une seule mission Mistral active à la fois, sauf demande explicite du propriétaire.

## Limite technique
Ce registre évite les oublis, mais ne garantit pas un verrouillage atomique : deux intervenants pourraient modifier simultanément le document. Un verrou strict via issue GitHub ou workflow automatisé devra faire l'objet d'une étude distincte. Aucune automatisation ne doit lancer Mistral, modifier l'application, fusionner ou déployer sans autorisation explicite.
