# Dossier des architectures préparatoires Flam'Quiz

Branche documentaire : `architecture/preparation-20261228`

> Ces documents sont des propositions de travail, non des décisions produit et non des implémentations. Ils doivent être relus et corrigés par Vibe sur le HEAD applicatif courant après la fin de M163. Ils ne donnent aucune autorisation de merge, déploiement, choix fournisseur, secret réel ou dépense.

## Point de départ

1. Lire `project/INDEX.md` et `project/DECISIONS.md` sur la branche de décisions centralisées.
2. Lire la carte d'intégration et les contrats transversaux.
3. Ne pas interrompre ni élargir M163. Les autres chantiers attendent son rapport final.
4. Pour une mission future, revalider les sources et hashes sur la branche runtime la plus récente ; les constats de ces documents peuvent être dépassés.

Décisions canoniques : https://github.com/Valarkh/flamquiz/blob/docs/decisions-centralisees-20261228/project/DECISIONS.md
Index du projet : https://github.com/Valarkh/flamquiz/blob/docs/decisions-centralisees-20261228/project/INDEX.md

## Documents

| Document | Usage |
|---|---|
| [Carte d'intégration et ordre des chantiers](CARTE-INTEGRATION-ET-ORDRE-CHANTIERS.md) | Vue d'ensemble, dépendances, séquence, statut |
| [Architectures préparatoires M164/M165/offline](ARCHITECTURES-PREPARATOIRES-M164-M165-OFFLINE.md) | Identité/appareils, sauvegarde/restauration, bootstrap offline |
| [Progression pédagogique et identité des leçons](PROGRESSION-PEDAGOGIQUE-SERVEUR-IDENTITE-LECONS.md) | Badges, flamme, révisions, catalogue stable |
| [Règles historiques badges, flamme et révisions](REGLES-HISTORIQUES-BADGES-FLAMME-REVISION.md) | Extraction exacte des 19 badges et règles historiques observées dans M136/M138 |
| [Migration des historiques et progression legacy](MIGRATION-HISTORIQUES-ET-PROGRESSION-LEGACY.md) | Dry-run, provenance, migration idempotente et bascule progressive sans certifier les anciens logs |
| [Génération IA : qualité, sécurité et coûts](GENERATION-IA-QUALITE-SECURITE-COUTS.md) | Pipeline fournisseur-neutre, validation pédagogique, quotas, confidentialité, résilience et tests |
| [Export et suppression des données](DONNEES-PERSONNELLES-EXPORT-SUPPRESSION.md) | Export parent, suppression profil/famille, tombstones |
| [Supervision, diagnostic et résilience](SUPERVISION-DIAGNOSTIC-RESILIENCE.md) | Logs redacted, santé, alertes et reprise |
| [Validation E2E et non-régression](STRATEGIE-VALIDATION-E2E-NON-REGRESSION.md) | Niveaux L0-L4, parcours P0/P1/P2, preuves |
| [Modèle de menaces et frontières de sécurité](MODELE-MENACES-FRONTIERES-SECURITE.md) | Actifs, frontières, menaces et contrôles |
| [Contrats d'intégration transversaux](CONTRATS-INTEGRATION-TRANSVERSAUX.md) | Identifiants, autorité des données, commandes, progression, sync et compatibilité |

## Règles d'état

- `PREPARED` : rédigé, pas encore validé par Vibe.
- `REVIEWED` : comparé au code courant et corrigé par Vibe.
- `APPROVED` : décisions nécessaires validées.
- `IMPLEMENTED` : code livré sur branche.
- `TESTED-Lx` : preuve du niveau indiqué.
- `ACCEPTED` : rapport final validé par le propriétaire.

Aucun document de ce dossier ne passe automatiquement à l'étape suivante. Une architecture préparée n'est pas une fonctionnalité disponible.

## Règles de reprise

- Une seule mission Vibe active.
- M163 packaging M136/M138 reste prioritaire jusqu'à rapport final.
- Les documents préparatoires ne modifient pas les fichiers applicatifs.
- Vibe peut simplifier, fusionner ou rejeter une proposition si le code réel le justifie.
- Conserver les décisions déjà validées et demander un arbitrage uniquement lorsqu'une ambiguïté produit réelle subsiste.
- Tests ciblés à chaque mission ; pas d'audit complet répétitif sans risque précis.
- Aucune fusion, publication, mise en production, dépense ou suppression de données sans validation explicite.
