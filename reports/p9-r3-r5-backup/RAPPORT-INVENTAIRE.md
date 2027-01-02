# Inventaire et sauvegarde des travaux P9-R3 / P9-R5

## 1. Périmètre et méthode

Cette branche conserve les preuves P9-R3/P9-R5 qui étaient disponibles dans GitHub Actions et dans l'environnement Vibe, mais absentes des arbres Git versionnés. Elle ne corrige ni ne réimplémente les chantiers.

Contrôles effectués :

- `git fetch origin`, puis comparaison de toutes les branches locales avec les références distantes ;
- inspection des 15 worktrees initiaux et de leurs changements non commités ;
- inventaire des fichiers de `/tmp` et `/workspace` par nom et par contenu ;
- comparaison des artefacts locaux avec `origin/vibe/m198-generation-contract-47ef92` ;
- comparaison byte-for-byte des fichiers copiés avec leurs sources téléchargées.

Base de la sauvegarde : `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` (`vibe/m198-generation-contract-47ef92`).

Branche de sauvegarde : `vibe/p9-r3-r5-backup-47ef92`. Son SHA final est porté par l'historique Git de la branche ; il n'est pas auto-référencé dans ce fichier.

## 2. Tableau d'inventaire

| Chantier | Travaux existants | Déjà sur GitHub | Travaux sauvegardés |
|---|---|---|---|
| P9-R3 — vérification des données résiduelles | Branches de préparation et d'implémentation, workflow, tests L1/L3/E2E, fixture `tests/p9-r3/schema.mjs`, rapport et preuves M171 candidates/finales. | Branches `prep/p9-r3-guest-erasure-20261229` (`4f0c481db1257e42be097105fc7949fa74dd6652`) et `vibe/p9-r3-guest-erasure-634a74` (`ca72997837d2aa0f9970380393d42860b0401b4b`). Les fichiers sont aussi présents sur M198 ; les preuves candidates y sont versionnées. Les artefacts finaux restent disponibles dans Actions. | Copie versionnée des preuves finales des runs `53284968639` et `53284973745` sous `preuves/<runId>/m171-adaptive-quiz-proof/`. |
| P9-R5 — effacement des comptes invités | Branches de préparation et d'implémentation, primitive backend/runtime, tests unitaires/L3/E2E, fixture de redaction, workflow, rapport et preuves M171 candidates/finales. | Branches `prep/p9-r5-guest-erasure-implementation-20261229` (`fbd57c6e51d2af4a5e3c60b8c770ddebb0e45125`) et `vibe/p9-r5-guest-erasure-634a74` (`08df85c36545fa3aeea0a17e5a79b44fe066d678`). Cette dernière est ancêtre de M198 ; les preuves candidates y sont versionnées. Les artefacts finaux restent disponibles dans Actions. | Copie versionnée des preuves finales des runs `53284968639` et `53284973745` sous `preuves/<runId>/m171-adaptive-quiz-proof/`. |

Aucun de ces chantiers n'est fusionné dans `main`. Aucune fusion n'a été effectuée dans cette mission.

## 3. Travaux commités et changements locaux

- Nombre de commits atteignables depuis les branches locales mais absents d'`origin` : **0**.
- Commits P9-R3/P9-R5 locaux absents d'`origin` : **0**.
- Changements non commités P9-R3/P9-R5 dans les worktrees initiaux : **aucun**.
- Les modifications M185, les `package-lock.json` non suivis et les verrous Supabase sans rapport avec cette mission sont préservés et ne sont pas copiés.
- Les branches P9-R3 et P9-R5 existantes n'ont été ni réinitialisées, ni modifiées, ni supprimées.

## 4. Fichiers fonctionnels déjà versionnés

Les principaux fichiers déjà présents sur GitHub sont :

