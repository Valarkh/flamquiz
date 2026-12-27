# MISSION M152 — Récupération, préservation et évaluation technique ciblée de V6

## Autorisation et statut
- **Demandeur :** propriétaire de Flam’Quiz.
- **Autorisation explicite :** mission M152 définie dans la demande du 27 décembre 2026.
- **Responsable :** Mistral Vibe.
- **Statut : terminée au niveau L0/L1 — préservation et évaluation ciblée livrées ; validations L2/L3/L4 non réalisées.**
- **Date :** 27 décembre 2026.

## Références de travail
- Dépôt : `Valarkh/flamquiz`.
- Branche applicative : `vibe/m152-v6-preservation-7eb751`.
- Commit applicatif : `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df`.
- Parent applicatif : `7c66278daa1d6be77b0b0ef79eaebc4660657147` (`main`).
- Arbre applicatif : `338499978d51c702510e48ac8e9b314b893fe78c`.
- Branche documentaire : `docs/memoire-centrale-flamquiz-20261227`, base `d71bc17a4c72052df085a9b8382a897acf982e6c`.
- Source V6 : commit `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`, blob `bce115c2565424d8ae1b8d5caed4fefa44535709`.

## Objectif et périmètre
- Récupérer l’archive V6 par GitHub API, vérifier son identité et préserver les octets originaux.
- Inventorier et contrôler les chemins avant extraction isolée sous `preserved/V6/`.
- Examiner schéma, authentification, synchronisation, persistance, résultats/progression et quatre suites historiques.
- Exécuter seulement des contrôles locaux légers avec données fictives.
- Proposer une décision d’architecture et un premier incrément, sans intégration applicative.

Sont exclus : modification de `main`, de M149/M151, de M136/M138 et de M144/M145 ; Git local fragile ; merge, PR, déploiement, migration, compte réel, OAuth réel, donnée familiale réelle et dépense.

## Résultat final
- **Archive originale :** 126 408 octets, SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`, blob Git recalculé conforme.
- **Inventaire :** 39 entrées, 30 fichiers et 9 répertoires ; manifeste interne 29/29 conforme ; aucun chemin traversant, lien, fichier spécial ou doublon.
- **Préservation :** archive originale et sources extraites sous `preserved/V6/`, avec manifeste externe, provenance, évaluation et harnais.
- **Livraison :** 52 fichiers, exactement 52 ajouts, aucun fichier préexistant modifié ou supprimé.
- **Relecture GitHub :** 52/52 fichiers identiques octet par octet ; archive distante de 126 408 octets avec le SHA-256 attendu.
- **Manifeste externe :** 15 585 octets, SHA-256 `1a45fb2c5639e41b80d2c843b1be0fe849cbdc857ff1c808993d6cf20b49e6c1`.
- **Contrôles exécutés :** 8/8 serveur simulé et 6/6 navigateur simulé, 19/19 contrôles de syntaxe, 29/29 empreintes internes et 41/41 fichiers locaux préservés.
- **Résultat scientifique :** 6 mécanismes confirmés, 7 défauts reproduits et 1 limite métier reproduite. Les tests de reproduction ne valident pas les contrats P0.
- **Suites historiques :** 4 fichiers et 8 déclarations `test()` lus, non exécutés ; imports, lockfile, `node_modules`, HTML de test et outillage Wrangler/Playwright absents.

## Décision technique
V6 est retenue comme **base de conception candidate sous corrections**, pas comme moteur validé en l’état. Les mécanismes de révisions, opérations, conflits, hash serveur et outbox sont utiles. Les échecs de snapshots 12→10, de multi-onglets, de restauration, de dédoublonnage et les risques de transaction distribuée bloquent toute intégration immédiate.

Premier incrément proposé : **M153 — noyau de fin de quiz hors ligne idempotent**, sans interface, après récupération d’un arbre source complet ou développement explicite contre contrats neutres. Ce périmètre reste soumis à validation du propriétaire.

## Anomalies et limites
- `V6-M152-001` : arbre source incomplet, suites historiques non rejouables depuis l’archive.
- `V6-M152-002` : dédoublonnage par JSON complet et résultats arbitraires acceptés.
- `V6-M152-003` : régression de snapshots, ancienne outbox avant pull, conflit local supprimé et perte multi-onglets.
- `V6-M152-004` : identifiant d’opération client, collision brute et claim de révision hors transaction.
- `INFRA-010` reste ouverte : 7 zombies au départ, 9 après les livraisons API, sans causalité racine démontrée ni intervention destructive.
- `V6-M152-005` : le HTML local diffère de la référence documentaire M136/M138 ; le propriétaire doit identifier la référence UI exacte.
- Google OAuth reste non opérationnel et les adaptateurs simulés M149/M151 ne sont pas des implémentations de production.

## État du working tree et actions non effectuées
- Aucune commande Git locale exécutée pendant M152.
- État Git complet non certifié pour éviter tout lazy fetch ; 41 fichiers utiles vérifiés inchangés par SHA-256.
- Clone M145, six packs, worktree M144 et PID 1 non utilisés ; aucun kill ou nettoyage.
- Aucun build lourd, déploiement, merge, PR, push local, migration ou accès à une base réelle.

## Transmission
- [x] Préservation et preuves sauvegardées sur GitHub et relues.
- [x] Rapport final M152 créé.
- [x] Index, états et roadmap actualisés.
- [x] Registre des anomalies réconcilé.
- [x] Reprise possible depuis GitHub sans l’environnement local.
- Le SHA du commit documentaire est transmis dans le rapport de conversation plutôt que s’auto-référencer dans cette fiche.

[Rapport final M152](../reports/M152-RECUPERATION-V6-20261227.md) · [Commit applicatif](https://github.com/Valarkh/flamquiz/commit/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df) · [Préservation V6](https://github.com/Valarkh/flamquiz/tree/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6).
