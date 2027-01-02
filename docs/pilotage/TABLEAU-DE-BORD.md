# Tableau de bord Flam’Quiz

> Mis à jour le 2 janvier 2027 — photographie Git et documentaire, pas déclaration de lancement.

## Vue d'ensemble

| Chantier | État | Priorité suivante |
|---|---|---|
| Socle technique | Avancé, nombreuses preuves automatisées | Consolider les branches/PR puis valider hébergement et parcours réels |
| P9-R3/P9-R5 | **Terminé sur branche dédiée** | Ne pas rouvrir sans anomalie concrète ; intégrer selon la chaîne Git validée |
| Français 6e | 29/66 rédigées | Fermer les corrections post-audit A/B |
| Mathématiques 5e | Production étendue, consolidation inachevée | Terminer le socle et le référentiel canonique |
| Mathématiques 6e | Corpus partiel (4 cours + 24 questions retrouvés, plus candidate M175/M177) | Préserver/inventorier puis audit croisé après 5e |
| Autres matières/niveaux | Inventaire incomplet | Inventaire avant toute estimation ou rédaction |

## Priorités opérationnelles immédiates

### P0 — Référentiel et branches

- [x] Archivage final P9-R3/P9-R5 sur `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52`.
- [x] Séparation preuves du code `02047ce…`, dernière exécution `9544cdc…` et commit d'archivage `1a2d8a8…`.
- [ ] Revue de dépendances des PR ouvertes #87–#91 et comparaison avec la branche P9 consolidée.
- [ ] Désigner une branche candidate unique pour la suite, sans fusion automatique.

### P1 — Technique

- [ ] Rejouer les workflows applicables sur une base candidate unique et qualifier les éventuels échecs restants.
- [ ] Choisir et configurer un hébergement de préproduction (région UE à privilégier).
- [ ] Configurer Supabase hébergé, secrets et migrations ; démontrer sauvegarde/restauration.
- [ ] Valider Google OAuth et fournisseur IA réels.
- [ ] Exécuter le parcours familial sur deux appareils physiques.
- [ ] Préparer revue UI/UX/accessibilité sur les écrans réels.
- [ ] Lancer une bêta familiale contrôlée après les critères d'acceptation.

### P1 — Pédagogie

- [ ] Recevoir la livraison Claude des corrections post-audit français 6e ; vérifier commit, script, IDs, 29 JSON/pages et rapport.
- [ ] Terminer le socle mathématiques 5e selon l'ordre déjà retenu.
- [ ] Reprendre ensuite le croisement mathématiques 6e/5e et l'évaluation transversale.
- [ ] Poursuivre français 6e lots C/D/E après fermeture A/B.
- [ ] Préparer l'intégration des lots validés via M182/M180/M174, sans soumission/publication implicite.

## Dépendances et interdictions

- La branche française est actuellement séparée de la branche applicative ; ne pas la fusionner directement.
- Les PR #87–#91 sont ouvertes en brouillon ; pas de merge implicite.
- Hébergement Cloudflare retiré : ne pas réintroduire Cloudflare sans décision motivée.
- Pas de fournisseur IA réel, OAuth Google réel, appareils physiques ou production validés.
- Aucune validation enseignante n'est déclarée pour les contenus cités.
- `main`, `preserved/`, PR #87–#91 et branches historiques restent protégés.

## Critères de mise à jour

Mettre à jour ce tableau uniquement à partir d'un commit, d'une preuve de test, d'un audit, d'une revue professionnelle ou d'une décision datée. Chaque ligne qui passe à « terminé » doit citer la preuve et le SHA correspondants.
