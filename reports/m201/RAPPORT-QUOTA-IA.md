# M201 — Contrat GET/POST du quota IA

## 1. Verdict du commit de rapport `906ac7489ada456abcd04c223e982bba31a8a303`

**PARTIELLE sur ce SHA.** Le contrat fonctionnel M201 est validé : M201, M180, Child Path, M175 et L3 M170-B2 sont verts en push et en pull_request. Les huit runs applicatifs du SHA candidat `5c071804864aca02f9b7d4d6098bbabebb7cf3e6` étaient également tous verts.

Sur le présent commit, sept runs sur huit sont verts, mais le run pull_request M199 `53235801662` échoue dans un test Chromium historique hors périmètre (108/109, aucun skip). Ce résultat est conservé sans skip ni relance artificielle ; le verdict du SHA final de l’addendum sera consigné dans la PR #90. Le check Cloudflare externe reste rouge et la CI globale n’est pas présentée comme verte.

## 2. Références et gouvernance

- Branche : `vibe/m201-ai-quota-contract-47ef92`.
- Base : M200 `ff563f75e28c71ee67a8c74b1ec18c1c7518aefa`.
- PR draft : [#90](https://github.com/Valarkh/flamquiz/pull/90), cible `vibe/m200-p9-r4-revisions-47ef92`.
- SHA candidat examiné : `5c071804864aca02f9b7d4d6098bbabebb7cf3e6`.
- Les branches et PR M199/M197/M200 n’ont pas été modifiées. `main` et `preserved/` sont intacts.
- Aucun merge, aucun déploiement volontaire, aucune suppression de test ou de fichier et aucun skip ajouté.

## 3. Investigation initiale

### 3.1 Routes et appelants réels

| Route | Implémentation et appelants | Nature |
|---|---|---|
| `GET /profiles/:id/ai/quota` | `backend/src/app.js`, `aiGenerations.getQuota()` ; `runtime/src/runtime.js:getAiQuota()` ; `runtime-app/src/main.js:refreshAiQuota()` à l’ouverture invité/enfant et après changement de quota | Consultation du solde |
| `POST /profiles/:id/ai/quiz` | `backend/src/app.js`, `aiGenerations.generate()` ; runtime `generateQuiz()` et contrôleur photo natif | Intention, réservation, fournisseur, publication et débit selon le résultat |
| `GET /profiles/:id/ai/quiz/:generationId` | `aiGenerations.getGeneration()` et runtime `getAiGeneration()` | Lecture d’un résultat existant, pas une nouvelle génération |
| `GET /profiles/:id/ai/metrics` | `aiGenerations.getMetrics()` et runtime `getAiMetrics()` | Lecture technique distincte, interdite dans les scénarios E2E « sans IA » conservés |

Aucune Edge Function Supabase ne porte ces routes : l’inventaire `backend/supabase` ne contient aucune implémentation `/ai/quota`. Le service est le backend Node `createApp()`, avec PostgreSQL pour `ai_generations`, `profile_ai_usage` et `guest_ai_allocations`.

### 3.2 Authentification et autorisations constatées

`authenticator.authorize()` exige une session authentifiée, un appareil enrôlé et actif, une famille et un profil actif dans cette famille. Un adulte finalized de la famille et le profil invité sont donc autorisés pour leur propre profil. Un autre profil/famille est refusé ; une session ou un appareil révoqué est refusé ; un profil supprimé reçoit `PROFILE_DELETED`.

Le GET revérifie le statut de session/appareil dans sa transaction de lecture. Les compteurs acceptés côté navigateur ne sont jamais une autorité : le solde est calculé côté serveur.

### 3.3 Protections de génération existantes

- réservation et débit dans `profile_ai_usage` ou `guest_ai_allocations` ;
- concurrence limitée par `maxConcurrent` et statuts `accepted`, `running`, `outcome_unknown` ;
- idempotence par `(family_id, profile_id, generation_id)` et empreinte de requête ;
- publication, état `completed` et débit dans une transaction ;
- échec certain ou source inutilisable : libération de la réservation, sans débit ;
- issue incertaine : réservation conservée pour éviter une double consommation ;
- backfill invité historique : `greatest(3, débité + réservé)`, qui absorbe un dépassement sans créer de crédit.

### 3.4 Décisions produit et contrats applicables

- `reports/P9-R1-REVUE-FAISABILITE-TECHNIQUE.md` : `GET /profiles/:id/ai/quota` est autorisé à « Invité ou adulte du profil » et distinct de l’exécution IA ; `POST /ai/quiz` reste soumis au gate de génération.
- `architecture/M170B2-ARCHITECTURE-QUOTA-INVITE-ANTI-ABUS.md` : le GET retourne le type de quota, les unités et l’état de transfert ; aucun compteur client n’est accepté ; réservation/libération/débit et idempotence restent côté serveur.
- `architecture/M170B-DECISIONS-PRODUIT-ET-CADRAGE-B0.md` : trois générations invité, erreurs techniques non débitées et solde conservé au rattachement.
- `reports/M170B2-RAPPORT-20261229.md` : le GET retourne le solde courant, distinct de l’instantané de conversion.
- `reports/m197/RAPPORT-FINAL.md` et `reports/m200/RAPPORT-P9-R4.md` : les anciens tests confondaient à tort toute requête `/ai` avec une génération.

## 4. Matrice du contrat retenu

| Opération | Rôle | Effet attendu | Autorisée ? |
|---|---|---|---|
| GET quota | Parent authentifié de la famille | Consultation du profil, sans écriture ni débit | Oui, pour un profil actif de sa famille |
| GET quota | Profil enfant/invité authentifié | Consultation de son propre solde | Oui, avec session et appareil actifs |
| GET quota | Anonyme, autre famille, session/appareil révoqué | Aucun solde exposé | Non : 401/403 selon le cas ; profil supprimé : 410 |
| POST génération | Profil autorisé | Réservation puis génération ; débit seulement après publication réussie | Oui, selon quota, concurrence et idempotence |
| POST génération échouée | Profil autorisé | Libération si échec certain ; aucune consommation ; réservation conservée si issue incertaine | À préserver |
| POST génération concurrente | Même profil | Une seule réservation dans la limite et un seul appel fournisseur dans le scénario L3 | Oui, avec refus 409/429 selon le cas |
| GET résultat `/ai/quiz/:id` | Profil autorisé | Lecture d’un résultat existant | Oui, sans nouvelle génération |
| POST/PUT/PATCH/DELETE sur `/ai/quota` | Quelconque | Aucun effet | Non : 405 et `Allow: GET` |
| GET sur `/ai/quiz` sans identifiant | Quelconque | Aucune génération | Non : 405 et `Allow: POST` |
| OPTIONS | Préflight CORS autorisé | Réponse de préflight sans opération métier | Oui, uniquement le mécanisme CORS global |

Le contrat 1–8 questions et le fallback strict à 8 sont inchangés : `expectedQuestionCount === 8` est toujours appliqué dans `backend/src/ai-generations.js`.

## 5. Corrections réelles

### 5.1 GET réellement read-only

Avant M201, `getQuota()` prenait des verrous et appelait `lockGuestAllocation()`, qui pouvait insérer une allocation manquante. Cela contredisait une consultation sans modification, même si le solde affiché était correct.

Corrections :

- `backend/src/guest-quota.js` : nouvelle lecture `readGuestAllocation()` qui joint l’allocation existante et calcule à la volée le backfill historique sans `INSERT` ni `FOR UPDATE` ;
- `backend/src/ai-generations.js` : `getQuota()` utilise `withTransaction(..., { readOnly: true, repeatableRead: true })`, des SELECT simples et une revérification de session sans verrou d’écriture ;
- le chemin POST conserve `lockGuestAllocation()`, les verrous, la réservation et le backfill transactionnel. Une allocation absente est donc toujours persistée au moment d’une génération autorisée, pas pendant une consultation.

### 5.2 Méthodes et assertions E2E

- `backend/src/app.js` : gardes 405 avec `Allow: GET` sur `/ai/quota` et `Allow: POST` sur `/ai/quiz`.
- `runtime-app/test/integrated/ai-request-contract.js` : helper commun qui autorise uniquement `GET /profiles/:uuid/ai/quota` dans les scénarios sans génération ; tout POST, autre route `/ai` ou appel fournisseur reste un échec.
- M180, Child Path et M175 enregistrent désormais `{ method, url }` et utilisent ce helper au lieu d’exiger une liste vide. Les assertions SQL d’absence de génération/débit et les contrôles d’appels externe restent en place.

### 5.3 Preuves L3 ajoutées

`tests/l3/m170b2.test.js` ajoute le scénario 6 :

- deux GET identiques sans variation de `guest_ai_allocations`, `profile_ai_usage` ou `ai_generations` ;
- refus anonyme 401 et inter-profil 403 ;
- 405/`Allow` pour POST, PUT, PATCH, DELETE sur le quota et GET sur la génération ;
- backfill historique visible sans insertion pendant le GET ;
- persistance et débit uniquement lors du POST suivant.

Le scénario de concurrence existant attend désormais explicitement le démarrage de l’unique appel fournisseur avant d’asserter `calls === 1`. Le 429 peut légitimement arriver avant ce démarrage ; l’assertion et le résultat final `[200, 429]` sont conservés, sans timeout arbitraire ajouté.

## 6. Fichiers modifiés

- `backend/src/ai-generations.js`
- `backend/src/app.js`
- `backend/src/guest-quota.js`
- `runtime-app/test/integrated/ai-request-contract.js` (nouveau)
- `runtime-app/test/integrated/m180.e2e.test.js`
- `runtime-app/test/integrated/child-path.e2e.test.js`
- `runtime-app/test/integrated/m175.e2e.test.js`
- `tests/l3/m170b2.test.js`
- `.github/workflows/m197-p9-r2-photo.yml`
- `.github/workflows/m199-offline-shell.yml`
- `.github/workflows/m200-p9-r4-revisions.yml`
- `.github/workflows/m201-ai-quota-contract.yml` (nouveau)
- `reports/m201/**`

## 7. Résultats avant/après

| Référence | M180 | Child Path | M175 | L3 M170-B2 | Commentaire |
|---|---:|---:|---:|---:|---|
| M200 `ff563f7` | 9/11 | 1/5 | non exécuté ici | non exécuté ici | Ancienne interdiction de tout `/ai` |
| M201 `0ff4f79` | **11/11** | **5/5** | **6/6** | chemin CI incorrect | Correction E2E démontrée ; diagnostic L3 absent |
| M201 `4a8a74d` | **11/11** | **5/5** | **6/6** | 5/7 | Nouveau test read-only vert ; course de synchronisation du test concurrent |
| M201 `5c07180` | **11/11** | **5/5** | **6/6** | **7/7** | Tous les runs applicatifs verts |

Le premier échec de chemin CI a aussi conduit à ajouter `countsComplete` et un diagnostic obligatoire lorsqu’un TAP est absent ou incomplet, afin d’éviter un faux vert de résumé.

## 8. Preuves CI du SHA candidat `5c071804864aca02f9b7d4d6098bbabebb7cf3e6`

| Workflow | Push | Pull request |
|---|---|---|
| M201 | [53235117156](https://github.com/Valarkh/flamquiz/actions/runs/53235117156) — success | [53235122906](https://github.com/Valarkh/flamquiz/actions/runs/53235122906) — success |
| M197 | [53235117160](https://github.com/Valarkh/flamquiz/actions/runs/53235117160) — success | [53235122859](https://github.com/Valarkh/flamquiz/actions/runs/53235122859) — success |
| M199 | [53235117159](https://github.com/Valarkh/flamquiz/actions/runs/53235117159) — success | [53235122919](https://github.com/Valarkh/flamquiz/actions/runs/53235122919) — success |
| M200 | [53235117168](https://github.com/Valarkh/flamquiz/actions/runs/53235117168) — success | [53235122956](https://github.com/Valarkh/flamquiz/actions/runs/53235122956) — success |

Tous les résumés portent le même `headSha`, le bon `runId` et `runAttempt: "1"`.

### 8.1 Compteurs dans les deux événements

- L3 M170-B2 : **7/7**, dont le nouveau scénario read-only ;
- M180 : **11/11** ; Child Path : **5/5** ; M175 : **6/6** ;
- P9-R2 natif/legacy : **13/13 et 6/6** ; P9-R4 : **1/1** ; M166 : **6/6** ;
- M168 L3/E2E : **30/30 et 8/8** ; M170-B2 E2E : **2/2** ;
- Runtime : **185/185** ; backend : **219/219** ; application : **98/98** ;
- Chromium historique : **109/109** ; shell M199 : **12/12** ; M169 : **8/8** ;
- build Vite : réussi ; skips : **0**.

Preuves copiées : [candidat-5c07180](preuves/candidat-5c07180/). Vérifications effectuées : **198/198 entrées SHA-256 valides dans 16 manifestes locaux** et **138 fichiers texte scannés, 0 finding**.

### 8.2 Contrôles locaux

- `npm run check` backend : réussi ;
- `node --test test/guest-quota.test.js` : **2/2** ;
- helper GET/POST : **4/4** contrôles ;
- syntaxe `node --check` des fichiers modifiés : réussie ;
- quatre YAML et **38 blocs Bash** validés ;
- scan initial des 12 fichiers modifiés puis du test L3 : **0 finding**.

Les tests L3/E2E fonctionnels sont exécutés sur runners GitHub avec Supabase/PostgreSQL jetables. Aucun Chromium ou Supabase local n’a été utilisé après la saturation de processus du sandbox.

## 9. Sécurité des artefacts

Motifs recherchés : clés Supabase, JWT, clés privées, tokens GitHub, URL avec identifiants et affectations sensibles. Les TAP intégrés bruts et fichiers d’environnement restent dans le répertoire privé éphémère du runner ; seuls les résumés et diagnostics assainis sont publiés. Le nouveau workflow n’utilise ni `npx supabase start` brut ni `$GITHUB_ENV`.

Registres : [manifeste global SHA-256](preuves/SHA256SUMS) et [vérification de sécurité](preuves/verification-securite.json). Après l’ajout des preuves du commit de rapport, le scan consolidé couvre **288 fichiers texte, 0 finding** ; les 8 logs GitHub du commit de rapport sont aussi scannés avec 0 finding. Le manifeste global régénéré après cet addendum vérifie **397/397 entrées** ; les **32 manifestes locaux** cumulent **396/396 entrées valides**.

Limites : journaux privés détruits avec le runner, contenu binaire des PNG et journaux Cloudflare externes non couverts par le scan texte. Aucune conclusion d’absence globale de fuite n’est tirée hors du périmètre examiné.

## 10. Tests non exécutés, non applicables et limites

- **Cloudflare : NON VALIDÉ et hors périmètre.** Sur le SHA candidat, le [build `24887f04-c78a-40f8-b3aa-db11df0030cd`](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/24887f04-c78a-40f8-b3aa-db11df0030cd) est en échec. Sur le commit de rapport `906ac748…`, le [build `25c46d0f-5588-497c-8b69-d809c1d73e40`](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/25c46d0f-5588-497c-8b69-d809c1d73e40) est également en échec. La CI globale n’est donc pas déclarée verte.
- **Fournisseur IA externe réel : NON UTILISÉ.** Les preuves utilisent les simulateurs loopback existants ; aucun achat, secret externe ou appel payant.
- **M177/M178 : NON EXÉCUTÉS dans M201.** Leur ancien filtre `/ai` n’a pas été modifié, car le périmètre demandé est M180/Child Path avec M175 en non-régression. Le même arbitrage devra leur être appliqué lors de leur prochaine mission.
- **Appareil physique : NON APPLICABLE / NON EXÉCUTÉ.** Les preuves sont Chromium et L3 sur runners.
- **Contrat de questions, fallback, photo M197, révisions M200, shell M199, progression M165, Google OAuth : non modifiés.** Leurs suites demandées étaient vertes sur le SHA candidat ; l’échec Chromium ultérieur du commit de rapport est documenté en section 11 sans être masqué.

## 11. Addendum du commit de rapport `906ac7489ada456abcd04c223e982bba31a8a303`

### 11.1 Runs définitifs et identité

| Workflow | Push | Pull request |
|---|---|---|
| M201 | [53235795083](https://github.com/Valarkh/flamquiz/actions/runs/53235795083) — success | [53235801690](https://github.com/Valarkh/flamquiz/actions/runs/53235801690) — success |
| M197 | [53235795091](https://github.com/Valarkh/flamquiz/actions/runs/53235795091) — success | [53235801659](https://github.com/Valarkh/flamquiz/actions/runs/53235801659) — success |
| M199 | [53235795116](https://github.com/Valarkh/flamquiz/actions/runs/53235795116) — success | [53235801662](https://github.com/Valarkh/flamquiz/actions/runs/53235801662) — **failure** |
| M200 | [53235795106](https://github.com/Valarkh/flamquiz/actions/runs/53235795106) — success | [53235801669](https://github.com/Valarkh/flamquiz/actions/runs/53235801669) — success |

Les huit runs sont terminés en tentative 1 et leur `headSha` API ainsi que les résumés d’artefacts correspondent à `906ac7489ada456abcd04c223e982bba31a8a303`. Le SHA de merge pull_request est `ad004cc4aed9ce924b274d2806d90ebf61bb4730`, dont les parents sont la base M200 `ff563f75e28c71ee67a8c74b1ec18c1c7518aefa` et le head M201. `git diff --quiet 906ac748… ad004cc4…` retourne 0 : les arbres testés en push et en pull_request sont identiques.

### 11.2 Résultats et échec conservé

Les compteurs M201 restent, dans les deux événements : L3 M170-B2 **7/7**, M180 **11/11**, Child Path **5/5**, M175 **6/6**, tous avec `countsComplete: true` et zéro skip. Les autres suites intégrées sont également vertes : M168 **30/30 et 8/8**, M170-B2 E2E **2/2**, P9-R2 **13/13 et 6/6**, P9-R4 **1/1**, M166 **6/6**, M169 **8/8**. Runtime **185/185**, backend **219/219**, application **98/98**, shell M199 **12/12** et builds Vite sont verts dans les deux événements.

L’unique échec est le test `HOME-NATIVE-V1 L2 : rechargement avec API indisponible, copie locale explicitement non revalidée` (`runtime-app/test/home-native.e2e.test.js:672`) dans le job `historical-l2` du run pull_request `53235801662` : **108/109, 1 échec, 0 skip**. À la ligne 680, `locator('#child-picker').waitFor()` expire après 30 s après `page.reload()`. Le même test est vert dans le run push `53235795116` sur le même arbre, ainsi que dans les deux runs du SHA candidat. Le commit `906ac748…` ne modifie que `reports/m201/**` et aucun fichier `backend`, `runtime-app`, `tests` ou `.github` par rapport au candidat.

La cause racine de ce timeout n’est **pas démontrée**. L’artefact historique contient le TAP et le build, mais aucune capture ou trace console permettant d’établir une cause applicative ou environnementale. Aucune modification du test, du timeout, du service worker ou du produit n’est donc justifiée dans M201. Cet aléa reste un risque ouvert et empêche de déclarer ce SHA entièrement validé.

### 11.3 Artefacts et sécurité

Preuves copiées : [livraison-906ac74](preuves/livraison-906ac74/). Les **16 manifestes locaux, 198/198 entrées SHA-256** sont valides, y compris ceux du run en échec. Les résumés intégrés portent le bon `headSha`, `runId` et `runAttempt`. Le scan texte couvre **138 fichiers d’artefacts et 8 logs GitHub complets**, avec **0 finding** pour les catégories documentées en section 9. Les limites restent les journaux privés détruits avec le runner, le contenu binaire des PNG et les logs Cloudflare externes.

### 11.4 Verdict de ce SHA et suite

**PARTIELLE pour `906ac748…`** : le contrat M201 et ses validations propres sont validés, mais la non-régression Chromium n’est pas verte dans les deux événements et Cloudflare reste en échec. Le présent addendum ne change ni le code ni les tests. Le SHA final, ses nouveaux runs push/pull_request, le hash du diff et le verdict actualisé seront consignés dans la description de la PR #90, car un fichier ne peut pas contenir le SHA de son propre commit sans le modifier.
