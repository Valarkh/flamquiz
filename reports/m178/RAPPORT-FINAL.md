# M178 — Rapport final de production pédagogique industrialisée

## 1. Réalisé

- Diagnostic du moteur IA, des contrats M172–M177, des médias, du feedback, des transferts, des révisions, des quotas et des appels fournisseur dans `DIAGNOSTIC-ET-CONTRATS.md`.
- Contrat additif `contentProductionVersion: 1` avec classification obligatoire `SIMPLE`, `VISUEL` ou `INTERACTIF` et justification pédagogique pour les nouvelles productions.
- `SIMPLE` par défaut, y compris pour une ancienne réponse fournisseur sans classification. Aucune passe supplémentaire et aucun appel média automatique.
- Conservation de la classification, de l’interaction et des empreintes média dans les versions techniques et les hashes. Les anciens payloads sans ce contrat restent acceptés.
- Média visuel M177 réutilisé avec validation MIME, dimensions, taille, SHA-256, accessibilité et liaison à la question/version.
- Seul enrichissement interactif actuellement rendu : manipulation physique guidée avec instruction et bénéfice, affichée dans le moteur enfant existant. Les animations décoratives et types arbitraires sont refusés.
- Feedback ciblé et transfert M177 conservés. Le mélange des choix est figé lorsque ces champs dépendent de la position.
- Correction curateur par **Créer une version corrigée** : nouvelle contribution, attestation de droits non pré-cochée, revue indépendante et nouvelle `quizVersion`. Aucune mutation de l’ancienne question, revue ou publication.
- Révision `revisionOf` avec source scopée famille/profil, hash vérifié, absence d’image, questions SIMPLE indépendantes et conservation de `lessonId`/chapitre. Un doublon terminé reste récupérable sans source ni nouvel appel.
- Mesures par profil via `GET /profiles/:id/ai/metrics` : durées, appels tentés, volume, tokens, distribution, rejets/motifs et régénérations. Les lignes legacy sont exclues plutôt que comptabilisées avec des valeurs inventées.
- Hash des générations photo legacy strictement préservé. Une reprise legacy aboutit mais conserve des compteurs nuls et reste hors agrégats M178.
- Suites M178 ajoutées à HOME-NATIVE-V1 sans retirer M166, M169, M174, M175, M177 ou Child Path. Les tests runtime sont pris en compte par le second workflow.

## 2. Mesures réelles obtenues — fixture locale uniquement

Source : `MESURES-LOCALES.json`, relevé du 2026-12-31T10:46:25.024Z sur une stack Supabase native loopback neuve. Le seul fournisseur est une réponse HTTP simulée à la frontière `fetchImpl`; aucun fournisseur externe n’a été contacté.

| Mesure | Valeur |
| --- | ---: |
| Générations / complétées | 4 / 3 |
| Tentatives et appels fournisseur tentés | 5 / 5 |
| Générations régénérées | 1, soit 25 % |
| Rejets finaux | 1, soit 25 % (`AI_QUIZ_INVALID`) |
| Durées des trois passes complétées | 13 ms, 7 ms, 12 ms |
| Durée totale / moyenne par leçon | 32 ms / 10,67 ms |
| Moyenne dérivée par question | 5,33 ms |
| Volume publié | 5 502 octets |
| Questions | 6 |
| SIMPLE / VISUEL / INTERACTIF | 4 / 1 / 1 |
| Proportions | 66,67 % / 16,67 % / 16,67 % |
| Tokens entrée / sortie rapportés par la fixture | 30 / 60 |
| Coût | Non mesuré, montant et devise nuls |

La durée par question est une **moyenne dérivée** d’une passe unique, pas un chronométrage individuel. Les appels comptés sont des tentatives techniques, pas une preuve de facturation. Ces nombres ne mesurent ni la latence, ni la qualité, ni le coût d’un fournisseur réel.

## 3. Vérifications locales sur le code final

