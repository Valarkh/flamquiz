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

| Groupe | Fichiers candidats |
|---|---|
| Rapports M111 (7) | `reports/M111/M111-01.md`, `M111-02.md`, `M111-03.md`, `M111-04.md`, `M111-05.md`, `M111-06.md`, `RESULTAT.md` |
| Rapport M113 (1) | `reports/M113/M113-01.md` |
| Documentation outils (1) | `tools/README.md` |
| Harness (2) | `tests/M111/harness.js`, `tests/M113/harness.js` |
| Suppléments M117 (4) | `tests/M117/app-runtime.test.js`, `runtime.test.js`, `export.test.js`, `export-indexeddb.js` |

Les tailles et empreintes SHA-256 individuelles ont été communiquées dans le rapport M140 transmis en conversation, mais la mise en forme aplatie a désaligné les colonnes. Elles ne sont volontairement pas recopiées ici comme valeurs vérifiées. Il faudra recalculer les empreintes directement sur les originaux avant toute copie ou publication.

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
