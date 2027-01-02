# Tableau de bord technique Flam’Quiz

> Mis à jour le 2 janvier 2027 — périmètre actif : plan technique uniquement. Le chantier pédagogique est conservé dans sa roadmap et mis en pause dans l'exécution immédiate.

## État général

<badge>Candidate identifiée — CI intégrée à confirmer</badge>

| Domaine | État | Prochaine action |
|---|---|---|
| Base de travail | Branche P9 @ `1a2d8a8…`, 52 commits devant l'intégration, 0 en retard | Éprouver le SHA exact |
| PR #88–#91 | Chaîne empilée M197 → M200 → M201 → M198 ; workflows ciblés récents réussis sur M198 | Rejouer sur candidate P9 puis planifier intégration |
| PR #87 M199 | Branche autonome ancienne, fonctionnalités reprises et évoluées dans la chaîne #88–#91 | Ne pas fusionner séparément ; conserver comme trace historique jusqu'à décision |
| P9-R3/R5 | Validation locale confirmée, archivage final complet | Faire passer la CI intégrée sur la candidate |
| Préproduction | Non configurée | Choisir hébergement et région UE |
| Services réels | OAuth Google et fournisseur IA non validés | Configurer après candidate verte |
| Appareils physiques | Pas de protocole complet réalisé | Essai sur deux appareils |
| Bêta | Non démarrée | Après préproduction et acceptation |

## P0 — Candidate et intégration

- [x] Archivage final P9-R3/R5 : `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52`.
- [x] Comparaison Git : candidate P9 descend de l'intégration (52 commits ahead, 0 behind).
- [x] Vérifier la relation M198 → P9 (7 commits ahead, 0 behind).
- [x] Identifier #87 comme branche indépendante ; #88–#91 forment la chaîne empilée.
- [ ] Revue finale du diff de code entre candidate P9 et têtes #87–#91.
- [ ] Exécuter les workflows applicables sur le SHA candidat exact.
- [ ] Corriger seulement les échecs reproductibles sur cette candidate.
- [ ] Produire la matrice unique fonctionnalité/commit/SHA/workflow/résultat.
- [ ] Soumettre un plan d'intégration ordonné ; aucune fusion sans demande explicite.

## P1 — Préproduction

- [ ] Choisir hébergement et région (préférence UE ; Cloudflare non présumé).
- [ ] Configurer Supabase hébergé, migrations, RLS, secrets et stockage.
- [ ] Tester OAuth Google réel et récupération de compte.
- [ ] Tester le fournisseur IA réel, quotas, erreurs, coûts et retries.
- [ ] Démontrer sauvegarde, restauration, export et suppression.

## P2 — Essais réels

- [ ] Parcours parent/enfant complet sur deux appareils.
- [ ] Synchronisation multi-appareils et hors ligne.
- [ ] Photo et génération IA sur appareils réels.
- [ ] Suppression de profil, révocation, absence de résurrection.
- [ ] Revue UI/UX/accessibilité sur écrans réels.

## P3 — Bêta

- [ ] Définir protocole et familles testeurs.
- [ ] Préparer information vie privée, support et procédure incident.
- [ ] Ouvrir une bêta privée après acceptation technique.
- [ ] Produire le bilan et décider de la suite.

## Résultats CI à interpréter correctement

- Sur le SHA M198 `bc4fdbf…`, workflows M197, M199, M200 et M201 : SUCCESS.
- Sur ce même SHA M198, workflow M171 : FAILURE dans les tests P9-R3/R5 utilisant encore des attentes de schéma antérieures à la correction P9.
- Sur la branche P9 finale, preuves locales spécifiques R3/R5 et runtime passées ; aucune exécution GitHub Actions n'a été déclenchée sur le SHA final `1a2d8a8…`.
- Le run autonome M199 #87 conserve des échecs historiques documentés (historical L2 94/97 et P9-R4 ancien sélecteur) ; il ne représente pas le dernier état de la chaîne #88–#91.

## Réserves externes connues

- Pas d'hébergement de production/préproduction validé.
- Pas d'OAuth Google réel validé sur appareil.
- Pas de fournisseur IA externe réel validé.
- Pas d'essai complet sur appareils physiques.
- Pas de sauvegarde/restauration hébergée démontrée.
- Pas de bêta familiale ni de production.

## Protections

`main`, `preserved/`, PR #87–#91 et branches historiques restent protégés. Pas de merge, déploiement, suppression ou publication sans demande explicite. Le chantier pédagogique reste documenté mais n'est pas le chantier actif de cette phase.
