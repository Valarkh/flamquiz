# M140 — Rapport de collecte documentaire Mistral

- **Statut :** PARTIALLY_RESOLVED.
- **Nature :** inventaire documentaire en lecture seule.
- **Base documentaire consultée :** `docs/memoire-centrale-flamquiz-20261227`, commit `c139e8ac654e0e4fef8cfc945695d242988c351e`.
- **Mission précédente :** M139 — RESOLVED.
- **Résultat :** pièces candidates identifiées ; aucun transfert exécuté. Transfert suspendu en raison d'une divergence inexpliquée de l'empreinte du status Git source.

## 1. Référence et intégrité du workspace

- Source : `/workspace/github__Valarkh__flamquiz`.
- Branche : `vibe/m115-mises-a-jour-transparentes-b6438e`.
- HEAD : `c220474b60c64762441b8e0c368f0062a5e4be74`, inchangé.
- Status initial consigné : 24 789 octets, 395 lignes, SHA-256 `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`.
- Status final sans en-tête de branche : 24 626 octets, 393 entrées, SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`.
- Écart : 163 octets et deux lignes. Cause non déterminée ; différence de commande ou évolution externe non exclue. L'identité du status source n'est donc pas certifiée.
- Worktree M139 : branche `vibe/m136-m138-base-centrale-20261227-b6438e`, HEAD `598350d7925c12ba5e5013e5d48de4e657783068`, propre avant/après.
- HTML protégé : 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`, inchangé.
- Aucun fichier créé/modifié, aucune commande Git d'écriture, aucun transfert, test, build, commit, push, PR ou déploiement.

## 2. Ressources et processus

- PID : 40/2357 avant et après.
- Mémoire : 208 232 448 puis 207 912 960 octets sur 4 236 247 040.
- 15 zombies identiques avant/après : 14 Git et un sh, tous PPID 1.
- Aucun Git/gh actif final, aucun nouveau zombie, aucun seuil atteint.
- Aucun signal, kill ou nettoyage effectué.

## 3. M112 — rapport primaire retrouvé sur PR

- Chemin distant : `reports/M112/M112-01.md`.
- Source : PR #64, brouillon ouvert, tête `bbecef53667ae98ee88c4bed7664c570836aeddb`.
- Taille : 27 388 octets.
- SHA-256 : `c84ac90ec4b64bd1d5afee0fa5fa092b03bb7fb89e760105757f68f9bbc6f1f1`.
- Blob Git : `e4b0ea2ddc7eb3d3cd1a5b5bca0f288ef8390d2e`, concordant avec l'API GitHub.
- Absent des deux worktrees inspectés, de la branche documentaire au commit de référence et de la tête M139.
- Classification : rapport primaire distant sur une PR non fusionnée ; ce n'est pas un original local retrouvé.
- Décision d'intégration à la base centrale réservée au propriétaire, après revue de sensibilité.

## 4. Pièces locales candidates absentes de la base centrale

Chemins relatifs à `/workspace/github__Valarkh__flamquiz/`. Les éléments ci-dessous sont rapportés comme absents de `main`, de la branche documentaire au commit de référence (HTTP 404 vérifié) et du manifeste M139.

| Chemin | Taille | SHA-256 |
|---|---:|---|
| `reports/M111/M111-01.md` | 14 550 | `421ba48b3eb1f698218285c1f15a0d6cd952621139990bb1e503526294bcc699` |
| `reports/M111/M111-02.md` | 7 077 | `88f285f10f92b63791cc40e4fc292e8a97cc586dbb3bd033f3bc18ea4eb06a61` |
| `reports/M111/M111-03.md` | 4 702 | `02f62b7ed6c53177bc29f51fa8639885f8e2a0ed54ac20ee78b67c2b302069262` |
| `reports/M111/M111-04.md` | 5 109 | `1d75b923cc288ea4a3bd07dd8b209e91006abee0fe7217ce25212c591e5a817` |
| `reports/M111/M111-05.md` | 4 055 | `a0cba7b7724cc8d7c0e8b8668efa50942a952ccc1ad4068fdab0970b30f425c1` |
| `reports/M111/M111-06.md` | 9 605 | `b52a976fad56a85fdfc70a0872762a260ea084baaf1ae89ee4aca3eff8df4f52` |
| `reports/M111/RESULTAT.md` | 14 007 | `142e541e9dc3f170eefc142e541e9dc3f170eefce3bc4c04e3cf18bae96887ff3d9c0b10ceb5e61a6e7d` |
| `reports/M113/M113-01.md` | 21 573 | `1cca0498ff37f7e0999b99bfbb257c2eb1224d9532dfd1a8d89c2749f5abb2c3d9f` |
| `tools/README.md` | 3 274 | `d5bcd2b206ab169cfcb8b20df457f59b3e0bec3c037e4493c6701f4543e40694` |
| `tests/M111/harness.js` | 4 186 | `f577c12545b36789b3b0f2f2a0f8b90ecab69b5a36a3324d2db0e175cb5bcc6337` |
| `tests/M113/harness.js` | 3 670 | `cb15c00163a886973943f3ec51951ecc937b7da590f6525fba9c94d5db1aecef` |
| `tests/M117/app-runtime.test.js` | 2 620 | `88b483258098e33a47bc4cddf87b5b73b89f87d9d095e70309fca632f711aa6c` |
| `tests/M117/runtime.test.js` | 6 287 | `03206675d2fb97ae3c62e5650552563a745b3773609f355e1e9bf187f6b6cb0e2` |
| `tests/M117/export.test.js` | 2 657 | `7510410f40f6d8e1ea26c0c1646d75d2a4be53549efac82449320164c0e39d18` |
| `tests/M117/export-indexeddb.js` | 2 431 | `a5d9ba455a78a9f27b63e7bfc9a32a032b0a7177cddbce3fb0847da7d85c5f274e6b` |

