# M180 — Révisions pédagogiques préproduites et sans IA à la demande

## 1. Statut et conclusion

- Branche unique : `integration/progression-hardening-m171-20261229`.
- Base M179 vérifiée : `4dc10a1bd195cb3defe5b1e50ac6d58074634c2f`.
- Rapport préparé le `2026-12-31` ; dernier horodatage de consultation : `2026-12-31T12:34:24.121Z`.
- Aucun merge, aucune PR, aucune nouvelle branche, aucun déploiement et aucun changement de service hébergé.
- `main`, `preserved/` et les contenus réels de `reports/m177/` ne sont pas modifiés.
- Aucun contenu réel M177 n'a été soumis, approuvé ou publié. Il reste en attente de validation humaine pédagogique et de confirmation des droits.

**Conclusion technique :** le parcours enfant M179 qui appelait une génération IA après acceptation est remplacé, pour les nouvelles révisions M180, par la résolution de ressources correctives préproduites, versionnées et autorisées. Le vrai backend HTTP, PostgreSQL, GoTrue, le runtime, Chromium et l'iframe legacy sont utilisés avec des fixtures synthétiques isolées. Le parcours ne consomme aucun quota IA et ne fait aucun appel fournisseur.

**Conclusion pédagogique et juridique :** aucun contenu réel n'est validé par ces tests. Les fixtures portent le marqueur `TEST SYNTHÉTIQUE M180 — STACK JETABLE` et des comptes `@example.test`. Elles ne deviennent pas du contenu de production.

Le SHA final, le diff commité et les deux exécutions CI sur ce SHA sont consignés dans la livraison Git de session, distinctement des résultats locaux ci-dessous.

## 2. Contrats livrés

### 2.1 Lien entre erreur, notion et ressource

Le contrat additif `revisionResourceContractVersion: 1` introduit :

- `revisionLinks[]` sur une source : `sourceQuestionId`, `sourceQuestionVersion`, `notionId`, `competencyId`, `explanation` et `resource` ;
- `resource` : `scope`, `quizId`, `quizVersion` et `questionIds` ;
- `revisionResource` sur le quiz privé matérialisé, qui conserve le lien exact utilisé.

Une source officielle ne peut référencer qu'une ressource officielle. Une source personnelle peut référencer une ressource officielle ou une ressource du même périmètre famille/profil. Les liens traversent la normalisation M174 et entrent dans les empreintes de version. Les anciens payloads sans ces champs conservent leur normalisation et leur hash historiques.

Une ressource officielle doit être publiée avant la source qui référence sa version exacte. Une auto-référence directe est impossible sans dépendance circulaire de hash ; les fixtures utilisent donc deux publications M174 distinctes, ressource puis source.

### 2.2 Résolution serveur sans IA

Nouvelle route profil-scopée :

```text
POST /profiles/:id/revision-resources/resolve
```

Elle est indépendante de `ai-generations.js`, de `/profiles/:id/ai/quiz`, du fournisseur et des quotas.

- Sans lien : `status: "unavailable"`, raison explicite, aucune matérialisation et aucun fallback génératif.
- Source ou ressource officielle révoquée : refus `REVISION_SOURCE_NOT_AUTHORIZED` ou `REVISION_RESOURCE_NOT_AUTHORIZED`.
- Source personnelle étrangère : `REVISION_SOURCE_NOT_FOUND`.
- Ressource disponible : revalidation de la source, de la ressource, des versions, des questions et des autorisations, puis matérialisation idempotente d'un quiz privé déterministe `revision-m180-<48 hex>`.
- Le quiz matérialisé porte `quizType: "revision"`, `rev: true`, `lessonId: null`, `profileId`, `revisionOf` et `revisionResource`.
- Questions, médias M177, `feedbackByChoice`, provenance et `transferCheck` sont conservés.