| Contrôle | Résultat |
| --- | ---: |
| Backend L1 | 197/197 |
| Runtime L1 avec offline M153 | 159/159 |
| Runtime du second workflow | 141/141 |
| Application L1 | 54/54 |
| Runtime-config | 11/11 |
| Frontières progression/récompenses | 40/40 |
| Build de production | 79 modules |
| Chromium L2 applicable | 88/88 |
| L3 complet | 106 réussites, 0 échec, 1 skip préexistant M170-B1 |
| M166 intégré | 6/6 |
| M169 intégré | 6/6 |
| M174 intégré | 7/7 |
| M175 intégré | 6/6 |
| M177 intégré | 9/9 |
| Child Path intégré | 5/5 |
| M178 intégré | 6/6 |
| Total intégré | 45/45 |

Preuves M178 spécifiques :

- 9 tests backend de contrat, dont hash legacy et indépendance de révision ;
- 4 tests runtime de classification ;
- 15 tests L3 M178 : génération mixte, duplicate, révision et suppression de source, reprise, rejet, mesures, isolation, ligne legacy, correction versionnée et nettoyage ;
- 6 tests Chromium M178 : START classifié, média, feedback, manipulation, score réel 2/3, hors ligne fail-closed et correction sans droits pré-validés.

Les stacks et processus jetables ont été arrêtés et détruits. Les captures et fichiers de configuration générés n’ont pas été commités.

## 4. Fichiers modifiés ou créés

- CI : `.github/workflows/home-native-v1.yml`.
- Backend : `backend/src/ai-generations.js`, `backend/src/ai.js`, `backend/src/app.js`, `backend/src/catalogue-authorizations.js`, `backend/src/catalogue-curator.js`, `backend/src/quizzes.js`.
- Migration : `backend/supabase/migrations/20261231100000_m178_generation_measurements.sql`.
- Contrat partagé : `runtime/src/content-classification.js`, `runtime/src/session-protocol.js`, `runtime/src/runtime.js`, `runtime/package.json`.
- Enfant et curateur : `runtime-app/public/legacy/index.html`, `runtime-app/src/curator.js`.
- Documentation : `docs/CATALOGUE-CURATEUR.md`, `reports/m178/DIAGNOSTIC-ET-CONTRATS.md`, `reports/m178/MESURES-LOCALES.json`, `reports/m178/RAPPORT-FINAL.md`.
- Tests : `backend/test/m178-production-contract.test.js`, `runtime/test/m178-content-classification.test.js`, `runtime-app/test/unit/curator.test.js`, `runtime-app/test/integrated/m178.e2e.test.js`, `tests/l3/catalogue-helpers.js`, `tests/l3/m178.test.js`, `tests/l3/m178-catalogue.test.js`, `tests/fixtures/m178/synthetic-quiz.js`.

## 5. Non réalisé et limites

- Aucun benchmark d’un fournisseur externe et aucun coût monétaire estimé : les tarifs et la facturation ne sont pas configurés.
- Pas de tableau de bord graphique de mesures : l’API scopée et le relevé JSON sont livrés, sans nouvelle couche d’interface.
- Pas de moteur d’animation ou de simulation logicielle : seule la manipulation physique guidée est supportée et nécessite des objets disponibles, éventuellement avec médiation adulte.
- L’indépendance d’une révision est contrôlée sur l’énoncé normalisé. Une paraphrase sémantiquement équivalente peut encore nécessiter une revue humaine.
- La classification automatique ne prouve ni exactitude, ni adéquation au niveau, ni qualité des distracteurs, ni véracité des sources, ni droits de réutilisation.
- Les mesures des lignes antérieures à M178 restent inconnues et ne sont pas rétroactivement estimées.

## 6. Validations encore nécessaires et gouvernance

Tout contenu réel doit encore recevoir une revue pédagogique humaine, une revue des sources et des droits, puis les validations M174 indépendantes avant toute soumission/publication. Aucune validation humaine ou juridique n’a été inventée dans M178.

Aucun contenu réel M177 n’a été modifié, soumis ou publié. Seules des fixtures explicitement marquées `TEST SYNTHÉTIQUE M178 — NE PAS PUBLIER` ont été utilisées dans des stacks jetables. `main`, `preserved/`, `docs/ROADMAP.md`, `docs/DECISIONS.md` et `reports/m177/` sont intacts. Aucun merge, nouvelle branche, déploiement ou changement de service hébergé n’a été effectué.

Le SHA exact, le diff stagé, l’état final du working tree et les deux exécutions CI sur ce SHA sont consignés dans la livraison de session.