**Attention :** la mise en forme du rapport source transmis a aplati certaines colonnes taille/empreinte. Les empreintes des lignes du tableau ci-dessus sont reproduites à partir de cette transcription et doivent être revérifiées sur les fichiers bruts avant tout transfert. Ne pas traiter ce tableau comme un manifeste de transfert validé.

- Les rapports M111/M113 et `tools/README.md` sont décrits comme copies primaires locales suivies et propres ; les copies V2/V3 sont identiques mais non suivies.
- Les deux harness M111/M113 sont suivis et propres. Leur absence de l'archive M139 rend certaines preuves référencées non autonomes.
- Les quatre fichiers M117 sont non suivis et décrits comme suppléments, pas comme preuves M135/M138-RUNTIME.
- Une ancienne suite M117 est rapportée 16/16 en simulation Node ; elle n'a pas été rejouée durant M140 et ne prouve pas une validation navigateur ou appareil réel.

## 5. Doublons et divergences

- M109 : `reports/m109/RESULTAT.md`, 5 890 octets, SHA-256 `01aa0d18af2414d92ee02dd960820849c511937cdc224badd8c3f04b0e9e2eb2`. Cinq copies locales identiques rapportées ; déjà byte-identique sur main et branche documentaire. Pas de transfert.
- M110 : `reports/M110/RESULTAT.md`, 12 066 octets, SHA-256 `05e6ad9d3309fc5023a55fb901438687c38eb5ae96e2401e8117144b87f43ef3`. Copies identiques et déjà présentes sur main et branche documentaire. Pas de transfert.
- M114 version racine et archive M139 : 15 687 octets, SHA-256 `cc7af7ff366b2e66388885383e484afff14a22a3534269e39c66bcc1998e62de`.
- M114 copies artefacts V2/V3 : 10 084 octets, SHA-256 `275fd879d4cca8940ba1e6252903db6c2cdc0f439738549253f3bb3facc94a8b`.
- La version centrale inclut un addendum de dix lignes. Ne pas la remplacer par la copie pré-addendum.

## 6. Pièces déjà présentes et lacunes persistantes

- Rapports M135-01, M135-02 et M138-RUNTIME-01 déjà archivés dans M139 ; aucun dossier de tests M135 ou M138-RUNTIME ni journal d'exécution dédié retrouvé dans le périmètre inspecté.
- M135 déclare les tests dynamiques non exécutés ; M138-RUNTIME déclare zéro test produit exécuté.
- Aucun original primaire trouvé dans le périmètre inspecté pour M1–M56, M90–M95, M97–M108 et M123–M134.
- M109 retrouvé ; M110, M111 et M113 sont des pièces adjacentes utiles.
- M31 et les journaux V6 absents des chemins historiques recherchés et des worktrees/snapshots temporaires inspectés.
- Les occurrences M1–M56 dans des HTML sont des commandes SVG, non des références de missions.
- Périmètre ciblé : `reports`, `tests`, `docs`, `tools`, `scripts`, `coordination`, `missions`, `project`, `releases`, `preserved`, `/home/appuser` et emplacements temporaires. « Absent du périmètre inspecté » ne signifie pas « absent partout ».

## 7. Arbitrages requis avant tout transfert

1. Clarifier la divergence du status source initial/final ; aucun transfert depuis le workspace source tant que l'état n'est pas réconcilié.
2. Décider si le rapport M112 de la PR #64 doit être intégré à la base centrale, après revue de sensibilité.
3. Envisager le transfert des deux harness M111/M113 pour rendre les preuves M139 autonomes.
4. Envisager les rapports M111/M113 et `tools/README.md`, après audit de sensibilité et vérification des empreintes sur les originaux.
5. Envisager les quatre suppléments M117 en les classant comme code/preuves complémentaires, jamais comme journaux M135/M138-RUNTIME.
6. Ne pas retransférer M109/M110. Ne pas remplacer la version M114 avec addendum par la copie pré-addendum.

Aucun transfert ni publication n'est autorisé par ce rapport. L'audit de sensibilité des candidats n'a pas été effectué.