Aucune migration SQL n'est nécessaire : `quiz_versions` et `profile_documents` sont réutilisés. Les documents M180 sont immuables hors champ mutable `best` ; le pont legacy ne les republie pas.

L'ancienne API IA M179 demeure hors du parcours enfant pour éviter une rupture sans rapport. Le chemin enfant M180 n'appelle ni `generateQuiz(..., revisionOf)` ni `POST /profiles/:id/ai/quiz`.

### 2.3 Autorisation hors ligne signée

Le hors ligne ne repose jamais sur le seul cache. Une autorisation Ed25519 lie :

- le profil ;
- la source, sa version, sa question et le hash de son payload ;
- la ressource, sa version, son hash complet, les questions choisies et le hash du bundle ;
- le quiz privé matérialisé, sa version et son hash ;
- `keyId`, `grantId`, `issuedAt` et `expiresAt`.

La durée est bornée par `MAX_REVISION_OFFLINE_GRANT_MS = 24 h`. `REVISION_OFFLINE_TTL_MS` configure une durée positive inférieure ou égale à ce maximum ; la CI utilise une heure. La clé privée `REVISION_OFFLINE_PRIVATE_KEY` reste serveur. Seule la clé publique est écrite dans `revisionResources.publicKey`.

Le générateur de configuration accepte une clé publique seule, dérive une clé publique si la privée est présente dans l'environnement de build et refuse une paire incohérente. La clé privée n'est jamais sérialisée.

Comportement :

- en ligne sans signer configuré : résolution unsigned possible, mais aucune ouverture hors ligne ;
- hors ligne : grant signé valide obligatoire ;
- cache seul, grant expiré, autre profil, version/hash altéré ou signature invalide : refus ;
- erreur ou révocation reçue en ligne : pas de repli sur le cache et purge de l'entrée ;
- tentative et historique déjà terminés : conservés après révocation.

**Limite fondamentale :** un appareil ne peut pas connaître une révocation survenue après sa dernière synchronisation. La durée signée borne cette fenêtre à 24 h au maximum. À la reconnexion, la révocation serveur est prioritaire.

### 2.4 Parcours enfant et cache

Stockages profil-scopés :

```text
flamquiz.revision-resources.<profileId>
flamquiz.revision-pending.<profileId>
```

L'enfant peut choisir une question incorrecte, accepter ou ignorer la révision sans pénalité, lire l'explication préparée, rencontrer un état `unavailable` sobre, reprendre une acceptation interrompue et ouvrir la ressource en ligne ou avec un grant hors ligne valide. Aucun nouveau `flamquiz.ai-pending` n'est créé.

Les quiz matérialisés M180 sont exclus de « Mes quiz » et de leur cache ordinaire. Ils ne s'ouvrent qu'après résolution fraîche ou vérification du grant. `startNativeQuiz()` revalide également les sessions M180 reprises. Les révisions historiques M179 restent visibles et jouables.

Le service worker `public/legacy/revision-legacy-sw.js` :

- est enregistré uniquement à l'entrée dans un espace enfant lorsque la clé publique M180 est configurée, jamais lors de la découverte initiale ;
- utilise le scope `/legacy/` et le cache statique `flamquiz-legacy-m180-v1` ;
- applique network-first puis cache aux seules ressources legacy déjà mises en cache ;
- ne cache ni shell parent, ni Supabase, ni `/profiles/*`, ni API, ni fournisseur.

Le rechargement complet du shell parent sans réseau demeure une limite existante. La preuve M180 couvre l'ouverture hors ligne de l'iframe legacy dans une session applicative déjà ouverte et les ressources statiques nécessaires. L'état de navigation du catalogue et la leçon sélectionnée sont conservés à travers les rendus asynchrones afin qu'un rafraîchissement ne supprime pas les quiz affichés.

### 2.5 Feedback, transfert, progression et récompenses

