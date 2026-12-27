# État et verrou de mission — Flam’Quiz

> Registre documentaire de coordination. Ce fichier n'est pas un verrou transactionnel atomique : vérifier le HEAD et les modifications récentes avant toute mise à jour.

## État connu au 27 décembre 2026
- Mission Mistral « Archives et historique Flam’Quiz » : rapport final reçu, statut PARTIALLY_RESOLVED ; transmission considérée terminée.
- Mission Mistral suivante : aucune mission active confirmée.
- Préservation M136/M138 : préflight terminé, HTML conforme (264 108 octets ; SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`). Le propriétaire a autorisé le transfert non destructif d'un périmètre de 21 fichiers vers une branche dédiée, avec commit/push limités à cette branche. Mission M139 créée ; aucune exécution confirmée à cette date. Aucun PR, merge, déploiement ou changement de `main` autorisé. Fiches : `missions/M136-M138-TRANSFERT-PREFLIGHT.md` et `missions/M139-BASE-CENTRALE-TRANSFERT-ARCHIVES.md`.
- Mémoire centrale : initialisation documentaire réalisée ; adoption Mistral déclarée après lecture intégrale au commit `b82e98cddaafbd4813bb662931c26916e2dc31a1`. Nouvelle méthode décidée le 27/12/2026 : transférer les éléments retrouvés sans attendre la complétude, puis faire compléter la base par chaque environnement. Les lacunes restent explicites ; aucun original absent ne doit être reconstitué.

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
