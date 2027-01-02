# Revue d'intégration technique — 2 janvier 2027

## Conclusion

La branche `fix/p9-r3-r5-schema-modernization-20270102` @ `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52` est la meilleure candidate de consolidation identifiée : elle descend de la branche d'intégration (52 commits ahead, 0 behind) et de M198 (7 commits ahead, 0 behind). Elle contient donc la chaîne de livraisons M197/M200/M201/M198 puis les corrections et preuves P9-R3/R5.

Elle n'est pas encore déclarée candidate validée pour préproduction : les workflows GitHub Actions doivent être exécutés sur ce SHA exact.

## Graphe des PR

| PR | Branche | Base | SHA de tête | Résultat |
|---|---|---|---|---|
| #87 M199 | `vibe/m199-offline-shell-47ef92` | `integration/progression-hardening-m171-20261229` | `a61c7a500b8f94267ad109f27fe98741adf24749` | Branche autonome, pas ancêtre de la candidate |
| #88 M197 | `vibe/m197-p9-r2-photo-47ef92` | `vibe/m190-integration-47ef92` | `80e34c7ac939911d60c20393ed7d0f700eef4c78` | Première étape de la chaîne |
| #89 M200 | `vibe/m200-p9-r4-revisions-47ef92` | #88 | `ff563f75e28c71ee67a8c74b1ec18c1c7518aefa` | Empilée sur #88 |
| #90 M201 | `vibe/m201-ai-quota-contract-47ef92` | #89 | `33650d4bf8bc5c468004249655f0e5a5e6a1a24e` | Empilée sur #89 |
| #91 M198 | `vibe/m198-generation-contract-47ef92` | #90 | `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` | Tête de la chaîne |

Toutes ces PR étaient ouvertes en brouillon au moment de la vérification ; aucune n'a été fusionnée.

## M199 : pourquoi ne pas fusionner #87 séparément

La branche #87 contient une version autonome du shell offline. Les composants M199 sont présents dans la chaîne M197–M198 et dans la candidate P9. Le fichier `runtime-app/src/offline-shell.js` est identique entre #87 et P9 ; le plugin de build et le service worker ont évolué dans la chaîne ultérieure, notamment avec le filtrage de ressources legacy. Les tests M199 sont également présents. Sur M198, le workflow M199 est SUCCESS ; sur la tête autonome #87, le rapport de livraison conserve des échecs historiques L2 (94/97) et P9-R4 (0/1, ancien sélecteur). La PR #87 doit donc être traitée comme branche historique/supersédée, pas fusionnée en parallèle.

## Workflows vérifiés

Sur SHA M198 `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` :
- M197 : SUCCESS (push et pull_request).
- M199 : SUCCESS (push et pull_request).
- M200 : SUCCESS (push et pull_request).
- M201 : SUCCESS (push et pull_request).
- M171 : FAILURE (push et pull_request), étape L3 backend M160–B2/P9-R3/R4/R5.

L'analyse des logs M171 montre des attentes P9-R3/R5 anciennes : la base réelle inclut désormais les tables de catalogue partagé et `profile_deletions`, alors que l'attente de ce run ne les incluait pas ; l'assertion R5 attendait 54 tables et en trouvait 63. Ces échecs datent de la tête M198, antérieure aux corrections P9-R3/R5. Ils ne doivent pas être attribués à la candidate P9 sans exécution sur son SHA.

Sur la branche P9 finale :
- preuves locales versionnées et authentifiées : R3 L1 2/2, R3 L3 5/5, R5 L3 7/7, E2E R3 1/1, E2E R5 2/2, runtime 201/201, L3 M171 73/73 avec un skip conditionnel historique documenté ;
- aucun workflow GitHub Actions n'a été déclenché sur le SHA final `1a2d8a8…`, le commit final étant l'archivage documentaire.

## Décision de travail recommandée

1. Utiliser P9 @ `1a2d8a8…` comme candidate de test unique.
2. Rejouer sur ce SHA exact les workflows applicables, en particulier HOME-NATIVE, M169, M171, M197, M199, M200, M201 et les suites P9.
3. Ne corriger que les échecs reproduits sur ce SHA ; ne pas reprendre les échecs historiques pré-P9 comme défauts actifs.
4. Produire une matrice de preuves unique.
5. Préparer ensuite un plan d'intégration ordonné. Ne pas merger de PR ni déployer sans demande explicite.

## Limites

Cette revue est une inspection GitHub en lecture seule des refs, fichiers et workflows existants. Elle n'a pas exécuté le code localement, n'a pas lancé de workflow, n'a pas modifié de PR et ne certifie pas les services hébergés, OAuth réel, fournisseur IA réel, appareils physiques ou production.
