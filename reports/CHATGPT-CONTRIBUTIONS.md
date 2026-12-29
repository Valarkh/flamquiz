# Registre des contributions ChatGPT

## Validation des reprises dans l'iframe historique

- Branche : `prep/legacy-iframe-session-validation-20261229`
- Base : `prep/session-timestamp-validation-20261229` @ `a69c89cc434b5edf1bf7275a9e1e70079beb9789`
- Fichiers applicatifs : `runtime/src/session-protocol.js`, `runtime-app/public/legacy/index.html`
- Tests : `runtime/test/session-protocol.test.js`, `runtime-app/test/m164-session.e2e.test.js`
- CI : `.github/workflows/legacy-iframe-session-validation.yml`
- Rapport : `reports/LEGACY-IFRAME-SESSION-VALIDATION-20261229.md`
- Objectif : aligner les validateurs parent et iframe ; refuser dates impossibles, index, scores et réponses incohérents, notamment les réponses futures et les scores non conformes au corrigé.
- Validation : build Vite + Chromium L2 et tests du protocole parent L1 ; aucun L3/L4 revendiqué.
- Risque/dépendance : modification limitée au chemin de reprise iframe ; aucun contrat de session valide, endpoint backend, schéma, identité, conversion, génération IA ou effacement modifié.
- Commits applicatifs : iframe `1a50fe133a23beb1fa504b2a5cd8ae5e77e2ecbe` ; protocole parent `650c1eed0733f6ffbd8f76f46fad5134031c50e7`. Tests complémentaires parent `391f852a684ac42899baba128202fa0075d68b60` ; workflow conjoint `6063a03b115d5757dd6206b57ede8b8c19c17e2e`. CI finale sur le HEAD : run `52571503775`, succès ; build Vite réussi, Chromium L2 7/7 et protocole L1 6/6, 0 échec, 0 ignoré. Le scénario iframe vérifie seize variantes invalides.
- Aucun PR, merge ou déploiement ; `main` et `preserved/` non modifiés.
