# Rapport M153 — restauration et livraison du prototype initial

Date de livraison : 27 décembre 2026  
Date de réconciliation documentaire : 28 décembre 2026  
Statut : **terminée au niveau L0/L1 — livraison distante vérifiée, sans validation navigateur réel, backend réel ou multi-appareils**

## 1. Identification de la livraison

| Élément | Valeur vérifiée |
|---|---|
| Dépôt | `Valarkh/flamquiz` |
| Branche | `vibe/m153-restore-653001` |
| Commit | `80f2ca744c4239aa9dabd8185555ff74ac42b09d` |
| Parent unique | `7c66278daa1d6be77b0b0ef79eaebc4660657147` |
| Arbre du commit | `04db9dc564915b2d27220a833559f4048168d0de` |
| Arbre de base du manifeste | `c1db575f313ead0a1a98604ce6a60ca58fc49135`, identique à l’arbre du parent |
| Répertoire | `prototype-local/m153-quiz-completion/` |
| Diff | **26 ajouts, 0 modification, 0 suppression** |
| Statistiques du commit | 3 741 insertions, 0 suppression de lignes |
| Taille cumulée | 152 228 octets |
| Niveau de preuve | L0/L1 uniquement |

La présente réconciliation M156 n’a créé aucun commit applicatif et n’a modifié aucun des 26 fichiers. Le commit ci-dessus est la livraison M153 réelle.

## 2. Contrôles et preuves

- Le manifeste contient 25 entrées et s’auto-exclut pour éviter le hachage récursif ; avec `MANIFEST.json`, le périmètre livrable compte exactement 26 fichiers.
- SHA-256 de `MANIFEST.json` : `03b255a7441406db8245dded1a3321fad891b2b7332dc843498906aff79a1b82`.
- Lors de la livraison M153, la relecture GitHub a confirmé **26/26 fichiers, tailles et empreintes SHA-256 conformes**.
- Dans M156, une revérification locale en lecture seule a recalculé les 26 tailles et SHA-256 : **26/26 conformes au manifeste**. Ce contrôle local est distinct de la relecture distante historique.
- L’API GitHub relue en M156 confirme le commit, son parent unique, son arbre et le diff 26/0/0.
- Tests historiques consignés dans les fichiers livrés : **53/53**, dont 49 comportementaux L1 et 4 statiques L0 ; syntaxe **6/6**. Le TAP commité indique `tests 53`, `pass 53`, `fail 0`.
- Les tests n’ont pas été rejoués dans M156. Ils ne démontrent ni IndexedDB natif dans un navigateur réel, ni CAS/atomicité d’un backend réel, ni concurrence distribuée ou multi-appareils physique.

## 3. Empreintes du périmètre livrable

Les chemins ci-dessous sont relatifs à `prototype-local/m153-quiz-completion/`.

| Fichier | Octets | SHA-256 |
|---|---:|---|
| `CONTRACT.md` | 13324 | `020f844937edd96ccdcb07ee0ae3d77c0207a5e991916803f124ab517a29c060` |
| `MANIFEST.json` | 6294 | `03b255a7441406db8245dded1a3321fad891b2b7332dc843498906aff79a1b82` |
| `README.md` | 3150 | `44c963bbb9fe744e798fde4f0637816ade4076ff3f1689bd1d39c20e8601519c` |
| `REPORT.md` | 5708 | `78682a5f8673057e361d9c8544a8168ac15590d599032d1abb3bb9df73df1c49` |
| `TEST-REPORT.md` | 4517 | `639d56e747f1f700b77e47912bc9b852141923fbd08dfa3cfd60eb15662130b5` |
| `package.json` | 529 | `77436dfbd6a544b106afddcdcb956824e2c05f9e3483256a00a1feba68e5fc30` |
| `results/additional-test.tap` | 1100 | `5bff6fa4cf817d1968eacfc32766c7be3bdabd64e3f17424769947dfb18fa079` |
| `results/concurrency-test.tap` | 1524 | `a6f36b4c76744006166c6491ad80028b68c7e66de1efdb77e7555426888ffb31` |
| `results/full-test.tap` | 11836 | `26f734c240cc8de1ca01e7d814a0144f77b9b1f717d82212516c62153532a54b` |
| `results/offline-test.tap` | 3765 | `3b1e07903fe79bad956d8682fa08a6d8cb3ad1b3ed7ad35054ea01dffe49b6a0` |
| `results/server-test.tap` | 4642 | `904de08bc7f8700124b9a66f93c0cad90ed91501a8302600933e8075dfb0c534` |
| `results/static-invariants-test.tap` | 918 | `4a666ac26223ffb939190fec03ab20506a2af9128468a1d187131e0ed9553b1f` |
| `results/syntax-check.tap` | 253 | `c8aad9fb6990ab2d165c5297037346c8d3924ac87f298f1f9bc3ccdacac39531` |
| `src/canonical.js` | 1735 | `8faaa660e802fc17a3897eb66748ce303c900bbe55506c97ffde848e138aefdb` |
| `src/contracts.d.ts` | 4211 | `8f488f95009fb3caf3669c5a2017ad8f0b04b441269df5bfad59d64e61348bcb` |
| `src/errors.js` | 701 | `4974a6cd2070ba41ecaed68da091c84ab5d5842940bcf9a259654076bdfce0d8` |
| `src/model.js` | 14535 | `c83d61faeaa442b65be672844d60d8d126622f7a3b84af86e925fdd5b749c5a2` |
| `src/offline-core.js` | 12046 | `8966721621cdc9edc0e53339ae555b4b5a15ed136f6216b7f9ec1232f9adfa98` |
| `src/server-service.js` | 9091 | `b99a2fe86261d5787db4e049fa7b4b1b1fcb0bf140e237136dde5bd6fe6607c8` |
| `src/simulated-adapters.js` | 5580 | `bd8cb2502f79c0187e557f750a6e64b149e0cedc30eea152fa404e61b556ccff` |
| `test/additional.test.js` | 5921 | `e88a9d8a72866da94d981637e0caf1f0b02ba0ceda4a35e4fe4b85aa35ef5a89` |
| `test/concurrency.test.js` | 7418 | `07b0af620a4b3db17b9334a49777c9f2680a216b5413063620afadabb5922bef` |
| `test/helpers.js` | 4934 | `c5523842edfec6961e01e91720afc60ae3864a98b2006fced8382b3f8fb4e0f1` |
| `test/offline.test.js` | 14323 | `361384ec394bfb6f42f8f50940fffbafebde55b97607dcd0bb7ce99f235d672e` |
| `test/server.test.js` | 11988 | `ec69ae6a5a60e2924147b60c1a0770be36cfa3bfca9f3f5ba79402bc2e7f6e59` |
| `test/static-invariants.test.js` | 2185 | `a034e98e5d3bbb47b6de77e58edd95a0eef2fb936fe3df5ce048fb432655fa7d` |

