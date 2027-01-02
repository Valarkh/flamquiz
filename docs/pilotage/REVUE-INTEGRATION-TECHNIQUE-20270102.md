# Revue d'intégration technique — 2 janvier 2027

## Conclusion

La branche `fix/p9-r3-r5-schema-modernization-20270102` @ `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52` est la meilleure candidate de consolidation identifiée : elle descend de la branche d'intégration (52 commits ahead, 0 behind) et de M198 (7 commits ahead, 0 behind). Elle contient donc la chaîne de livraisons M197/M200/M201/M198 puis les corrections et preuves P9-R3/R5.

La campagne GitHub Actions a ensuite été exécutée sur la branche dédiée `integration/candidate-validation-20270102` au SHA exact `476cdc239bbccac23517c5795df11d69653dafa0` : 11 workflows sur 11 terminés en SUCCESS. La candidate est donc validée par CI sur ce SHA, mais pas encore validée pour préproduction (services hébergés, OAuth réel, fournisseur IA réel et appareils physiques restent hors de ce périmètre).

## Graphe des PR

| PR | Branche | Base | SHA de tête | Résultat |
|---|---|---|---|---|
| #87 M199 | `vibe/m199-offline-shell-47ef92` | `integration/progression-hardening-m171-20261229` | `a61c7a500b8f94267ad109f27fe98741adf24749` | Branche autonome, pas ancêtre de la candidate |
| #88 M197 | `vibe/m197-p9-r2-photo-47ef92` | `vibe/m190-integration-47ef92` | `80e34c7ac939911d60c20393ed7d0f700eef4c78` | Première étape de la chaîne |
| #89 M200 | `vibe/m200-p9-r4-revisions-47ef92` | #88 | `ff563f75e28c71ee67a8c74b1ec18c1c7518aefa` | Empilée sur #88 |
| #90 M201 | `vibe/m201-ai-quota-contract-47ef92` | #89 | `33650d4bf8bc5c468004249655f0e5a5e6a1a24e` | Empilée sur #89 |
| #91 M198 | `vibe/m198-generation-contract-47ef92` | #90 | `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` | Tête de la chaîne |

Toutes ces PR étaient ouvertes en brouillon au moment de la vérification ; aucune n'a été fusionnée.

## Comparaison Git : ascendance des PR et M199

La comparaison des têtes confirme que P9 est en avance sans retard sur #88 M197 (29 commits), #89 M200 (20), #90 M201 (15) et #91 M198 (7). Ces PR sont donc déjà intégrées dans l'ascendance de P9 : une consolidation de P9 suffit ; fusionner ces PR une à une créerait une intégration redondante.

#87 M199 est divergente : quatre commits lui sont propres. Les vérifications de blobs montrent que `runtime-app/src/offline-shell.js`, `runtime-app/test/m199/offline-shell.e2e.test.js`, `runtime-app/test/unit/offline-shell.test.js` et `runtime-app/vite.config.js` sont identiques entre #87 et P9. En revanche `runtime-app/offline-shell-plugin.js` et `runtime-app/public/sw.js` ont des blobs différents : P9 contient les évolutions ultérieures (dont la prise en charge des ressources legacy). Les quatre commits spécifiques de #87 apportent son workflow autonome et son rapport/preuves dédiés ; les preuves M199 correspondantes sont également archivées dans la chaîne M198/P9. Conclusion : ne pas merger #87 séparément, ne pas réintroduire ses anciennes versions de plugin/service worker ; conserver la PR comme trace historique jusqu'à décision explicite.

## Workflows vérifiés

Sur SHA M198 `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` :
- M197 : SUCCESS (push et pull_request).
- M199 : SUCCESS (push et pull_request).
- M200 : SUCCESS (push et pull_request).
- M201 : SUCCESS (push et pull_request).
- M171 : FAILURE (push et pull_request), étape L3 backend M160–B2/P9-R3/R4/R5.

L'analyse des logs M171 montre des attentes P9-R3/R5 anciennes : la base réelle inclut désormais les tables de catalogue partagé et `profile_deletions`, alors que l'attente de ce run ne les incluait pas ; l'assertion R5 attendait 54 tables et en trouvait 63. Ces échecs datent de la tête M198, antérieure aux corrections P9-R3/R5. Ils ne doivent pas être attribués à la candidate P9 sans exécution sur son SHA.

