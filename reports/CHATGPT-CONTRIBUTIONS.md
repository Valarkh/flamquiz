# Registre des contributions ChatGPT

## Validation des reprises dans l'iframe historique

- Branche : `prep/legacy-iframe-session-validation-20261229`
- Base : `prep/session-timestamp-validation-20261229` @ `a69c89cc434b5edf1bf7275a9e1e70079beb9789`
- Fichiers applicatifs : `runtime-app/public/legacy/index.html`
- Tests : `runtime-app/test/m164-session.e2e.test.js`
- CI : `.github/workflows/legacy-iframe-session-validation.yml`
- Rapport : `reports/LEGACY-IFRAME-SESSION-VALIDATION-20261229.md`
- Objectif : aligner le validateur de reprise autonome de l'iframe avec les contrôles du protocole parent ; refuser dates impossibles, index, scores et réponses incohérents.
- Validation attendue : build Vite + Chromium L2 ; aucun L3/L4 revendiqué.
- Risque/dépendance : modification limitée au chemin de reprise iframe ; aucun contrat de session valide, endpoint backend, schéma, identité, conversion, génération IA ou effacement modifié.
- CI associée au commit de code `7a7ec311753fa89cf58f036a80a1eb2b8eeb7a88` : à vérifier.
- Aucun PR, merge ou déploiement ; `main` et `preserved/` non modifiés.