- `.github/workflows/p9-r3-guest-erasure.yml` sur la branche P9-R3 ;
- `.github/workflows/p9-r5-guest-erasure.yml` ;
- `backend/src/guest-erasure.js` et `backend/test/guest-erasure.test.js` ;
- `runtime/src/guest-erasure.js` et `runtime/test/guest-erasure.test.js` ;
- `runtime-app/test/integrated/p9-r3.e2e.test.js` et `runtime-app/test/integrated/p9-r5.e2e.test.js` ;
- `tests/l1/p9_r3_inventory.test.js` ;
- `tests/l3/p9_r3.test.js` et `tests/l3/p9_r5.test.js` ;
- `tests/p9-r3/schema.mjs` et `tests/p9-r3/redact.mjs` ;
- `compliance/P9-R3-PREPARATION-EFFACEMENT-INVITE.md` ;
- `reports/P9-R3-RAPPORT-EFFACEMENT-INVITE-20261229.md` ;
- `reports/P9-R5-RAPPORT-20261229.md`.

La branche P9-R3 historique n'est pas ancêtre de M198, mais ses fichiers ont été réintégrés dans l'historique M198 par des commits distincts. La branche P9-R5 historique est ancêtre de M198.

## 5. Preuves finales ajoutées

| Run | Événement | SHA testé | Tentative | Conclusion | Artefact Actions | Copie |
|---|---|---|---:|---|---|---|
| [53284968639](https://github.com/Valarkh/flamquiz/actions/runs/53284968639) | `push` | `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` | 1 | `failure` | `18460632793`, non expiré lors de l'inventaire | 7 fichiers |
| [53284973745](https://github.com/Valarkh/flamquiz/actions/runs/53284973745) | `pull_request` | `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` | 1 | `failure` | `18459649491`, non expiré lors de l'inventaire | 7 fichiers |

Pour chaque run, les cinq fichiers TAP et les deux fichiers JSON P9-R3/P9-R5 sont copiés à l'identique. Le fichier P9-R4 présent dans l'artefact source est exclu car hors périmètre. Les identités exactes des runs et artefacts sont dans `preuves/run-metadata.json`.

Résultats lus dans les copies, identiques pour les deux événements :

| Suite | Résultat |
|---|---:|
| Backend L1 | 221/221 |
| Runtime L1 | 201/201 |
| Application L1 | 137/137 |
| Chromium L2 | 113/113 |
| L3 | 73 tests, 67 réussites, 5 échecs, 0 cancelled, 1 skipped, 0 todo |

Les échecs P9-R3/P9-R5 et le skip conditionnel historique M170-B1 sont conservés sans réécriture. Cette sauvegarde ne les transforme pas en réussites et ne constitue pas une nouvelle validation fonctionnelle.

## 6. Éléments restant temporairement uniquement dans Vibe

- Les répertoires bruts `/tmp/m198-final-bc4fdbf/` et `/tmp/m198-candidate-3254107/` contiennent d'autres artefacts M198 hors périmètre ou déjà versionnés.
- Les journaux `/tmp/m198-m171-*.log`, les journaux unitaires locaux et les sorties d'outils sous `/tmp/agent-files/` ne sont pas copiés : ce sont des journaux techniques redondants, pas une implémentation P9-R3/P9-R5 distincte.
- Les artefacts Actions sources restent soumis à la rétention GitHub ; les copies versionnées dans cette branche assurent leur conservation dans l'historique Git.

Aucun travail fonctionnel utile identifié n'est impossible à sauvegarder.

## 7. Intégrité et limites

- Comparaison des copies avec les sources : **7/7 fichiers identiques pour chacun des deux runs**.
- Les empreintes SHA-256 sont dans `SHA256SUMS` ; le résultat du scan de secrets est dans `preuves/verification-securite.txt`.
- Aucun code applicatif, test, fixture, migration ou schéma n'a été modifié.
- Aucun workflow n'a été déclenché manuellement.
- Aucune PR existante n'a été modifiée ; aucune PR n'a été ouverte pour cette sauvegarde.
- Aucun merge, déploiement ou suppression de branche/fichier n'a été effectué.
