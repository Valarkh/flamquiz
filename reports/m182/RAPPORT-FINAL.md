# M182 — Industrialiser l’intégration du catalogue pédagogique préproduit

## 1. Identité et statut

- Date : 2026-12-31.
- Branche : `integration/progression-hardening-m171-20261229`.
- Base vérifiée locale et distante : `f2650a75f591c446c41d2e911cbef7efe4e1fea7` (M181).
- Contrat ajouté : `editorialImportContractVersion: 1`.
- Statut : implémentation technique additive et preuves locales terminées. Le SHA final et les deux workflows CI sont rapportés dans la livraison Git ; ils ne sont pas déduits des runs M181 ni des seuls tests locaux.
- Aucune migration SQL, aucun merge, aucune PR, aucun déploiement et aucune publication de contenu pédagogique réel.
- `main`, `preserved/`, les règles de progression/récompenses et les contenus M177 n’ont pas été modifiés.

## 2. Réalisé

1. **Audit initial** dans `reports/m182/AUDIT-INITIAL.md` : formats M174/M177/M178/M180/M181, persistance, limite de 64 Kio, champs perdus et absence de leçon canonique de 5e.
2. **Contrat éditorial versionné** dans `docs/editorial/CONTRAT-IMPORT-M182.md` : identité pays/programme, objectifs, attendus officiels, prérequis, notions, compétences, cours progressif, définitions, méthodes, exemples, erreurs, exercices, révisions, évaluation, approfondissements, questions, sources, droits, statuts et versions.
3. **Compilateur pur fail-closed** dans `runtime/src/editorial-import.js` :
   - schéma et champs inconnus refusés ;
   - identifiants et doublons exacts contrôlés ;
   - références notion/compétence/source/structure vérifiées ;
   - réponse unique et choix existants obligatoires ;
   - versions de contenu et de question contrôlées avec `previousBatch` ;
   - catalogue canonique obligatoire ;
   - champs privés refusés, y compris imbriqués ;
   - SIMPLE par défaut journalisé, enrichissements M177/M178 réutilisés ;
   - erreurs stables avec `contentId` et `field`, sans exception sur les structures imbriquées mal formées.
4. **CLI local** dans `backend/scripts/import-editorial.mjs` : lecture JSON, validation, rapport, bindings et précédent lot. Aucun réseau, aucune IA, aucune commande de soumission ou de publication. Un candidat bloqué reçoit `submission: null` ; la sortie ne peut pas écraser une entrée.
5. **Binding en deux temps** : `RESOURCE_BINDING_REQUIRED` tant que l’identité M174 réelle de la ressource est absente, puis `bindEditorialResources()` produit les liens M180 exacts. L’outil ne vérifie pas le binding en ligne ; M180 le revérifie à la résolution.
6. **Préservation additive M174** : `editorialImportContractVersion`, `editorialContent` et les champs de question traversent submission, détail curateur, normalisation et publication. Les métadonnées éditoriales participent aux hashes de version. Les anciens payloads sans additions restent acceptés.
7. **Documentation opérationnelle** : guide d’utilisation et règles de validation dans `docs/editorial/`, avec séparation validation technique / candidat / revue humaine / droits / autorisation.
8. **Preuve intégrée réelle** dans `tests/l3/m182.test.js` sur Auth et PostgreSQL, avec deux familles, un second profil, contributeur et validateur indépendants, provider IA piégé et trousseau Ed25519 jetable M181.
9. **CI** : `tests/l3/m182.test.js` ajouté à HOME-NATIVE-V1 sans retirer aucune suite ; les nouveaux tests runtime sont découverts par les deux workflows et les nouveaux tests backend par HOME-NATIVE-V1.

## 3. Fichiers modifiés

- `.github/workflows/home-native-v1.yml`
- `backend/package.json`
- `backend/scripts/import-editorial.mjs` — nouveau
- `backend/src/catalogue-authorizations.js`
- `backend/src/catalogue-curator.js`
- `backend/test/m182-catalogue-contract.test.js` — nouveau
- `backend/test/m182-import-cli.test.js` — nouveau
- `docs/DECISIONS.md`
- `docs/ROADMAP.md`
- `docs/editorial/CONTRAT-IMPORT-M182.md` — nouveau
- `docs/editorial/GUIDE-IMPORT-M182.md` — nouveau
- `docs/editorial/REGLES-VALIDATION-M182.md` — nouveau
- `reports/m182/AUDIT-INITIAL.md` — nouveau
- `reports/m182/RAPPORT-FINAL.md` — nouveau
- `runtime/package.json`
- `runtime/src/editorial-import.js` — nouveau
- `runtime/test/m182-editorial-import.test.js` — nouveau
- `tests/fixtures/m182/synthetic-batch.js` — nouveau
- `tests/l3/m182.test.js` — nouveau

## 4. Preuves locales obtenues