- Bonne réponse : confirmation et explication.
- Mauvaise réponse : bonne réponse révélée immédiatement et feedback propre au choix.
- La première réponse incorrecte demeure incorrecte.
- Le transfert est distinct ; sa correction n'est pas envoyée au client avant évaluation.
- La révision ne modifie pas le résultat initial, ne compte pas comme réussite de la leçon source et ne donne ni maîtrise certifiée, ni étoile, ni record.
- Les règles M176, les seuils et les acquis historiques ne sont pas modifiés.

## 3. Preuves locales sur le code final

Environnement : stacks Supabase natives jetables loopback, PostgreSQL et GoTrue réels, backend HTTP réel, Chromium/Playwright et iframe legacy réels. Pour M180, `AI_PROVIDER`, `AI_API_KEY` et `AI_MODEL` sont vides, `AI_RUNTIME_PROVIDER=unconfigured`, et un piège HTTP loopback fait échouer le test si une requête fournisseur est tentée.

| Suite | Résultat final |
|---|---:|
| Backend L1 | 197/197 |
| Runtime L1 Home avec offline M153 | 167/167 |
| Runtime du second workflow | 149/149 |
| Application L1 | 56/56 |
| Runtime-config, inclus ci-dessus et exécuté seul | 13/13 |
| Chromium L2 applicable HOME | 88/88 |
| L3 HOME complet | 124 réussites, 0 échec, 1 skip préexistant M170-B1, 125 tests |
| Intégrations HOME | 56/56 |
| Frontières progression/récompenses | 40/40 |
| Build application | 82 modules, succès |

Détail intégré : M166 6/6, M169 6/6, M174 7/7, M175 6/6, M177 9/9, Child Path 5/5, M178 6/6, M180 11/11.

