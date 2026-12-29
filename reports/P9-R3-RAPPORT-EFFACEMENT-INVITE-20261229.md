# P9-R3 — Vérification technique de l’effacement d’un espace invité

- **Date :** 2026-12-29
- **Branche :** `vibe/p9-r3-guest-erasure-634a74`
- **Baseline :** `prep/p9-r3-guest-erasure-20261229` @ `4f0c481db1257e42be097105fc7949fa74dd6652`
- **Parent de la baseline :** `6e6f814573476731966eeed24500d8bd0725fbce`
- **Commit des preuves :** `a6393d84d147e18c28217f42ed17467d7be31a79`
- **Parent du commit des preuves :** `4f0c481db1257e42be097105fc7949fa74dd6652`
- **CI des preuves :** run `52506450160`, **success**, HEAD `a6393d84d147e18c28217f42ed17467d7be31a79`
- **Durcissement de publication :** `32066aa75628cce8fab7998a4ad68fdd038b2c40`, parent `a6393d84d147e18c28217f42ed17467d7be31a79`
- **CI du durcissement :** run `52507492116`, **success**, HEAD `32066aa75628cce8fab7998a4ad68fdd038b2c40`
- **Nature :** vérification sur stack Supabase locale jetable et Chromium réel, avec fournisseur IA simulé
- **Statut :** mission de mesure terminée ; **aucun parcours réel d’effacement n’est implémenté ou validé**

Le SHA du commit contenant ce rapport et le run CI déclenché par son push sont indiqués dans la réponse de livraison, afin de ne pas créer d’auto-référence dans ce fichier.

## 1. Conclusion exécutive

### Vérifié

1. Deux espaces invités synthétiques indépendants ont été créés par les vrais parcours Auth et backend, puis peuplés avec profil, famille, appareil, session, quiz, document de reprise, génération IA, quotas, complétion, tentative, reçu, récompense, badges, progression et conflit de révision.
2. La suppression via `admin.auth.admin.deleteUser()` **échoue** sur l’espace peuplé : `AuthRetryableFetchError — Database error deleting user`. La transaction est intégralement rollbacksée.
3. La suppression SQL directe de `auth.users`, même avec `flamquiz.allow_purge=on`, **échoue également** avec le code `23503` sur la FK `attempts → quiz_versions`. Là encore, aucune mutation partielle n’est conservée.
4. Une purge SQL de test explicitement ordonnée a supprimé une récompense, un reçu, un conflit et une tentative, puis la suppression Auth a réussi. Les cascades ont ensuite supprimé toutes les autres lignes scopées du premier invité.
5. Après cette purge ordonnée, aucun identifiant unique du premier invité n’a été retrouvé dans les 50 tables Auth/`flamquiz` examinées, y compris dans les colonnes JSON. Aucun orphelin n’a été détecté sur les 52 FK examinées. L’ancien token reçoit HTTP 401 et le contrôle répété est stable.
6. Le second invité est strictement inchangé : comptes et empreintes canoniques de toutes ses lignes scopées sont identiques avant/après, y compris ses tokens Auth comparés uniquement par empreinte.
7. La suppression serveur ne nettoie **pas** le navigateur. Après suppression, reconnexion et rechargement, persistent notamment le token local Auth, l’identifiant appareil, la session de quiz, la projection certifiée, une opération dans l’outbox M153 et deux bases IndexedDB.

### Conséquence bloquante

**Un effacement réel utilisable n’est pas démontré.** L’API Admin Auth ne suffit pas sur un invité peuplé, et même le mode SQL `allow_purge` ne suffit pas lorsque des tentatives existent. Seule une procédure SQL de test ordonnée a permis d’observer l’état après disparition. Cette procédure n’est ni un endpoint, ni un bouton, ni une recommandation de schéma déjà arbitrée.

### Non démontré

- aucun effacement de bout en bout sur un appareil ou plusieurs appareils ;
- aucune purge des journaux d’hébergeur, sauvegardes, replicas, prestataires ou systèmes anti-abus ;
- aucune conclusion juridique ou conformité RGPD ;
- aucun L4, autre navigateur ou appareil physique ;
- aucune suppression d’un compte adulte ou d’une famille réelle.

