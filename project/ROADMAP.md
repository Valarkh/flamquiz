# Feuille de route de fiabilisation

> Ordre indicatif. Une étape ne démarre que si ses dépendances et la version de référence sont claires.

## Phase 0 — Mémoire commune et préservation
- [x] Initialiser la mémoire documentaire partagée.
- [x] Créer le protocole de démarrage commun, l'index des missions, le modèle de mission et le registre de transmission.
- [x] Faire relire et obtenir l'accusé d'adoption du protocole par Mistral (lecture seule, commit `b82e98cddaafbd4813bb662931c26916e2dc31a1`).
- [ ] Harmoniser les documents à partir des écarts relevés dans le rapport d'adoption DOC-001.
- [ ] Récupérer dans GitHub une copie vérifiée du fichier M136/M138 sans altérer l'original.
- [ ] Enregistrer son SHA-256, sa taille, sa provenance, son statut et son commit de référence.
- [ ] Documenter les branches actives et les missions réellement en cours.

## Phase 1 — Comparaison et audit ciblé
- [ ] Comparer M136/M138 avec les changements M111/M113.
- [ ] Comparer les sources V6 archivées avec M136/M138.
- [ ] Cartographier les fonctions de persistance, synchronisation et identité.
- [ ] Vérifier les anomalies DATA-003, DATA-001, DATA-007, APP-004 et INFRA-002/003/007.
- [ ] Publier un plan de correction avec preuves, dépendances et critères d'acceptation.

## Phase 2 — Corrections du socle
- [ ] Corriger la persistance et la gestion des erreurs.
- [ ] Corriger la synchronisation et la concurrence côté serveur.
- [ ] Garantir l'isolation des comptes, familles et profils.
- [ ] Sécuriser le traitement et le cycle de vie des photos.
- [ ] Revoir les dépendances runtime et l'infrastructure.

## Phase 3 — Validation
- [ ] Tests unitaires et d'intégration locaux.
- [ ] Tests navigateur réels.
- [ ] Tests appareils réels et reprise après interruption.
- [ ] Tests backend réel, multi-comptes et multi-appareils.
- [ ] Revue sécurité et confidentialité.

## Phase 4 — Test privé familial
- [ ] Autorisation explicite de lancer la phase.
- [ ] Usage gratuit, privé, sans publicité ni paiement.
- [ ] Collecte de retours et corrections.

## Phase 5 — Ouverture publique
- [ ] Décision explicite distincte.
- [ ] Revue finale sécurité, exploitation, coûts et support.
- [ ] Déploiement uniquement après autorisation.

## Critère de passage

Aucune étape n'est considérée terminée sur la seule base d'un rapport ou d'un test simulé. Les preuves et limites doivent être attachées à la mission correspondante.
