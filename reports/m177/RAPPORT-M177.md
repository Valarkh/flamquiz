# Rapport final M177 — finalisation du premier contenu pédagogique candidat

## 1. Statut

- **Branche** : `integration/progression-hardening-m171-20261229`
- **Base de travail** : `531e3c4b0b8c65b4078e6152aff5a4153e9a2eca` (M176)
- **Candidate** : `2026-12-31-m177-draft-1`
- **Réalisé techniquement** : candidate documentée, schémas vérifiés, contrats média/feedback intégrés à la chaîne réelle et preuves locales vertes.
- **Pédagogie** : `pending_human_review`, non clôturée.
- **Droits** : non confirmés, non clôturés.
- **Soumission M174 du contenu réel** : aucune.
- **Validation humaine inventée** : aucune ; tous les champs relecteur/décision/date restent `null`.
- **Publication officielle du contenu réel** : aucune.
- **Merge, PR, déploiement ou nouvelle branche** : aucun.

La candidate est exploitable pour une **revue humaine ultérieure**. Elle n’est pas prête à être soumise tant que les conditions bloquantes du dossier ne sont pas levées.

## 2. Livrables pédagogiques et documentaires

- [`DOSSIER-PEDAGOGIQUE.md`](./DOSSIER-PEDAGOGIQUE.md) : grille Q01–Q08, exactitude, programme, difficulté, ambiguïté, distracteurs, explications, schémas, anomalies, sources manquantes, droits et conditions M174.
- [`solides-volumes.m177.candidate.json`](./solides-volumes.m177.candidate.json) : version corrigée distincte de M175.1, sept questions proposées et Q07 exclue ; statuts humains et droits non renseignés fictivement.
- [`MAPPING-PROGRAMME.md`](./MAPPING-PROGRAMME.md) : objectifs, compétences, prérequis, difficultés, sources et réserves par question.
- [`CONTRAT-MEDIA.md`](./CONTRAT-MEDIA.md) : contrat immutable version 1, limites, validation, parcours réel, hors ligne, révocation, isolation et frontière de confiance.
- [`CONTRAT-FEEDBACK.md`](./CONTRAT-FEEDBACK.md) : première réponse, feedback ciblé, révélation de la correction, transfert distinct non noté et non-fuite avant évaluation.
- [`geometry.mjs`](./geometry.mjs), [`generate-schemas.mjs`](./generate-schemas.mjs), [`geometry-verification.json`](./geometry-verification.json) et [`schema-manifest.json`](./schema-manifest.json) : génération et preuves reproductibles.
- Six SVG et six PNG dans [`schemas/`](./schemas/), dont la solution Q06 réservée à la revue.

Q06 est une véritable situation de vision dans l’espace : grille 2 × 2, vues de dessus/face/droite, hauteurs `[[2,1],[1,1]]`, total 5. L’énumération des 16 assemblages à hauteurs 1/2 ne trouve qu’une solution. Q05 précise une rangée en profondeur et six cubes dans chacun des deux solides. Q07 `(6,12,8)` est mathématiquement exacte mais exclue du cœur de la leçon volumes.

## 3. Preuves documentaires

### Sources primaires lues

1. **BO n° 16 du 17 avril 2025**, NOR `MENE2504620A`
   - URL : https://www.education.gouv.fr/sites/default/files/Bulletin_officiel_MENJS_2025_04_17_BO16-1744875208.pdf
   - SHA-256 : `23cc266157182194314efbc9b2cb6762ae87b8ec886717530b4a834052142e4f`
   - Pages : PDF p. 341 (calendrier), 381-382 (cm³/comparer/déterminer), 385-386 (vision dans l’espace).
2. **Éduscol — exemples de mise en œuvre 6e**
   - URL : https://eduscol.education.gouv.fr/sites/default/files/document/exemplesmiseenoeuvre6e-mathpdf-111549.pdf
   - SHA-256 : `d385a3014833688facea2c07b1371952b3bb6cba4cd9649113ecf54a9a4678dc`
   - Pages : PDF p. 11 / p. imprimée 10 (volumes), p. 17 / p. imprimée 16 (vues et assemblages).

