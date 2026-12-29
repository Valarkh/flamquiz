# Registre des contributions ChatGPT

## Validation des reprises dans l'iframe historique

- Branche : `prep/legacy-iframe-session-validation-20261229`
- Base : `prep/session-timestamp-validation-20261229` @ `a69c89cc434b5edf1bf7275a9e1e70079beb9789`
- Fichiers applicatifs : `runtime-app/public/legacy/index.html`
- Tests : `runtime-app/test/m164-session.e2e.test.js`
- CI : `.github/workflows/legacy-iframe-session-validation.yml`
- Rapport : `reports/LEGACY-IFRAME-SESSION-VALIDATION-20261229.md`
- Objectif : aligner le validateur de reprise autonome de l'iframe avec les contrôles du protocole parent ; refuser dates impossibles, index, scores et réponses incohérents, notamment les réponses futures et les scores non conformes au corrigé.
- Validation attendue : build Vite + Chromium L2 ; aucun L3/L4 revendiqué.
- Risque/dépendance : modification limitée au chemin de reprise iframe ; aucun contrat de session valide, endpoint backend, schéma, identité, conversion, génération IA ou effacement modifié.
- Premier correctif de test : `30fe992c41e6279a86dabb21838a117800a8b9b5`. Renforcement applicatif : `1a50fe133a23beb1fa504b2a5cd8ae5e77e2ecbe`. Cas limites supplémentaires : `d1ceab459ec5235ebb4b1fbcdf4439995adb3a6e`. CI finale sur le HEAD : run `52571012584`, succès ; build Vite réussi, Chromium L2 7/7, 0 échec, 0 ignoré. Le scénario dédié vérifie seize variantes invalides.
- Aucun PR, merge ou déploiement ; `main` et `preserved/` non modifiés.
