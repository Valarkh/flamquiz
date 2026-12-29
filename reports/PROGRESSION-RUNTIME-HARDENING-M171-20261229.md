# Intégration préparatoire — progression et configuration runtime

- Base exacte : intégration IA M171, branche `vibe/integration-ai-hardening-m171-20261229-634a74`.
- SHA de base : `3546f0dcd2696cfcd39337c5d9be5aa433195fa4`.
- Branche de travail : `integration/progression-hardening-m171-20261229`.
- CI groupée : [run 52563749006](https://github.com/Valarkh/flamquiz/actions/runs/52563749006), deux jobs réussis.
- Tests backend : 34/34, 0 échec, 0 skip.
- Tests runtime-config : 11/11, 0 échec, 0 skip.
- Total ciblé : 45/45, 0 échec, 0 skip.

## Contenu

Portage sur la base M171-AI intégrée des contributions préparatoires suivantes :
- calendrier pédagogique, fuseau Europe/Paris et transitions DST ;
- frontière de réinitialisation de progression à 29/30 jours ;
- conservation et ordre canonique des badges acquis ;
- paliers de personnalisation de révision ;
- invariants de série quotidienne ;
- seuils et validations des récompenses ;
- intégrité du catalogue de 56 leçons ;
- génération de configuration runtime et exclusion des secrets.

Les tests existants de `backend/test/progression.test.js` sont exécutés dans le même lot.

## Périmètre et limites

- Tests uniquement : aucune modification du moteur de progression, des récompenses, du catalogue, de l'authentification, des sessions, de la synchronisation, de l'outbox, des schémas ou migrations.
- Aucun test L2/L3/L4 revendiqué.
- Les tests runtime-config exercent le générateur local, pas la configuration d'un déploiement.
- Les assertions calendaires sont des tests déterministes du moteur pur.
- Contributions sources conservées comme provenance ; cette branche consolidée est la candidate de validation, pas une fusion vers main.

## Gouvernance

- Aucun PR, merge ou déploiement.
- `main` et `preserved/` non modifiés.
- La mission P9-R6-C.1 de Vibe n'est pas touchée.
