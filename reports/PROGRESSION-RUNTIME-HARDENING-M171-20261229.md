# Intégration préparatoire — progression et configuration runtime

- Base exacte : intégration IA M171, branche `vibe/integration-ai-hardening-m171-20261229-634a74`.
- SHA de base : `3546f0dcd2696cfcd39337c5d9be5aa433195fa4`.
- Branche de travail : `integration/progression-hardening-m171-20261229`.
- CI groupée finale : [run 52573076946](https://github.com/Valarkh/flamquiz/actions/runs/52573076946), deux jobs réussis.
- Tests backend progression/récompenses : 34/34, 0 échec, 0 skip.
- Tests runtime-config : 11/11, 0 échec, 0 skip.
- Suite runtime complète : 88/88, 0 échec, 0 skip (incluant le protocole de session 6/6).
- Total ciblé : 133/133, 0 échec, 0 skip.

## Contenu

Portage sur la base M171-AI intégrée des contributions préparatoires suivantes :
- calendrier pédagogique, fuseau Europe/Paris et transitions DST ;
- frontière de réinitialisation de progression à 29/30 jours ;
- conservation et ordre canonique des badges acquis ;
- paliers de personnalisation de révision ;
- invariants de série quotidienne ;
- seuils et validations des récompenses ;
- intégrité du catalogue de 56 leçons ;
- génération de configuration runtime et exclusion des secrets ;
- validation stricte des horodatages du protocole de session, refus des dates/horaires impossibles ;
- cohérence de progression des snapshots : aucune réponse future et score recalculé depuis le corrigé.

Les tests existants de `backend/test/progression.test.js` sont exécutés dans le même lot.

## Périmètre et limites

- Modifications de code limitées à `runtime/src/session-protocol.js` pour durcir la validation de snapshots ; les autres évolutions restent des tests uniquement. Aucun changement de logique métier progression/récompenses, d'authentification, de synchronisation, d'outbox, de schéma ou migration.
- Le validateur inline de l'iframe legacy a été durci et validé sur une branche préparatoire distincte ; cette branche-ci ne prétend pas intégrer ce portage navigateur.
- Aucun test L2/L3/L4 revendiqué sur cette branche ; la suite navigateur de l'iframe reste prouvée séparément.
- Les tests runtime-config exercent le générateur local, pas la configuration d'un déploiement.
- Les assertions calendaires sont des tests déterministes du moteur pur.
- Contributions sources conservées comme provenance ; cette branche consolidée est la candidate de validation, pas une fusion vers main.

## Gouvernance

- Aucun PR, merge ou déploiement.
- `main` et `preserved/` non modifiés.
- La mission P9-R6-C.1 de Vibe n'est pas touchée.
