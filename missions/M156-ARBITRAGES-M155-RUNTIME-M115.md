# MISSION M156 — Arbitrages M155, réconciliation M153 et recherche du runtime M115

## Autorisation et statut
- **Demandeur :** propriétaire de Flam’Quiz.
- **Autorisation explicite :** mission M156 définie dans la demande du 28 décembre 2026, incluant les modifications documentaires sur une branche dédiée et leur relecture distante.
- **Responsable :** Mistral Vibe.
- **Statut : terminée — arbitrages enregistrés, mémoire M153 réconciliée, recherche M115 et préparation L2 documentées ; aucun développement L2.**
- **Date :** 28 décembre 2026.

## Références de travail
- Dépôt : `Valarkh/flamquiz`.
- Branche documentaire de départ : `docs/memoire-centrale-flamquiz-20261227`.
- Parent documentaire vérifié : `80985af3cd5638bb1fe74cd5c202758e77887e1b`.
- Branche de livraison : `vibe/m156-arbitrages-m155-653001`.
- Commit documentaire final : HEAD de la branche de livraison ; identifiant complet transmis dans le rapport final de conversation pour éviter toute auto-référence.
- Base applicative M153 conservée : `80f2ca744c4239aa9dabd8185555ff74ac42b09d`.
- Sources M154/M155 : rapports de conversation en lecture seule, utilisés comme sources secondaires et non présentés comme des rapports primaires nouvellement archivés.

## Objectif et périmètre
1. Enregistrer fidèlement DEC-033 à DEC-036, sans modifier DEC-031/DEC-032.
2. Réconcilier la mémoire centrale avec la livraison réelle du M153 initial et créer sa fiche et son rapport exacts.
3. Rechercher les sources originales M115 sans reconstruction improvisée ni manipulation destructive.
4. Confirmer les prérequis M153 L2 et signaler les obstacles, sans commencer le développement.

### Fichiers modifiés
- `project/DECISIONS.md`
- `project/ROADMAP.md`
- `project/ETAT-PROJET.md`
- `project/ARCHITECTURE.md`
- `project/CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md`
- `missions/INDEX.md`
- `missions/ETAT-ACTUEL.md`

### Fichiers créés
- `missions/M153-RESTAURATION-INITIALE.md`
- `reports/M153-RESTAURATION-LIVRAISON-20261228.md`
- `missions/M156-ARBITRAGES-M155-RUNTIME-M115.md`
- `reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md`

`project/PROTOCOLE-DEMARRAGE.md` est inchangé : il impose déjà la lecture des décisions, de l’index, de l’état actuel et de la fiche/rapport de la dernière mission. Les documents historiques M152, familiaux et PIN n’ont pas été réécrits lorsqu’ils restaient exacts dans leur périmètre.

## Exclusions et conditions d’arrêt
- Aucun changement sur `main`, aucun HTML ou prototype modifié, aucun des 26 fichiers M153 originaux réécrit.
- Aucun commit/push de code L2, aucune branche L2, aucun harness ou adaptateur commencé dans M156.
- Aucun merge, déploiement, publication sur `main`, migration, changement de configuration ou modification du runtime.
- Aucune PR créée, modifiée, fusionnée ou fermée.
- Aucun fetch/checkout local, reset, nettoyage, kill, signal, montage d’image, manipulation d’ancien worktree ou extraction non vérifiée.
- Toute écriture refusée impose l’arrêt sans contournement ; toute évolution concurrente du parent impose intégration sans écrasement ou arrêt.

## Critères d’acceptation
- [x] DEC-033 à DEC-036 enregistrées avec leurs limites et les questions métier encore ouvertes.
- [x] Faits M153 exacts : branche, commit, parent, 26 ajouts, 26/26 empreintes, tests historiques et niveau L0/L1.
- [x] Distinction explicite entre M153 initial `80f2ca744c4239aa9dabd8185555ff74ac42b09d` et reconstruction `56bc7b4494f3811a2ad432c19fdfd06623390b4d`.
- [x] Recherche M115 traçable par emplacements, références, archives et limites ; aucune conclusion de disparition définitive.
- [x] Navigateur/runner inventoriés par un smoke test léger, sans le qualifier de test L2.
- [x] Prérequis L2 confirmés et manquants, matrice de scénarios et critères de sortie documentés.
- [x] Livraison atomique sur branche dédiée, relecture distante du parent, de l’arbre, du diff et de chaque blob.
- [x] `main`, branches applicatives historiques et working tree local préservés.

## Résultat final
- **Livraison :** un commit documentaire atomique contenant sept modifications et quatre créations, soit onze chemins, sur `vibe/m156-arbitrages-m155-653001`.
- **Décisions :** DEC-033 baseline candidate M136/M138 et `main` legacy ; DEC-034 récupération M115 prioritaire ; DEC-035 contrat commun de révision ; DEC-036 autorisation L2. DEC-031/DEC-032 inchangées.
- **M115 :** sources originales non retrouvées dans les emplacements inspectés ; disparition définitive non démontrée et runtime inchangé.
- **L2 :** Chromium 161 et Playwright 1.66.1 disponibles après smoke test ; aucune transaction IndexedDB applicative testée. Runner reproductible, origine loopback isolée et politique multi-moteurs restent à traiter avant ou au démarrage L2.
- **Vérifications :** contrôles documentaires locaux du diff, des chemins, des liens et des empreintes ; relecture GitHub du commit et de chaque fichier livré. Aucun test applicatif ou build exécuté.
- **Working tree local :** inchangé sur `vibe/m153-restore-653001` à `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, avec seulement les dossiers non suivis préexistants `m153-handoff/` et `prototype-local/node_modules/`.
- **Anomalie :** INFRA-010 reste ouverte. Les zombies sont passés de 195 au contrôle initial à 200 au diagnostic non destructif, tous PPID 1 dont 100 `workerd` ; cause racine non établie. Aucun nettoyage ou renouvellement effectué.

## Décisions attendues après M156
- Valider le présent rapport et autoriser le démarrage effectif de la mission L2 distincte.
- Arbitrer/documenter la reproductibilité du runner malgré `node_modules` non suivi, l’origine loopback et le profil navigateur neuf.
- Confirmer si le premier L2 peut être Chromium-only ou si Firefox/WebKit sont exigés avant sa clôture.
- Trancher séparément les questions métier ouvertes : plusieurs adultes autorisés, partage des quiz, seuils de récompenses et arbitrage UX des conflits.

## Transmission
- [x] Changements documentaires sauvegardés dans GitHub et relus.
- [x] Rapport final M156 créé et référencé.
- [x] Index des missions actualisé.
- [x] État du projet, état actuel et roadmap actualisés.
- [x] Registre consulté : INFRA-010 reste ouverte, aucune anomalie M149 créée sur la base d’une fausse alerte de hash écartée.
- [x] Reprise possible depuis GitHub sans les copies temporaires `/tmp/m156-docs/`.

[Rapport final M156](../reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md) · [Décisions](../project/DECISIONS.md) · [Rapport M153](../reports/M153-RESTAURATION-LIVRAISON-20261228.md).