La première exécution CI HOME-NATIVE-V1 [52966715999](https://github.com/Valarkh/flamquiz/actions/runs/52966715999) a échoué dans Child Path : un rendu asynchrone effaçait le bouton du quiz après sélection de la leçon. La conservation de l'état de navigation et de la sélection a été corrigée sans réécrire ce commit. Child Path a ensuite réussi trois exécutions ciblées consécutives (5/5 chacune), puis toute la séquence locale ci-dessus. Ce run initial n'est pas présenté comme un succès ; les liens des workflows sur le SHA final sont consignés dans la livraison Git.

### 3.1 Preuves M180 L3 — 8/8 groupes

`tests/l3/m180.test.js` couvre la publication M174 de la ressource puis de la source, la résolution signée idempotente, l'absence de ressource, la conservation de la première erreur, l'absence de récompense, le refus de cache seul/expiration/altération/autre profil, l'isolation des sources et ressources personnelles, l'immutabilité, la révocation et la conservation de l'historique.

### 3.2 Preuves M180 Chromium — 11/11 tests

`runtime-app/test/integrated/m180.e2e.test.js` démontre :

- ignorance sans résolution ni tentative ;
- ressource absente sans fallback ni faux succès ;
- acceptation en ligne, explication et grant vérifié ;
- absence du quiz matérialisé dans « Mes quiz » ;
- absence de service worker avant le choix du profil, puis scope `/legacy/` ;
- ouverture legacy hors ligne, feedback ciblé, transfert sans correction anticipée et première erreur conservée ;
- synchronisation ultérieure de la tentative avec zéro étoile/record et progression source inchangée ;
- refus d'un cache sans autorisation ;
- reprise pending sans `ai-pending` et sans double matérialisation ;
- catalogue officiel partagé mais matérialisations et grants privés ;
- révocation avec purge du cache et historique conservé ;
- zéro appel fournisseur, zéro quota, zéro requête externe et zéro erreur de page ;
- absence du candidat réel M177 dans `catalogue_submissions` ;
- révocation des sources synthétiques en fin de stack.

## 4. Suites complémentaires non vertes et limites de preuve

Ces résultats ne sont pas masqués par les suites HOME vertes :

- La tentative de **toute** la L2 Chromium, y compris `p9-r2-photo.e2e.test.js`, a produit 94 réussites et 3 échecs sur 97 tests. Les trois échecs attendent une iframe legacy automatique et un parcours photo que l'accueil natif marque déjà « En attente de revue et de l'intégration de P9-R6-D-B » sur la base M179. HOME exclut historiquement ce fichier ; ses 88 tests applicables sont verts. M180 ne prétend donc pas clore la compatibilité de cet ancien test.
- La L3 du workflow `ai-hardening-m171-integration.yml`, qui cible une autre branche, a produit 61 réussites, 5 échecs et 1 skip sur 67 tests. Les échecs viennent de l'inventaire historique figé à 54 tables alors que le schéma courant en contient 62, et de contrôles P9-R3 en cascade. M180 n'ajoute aucune table et ne modifie pas ces tests hors périmètre.
- Les anciens parcours intégrés M168/M170/P9-R3/R4 attendent également une ouverture automatique de l'iframe legacy ou des inventaires historiques. Ils ne sont pas présentés comme des régressions M180 résolues. P9-R5 intégré passe 2/2. La découverte P9-R4 sans service worker a été corrigée et vérifiée ; son étape ultérieure attend toujours l'ancienne iframe automatique.
- Aucune mesure sur appareil physique, aucun fournisseur externe et aucun coût réel ne sont revendiqués. Le coût variable par révision enfant est supprimé par conception pour ce parcours ; cela ne mesure pas les autres générations IA.
- La révocation hors ligne après la dernière synchronisation reste impossible à connaître jusqu'au retour réseau, dans la limite du grant. La rotation opérationnelle des clés et la restauration sur un nouvel appareil ne sont pas démontrées ici.

## 5. Fichiers ajoutés ou modifiés

- Backend : `backend/src/revision-resources.js`, `backend/src/revision-offline.js`, `backend/src/app.js`, `backend/src/server.js`, `backend/src/catalogue-authorizations.js`, `backend/src/documents.js`, `backend/package.json`.
- Contrat runtime : `runtime/src/revision-contract.js`, `runtime/src/revision-offline.js`, `runtime/src/runtime.js`, `runtime/src/config.js`, `runtime/src/session-protocol.js`, `runtime/src/claude-compat.js`, `runtime/src/guest-erasure.js`, `runtime/src/index.js`, `runtime/package.json`.
- Application : `runtime-app/src/main.js`, `runtime-app/src/revision-cache.js`, `runtime-app/public/legacy/revision-legacy-sw.js`, `runtime-app/scripts/write-runtime-config.mjs`.
- Tests : `runtime/test/m180-revision-contract.test.js`, `runtime/test/guest-erasure.test.js`, `runtime-app/test/unit/runtime-config-generator.test.js`, `runtime-app/test/integrated/m180.e2e.test.js`, `tests/l3/m180.test.js`, `tests/l3/catalogue-helpers.js`, `tests/fixtures/m180/synthetic-quiz.js`.
- CI : `.github/workflows/home-native-v1.yml` ajoute M180 L3/E2E, génère une clé jetable et exécute le parcours sans fournisseur. Le E2E M179 IA n'est plus appelé par HOME ; son test L3 reste présent. Le second workflow couvre les tests runtime par son glob existant.
- Documentation : `docs/ROADMAP.md`, `docs/DECISIONS.md`, `reports/m180/RAPPORT-FINAL.md`.

## 6. Validations encore nécessaires

Toute utilisation réelle exige des ressources préproduites relues pour exactitude, niveau, ambiguïté, distracteurs et explications, avec sources et droits confirmés, puis les validations indépendantes M174. La classification technique, les hashes, les grants et une CI verte ne valent ni validation pédagogique ni autorisation juridique. Aucun relecteur, aucune date de validation et aucune autorisation n'ont été inventés.