| Contrôle | Résultat final |
|---|---:|
| Tests runtime M182 ciblés | 16/16 |
| Tests backend M182 CLI + contrat catalogue | 9/9 |
| Backend L1 complet | 206/206 |
| Runtime L1 HOME avec test prototype hors ligne | 187/187 |
| Runtime L1 second workflow | 169/169 |
| Application L1 | 64/64 |
| Générateur runtime du second workflow | 15/15 |
| Build Vite | 84 modules, succès |
| Chromium L2 applicable | 88/88 |
| L3 complet du workflow HOME, M182 inclus | 137 tests : 136 réussites, 0 échec, 1 skip préexistant M170-B1 |
| Nouveau L3 M182 seul sur stack neuve | 6/6 TAP, cinq scénarios métier |
| Non-régression liée M174/M180/M181 | 28/28 |
| Intégrations M166/M169/M174/M175/M177/Child Path/M178/M180 | 56/56 |
| Frontières progression/récompenses | 40/40 |
| Canari de clé privée dans configuration et bundle | absent |

Détail des intégrations : M166 6/6, M169 6/6, M174 7/7, M175 6/6, M177 9/9, Child Path 5/5, M178 6/6, M180 11/11.

Le scénario M182 démontre :

- aucun appel IA, aucune génération et aucun débit de quota pendant import, curation technique de fixture et résolution ;
- aucune autorisation créée par le compilateur ou par une submission/revue avant `PUBLIER` ;
- refus des portées privées racines et imbriquées ;
- publication manuelle de la ressource synthétique, injection de ses identités réelles puis publication manuelle de la source ;
- conservation du cours, des sources, du feedback ciblé, de la classification et des liens M180 dans le détail curateur et le payload publié ;
- résolution M180 idempotente, privée au profil et signée avec `revisionKeyringContractVersion: 1` ;
- isolation des documents et grants entre deux familles et entre deux profils ;
- révision comptée séparément (`metrics.rev`/`revisionDays`) sans modification de la leçon source, des étoiles, des badges ou des acquis ;
- nouvelle `quizVersion` avec le même `quizId`, anciennes lignes `attempts` et entrée d’historique strictement inchangées ;
- révocation de la ressource bloquant les nouvelles résolutions sans effacer les tentatives ;
- grant déjà signé encore vérifiable selon les règles M180/M181, puis nettoyage par révocation des fixtures ;
- stack native loopback arrêtée et détruite, clés temporaires supprimées, captures et locks régénérés restaurés ou retirés.

Aucune mesure de latence ou de coût fournisseur n’est revendiquée : le provider piégé est resté à zéro appel. Les coûts de préparation humaine et les coûts d’utilisation ne sont pas confondus.

## 5. Non réalisé et limites

- **Aucun contenu réel de mathématiques de 5e n’a été rédigé ou importé.** `LESSON_CATALOGUE` ne contient aucune leçon de 5e et les profils ne proposent pas ce niveau. Un vrai lot reste bloqué avec `CANONICAL_LESSON_NOT_FOUND` jusqu’à un apport canonique séparé.
- Le cours éditorial complet est conservé et visible pour la revue, mais M182 ne crée pas un nouveau lecteur de cours enfant et ne démontre pas l’affichage pédagogique de toutes ses sections dans l’interface existante.
- La version 1 accepte uniquement `single-choice`, 1 à 50 questions par contenu et une enveloppe M174 d’au plus 65 536 octets. Les lots plus volumineux doivent être découpés. Une ressource ne peut pas porter de lien correctif sortant en version 1.
- Le compilateur contrôle la structure et les références, pas l’exactitude pédagogique, le niveau scolaire, l’ambiguïté, la qualité des distracteurs, le contenu distant des sources, leur indépendance réelle ou les droits juridiques.
- La détection de doublons exacts ne détecte pas toutes les paraphrases sémantiques.
- M174 vérifie l’enveloppe additive et sa conservation, mais ne remplace pas la validation complète du lot par le compilateur ni la revue humaine M174.
- Un binding est une déclaration de l’appelant jusqu’à la résolution M180 ; l’outil ne prétend pas vérifier son autorisation en ligne.
- Une révocation en ligne bloque les nouvelles résolutions, mais ne révoque pas rétroactivement un grant déjà signé. Celui-ci suit son expiration et l’état de sa clé, avec la limite M180/M181 existante de 24 h et la fenêtre entre synchronisations.
- Aucune validation avec des secrets hébergés, des appareils physiques ou un environnement de production. Aucun déploiement n’a été effectué.
- Les seules publications M174 du test sont des fixtures `TEST SYNTHÉTIQUE M182 — NE PAS PUBLIER` dans une stack jetable détruite. Aucun contenu réel n’a été soumis, approuvé ou publié.
- Les anciens tests photo/P9 historiquement exclus ne sont pas transformés en audit transversal ; le L2 exécuté est le périmètre applicable de la CI, avec exclusion `p9-r2-photo.e2e.test.js`.

## 6. CI sur le SHA final

Les liens des workflows HOME-NATIVE-V1 et Progression/runtime sur le SHA final sont fournis dans la livraison Git. Les runs M181 `52972640806` et `52972640813` restent des preuves historiques de la base, pas des preuves M182.