## 2. Fichiers livrés

| Fichier | Objet |
|---|---|
| `tests/p9-r3/schema.mjs` | Manifeste des scopes et empreintes canoniques sans divulgation des valeurs |
| `tests/l1/p9_r3_inventory.test.js` | Contrôle L1 de complétude du manifeste et des empreintes |
| `tests/l3/p9_r3.test.js` | Preuve L3 Auth/PostgreSQL, cascades, résidus, orphelins et isolation |
| `runtime-app/test/integrated/p9-r3.e2e.test.js` | Preuve Chromium réelle des résidus locaux et de l’isolation |
| `.github/workflows/p9-r3-guest-erasure.yml` | CI dédiée, stack jetable, nettoyage garanti et artefacts pseudonymisés |
| `reports/P9-R3-RAPPORT-EFFACEMENT-INVITE-20261229.md` | Présent rapport |

Aucune migration, aucun code applicatif, aucun endpoint, aucun bouton et aucun fichier de `preserved/` n’ont été modifiés.

## 3. Preuves et reproductibilité

### 3.1 Artefacts du run CI

Le run [52506450160](https://github.com/Valarkh/flamquiz/actions/runs/52506450160) produit l’artefact `p9-r3-proof` contenant :

- `p9r3-evidence.json` : inventaire, identifiants synthétiques, comptes et empreintes SQL ;
- `p9r3-browser-evidence.json` : clés, tailles, comptes de stores et empreintes navigateur ;
- `p9r3-l2.tap`, `p9r3-l3.tap`, `p9r3-integrated.tap`.

Les valeurs de tokens et les charges utiles métier ne sont pas exportées. Le workflow recherche toute matière de type JWT dans les JSON sans l’afficher et bloque l’upload si le contrôle de confidentialité échoue. Les deux artefacts JSON du run ne contiennent aucun JWT. Ce conditionnement de l’upload a été revérifié par le run [52507492116](https://github.com/Valarkh/flamquiz/actions/runs/52507492116), également **success**.

### 3.2 Commandes exécutées

Commandes principales, identiques dans leur périmètre à celles de la CI :

```bash
node --test --test-concurrency=1 tests/l1/*.test.js
cd backend && npm run check && npm run test:unit
cd ../runtime && npm run check && npm test
cd ../runtime-app && npm run build
node --test --test-concurrency=1 test/*.test.js
cd ..
node --test --test-concurrency=1 \
  tests/l3/p9_r3.test.js tests/l3/m170b1.test.js tests/l3/m170b2.test.js
cd runtime-app
node --test --test-concurrency=1 \
  test/integrated/p9-r3.e2e.test.js test/integrated/m170b2.e2e.test.js
```

La stack locale utilise les commandes suivantes, avec journaux et environnement redirigés pour ne pas afficher les clés :

```bash
npx supabase stack start --runtime native --stack p9r3-ci \
  --workdir "$PWD/backend" --preparation on-demand --eager --yes
npx supabase db reset --local --no-seed --yes \
  --workdir "$PWD/backend" --stack p9r3-ci
npx supabase stack status --env --workdir "$PWD/backend" \
  --stack p9r3-ci --output-format text >> "$GITHUB_ENV"
```

L’arrêt et la destruction sont exécutés dans une étape `if: always()`. La stack locale de développement `p9r3-dev` a également été détruite après les mesures.

### 3.3 Résultats L1/L2/L3 de la CI

| Niveau | Périmètre | Résultat CI |
|---|---|---:|
| L1 backend | `npm run check && npm run test:unit` | **60/60**, 0 échec |
| L1 runtime | `npm run check && npm test` | **79/79**, 0 échec |
| L1 inventaire P9-R3 | Manifeste et empreintes | **2/2**, 0 échec |
| L2 Chromium | Build puis toute la suite `runtime-app/test/*.test.js` | **24/24**, 0 échec |
| L3 combiné | P9-R3 + M170-B1 + M170-B2 | **12 réussites, 0 échec, 1 skip attendu** sur 13 tests |
| Sous-ensemble P9-R3 dans le L3 combiné | Inventaire, peuplement, suppression, résidus/isolation | **5/5 contrôles TAP** |
| Intégré navigateur | P9-R3 + non-régression M170-B2 | **2/2**, 0 échec |
| L4 | Non requis et non exécuté | **Non démontré** |

Le skip est le scénario B1 d’autoconfirmation, conditionnel à une configuration spéciale non activée. Les résultats locaux ont reproduit les mêmes comptes avant le push.

## 4. Inventaire du schéma réel

L’inventaire est construit par `inventorySchema()` dans `tests/l3/p9_r3.test.js:280` à partir de `information_schema` et `pg_catalog`, pas seulement par lecture des migrations.

- **50 tables de base :** 23 `flamquiz` et 27 `auth` ;
- **52 contraintes FK** dont les tables enfants sont dans Auth ou `flamquiz` ;
- **14 lignes de triggers :** 12 pour six tables immuables et 2 pour `touch_updated_at` ;
- **2 fonctions :** `reject_immutable_mutation()` et `touch_updated_at()`.

Les 23 tables `flamquiz` sont toutes couvertes par le manifeste L1. Six tables Auth sont scopées directement par `user_id`/`id`. Les 21 autres tables Auth sont incluses dans le scan d’identifiants et l’inventaire des FK, sans être artificiellement peuplées pour un parcours anonyme.

Tables Auth présentes dans la stack examinée :

```text
auth.audit_log_entries, auth.custom_oauth_providers, auth.flow_state,
auth.identities, auth.instances, auth.mfa_amr_claims, auth.mfa_challenges,
auth.mfa_factors, auth.mfa_recovery_code_sets, auth.mfa_recovery_codes,
auth.oauth_authorizations, auth.oauth_client_states, auth.oauth_clients,
auth.oauth_consents, auth.one_time_tokens, auth.refresh_tokens,
auth.saml_providers, auth.saml_relay_states, auth.schema_migrations,
auth.scim_tokens, auth.scim_users, auth.sessions, auth.sso_domains,
auth.sso_providers, auth.users, auth.webauthn_challenges,
auth.webauthn_credentials
```

### 4.1 FK `flamquiz` sans `ON DELETE CASCADE`

Les cinq relations suivantes n’ont pas de clause `ON DELETE CASCADE` :

1. `attempts(family_id, profile_id, operation_id) → operations` ;
2. `attempts(family_id, profile_id, quiz_id, quiz_version) → quiz_versions` ;
3. `conflicts(family_id, profile_id, operation_id) → operations` ;
4. `receipts(family_id, profile_id, operation_id) → operations` ;
5. `reward_events(family_id, profile_id, attempt_id) → attempts`.

Elles expliquent pourquoi la suppression en cascade rencontre des lignes enfants restantes. L’erreur observée nommément est :

```text
update or delete on table "quiz_versions" violates foreign key constraint
"attempts_family_id_profile_id_quiz_id_quiz_version_fkey" on table "attempts"
```

### 4.2 Triggers d’immutabilité

`reject_immutable_mutation()` refuse `UPDATE`/`DELETE` sur :

- `quiz_versions` ;
- `operations` ;
- `attempts` ;
- `reward_events` ;
- `receipts` ;
- `conflicts`.

Un `DELETE` n’est accepté que si `current_setting('flamquiz.allow_purge', true) = 'on'`. Ce réglage ne supprime pas les restrictions FK : les deux mécanismes doivent être distingués.

### 4.3 Relations sans FK directe à surveiller

Le modèle contient aussi des références logiques sans FK directe, notamment :

- `guest_ai_allocations.family_id/profile_id` et `transfer_intent_id` ;
- `profile_badges.attempt_id` ;
- `ai_generations.quiz_id`, `quiz_version`, `document_id` et `document_revision`.

Dans le chemin complet testé, les cascades par compte/profil ont supprimé ces lignes. Une suppression partielle ou un futur orchestrateur ne doit pas présumer que ces références logiques seront nettoyées sans vérification dédiée.

## 5. Jeux de données synthétiques

### 5.1 Alimentation par les routes réelles

`makeGuest()` dans `tests/l3/p9_r3.test.js:155` exécute pour chaque invité :

1. `signInAnonymously()` sur le vrai GoTrue local ;
2. `POST /devices/enroll` ;
3. `POST /guest/bootstrap` ;
4. `POST /profiles/:id/ai/quiz` avec un provider HTTP simulé ;
5. `PUT /profiles/:id/documents/session-quiz` ;
6. une complétion valide avec les `choiceId` lus dans la version immuable ;
7. une seconde complétion avec révision obsolète pour créer un conflit réel.

Le provider simulé est appelé une fois par invité, soit **deux appels** dans la preuve SQL. Aucune image ou donnée réelle n’est utilisée.

### 5.2 Identifiants du run CI — preuve SQL

| Élément | Cible supprimée | Témoin conservé |
|---|---|---|
| `userId` | `6e77d94e-46ca-424b-a002-c11bfae0be82` | `6a8e5cf3-5003-433c-a114-aec0ad88c72e` |
| `sessionId` | `1e165fd2-e357-4016-929a-7f2e20127aea` | `4ba4b0da-be1a-4e0d-bf82-d3588ad6f2e1` |
| `deviceId` | `b500edcd-cc98-4bd7-b9ca-c9573f895a7b` | `fc1d024d-127d-4844-9e03-609502876e70` |
| `familyId` | `cf7c10c7-1196-4b5c-8fc2-389cd95d5fc1` | `86705ec4-db00-445d-a2b3-10af745a0ade` |
| `profileId` | `8d6d1988-3a17-4ddf-a7c7-baec4d5046d2` | `d94d7148-fee4-4f86-a5b1-2a19ae7bb7e8` |
| `generationId` | `gen-p9-r3-cible-c4e69480-4c99-4fb7-b3b9-8618a4a1e161` | `gen-p9-r3-temoin-f032f241-0331-4295-aa2e-815f8cdaf53d` |
| `quizId` | `ai-baec4985-7b4c-4779-a590-9163bce24ba0` | `ai-f7025b32-7ffc-4988-9dd6-3c831e14800a` |

Les opérations sont `op-p9-r3-cible-applied`, `op-p9-r3-cible-stale` et leurs équivalents `temoin`. Les tentatives suivent le même nommage. La version de quiz déterministe est volontairement exclue du scan global d’unicité car elle est identique dans les deux espaces ; les snapshots scopés par famille/profil la couvrent néanmoins.

### 5.3 Catégories non peuplées

- `conversion_intents` : aucune conversion demandée ;
- `profile_pin_credentials` et `profile_pin_devices` : routes PIN interdites en invité ;
- `parent_accounts` : zéro attendu pour un invité ;
- `auth.identities`, `auth.mfa_factors`, `auth.one_time_tokens` : zéro observé dans ce parcours anonyme.

Ces zéros ne constituent pas une preuve de suppression pour des configurations où ces catégories existeraient.

## 6. Résultats de suppression SQL

### 6.1 Trois mécanismes distingués

| Étape | Résultat | Preuve de rollback / suite |
|---|---|---|
| Admin Auth `deleteUser()` | Échec `AuthRetryableFetchError`, `Database error deleting user` | Cible et témoin strictement identiques à l’état initial |
| `DELETE auth.users` avec `allow_purge=on` | Échec PostgreSQL `23503` sur FK `attempts → quiz_versions` | Cible et témoin strictement identiques à l’état initial |
| Purge ordonnée de test puis `DELETE auth.users` | **Succès**, une identité supprimée | Résidus et isolation mesurés ci-dessous |

La purge ordonnée est implémentée dans `orderedPurgeAccount()` à `tests/l3/p9_r3.test.js:440`. Elle vérifie que `account_identities.kind='guest'`, verrouille l’identité et supprime dans l’ordre :

1. `reward_events` : 1 ligne ;
2. `receipts` : 1 ligne ;
3. `conflicts` : 1 ligne ;
4. `attempts` : 1 ligne ;
5. `auth.users` : 1 ligne, puis évaluation des cascades restantes.

Elle est exclusivement exécutée dans la base jetable. Elle ne doit pas être confondue avec une procédure disponible dans l’application.

### 6.2 Comptes avant/après du run CI

Les empreintes sont calculées par `snapshotGuest()` à `tests/l3/p9_r3.test.js:266`. « Après » correspond à la purge ordonnée réussie.

| Table | Cible avant | Témoin avant | Cible après | Témoin après |
|---|---:|---:|---:|---:|
| `auth.users` | 1 | 1 | 0 | 1 |
| `auth.identities` | 0 | 0 | 0 | 0 |
| `auth.sessions` | 1 | 1 | 0 | 1 |
| `auth.refresh_tokens` | 1 | 1 | 0 | 1 |
| `auth.mfa_factors` | 0 | 0 | 0 | 0 |
| `auth.one_time_tokens` | 0 | 0 | 0 | 0 |
| `account_identities` | 1 | 1 | 0 | 1 |
| `families` | 1 | 1 | 0 | 1 |
| `family_aggregates` | 1 | 1 | 0 | 1 |
| `profiles` | 1 | 1 | 0 | 1 |
| `profile_aggregates` | 1 | 1 | 0 | 1 |
| `devices` | 1 | 1 | 0 | 1 |
| `session_devices` | 1 | 1 | 0 | 1 |
| `guest_profiles` | 1 | 1 | 0 | 1 |
| `guest_ai_allocations` | 1 | 1 | 0 | 1 |
| `quiz_versions` | 1 | 1 | 0 | 1 |
| `profile_documents` | 2 | 2 | 0 | 2 |
| `ai_generations` | 1 | 1 | 0 | 1 |
| `profile_ai_usage` | 1 | 1 | 0 | 1 |
| `operations` | 2 | 2 | 0 | 2 |
| `attempts` | 1 | 1 | 0 | 1 |
| `reward_events` | 1 | 1 | 0 | 1 |
| `receipts` | 1 | 1 | 0 | 1 |
| `conflicts` | 1 | 1 | 0 | 1 |
| `profile_badges` | 2 | 2 | 0 | 2 |
| `conversion_intents` | 0 | 0 | 0 | 0 |
| `profile_pin_credentials` | 0 | 0 | 0 | 0 |
| `profile_pin_devices` | 0 | 0 | 0 | 0 |
| `parent_accounts` | 0 | 0 | 0 | 0 |

Les deux documents initiaux sont le quiz publié par IA et `session-quiz`. Les deux opérations sont la complétion appliquée et le conflit de révision. Les deux badges sont ceux effectivement acquis par la complétion.

### 6.3 Résidus et orphelins

`residualScan()` à `tests/l3/p9_r3.test.js:341` recherche les identifiants uniques dans toutes les colonnes scalaires et dans le texte des colonnes JSON/JSONB des 50 tables. `orphanScan()` à `tests/l3/p9_r3.test.js:414` exécute une anti-jointure pour chaque FK.

Résultat du run CI :

```json
{
  "targetIdentifiers": [],
  "foreignKeyOrphans": [],
  "oldTokenStatus": 401,
  "repeatedIdentical": true
}
```

Le rejeu de l’ancien token sur `/family/snapshot` reçoit **401**. Une seconde exécution des scans produit le même état et le témoin conserve exactement les mêmes empreintes.

**Limite :** cela prouve l’absence des identifiants recherchés et des orphelins FK dans cette base, pas l’absence de toute trace anonyme, agrégée, journalisée ou externe.

## 7. Preuve navigateur et résidus locaux

### 7.1 Scénario réel

Le test à `runtime-app/test/integrated/p9-r3.e2e.test.js:399` utilise deux contextes Chromium distincts, le shell et l’iframe réels, le runtime réel, le backend HTTP réel, GoTrue et PostgreSQL réels locaux. Seul le provider IA est simulé.

Identifiants navigateur du run CI :

| Élément | Cible | Témoin |
|---|---|---|
| `userId` | `0e1bd444-2c08-4a90-84c6-4e7fe26572eb` | `652f1965-42fb-4233-aef1-d719bcb98640` |
| `familyId` | `86c473ce-0c36-46af-a583-5a57bedf04da` | `43260540-633a-4feb-b879-1680a8f626f0` |
| `profileId` | `6da13c95-591e-4e47-bfb4-47a463bfba6f` | `47ba41d7-b47b-485b-97dc-06a2e6e343fa` |
| `deviceId` | `7714d7e6-d2e4-4269-b771-94a741386117` | `206d3ff1-365a-4c49-b0d8-752cd23bef46` |

La cible génère un quiz, répond à sept questions en ligne, passe en `context.setOffline(true)`, répond à la dernière et conserve **une opération dans l’outbox**. Comme aucune tentative n’a été synchronisée, la suppression SQL directe avec `allow_purge=on` réussit dans ce scénario, contrairement au scénario L3 contenant une tentative.

Après suppression :

- ancienne session API : **401** ;
- lignes scopées restantes : `{}` après suppression, reconnexion et rechargement ;
- outbox après reconnexion : **1 opération** ;
- aucune résurrection serveur ;
- stockage et lignes du témoin : empreintes strictement inchangées.

### 7.2 `localStorage` après rechargement

| Clé | Taille observée | Persistance après suppression/reconnexion/rechargement |
|---|---:|---|
| `sb-127-auth-token` | 1111 caractères | Oui ; le serveur rejette néanmoins le token avec 401 |
| `flamquiz.device-id.v1` | 36 caractères | Oui ; la ligne appareil serveur est supprimée |
| `flamquiz.quiz-session.v1.6da13c95-591e-4e47-bfb4-47a463bfba6f` | 191 caractères | Oui |
| `flamquiz.certified-progression.6da13c95-591e-4e47-bfb4-47a463bfba6f` | 8766 caractères | Oui |

Seules les tailles et empreintes sont exportées, pas les valeurs. La présence du token local ne signifie pas qu’il reste accepté par le serveur : le fait démontré est précisément son refus HTTP 401.

### 7.3 IndexedDB après rechargement

Base M153 :

```text
flamquiz-m153-l2:7714d7e6-d2e4-4269-b771-94a741386117:86c473ce-0c36-46af-a583-5a57bedf04da:6da13c95-591e-4e47-bfb4-47a463bfba6f
```

| Store | Nombre d’enregistrements |
|---|---:|
| `meta` | 1 |
| `outbox` | **1** |
| `receipts` | 0 |
| `cacheSnapshot` | 1 |
| `conflicts` | 1 enregistrement conteneur |
| `quarantine` | 1 enregistrement conteneur |

Base de persistance legacy :

```text
flamquiz-sync-%5B%2286c473ce-0c36-46af-a583-5a57bedf04da%22%2C%226da13c95-591e-4e47-bfb4-47a463bfba6f%22%5D
```

| Store | Nombre d’enregistrements |
|---|---:|
| `meta` | 1 |
| `operations` | **11** |

Les enregistrements conteneurs `conflicts` et `quarantine` ne doivent pas être interprétés comme la preuve d’un conflit ou d’un élément en quarantaine métier sans inspection de leur liste interne. Les comptes et empreintes complets sont dans `p9r3-browser-evidence.json`.

### 7.4 Autres stockages et clés non observés

- `sessionStorage` : **0 clé** dans ce scénario ;
- Cache Storage : **0 cache** ;
- Service Worker : **0 enregistrement**.

Non observés car non déclenchés, et donc **non testés comme résidus** :

- `flamquiz.ai-pending.<profileId>` après une génération interrompue ;
- `flamquiz.guest-conversion-intent.v1` pendant une conversion ;
- `flamquiz.pin.v1.<profileId>` dans un parcours adulte avec PIN.

Le code les référence respectivement dans `runtime/src/claude-compat.js`, `runtime-app/src/main.js` et `runtime/src/pin.js`. Leur effacement dans ces scénarios reste à tester séparément.

## 8. Faits, risques et inconnues

### Faits vérifiés

- Les deux échecs de suppression sont atomiques dans le scénario testé.
- Cinq FK `flamquiz` sans cascade et six tables à trigger d’immutabilité expliquent les blocages.
- La purge ordonnée de test permet d’observer une disparition serveur complète des identifiants scopés.
- Le témoin serveur et navigateur reste strictement inchangé.
- Les stockages navigateur ne sont pas nettoyés par la suppression serveur.
- L’ancien token est refusé par le backend après suppression, sans effacer sa copie locale.

### Risques

1. **Blocage fonctionnel :** Admin Auth ne peut pas supprimer l’invité peuplé dans l’état actuel.
2. **Suppressions partielles :** les références logiques sans FK et les triggers rendent une orchestration incomplète dangereuse.
3. **Cascade large :** `families.owner_account_id → auth.users` supprime la famille par cascade. Le modèle invité actuel à une famille/un profil limite le périmètre testé, mais toute évolution vers des familles partagées nécessiterait une revue spécifique.
4. **Résidus locaux :** token, device, progression, session et opérations pending survivent au rechargement. Une opération outbox demeure après reconnexion, même si le serveur la refuse.
5. **Résurrection possible hors périmètre :** le test ne démontre pas ce que deviendrait une outbox sur un autre appareil, avec un autre token ou après recréation d’un identifiant.
6. **Faux sentiment d’effacement :** zéro identifiant dans les tables ne prouve ni purge des logs, ni purge des sauvegardes, ni suppression chez un prestataire.

### Inconnues / non démontré

- contenu et rétention des journaux Auth/hébergeur au-delà du scan d’identifiants ;
- sauvegardes, replicas, exports et systèmes de surveillance ;
- provider IA réel et ses journaux ;
- registres anti-abus éventuels hors de ce schéma ;
- autres navigateurs, appareils physiques et scénarios PIN/conversion/génération interrompue ;
- effet d’une suppression sur des données adjointes non peuplées dans ce test.

## 9. Dépendances juridiques et décisionnelles

Aucun choix de conservation ou de suppression n’a été fait dans cette mission. Restent à valider par le responsable de traitement et son conseil :

- bases légales par finalité ;
- périmètre exact des données à effacer et exceptions ;
- durées des traces de sécurité, preuves et anti-abus ;
- règles et délais de purge des sauvegardes ;
- obligations et délais des fournisseurs/sous-traitants ;
- informations à fournir à l’enfant et au parent ;
- coordonnées et responsabilités des appareils sur lesquels les résidus locaux doivent être traités.

## 10. Recommandation pour un futur lot, sans implémentation

1. Figer d’abord la matrice juridique des catégories et exceptions.
2. Révoquer les sessions/appareils pour empêcher toute reprise pendant l’orchestration.
3. Concevoir une transaction capable de traiter les enfants bloquants et les références logiques, avec revue séparée de toute évolution de schéma.
4. Supprimer l’identité Auth seulement après vérifications des préconditions et preuves de rollback.
5. Contrôler toutes les tables, les anti-jointures FK, les anciens tokens et la répétition à l’identique.
6. Traiter explicitement les clés localStorage, bases IndexedDB, outbox, caches et états de reprise sur chaque appareil concerné.
7. Vérifier séparément logs, sauvegardes et prestataires avant toute déclaration d’effacement complet.

## 11. Gouvernance

- `main` et la branche préparatoire n’ont pas été modifiés.
- `preserved/` ne contient aucun changement.
- Aucun Supabase distant, secret de production, fournisseur IA réel ou dépense n’a été utilisé.
- Aucun compte adulte ou famille réelle n’a été supprimé.
- Aucun endpoint, bouton, merge, PR ou déploiement n’a été créé.
- Seule la branche `vibe/p9-r3-guest-erasure-634a74` a été poussée.

**Conclusion :** la preuve reproductible demandée est disponible, avec isolation du témoin et inventaire des résidus. Elle démontre surtout que l’effacement réel reste bloqué côté schéma et incomplet côté navigateur. Elle ne constitue ni une fonctionnalité d’effacement, ni une conformité P9/RGPD.
