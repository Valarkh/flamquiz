# M140 — Collecte documentaire ciblée dans l'environnement Mistral

- **Statut :** proposée — autorisation d'inspection en attente de transmission à Mistral.
- **Responsable :** Mistral Vibe ; coordination et vérification : ChatGPT.
- **Date :** 27 décembre 2026.
- **Branche documentaire de référence :** `docs/memoire-centrale-flamquiz-20261227`.
- **Commit de référence :** `435b763f044c48c2488447c860332a7fa9858f07`.
- **Mission précédente :** M139 — RESOLVED ; rapport final reçu.

## 1. Objectif

Compléter progressivement la base centrale GitHub en recherchant, dans les seuls environnements et fichiers réellement accessibles à Mistral, les originaux et preuves encore manquants après M139.

La mission est documentaire et archivistique. Elle ne porte pas sur le code applicatif, les tests de l'application, l'hébergement ou le déploiement.

## 2. Cibles prioritaires

Rechercher sans présumer de leur présence :

1. `reports/M112/M112-01.md` et toute copie/export identifiable.
2. Les preuves de tests M135 et M138-RUNTIME, notamment dans les répertoires non suivis.
3. Les sources primaires M1–M56, en particulier M1–M30, M31, M32, M33–M37 et M38–M56.
4. Les rapports, prompts, journaux et exports M90–M95 et M97–M109.
5. Les rapports, journaux et exports M123–M134.
6. Les journaux V6 cités dans l'inventaire : `v6-test-output-20261225T124436Z.txt` et `v6-resources-20261225T124436Z.jsonl`.
7. Tout document original explicitement cité par une pièce déjà archivée et absent de l'inventaire.

L'inventaire `project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md` constitue la liste de départ, pas une liste exhaustive.

## 3. Périmètre autorisé

**Inspection en lecture seule uniquement** :
- workspace Mistral déjà connu : `/workspace/github__Valarkh__flamquiz` ;
- worktree M139 déjà créé : `/workspace/github__Valarkh__flamquiz-m139-base-centrale`, en lecture seule ;
- répertoires d'archives, rapports, tests, exports et artefacts accessibles sans extraction ni modification ;
- indexation/recherche ciblée de noms, références, identifiants de mission et empreintes.

Ne pas explorer des comptes, conversations ou workspaces auxquels Mistral n'a pas effectivement accès. Ne pas prétendre avoir consulté l'environnement ChatGPT ou d'autres agents.

## 4. Interdictions

- Aucune écriture, copie, déplacement, renommage, suppression, extraction ou compression.
- Aucun checkout, fetch, pull, reset, clean, stash, rebase, merge, commit ou push.
- Aucun test applicatif, build ou commande lourde non nécessaire à l'inventaire.
- Aucun changement des branches, du workspace source ou du worktree M139.
- Aucun kill, signal ou nettoyage de processus/zombies.
- Ne pas parcourir aveuglément les 389 chemins non suivis : recherche ciblée et contrôlée, en limitant les lectures et commandes coûteuses.
- Ne jamais reconstruire un original manquant. Les synthèses/reconstitutions secondaires doivent être étiquetées comme telles.
- Ne pas transférer de données personnelles, secrets, credentials ou données sensibles ; signaler tout candidat douteux sans le copier.

## 5. Méthode et preuves

Pour chaque pièce candidate, relever :
- statut : original retrouvé / copie / export / secondaire / référence seulement / absent du périmètre inspecté ;
- chemin exact et environnement d'origine ;
- identifiant de mission et contexte ;
- taille en octets, date disponible et SHA-256 brut si le fichier est lisible ;
- éventuelle empreinte déjà citée et concordance/divergence ;
- correspondance avec une pièce déjà archivée ;
- limites d'authenticité ou de provenance.

Pour les recherches infructueuses, indiquer les chemins, noms, motifs et répertoires réellement inspectés. Ne jamais conclure à une absence globale à partir d'une recherche partielle.

## 6. État du workspace et ressources

Avant et après l'inspection, relever branche, HEAD et état Git sans les modifier. Ne pas afficher ni recopier les contenus de fichiers adjacents non concernés. Surveiller zombies et `pids.current/pids.max` avant/après les commandes plus coûteuses ; arrêter les recherches coûteuses si le seuil critique de 95 % est atteint. Aucun traitement correctif des processus n'est autorisé.

## 7. Livrable attendu

Fournir un rapport final structuré avec :
- résumé et statut ;
- périmètre exact inspecté ;
- tableau des pièces retrouvées et empreintes complètes ;
- doublons, conflits et correspondances avec M139 ;
- recherches infructueuses et limites ;
- état Git avant/après et preuve d'absence de modification ;
- ressources/zombies avant/après ;
- liste des pièces recommandées pour une future mission de transfert, sans les transférer.

Ne créer aucun fichier dans le dépôt. Rapporter directement dans la conversation et s'arrêter.

## 8. Critères d'acceptation

- Aucune modification du workspace source ni du worktree M139.
- Aucun changement Git, transfert ou publication.
- Chaque constat est assorti d'un chemin/périmètre et d'un niveau de preuve.
- Les lacunes restent explicites.
- Rapport final permettant de décider précisément de la prochaine collecte.

**M140 ne sera déclarée en cours qu'après confirmation de démarrage par Mistral.**
