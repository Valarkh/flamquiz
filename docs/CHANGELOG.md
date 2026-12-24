# CHANGELOG.md — Historique des évolutions

> **Statut :** historique reconstitué à partir des informations conservées.  
> **Dernière consolidation :** 25 décembre 2026.  
> Les résumés des PR graphiques ci-dessous sont descriptifs ; ils ne remplacent pas leurs titres et descriptions GitHub originaux.

Ce journal conserve les évolutions notables du projet et de sa documentation. Il ne constitue pas un registre exhaustif de chaque modification du code.

## 25 décembre 2026 — Documentation de référence

Création du dossier `docs/` et constitution progressive d'un référentiel commun pour le propriétaire, Mistral, Claude et GPT.

Documents ajoutés :
- `README.md` — index et règles d'utilisation de la documentation.
- `DECISIONS.md` — décisions produit et techniques conservées.
- `VISION.md` — vision produit et principes directeurs.
- `COORDINATION.md` — rôles, autorisations et collaboration.
- `ROADMAP.md` — phases de réalisation et critères de sortie.
- `ARCHITECTURE.md` — constats techniques, inconnues et architecture cible.
- `FONCTIONNALITES.md` — inventaire de l'existant et des fonctionnalités cibles.

Ces documents sont des versions reconstituées à partir des décisions conservées et des audits disponibles. Ils doivent être relus et validés par le propriétaire. Leur publication ne signifie pas que les objectifs décrits sont déjà implémentés.

La phase 0 de la feuille de route est indiquée « en cours » : la publication du référentiel est réalisée, mais la relecture et la validation finale par le propriétaire restent à faire.

## Décembre 2026 — Évolutions graphiques connues

| PR | Commit | Résumé de l'évolution | État de validation connu |
|---|---|---|---|
| #55 | `2f5b410` | Extraction de 69 images au format WebP | Fusionnée ; ce nombre ne représente pas l'inventaire final |
| #56 | `fd33e6c` | Inversion des conteneurs gauche et droite | Sens accepté |
| #57 | `70235af` | Remontée des mains de 40 px | Alignement approuvé par le propriétaire |
| #58 | `8b65f0f` | Espacement et variation des lucioles | Fusionnée ; validation visuelle globale non établie |
| #59 | `46b3e75` | Ajout d'accessoires au premier plan, sans animation | Présence acceptée ; position à vérifier |
| #60 | `ef2e7c0` | Repositionnement des accessoires après chargement et redimensionnement | Code fusionné ; validation visuelle finale non établie |

### Observations complémentaires
- L'inventaire final observé comprend environ 74 fichiers WebP ; les 69 images de la PR #55 correspondent à l'étape d'extraction initiale.
- Les petites étincelles décoratives ajoutées sur l'accueil et produisant un petit point noir ont été refusées.
- L'audit graphique de Claude du 24 décembre 2026 a examiné le commit `ef2e7c0` en lecture seule, sans test visuel réel.
- Le rig SVG de Flamme et ses animations doivent être évalués avant toute refonte.

## Notes de traçabilité

- Une PR fusionnée atteste de l'intégration du changement dans le dépôt, pas de sa validation fonctionnelle par le propriétaire.
- Les dates exactes et titres GitHub originaux des PR doivent être consultés dans l'historique du dépôt si un niveau de traçabilité plus fin est nécessaire.
- Les évolutions futures doivent préciser date, commit ou PR, résumé, fichiers concernés, tests réalisés, résultats, limites et validation du propriétaire.
