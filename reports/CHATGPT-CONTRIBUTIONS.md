# Registre des contributions ChatGPT — préparation M171

Ce registre ne vaut ni validation produit, ni fusion, ni autorisation de déploiement.

## 1. Durcissement progression/runtime (tests consolidés)

- Branche : `integration/progression-hardening-m171-20261229`
- Base : `3546f0dcd2696cfcd39337c5d9be5aa433195fa4` (intégration IA M171).
- Rapport : `reports/PROGRESSION-RUNTIME-HARDENING-M171-20261229.md`.
- Fichiers ajoutés : cinq suites backend de frontières progression/récompenses/catalogue, une suite runtime-config, un workflow CI groupé ; durcissement de `runtime/src/session-protocol.js` et tests L1 du protocole.
- Objectif : porter sur M171 les tests préparatoires indépendants, sans modifier le code métier.
- Validation finale : CI `52573076946`, 34/34 backend, 11/11 runtime-config, suite runtime complète 88/88 (dont 6/6 protocole session) ; total 133/133, aucun échec ni skip.
- Durcissement session : timestamp ISO réel avec fuseau explicite, rejet des dates impossibles, réponses après l'index courant refusées, score strictement recalculé depuis le corrigé.
- Risque résiduel : cette branche a une couverture L1 seulement ; l'iframe legacy est validée séparément en L2 sur `prep/legacy-iframe-session-validation-20261229`, sans portage dans cette branche.
- Dépendances : moteur progression M165/M171, calcul récompenses et générateur config runtime.
- État : consolidé sur cette branche de préparation, non fusionné.

## 2. Validation stricte des timestamps de session

- Branche indépendante : `prep/session-timestamp-validation-20261229`.
- Base : M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Correctif : `d805afa960f693014c560ccf24a15f9fd0e3950c`.
- Tests : `30720c73d5e32bf78346c6a44ebe4bd014064ff2`.
- Fichiers applicatifs : `runtime/src/session-protocol.js` ; tests dédiés.
- Objectif : refuser les dates calendaires/horaires impossibles avant normalisation UTC.
- Validation : CI `52562338050`, 104/104 runtime ; 0 échec, 0 skip.
- Risque résiduel : équivalence du protocole avec l'iframe legacy et validation navigateur/intégration non démontrées.
- État : branche préparatoire indépendante, non intégrée à la branche de progression.

## Gouvernance

- Aucun PR, merge ou déploiement.
- `main` et `preserved/` non modifiés.
- La mission P9-R6-C.1 confiée à Vibe est hors périmètre.
