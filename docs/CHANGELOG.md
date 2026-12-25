# CHANGELOG.md — Historique des évolutions

> **Statut :** historique reconstitué et consolidé proposé — non publié.
> **Dernière consolidation documentaire indiquée :** 25 décembre 2026.
> Les résumés des PR graphiques ci-dessous sont descriptifs ; ils ne remplacent pas leurs titres et descriptions GitHub originaux.

Ce journal conserve les évolutions notables du projet et de sa documentation. Il ne constitue pas un registre exhaustif de chaque modification du code.

## 25 décembre 2026 — Documentation de référence

Création du dossier `docs/` et constitution progressive d'un référentiel commun pour le propriétaire, Mistral, Claude et GPT.

Documents ajoutés :

- `README.md` — index et règles d'utilisation de la documentation.
- `DECISIONS.md` — décisions produit et techniques conservées.
- `VISION.md` — vision produit et principes directeurs.
- `COORDINATION.md` — rôles, autorisations et collaboration.
- `ROADMAP.md` — phases de réalisation et critères de progression.
- `ARCHITECTURE.md` — constats techniques, inconnues et architecture cible.
- `FONCTIONNALITES.md` — inventaire de l'existant et des fonctionnalités cibles.
- `CHANGELOG.md` — historique des évolutions connues.

Ces documents sont des versions reconstituées à partir des décisions conservées et des audits disponibles. Ils doivent être relus et validés par le propriétaire. Leur publication ne signifie pas que les objectifs décrits sont déjà implémentés.

La phase 0 de la feuille de route est indiquée « en cours » : la publication du référentiel est réalisée, mais la relecture et la validation finale par le propriétaire restent à faire.

Les versions consolidées V3-V7 sont présentes sur la branche `vibe/docs-revision-complete-v3-v7-236795` de la PR #61. Ce sont des versions de travail non appliquées à `main` ; leur publication définitive reste soumise à l'approbation du propriétaire.

## Décembre 2026 — Évolutions graphiques connues

| PR | Commit | Résumé de l'évolution | État de validation connu |
|---|---|---|---|
| #55 | `2f5b410` | Extraction initiale de 69 images au format WebP | Fusionnée ; ce nombre ne représente pas l'inventaire final |
| #56 | `fd33e6c` | Restauration des positions d'origine des conteneurs et échange des images gauche/droite | Sens des images accepté ; conteneurs non inversés |
| #57 | `70235af` | Remontée des mains de 40 px | Alignement des pouces explicitement approuvé pour l'ajustement présenté uniquement |
| #58 | `8b65f0f` | Espacement et variation des lucioles | Fusionnée ; validation visuelle globale non établie |
| #59 | `46b3e75` | Ajout d'accessoires au premier plan, sans animation | Présence acceptée ; position et comportement à vérifier selon les écrans |
| #60 | `ef2e7c0` | Repositionnement des accessoires après chargement et redimensionnement | Code fusionné ; validation visuelle finale non établie |

### Observations complémentaires

- L'inventaire confirmé sur `main@ce83d5f` comprend exactement **74 fichiers WebP** ; les 69 images de PR #55 correspondent à l'étape d'extraction initiale.
- Les petites étincelles décoratives ajoutées sur l'accueil et produisant un petit point noir ont été `REFUSÉES`.
- L'audit graphique de Claude du 24 décembre 2026 a examiné le commit `ef2e7c0` en lecture seule, sans test visuel réel.
- Le rig SVG de Flamme et ses animations doivent faire l'objet d'un **bilan complet** — architecture graphique, tests visuels sur appareils représentatifs, superpositions et zones de contenu, performances sur appareils modestes, réduction des animations, états et transitions — puis d'une **décision explicite du propriétaire** avant toute refonte. Une simple évaluation ou une demande de travail ne suffit pas.

## Notes de traçabilité

- Une PR fusionnée atteste de l'intégration du changement dans le dépôt, pas de sa validation fonctionnelle par le propriétaire.
- Les dates exactes et titres GitHub originaux des PR doivent être consultés dans l'historique du dépôt si un niveau de traçabilité plus fin est nécessaire.
- Les évolutions futures doivent préciser date, commit ou PR, résumé, fichiers concernés, tests réalisés, résultats, limites et validation du propriétaire.
- Les commits techniques `95687c0`, `f738cea`, `82539d2`, `eada15c` et `36d0231` ont été mentionnés dans des audits antérieurs, mais leur contenu et leurs dates ne sont pas revérifiés dans cette consolidation. Aucune description détaillée n'est ajoutée sans vérification.
- Les corrections V3-V7 sont présentes sur la branche `vibe/docs-revision-complete-v3-v7-236795` de la PR #61 et ne sont pas encore appliquées au `CHANGELOG.md` publié sur `main`. L'historique des événements passés n'est pas réécrit artificiellement.