Sur la branche P9 finale : preuves locales versionnées et authentifiées — R3 L1 2/2, R3 L3 5/5, R5 L3 7/7, E2E R3 1/1, E2E R5 2/2, runtime 201/201, L3 M171 73/73 avec un skip conditionnel historique documenté. La campagne GitHub Actions a ensuite été exécutée sur la branche dérivée de validation `integration/candidate-validation-20270102`, dont le SHA exact est `476cdc2…`.



## Campagne CI candidate — résultat final

La branche `integration/candidate-validation-20270102` est basée sur P9 final `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52`. Son SHA testé final est `476cdc239bbccac23517c5795df11d69653dafa0`. Elle comprend le branchement des workflows CI sur cette branche et un correctif ciblé du test E2E M170-B1 ; aucun code applicatif, migration ou contenu métier n'a été modifié par ce correctif de test.

| Workflow | Run | Conclusion |
|---|---:|---|
| Progression and runtime hardening tests | [53295107399](https://github.com/Valarkh/flamquiz/actions/runs/53295107399) | SUCCESS |
| M201 AI quota contract | [53295107377](https://github.com/Valarkh/flamquiz/actions/runs/53295107377) | SUCCESS |
| M197 native and legacy photo proof | [53295107438](https://github.com/Valarkh/flamquiz/actions/runs/53295107438) | SUCCESS |
| M200 P9-R4 revisions | [53295107431](https://github.com/Valarkh/flamquiz/actions/runs/53295107431) | SUCCESS |
| Runtime independent validation | [53295107477](https://github.com/Valarkh/flamquiz/actions/runs/53295107477) | SUCCESS |
| P9-R2 photo fail-closed | [53295107546](https://github.com/Valarkh/flamquiz/actions/runs/53295107546) | SUCCESS |
| M169 offline resilience | [53295107429](https://github.com/Valarkh/flamquiz/actions/runs/53295107429) | SUCCESS |
| M199 offline application shell | [53295107439](https://github.com/Valarkh/flamquiz/actions/runs/53295107439) | SUCCESS |
| M171 adaptive quiz | [53295107436](https://github.com/Valarkh/flamquiz/actions/runs/53295107436) | SUCCESS |
| P9-R5 guest erasure | [53295107461](https://github.com/Valarkh/flamquiz/actions/runs/53295107461) | SUCCESS |
| HOME-NATIVE-V1 | [53295107433](https://github.com/Valarkh/flamquiz/actions/runs/53295107433) | SUCCESS |

**Total : 11/11 workflows SUCCESS**, tous associés au head SHA `476cdc2…`. Les deux derniers runs surveillés, P9-R5 autonome et HOME-NATIVE-V1, sont terminés en succès.

### Correctif M170-B1

Le premier passage échouait parce que le test cherchait « Mes révisions » dans `iframe.game-frame` avant tout lancement de quiz. Depuis M197, l'espace enfant est servi par la navigation native ; l'iframe legacy n'est montée qu'à la demande. Le test attend désormais `[data-native-nav="quizzes"]`, clique cette navigation, puis attend le titre natif « Mes quiz / Révisions ». M171 est vert sur le SHA final. Le skip conditionnel historique documenté n'est pas un échec.

### Portée et limites

Cette campagne valide les workflows CI déclenchés sur le SHA exact de la branche candidate. Elle ne constitue pas un merge : aucune PR n'a été fusionnée, aucune branche historique supprimée, aucun déploiement effectué. Elle ne valide pas non plus les services hébergés, OAuth Google réel, fournisseur IA externe, sauvegardes/restaurations hébergées, appareils physiques ou production.

## Branche de consolidation propre préparée

Une branche `integration/consolidation-ready-20270102` a été créée depuis P9 final `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52`. Commit : `c9bb922bb1a50e355f1ffe60ff715522a75253de`. Son unique différence avec P9 est `runtime-app/test/integrated/m170b1.e2e.test.js`, dont le blob est identique au test de la candidate CI `476cdc2…`. Elle ne reprend pas les 11 modifications de filtres de workflows de la branche de validation.

Comparaisons vérifiées : P9 → branche propre = 1 commit / 1 fichier ; ancienne intégration → branche propre = 53 commits en avance, 0 en retard. Le diff de consolidation est donc important (environ 300 fichiers), car il porte l'ensemble P9, pas seulement les derniers correctifs. Aucun run CI n'a encore été déclenché sur `c9bb922…` ; les 11 succès demeurent rattachés au SHA `476cdc2…`. La branche est préparée, mais aucune PR n'a été créée.

## Décision de travail recommandée

1. Utiliser P9 @ `1a2d8a8…` comme base de consolidation ; la branche CI dérivée `integration/candidate-validation-20270102` @ `476cdc2…` prouve les tests sur le code/test final.
2. [x] Rejouer les workflows applicables sur le SHA exact `476cdc2…` : 11/11 SUCCESS.
3. [x] Corriger le sélecteur M170-B1 obsolète et vérifier la suite intégrée M171.
4. [x] Produire la matrice de preuves dans le tableau de bord et la roadmap technique.
5. [x] Préparer la branche propre `integration/consolidation-ready-20270102` @ `c9bb922…`, P9 + le seul correctif M170-B1.
6. [ ] Créer une seule PR depuis cette branche vers `integration/progression-hardening-m171-20261229`, après décision explicite ; vérifier les checks déclenchés par `pull_request` et examiner les 300 fichiers environ.
7. [ ] Après décision explicite d'intégration, mettre à jour la documentation des PR historiques ; ne pas les fermer automatiquement.

## Limites

Cette revue est une inspection GitHub des refs, blobs, fichiers et workflows, plus une campagne CI sur la branche candidate. Elle ne modifie aucune PR, ne fusionne aucune branche et ne déploie rien. Elle ne certifie pas les services hébergés, OAuth réel, fournisseur IA réel, appareils physiques ou production.


## Addendum — runtime préproduction et confidentialité `/health` (2 janvier 2027)

La branche `feat/preprod-runtime-bind-20270102` a été validée sur le SHA exact `c2a09635ab1765b1347e1d91bb8aaae3f63821cd` par le run [53298748869](https://github.com/Valarkh/flamquiz/actions/runs/53298748869) : job `validate` SUCCESS, 16/16 étapes SUCCESS. La campagne couvre Backend L1, Runtime L1, build/L2 Chromium, stack Supabase native jetable, L3 backend, backend + application intégrés, parcours M166/M168/M169/M170-B1/M170-B2/P9-R3/R4/R5, nettoyage et dépôt des artefacts.

Le même SHA contient le durcissement de `/health` : la réponse publique ne renvoie plus les métriques internes ; `backend/test/health.test.js` vérifie la réponse JSON exacte et la conservation des compteurs internes côté serveur.

Après la campagne, le filtre `push.branches` temporaire a été retiré dans un commit dédié `d69bd5becc419dbd674484524045a3073781b38a` ; `push` redevient général. Le filtre `pull_request.branches` préexistant a été conservé. Le commit `d69bd5b…` n'a pas encore de run CI confirmé au moment de cet addendum : ne pas lui attribuer les résultats de `c2a0963…`.

Aucune PR créée, aucun merge, aucun déploiement, et `main`/`preserved/` restent hors périmètre. Les services hébergés, OAuth Google réel, fournisseur IA réel, sauvegardes/restaurations hébergées et appareils physiques restent à valider.


## Addendum — validation du déclenchement push général

Le run [53299478867](https://github.com/Valarkh/flamquiz/actions/runs/53299478867) a terminé SUCCESS sur le SHA exact `d69bd5becc419dbd674484524045a3073781b38a` : 16/16 étapes SUCCESS, dont L2 Chromium, Supabase native, L3 backend, intégration et E2E M166/M168/M169/B1/B2/P9-R3/R4/R5. Le retrait du filtre `push.branches` temporaire est donc lui-même couvert par une campagne complète. Le filtre `pull_request.branches` est inchangé.

La preuve de `c2a0963…` (run `53298748869`) reste attachée à ce SHA ; celle de `d69bd5b…` est attachée au run `53299478867`. Les deux validations sont distinctes. Aucun PR, merge, déploiement ou changement de `main`/`preserved/`.
