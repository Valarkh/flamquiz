# Journal des décisions — Flam’Quiz

Les décisions sont datées et conservées. Une décision remplacée n'est pas effacée : elle reçoit un statut « remplacée » avec un lien vers la décision suivante.

| ID | Date | Décision | Statut |
|---|---|---|---|
| DEC-001 | 2026-12-27 | GitHub devient la mémoire opérationnelle partagée du projet : état, décisions, missions, anomalies, preuves et références de versions. | Adoptée |
| DEC-002 | 2026-12-27 | Ne jamais écraser ni réinitialiser le working tree M136/M138 pour récupérer des travaux historiques. | Adoptée |
| DEC-003 | 2026-12-27 | Aucune fusion, publication, déploiement, suppression de données ou dépense sans autorisation explicite. | Adoptée |
| DEC-004 | 2026-12-27 | Une mission Mistral doit être terminée et son rapport final reçu avant d'en préparer une autre, sauf demande explicite de l'utilisateur. | Adoptée |
| DEC-005 | 2026-12-27 | Distinguer preuves statiques, tests simulés, tests navigateur/appareil, tests backend réel et validation production. | Adoptée |
| DEC-006 | 2026-12-27 | La phase familiale privée gratuite précède toute ouverture publique, mais seulement après validation technique et sécurité. | Adoptée |

| DEC-007 | 2026-12-27 | Après M145, suspendre toute nouvelle opération locale Mistral/Git jusqu'à arbitrage de l'incident des zombies et des packs ; aucune récupération V6 avant nouvel accord explicite. | Adoptée |
| DEC-008 | 2026-12-27 | En cas d'accumulation critique de zombies/ressources, privilégier l'ouverture d'un nouvel environnement Vibe plutôt qu'un nettoyage risqué, uniquement après préservation des travaux locaux et vérification que cela ne perturbe pas l'usage de l'application. Au redémarrage, relire le protocole de reprise GitHub et vérifier l'environnement/workspace. | Adoptée — ne lève pas DEC-007 |

## Format pour les nouvelles décisions

- ID unique : DEC-NNN.
- Date et demandeur.
- Décision explicite.
- Motif et conséquences.
- Alternatives écartées.
- Statut : proposée, adoptée, remplacée, annulée.
- Liens vers missions, PR, commits et preuves.


## DEC-008 — Renouvellement Vibe en cas d'accumulation critique (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** si les zombies ou ressources atteignent un niveau critique, envisager en priorité un nouvel environnement Vibe plutôt qu'un nettoyage manuel potentiellement dangereux.
- **Conditions :** préserver d'abord les travaux locaux non poussés ; vérifier que le renouvellement ne perturbe pas l'utilisation de l'application ; distinguer l'environnement Vibe du runtime/hébergement applicatif ; après ouverture, vérifier l'identité de l'environnement, les ressources et l'intégrité du workspace.
- **Reprise :** rappeler à Mistral de relire `project/PROTOCOLE-REPRISE-VIBE.md` et les documents centraux GitHub.
- **Limites :** aucune garantie que le workspace ou les fichiers locaux persistent dans le nouvel environnement ; ne pas considérer une baisse du compteur comme preuve que les anciens zombies ont été supprimés ; aucun nettoyage arbitraire, kill ou signal PID 1.
- **Portée :** cette décision ne lève pas le gel DEC-007 et n'autorise pas une reprise technique Mistral/Git tant que ce gel reste en vigueur.
- **Statut :** adoptée.