L’article 3 situe CM1/6e à la rentrée 2025-2026 et CM2 à la rentrée 2026-2027. Les deux PDF ont été téléchargés et lus par OCR aux passages cités. **Limites** : toutes les pages/figures n’ont pas été inspectées visuellement une par une et l’OCR doit être confirmé sur les PDF originaux par le relecteur. Les sources secondaires S3/S4 ne servent qu’au contrôle mathématique. Aucune licence n’est déduite de leur consultation.

## 4. Intégration technique réalisée

### Médias

`runtime/src/pedagogical-media.js` impose la version 1, les identifiants, le lien exact à `questionVersion`, les types MIME SVG/PNG, les dimensions, 16 384 octets par média, 24 576 octets par quiz, le base64 canonique et le SHA-256. Les URL externes arbitraires et les SVG actifs/références externes sont refusés. Les champs traversent contribution, revue, publication, résolution, START/RESUME et moteur legacy. Les anciens quiz conservent leur forme et le protocole version 1.

Les SVG Q02–Q06 sont transportés inline dans le payload candidat. Les PNG 960 × 540 et la solution Q06 restent des fichiers de revue, notamment parce que les PNG dépassent la limite inline. Le payload fait **34 325 octets**, sous la limite HTTP de 65 536 octets.

**Limite explicitée** : l’iframe vérifie la structure mais ne recalcule pas indépendamment le SHA-256. Le parent/serveur partagé le recalcule avant START/RESUME sur le canal same-origin authentifié. Cette frontière est documentée dans le contrat.

### Feedback et transfert

Le moteur conserve la première réponse, affiche le feedback propre au choix incorrect et révèle immédiatement la bonne réponse. `createChildQuiz()` retire `transferCheck` de START et RESUME. Le parent vérifie la session et évalue le transfert dans une superposition ; seul `TRANSFER_COMPLETE` fait continuer l’iframe. Le transfert ne change ni `answers`, ni `score`, ni `maxScore`, ni les récompenses M176.

Le correctif de rendu final empêche l’ancien `dress()` de transformer les `.qmedia img` en canvas et de perdre leurs métadonnées. Le scénario intégré réel vérifie le média, le feedback, la pause/reprise, les deux tentatives, l’isolation des familles, le refus hors ligne sans autorisation fraîche et la révocation avec historique conservé.

### Périmètre préservé

- Aucune modification de `main`, `preserved/`, `docs/ROADMAP.md` ou `docs/DECISIONS.md`.
- Aucun changement des règles M173/M174 de révocation, des seuils/récompenses M176 ou de la politique hors ligne officiel.
- Aucun contenu réel soumis, approuvé ou publié, y compris dans les tests.
- Fixture technique indépendante `TEST SYNTHÉTIQUE M177 — NE PAS PUBLIER`, comptes `@example.test`, stack loopback détruite après les preuves.

## 5. Vérifications locales finales

| Suite | Résultat |
|---|---:|
| Backend L1 (`npm run check`, `npm run test:unit`) | **188/188** |
| Runtime L1 + offline M153 | **155/155** |
| Application unit L1 | **53/53** |
| Build Vite | **78 modules**, succès |
| Chromium L2 applicable HOME-NATIVE-V1 | **88/88** |
| L3 PostgreSQL/Auth complète M160→M177 | **91 pass, 0 fail, 1 skip** |
| Intégré M166 | **6/6** |
| Intégré M169 | **6/6** |
| Intégré M174 | **7/7** |
| Intégré M175 | **6/6** |
| Intégré M177 | **9/9** |
| Child Path | **5/5** |

Le skip L3 est le skip préexistant M170-B1 `AUTOCONFIRM`, non modifié. M176 est couvert par les L1 backend/runtime/app, les L2, ses tests L3 et le workflow Progression/runtime ; il n’existe pas de fichier intégré M176 séparé à ajouter.

