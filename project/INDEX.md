# Documentation de référence — Flam’Quiz

> Point d'entrée documentaire pour tous les intervenants. Cette branche est une proposition de centralisation basée sur la branche runtime `feature/runtime-independent-20261228` au commit `c54db341f556b1f6aeac3f76a7b6dcf3ea34eacc`. Elle n'est pas fusionnée et ne remplace pas encore la référence officielle du dépôt.

## Où chercher

1. **Toutes les décisions numérotées** : [DECISIONS.md](DECISIONS.md). C'est le registre canonique proposé pour les DEC-001 à DEC-036.
2. **Spécifications techniques** : documents `SPEC-*.md` dans ce dossier. Ils détaillent les décisions et doivent citer les DEC applicables.
3. **Contrats fonctionnels** : documents `CONTRAT-*.md`. Ils traduisent les décisions en scénarios et critères d'acceptation ; ils ne peuvent pas contredire le registre.
4. **État du projet et roadmap** : consulter les fichiers de suivi dédiés ; ils décrivent l'avancement, pas les décisions.
5. **Rapports de mission et preuves** : consulter les rapports référencés par les décisions ; un rapport ne modifie pas une décision produit.

## Règles de gouvernance documentaire

- Ne créer aucun second registre de décisions numérotées.
- Toute nouvelle décision reçoit un identifiant unique dans `DECISIONS.md`, avec date, demandeur, formulation, statut, conséquences et liens vers preuves.
- Une décision remplacée reste dans le registre avec son statut et le lien vers celle qui la remplace.
- Une spécification ou un rapport ne peut pas transformer seul une proposition en décision adoptée.
- Si une contradiction apparaît, appliquer la décision adoptée la plus récente et signaler la contradiction ; ne jamais choisir silencieusement.
- Toute mission commence par la lecture de ce registre et indique le commit exact consulté.
- Distinguer systématiquement décision adoptée, spécification, implémentation et validation réelle.

## Parcours rapide pour M160

1. Lire ce fichier d'index.
2. Lire le registre complet `DECISIONS.md` (notamment DEC-019 à DEC-036 pour les familles, l'identité, les profils, le PIN et la révision).
3. Lire `SPEC-TECHNIQUE-SELECTION-PROFIL-PIN.md` pour le détail d'application de DEC-031/032.
4. Lire le rapport M156 uniquement pour comprendre la provenance de DEC-033 à DEC-036 ; ne pas relancer les recherches historiques déjà documentées.
5. Vérifier le HEAD de la branche et signaler toute divergence avant d'écrire.

> **Document historique à ne pas prendre comme arbitrage actuel :** l'ancien `CONTRAT-SELECTION-PROFIL-ENFANT-PIN.md` de la branche documentaire antérieure est volontairement non recopié ici : son statut est encore « proposition » et il laisse à arbitrer des points déjà tranchés par DEC-032. Pour M160, le registre et la spécification PIN présents dans cette branche prévalent.

## Provenance de cette consolidation

- Registre source : branche `vibe/m156-arbitrages-m155-653001`, commit `eafb5463808ea21b8e7a2d019d4808e20e855247`, blob `bf7250a451b371aeb5e445d6d626fe842a417d6f`.
- Spécification PIN source : branche `docs/memoire-centrale-flamquiz-20261227`, commit `80985af3cd5638bb1fe74cd5c202758e77887e1b`, blob `c09cb666eee078d1b96cb3c84de50111bb9b0330`.
- DEC-033 à DEC-036 : registre consolidé par M156, branche `vibe/m156-arbitrages-m155-653001`, commit `eafb5463808ea21b8e7a2d019d4808e20e855247`.
- Sources de provenance : [mission M156](../missions/M156-ARBITRAGES-M155-RUNTIME-M115.md) et [rapport final M156](../reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md).
- Branche runtime de base : `feature/runtime-independent-20261228`, commit `c54db341f556b1f6aeac3f76a7b6dcf3ea34eacc`.
- Aucun fichier de `main` ni de la branche runtime source n'a été modifié.