## 4. Écarts documentaires réconciliés

1. **Branche dans le manifeste original :** `MANIFEST.json` porte `delivery_branch: vibe/m153-quiz-completion-7eb751`, alors que la livraison vérifiée est sur `vibe/m153-restore-653001`. Le champ original est conservé pour ne pas altérer les 26 fichiers ; la présente notice fait foi pour la livraison réelle.
2. **Références documentaires originales :** le manifeste cite `documentation_ref: b71f4569616c39bb9d32efe10b1ebc5defcc5fb8` ; `REPORT.md` cite aussi `179357e18b10a9c6e4862a8691002a06c5046903`.
3. **Rapport central annoncé mais absent :** `REPORT.md` affirme que commit/parent/relecture sont consignés dans un rapport M153 de la branche documentaire. Ce rapport n’existait pas dans l’arbre `80985af3cd5638bb1fe74cd5c202758e77887e1b`. Les 66 Markdown de cet arbre ne contenaient aucune occurrence de `80f2ca…` ou `m153-restore`. La présente fiche et ce rapport comblent l’écart sans réécrire le `REPORT.md` original.
4. **Documents locaux non probants :** `m153-handoff/RESTORE.md` est pré-livraison et `m153-handoff/DELIVERY.json` liste des fichiers. Ni l’un ni l’autre ne prouve le commit distant ; ils restent hors du périmètre livré et préservés localement.
5. **Baseline HTML :** le test statique original attend le SHA-256 du HTML de `main` (`1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`). DEC-033 fait maintenant de M136/M138 la baseline candidate de développement, avec packaging cohérent encore à reconstituer. Cela ne modifie ni ne revalide rétroactivement le test original.
6. **Historique M152 :** les fiches/rapports M152 décrivent M153 comme proposée à cette date. Ils sont préservés comme instantanés historiques ; seuls les états courants et la roadmap sont réconciliés.

## 5. Distinction avec la reconstruction V0–V6

La branche `vibe/m153-quiz-completion-7eb751` pointe sur `56bc7b4494f3811a2ad432c19fdfd06623390b4d`, un commit de 105 fichiers ajouté pour une reconstruction V0–V6. Ce travail :

- a le même parent `7c66278daa1d6be77b0b0ef79eaebc4660657147`, ce qui ne suffit pas à établir son appartenance à M153 ;
- ne contient pas les 26 fichiers attendus sous `prototype-local/m153-quiz-completion/` ;
- ajoute notamment `prototype-local/v1/` à `v6/`, `src/`, `tests/`, `fixtures/`, `migrations/` et des configurations Wrangler ;
- est préservé pour une revue séparée et ne doit être ni supprimé, ni réinitialisé, ni rebasé, ni force-pushé, ni fusionné avec la présente livraison.

**Le M153 initial est exclusivement identifié ici par `80f2ca744c4239aa9dabd8185555ff74ac42b09d` et ses 26 empreintes.**

## 6. Préservation et suite

- Aucun HTML actif, fichier M136/M138, rapport M152 ou fichier M149/M151/M152 n’a été modifié par cette réconciliation.
- `main` est restée à `7c66278daa1d6be77b0b0ef79eaebc4660657147` lors des contrôles M156.
- Le working tree local est resté sur `vibe/m153-restore-653001` à `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, sans diff suivi/indexé ; `m153-handoff/` et `prototype-local/node_modules/` demeurent non suivis et préservés.
- DEC-036 autorise une future mission L2 depuis ce commit, sur une branche dédiée. M156 n’a créé ni cette branche ni aucun code L2.

[Fiche M153](../missions/M153-RESTAURATION-INITIALE.md) · [Commit](https://github.com/Valarkh/flamquiz/commit/80f2ca744c4239aa9dabd8185555ff74ac42b09d) · [Fichiers livrés](https://github.com/Valarkh/flamquiz/tree/80f2ca744c4239aa9dabd8185555ff74ac42b09d/prototype-local/m153-quiz-completion) · [Rapport M156](M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md).