La régénération finale `node reports/m177/generate-schemas.mjs` a produit 7 questions, 6 schémas, `q06Matches=1`, `payloadBytes=34325` ; les hashes avant/après sont identiques. Les tests comparent aussi les coordonnées `data-cube` réelles des SVG aux assemblages attendus et aux trois vues Q06.

### CI sur le SHA final

Les deux workflows requis sont configurés pour le push de la branche :

- `HOME-NATIVE-V1`, avec les nouvelles suites L3 et intégrée M177 en plus des suites existantes ;
- `Progression and runtime hardening tests`.

Leurs URL et résultats sur le SHA exact sont fournis dans la livraison de session accompagnant ce rapport. Un échec CI ne doit pas être présenté comme une validation pédagogique, et un succès CI ne lève ni la revue humaine ni les droits.

## 6. Fichiers modifiés ou créés

### Production et protocole

- `.github/workflows/home-native-v1.yml`
- `backend/src/catalogue-authorizations.js`
- `backend/src/catalogue-curator.js`
- `runtime/src/pedagogical-media.js` — nouveau
- `runtime/src/session-protocol.js`
- `runtime-app/src/main.js`
- `runtime-app/src/curator.js`
- `runtime-app/src/styles.css`
- `runtime-app/public/legacy/index.html`

### Tests

- `backend/test/m177-catalogue-contract.test.js` — nouveau
- `backend/test/m177-pedagogical-content.test.js` — nouveau
- `runtime/test/pedagogical-media.test.js` — nouveau
- `runtime/test/m177-session-protocol.test.js` — nouveau
- `runtime-app/test/unit/curator.test.js`
- `runtime-app/test/unit/native-home.test.js`
- `runtime-app/test/integrated/m177.e2e.test.js` — nouveau
- `tests/fixtures/m177/synthetic-quiz.js` — nouveau, fixture exclusivement synthétique
- `tests/l3/m177.test.js` — nouveau

### Dossier M177

- Tous les fichiers de `reports/m177/`, incluant les documents ci-dessus, le JSON candidat, les générateurs, les manifestes et les douze schémas SVG/PNG.

## 7. Non réalisé, limites et risques résiduels

1. **Aucune validation pédagogique humaine effective** : exactitude 6e, difficulté, langue, distracteurs, explications et transfert restent à arbitrer.
2. **Aucune revue visuelle humaine** des SVG/PNG et de leur accessibilité ; l’inspection automatisée ne remplit pas ce rôle.
3. **Q08** : conserver ou fusionner avec Q01 reste une décision humaine.
4. **Q07** reste exclue ; toute réactivation demande une justification et une nouvelle revue.
5. **Droits** : banque historique, adaptations, originalité des items/schémas et droit de publication ne sont pas confirmés.
6. **Sources** : confirmations sur PDF originaux nécessaires ; pas de validation automatisée M174 déduite des preuves actuelles.
7. **PNG** : non transportés inline en l’état ; ne pas augmenter les limites sans analyse séparée.
8. **Validation PNG** : signature/IHDR/taille/hash contrôlés, pas décodage exhaustif de toutes les chunks ; ce n’est pas un antivirus.
9. **Frontière iframe** : pas de recalcul SHA inline autonome, compensé par le parent/serveur same-origin documenté.
10. **CI** : les résultats distants sur le SHA final restent à consulter dans les liens de livraison ; ils ne changent pas les limites humaines/juridiques.

## 8. Conditions avant toute soumission M174

Revue nominative indépendante de chaque item, revue visuelle Q02–Q06 et solution Q06, arbitrage Q08, droits écrits, preuves réellement consultées, contributeur/validateur/admin distincts, payload recalculé après modification et respect des 65 536 octets. Soumission, revue, validation, autorisation et publication restent des opérations distinctes. **En l’état : ne pas soumettre et ne pas publier.**
