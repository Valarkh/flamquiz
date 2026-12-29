# P9-R6-D-A — Conversion adulte et gestion famille/profils

- **Date :** 2026-12-29
- **Dépôt :** `Valarkh/flamquiz`
- **Branche :** `vibe/p9-r6-d-a-conversion-family-634a74`
- **Base obligatoire vérifiée :** `vibe/p9-r6-c-completion-634a74` @ `497fe379876fd90743b6c36e6bfb39ea47100406`
- **Commit applicatif :** `0ffd321005d7b23d6750754cda7d61991524e9d4` (`feat: ajouter les sagas P9 conversion et famille`)
- **Parent du commit applicatif :** `497fe379876fd90743b6c36e6bfb39ea47100406`, exactement la base demandée.
- **CI applicative :** [run 52573764152 — success](https://github.com/Valarkh/flamquiz/actions/runs/52573764152)
- **Rapport :** commit documentaire séparé ; son SHA, le run CI du HEAD final et les vérifications de clôture sont consignés dans la livraison finale après push.
- **Statut :** primitive technique implémentée et preuves L1/L2/L3 vertes dans le périmètre décrit. **Aucune conformité P9 globale n’est déclarée. Aucune PR, fusion ou déploiement n’a été réalisé.**

## 1. Résumé exécutif

Les sept routes demandées sont raccordées, dans le démarrage backend standard où le service P9 est actif, à des types d’opération et à des identifiants de règle fixés côté serveur. Le client ne peut pas choisir un `ruleId`, fabriquer un scope ou fournir une décision autoritaire.

Pour `POST /family`, `POST /profiles`, `POST /profiles/:profileId/level`, `POST /account/adult/provision` et `POST /account/complete-registration`, la décision P9 et la mutation métier s’exécutent dans le même `runAuthenticatedTransaction`, avec le même `tx` et le même commit/rollback. Le statut de conversion est une lecture transactionnelle limitée à son propriétaire.

Le démarrage de conversion traite Supabase Auth comme un effet externe non atomique avec PostgreSQL : intention et état `in_flight` commités avant l’appel réseau, appel hors transaction SQL, puis seconde saga pour enregistrer `accepted`, `rejected` ou `unknown`. Une réponse perdue n’est jamais assimilée à un échec certain et sa réconciliation ne réémet pas aveuglément une mutation Auth.

Les garanties historiques restent en place : confirmation réelle de l’email, session OTP nouvelle, réauthentification adulte, refus de fusion avec un compte existant, AuthN/AuthZ, des devices et sessions actifs, révisions CAS, liste blanche des niveaux et conservation de l’historique pédagogique. Les crédits invités transférables sont préservés.

## 2. Fichiers livrés

Le commit applicatif `0ffd321005d7b23d6750754cda7d61991524e9d4` contient exactement 14 fichiers, 2326 insertions et 266 suppressions :

| Fichier | Évolution |
|---|---|
| `backend/src/app.js` | Raccord des sept routes à `runP9` dans le serveur standard ; suppression des anciennes mutations inline famille/profil. |
| `backend/src/auth.js` | Fonctions transactionnelles de provisioning, statut et finalisation ; saga d’appel Auth externe et réconciliation ; `fetch` Admin injectable pour les pannes de test. |
| `backend/src/family.js` | Nouveau module `createFamilyInTransaction`, `createProfileInTransaction`, `setProfileLevelInTransaction` et liste blanche `PROFILE_LEVELS`. |
| `backend/src/p9-authorization.js` | Sept mappings serveur type d’opération → règle technique immuable. |
| `backend/supabase/migrations/20261229030000_p9_r6_d_a_conversion_external.sql` | Migration additive de l’état technique de l’appel externe. |
| `backend/package.json` | Ajout de `src/family.js` à la commande `check`. |
| `backend/test/p9-r6-d-a.test.js` | Neuf tests L1 ciblés : mappings, refus, hash, scope, rollback, rejeu, révocation, gardes adultes, CAS et niveaux. |
| `runtime/src/p9-gate.js` | Contenus P9 alignés avec le serveur pour les sept opérations ; traitement spécifique du preflight de finalisation OTP. |
| `runtime/test/p9-gate.test.js` | Vérification L1 des contenus, scopes et en-têtes runtime. |
| `runtime-app/test/p9-r6-d-a.e2e.test.js` | Parcours Chromium de refus, résultat incertain, rejeu, statut et retour OTP. |
| `runtime-app/test/p9-r6-c.e2e.test.js` | Versions synthétiques des nouvelles règles dans le harnais R6-C existant. |
| `tests/l3/p9_r6_d_a.test.js` | Sept scénarios L3 GoTrue/PostgreSQL/Mailpit réels, concurrence et injections de panne. |
| `tests/l3/p9_r6_d_a_helpers.mjs` | Harnais L3 jetable, clients indépendants, fixtures synthétiques et serveur standard. |
| `.github/workflows/p9-r6-d-a-conversion-family.yml` | CI dédiée L1/L2/L3 et non-régressions, artefacts TAP seulement. |

Le présent rapport est le seul fichier ajouté par le commit documentaire.

## 3. Architecture réalisée

### 3.1 Matrice des routes raccordées

Les mappings sont définis dans `backend/src/p9-authorization.js:11-18`. Les éléments de scope `accountId`, `sessionId`, `deviceId`, `familyId` et `profileId` sont dérivés ou revérifiés côté serveur.

| Route | Type d’opération | Règle serveur fixe | Contenu hashé / transaction |
|---|---|---|---|
| `POST /account/adult/provision` | `account.adult.provision` | `p9-account-adult-provision` | Contenu `{}` ; provisioning dans la saga. |
| `POST /account/conversion/start` | `account.conversion.start` | `p9-account-conversion-start` | `{ intentId, email normalisé, resend }` ; deux sagas autour de l’effet externe. |
| `GET /account/conversion/status` | `account.conversion.status` | `p9-account-conversion-status` | `{ intentId }` ; lecture dans le `tx`, filtre `intent_id + account_id`. |
| `POST /account/complete-registration` | `account.conversion.complete` | `p9-account-conversion-complete` | `{ intentId, deviceId }` ; finalisation et snapshot dans le même `tx`. |
| `POST /family` | `family.create` | `p9-family-create` | `{ name }` ; création et snapshot dans le même `tx`. |
| `POST /profiles` | `profile.create` | `p9-profile-create` | `{ displayName, level, baseRevision }` ; insertion, CAS et snapshot dans le même `tx`. |
| `POST /profiles/:profileId/level` | `profile.level.change` | `p9-profile-level-change` | `{ profileId, level, baseRevision }` ; mutation, double CAS et snapshot dans le même `tx`. |

Les routes sont dans `backend/src/app.js:176-307`. Les anciens harnais `createApp` volontairement instanciés **sans** `p9Authorization` conservent leur chemin historique pour les tests legacy : ce chemin n’est pas présenté comme protégé. La matrice de protection revendiquée concerne le démarrage standard avec service P9.

### 3.2 Famille, profils et niveaux

`backend/src/family.js` contient les fonctions transactionnelles utilisées par la saga :

- `createFamilyInTransaction` (`:7`) reverrouille le compte et la session, provisionne l’adulte, revérifie l’absence de famille et crée famille + agrégat ;
- `createProfileInTransaction` (`:26`) vérifie la session, le niveau, la révision famille, insère profil + agrégat puis exécute le CAS famille ;
- `setProfileLevelInTransaction` (`:61`) vérifie les révisions profil et famille, conserve le cas « même niveau » sans incrémentation, sinon met à jour le niveau et exécute les deux CAS.

La liste blanche reste exactement `6e` et `Seconde` (`backend/src/family.js:5`). La limite de 100 caractères du nom de famille est appliquée après `trim()`, comme avant l’extraction. Les quiz, tentatives, résultats et récompenses existants ne sont pas réécrits lors d’un changement de niveau.

### 3.3 Provisioning et finalisation adulte

`provisionAdultInTransaction` (`backend/src/auth.js:228`) conserve les refus suivants avant mutation :

- identité invitée : `GUEST_CONVERSION_REQUIRED` ;
- identité Auth encore anonyme : `ADULT_IDENTITY_REQUIRED` ;
- email absent ou non confirmé : `EMAIL_CONFIRMATION_REQUIRED` ;
- token anonyme ou méthode de réauthentification absente : `ADULT_REAUTH_REQUIRED`.

`completeConversionInTransaction` (`backend/src/auth.js:590`) ne finalise que si l’identité est non anonyme, si l’email confirmé correspond à l’intention, si le token n’est pas anonyme, si la méthode `otp` est présente et si la session OTP est différente de `original_session_id`. Les contrôles de device, d’enrôlement, de génération invitée active et de transfert de quota restent dans le même `tx`.

Le runtime aligne les contenus dans `runtime/src/p9-gate.js:141-200`. Pour la finalisation OTP, le preflight ne met pas le device dans le sujet et n’envoie pas `x-device-id`, car la nouvelle session n’est pas encore enrôlée ; le `deviceId` reste dans le contenu hashé et la requête métier conserve bien `x-device-id` (`:387-398`).

## 4. Migration additive et machine à états

### 4.1 Justification et contenu

L’appel Supabase Auth ne peut pas être atomique avec PostgreSQL. Il fallait distinguer durablement une intention jamais envoyée, un appel en cours, un effet accepté, un refus et une issue incertaine sans modifier les anciens états métier ni leurs contraintes.

La migration `20261229030000_p9_r6_d_a_conversion_external.sql` ajoute uniquement à `flamquiz.conversion_intents` :

- `external_call_state text not null default 'not_started'` ;
- `external_call_started_at timestamptz` ;
- `external_call_settled_at timestamptz` ;
- la contrainte `conversion_intents_external_call_state_check` limitant l’état technique à `not_started`, `in_flight`, `accepted`, `rejected`, `unknown`.

Aucune migration historique n’a été modifiée. Aucune règle P9, preuve, finalité ou donnée de consentement n’est insérée par cette migration.

Le scénario L3 1 constate les trois colonnes et la contrainte sur PostgreSQL réel, exécute un down/up dans une transaction puis injecte `synthetic migration rollback`. Après rollback, les trois colonnes sont de nouveau présentes et la migration reste applicable.

### 4.2 Séquence de démarrage de conversion

La machine technique est la suivante :

```text
nouvelle intention / not_started
          |
          v
      in_flight  ---— appel Auth accepté ---—> accepted
          |                                      |
          |                                      v
          |                         adult_conversion_pending_email_confirmation
          |                                      |
          |                                      v
          |                               adult_finalized
          |
          +---— refus Auth explicite ---—> rejected
          |
          +---— réponse perdue / panne ambiguë ---—> unknown
```

`rejected` est un état technique de l’appel externe ; seul le cas `email_exists` fait aussi passer l’état métier à `conversion_rejected_existing_email`. `accepted` ne donne aucun droit adulte à lui seul : la preuve de confirmation et la finalisation restent obligatoires.

La séquence implémentée dans `backend/src/auth.js:372-568` est :

1. AuthN/AuthZ historique et validation de l’intention.
2. Première saga P9 : verrouillage, vérification des conflits, enregistrement de l’intention et passage à `in_flight`, puis commit.
3. Appel `performConversionExternal` hors transaction PostgreSQL.
4. Seconde saga P9 avec le même type et le même contenu d’opération : confirmation `accepted`, `rejected` ou `unknown`.
5. En cas d’issue incertaine : HTTP `502`, code `AUTH_CONVERSION_OUTCOME_UNKNOWN`, `reconciliationRequired: true`.

Particularités de reprise :

- rejeu sur `unknown` sans `resend` : lecture GoTrue seule, pas de nouvelle modification ;
- rejeu sur `in_flight` : réconciliation par lecture seule ; si l’appel précédent a été accepté, confirmation sans second appel de modification ;
- absence de correspondance pendant une réconciliation `in_flight` : retour idempotent avec réconciliation encore requise, sans nouvelle mutation ;
- confirmation `accepted` déjà présente : retour idempotent `duplicate: true` ;
- `adult_finalized` reste terminal.

L’absence de transaction ouverte pendant le réseau résulte de la structure commit-avant-fetch. Elle n’a pas été mesurée indépendamment via `pg_stat_activity`.

## 5. Preuves et résultats

### 5.1 L1 — tests unitaires et syntaxe

Résultats inspectés dans les artefacts du run `52573764152` :

| Suite | Résultat |
|---|---:|
| Backend complet, `npm run test:unit` | **120 tests, 120 réussites, 0 échec, 0 skip** |
| Nouveau `backend/test/p9-r6-d-a.test.js` | **9/9** |
| Runtime complet | **104 tests, 104 réussites, 0 échec, 0 skip** |
| `runtime/test/p9-gate.test.js` | **16/16** |
| `npm run check` backend et runtime | Succès |

La matrice de couverture distingue les niveaux :

| Scénario demandé | Preuve |
|---|---|
| Décision refusée, aucun effet métier | L1 + L3 |
| Erreur métier et rollback de l’intention P9 | L1 + L3 |
| Hash incohérent | L1 + L3 |
| Scope incohérent / conflit de scope | L1 + L3 |
| Email non confirmé et réauthentification | Gardes L1 + GoTrue/PostgreSQL L3 |
| Compte/e-mail existant | **L3 réel GoTrue**, sans fusion ; pas de faux test L1 présenté comme preuve Auth |
| Session ou device révoqué | L1 + L3 |
| Rejeu de la même opération | Stabilité L1 de la décision et non-duplication métier simulée ; rejeux de routes et absence de double effet en L3 |
| Concurrence création famille/profil | **L3 PostgreSQL multi-connexions**, pas présentée comme un test L1 |
| Révision famille/profil périmée | L1 + L3 |
| Même niveau / changement réel | L1 + L3 |
| Double finalisation | L3 réelle concurrente |

### 5.2 L2 — Chromium

Commandes rejointes en CI : build Vite puis `node --test --test-concurrency=1 test/p9-r6-d-a.e2e.test.js test/p9-r6-c.e2e.test.js`.

Résultat : **9 tests TAP, 9 réussites, 0 échec, 0 skip**.

Le nouveau parcours Chromium couvre :

- refus P9 avant `POST /account/conversion/start` ;
- résultat incertain et conservation du même `operationId` au rejeu ;
- statut de conversion puis retour de session OTP simulée ;
- absence de device dans le preflight de finalisation et présence dans la requête métier.

Ce parcours utilise un serveur de décision synthétique : c’est une preuve **L2 runtime Chromium**, pas une preuve L3 ni une validation de tous les écrans UI.

### 5.3 L3 réel — R6-D-A

Environnement CI : stack Supabase native jetable, GoTrue, PostgreSQL, Mailpit local, migration réelle et démarrage `backend/src/server.js` standard. Aucun fournisseur IA payant n’est utilisé.

Résultat : **7 tests, 7 réussites, 0 échec, 0 skip**.

1. **Migration additive et rollback** : colonnes, contrainte et restauration après erreur injectée.
2. **Provisioning adulte** : métadonnées P9 absentes, email non confirmé, device révoqué, rejeu sans deuxième `parent_accounts`.
3. **Famille/profils/niveaux** : refus, hash, CAS, rejeu, historique pédagogique conservé, niveau invalide et rollback de l’intention P9.
4. **Concurrence et retrait de preuve** : créations famille/profil concurrentes et retrait concurrent pendant une mutation.
5. **Email existant et statut** : HTTP `409 EMAIL_EXISTS`, aucun parent créé, aucune fusion ; statut limité au propriétaire de l’intention.
6. **Conversion OTP réelle** : lien reçu dans Mailpit local, session GoTrue, `not_configured`, `stale`, démarrages et finalisations concurrents, transfert de crédits.
7. **Interruption et issue incertaine** : panne avant appel externe, perte de réponse après acceptation, états `unknown`/`in_flight` et réconciliation sans seconde mutation.

Preuves chiffrées notables :

- création famille/profil concurrente : statuts triés `[201, 409]` ;
- double finalisation : une réponse `duplicate: false`, une `duplicate: true` ;
- crédit invité : `granted_units = 5`, `debited_units = 1`, `availableUnits = 4` après transfert ;
- démarrages concurrents : exactement un message Mailpit ;
- après perte de réponse puis réconciliation/rejeu : `authPutCalls` reste à `1`.

Limites des injections : le scénario d’interruption injecte une panne après l’authentification de la requête et avant la lecture/modification Auth externe, avec `authPutCalls = 0` ; ce n’est pas un kill processus avant tout appel Auth. Le snapshot `in_flight` après acceptation est créé par fixture SQL pour simuler un crash avant confirmation ; ce n’est pas un kill système réel.

### 5.4 Non-régressions L3 en CI

| Suite | Résultat CI |
|---|---:|
| R6-C + R6-B.1 | **15/15** |
| Démarrage standard + saga R6-C | **4/4** |
| R5 avec le vrai hook | **7/7** |
| M165, M165.1, M165.1.1, M170-B1/B2 | **12 tests : 11 réussites, 0 échec, 1 skip** |

Le skip est explicitement `M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP`. Il s’agit du scénario autoconfirmation déjà existant, pas d’un nouveau skip introduit ou masqué par R6-D-A.

### 5.5 L4

**L4 n’a pas été exécuté.** Aucun appareil physique, autre navigateur ou parcours hors Chromium n’est revendiqué.

## 6. CI et artefacts

Workflow : `.github/workflows/p9-r6-d-a-conversion-family.yml`, filtre exact sur `vibe/p9-r6-d-a-conversion-family-634a74` et `workflow_dispatch`.

Run applicatif : [52573764152](https://github.com/Valarkh/flamquiz/actions/runs/52573764152), conclusion `success`, job `validate` en 1 min 13 s. Les 19 steps et les 16 scripts `run` ont aussi été validés localement avec PyYAML `BaseLoader` et `bash -n`.

Artefact `p9-r6-d-a-tap` téléchargé et inspecté :

- `p9r6da-backend-l1.tap` ;
- `p9r6da-runtime-l1.tap` ;
- `p9r6da-l2.tap` ;
- `p9r6da-l3.tap` ;
- `p9r6da-m165-m170-l3.tap` ;
- `p9r6da-r6c-r6b1-l3.tap` ;
- `p9r6da-r6c-standard-l3.tap` ;
- `p9r6da-r5-l3.tap`.

Seuls les TAP sont uploadés. Les environnements Supabase, secrets de hook, logs de démarrage et corps de réponses sensibles ne sont pas des artefacts. Le secret de hook CI est généré jetablement sans affichage. L’annotation GitHub concernant les actions Node.js 20 forcées sur Node.js 24 est non bloquante ; les tests eux-mêmes s’exécutent avec Node.js 22.

## 7. Routes et sujets volontairement hors périmètre

- Aucune route de génération IA ou d’appel fournisseur n’est modifiée ou raccordée dans cette mission.
- La primitive d’effacement invité R5 n’est ni exposée ni modifiée.
- La réconciliation générale des intentions orphelines du hook `before_user_created` reste ouverte.
- Logout, révocation et réduction d’accès conservent leurs contrôles existants et ne sont pas bloqués par `not_configured`.
- Aucune finalité juridique, base légale, notice, règle d’âge, durée de conservation ou preuve réelle de consentement n’a été inventée. Les règles et preuves P9 des tests sont synthétiques et jetables.
- Aucune configuration d’un projet Supabase hébergé n’a été créée ou modifiée.

## 8. Limites et risques restants

1. **Effet externe non atomique.** PostgreSQL ne peut pas annuler un appel Supabase Auth déjà accepté. La saga durable et la réconciliation réduisent le risque de double effet mais ne suppriment pas cette limite fondamentale.
2. **Réconciliation par lecture GoTrue.** Elle ne garantit pas l’annulation d’un effet externe déjà accepté et ne constitue pas une réconciliation générale de toutes les intentions orphelines.
3. **Preuve de non-transaction réseau structurelle.** Le commit avant fetch est testé fonctionnellement, mais aucune mesure indépendante `pg_stat_activity` n’est fournie.
4. **Niveaux de preuve.** Le compte existant et les concurrences multi-connexions sont prouvés en L3 réel plutôt que par des mocks L1 ; le tableau de la section 5.1 ne les présente pas comme L1.
5. **L2 limité.** Chromium avec serveur synthétique ne vaut ni L3 ni validation exhaustive des interfaces.
6. **L4 non exécuté.** Aucun appareil physique ou autre navigateur n’est couvert.
7. **Harnais legacy.** Un `createApp` explicitement privé de service P9 conserve l’ancien comportement et n’hérite pas des garanties du serveur standard.
8. **Aucune conformité globale.** Les règles juridiques réelles, leur émission/révocation et les sujets hors périmètre restent à traiter séparément.

## 9. Intégrité des références

Les références suivantes étaient inchangées lors de la revue applicative, localement et sur `origin` lorsque la branche distante existe :

| Référence | SHA |
|---|---|
| `main` | `7c66278daa1d6be77b0b0ef79eaebc4660657147` |
| R5 `vibe/p9-r5-guest-erasure-634a74` | `08df85c36545fa3aeea0a17e5a79b44fe066d678` |
| R6-A | `ebe92048b099b31d93ce72902260a609af79acd7` |
| R6-B `vibe/p9-r6-b-decision-engine-634a74` | `b060a21eecc32e18bdf627e909c295bb2bc0a394` |
| R6-B.1 `vibe/p9-r6-b1-postgres-repository-634a74` | `7c15712a4d3ffd031c0b46281d7e0376909cb454` |
| R6-C initial | `2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336` |
| R6-C completion | `497fe379876fd90743b6c36e6bfb39ea47100406` |
| M171 `vibe/m171-adaptive-quiz-634a74` | `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` |

`git diff --name-only 497fe379876fd90743b6c36e6bfb39ea47100406..0ffd321005d7b23d6750754cda7d61991524e9d4 -- preserved/` est vide. Aucun fichier de `main` ou de `preserved/` n’a été modifié. Les vérifications du HEAD documentaire final, de l’arbre propre, des processus/ports et de l’absence de PR/fusion/déploiement sont répétées après le push documentaire et consignées dans la livraison finale.

## 10. Conclusion

Dans le périmètre effectivement testé, la mission technique R6-D-A est implémentée : les routes demandées du serveur standard utilisent des sagas P9 transactionnelles, la conversion externe possède un état durable réconciliable, les protections historiques sont conservées et les preuves L1/L2/L3 ainsi que les non-régressions choisies sont vertes.

Cette livraison ne vaut ni activation de règles juridiques réelles, ni validation sur appareil physique, ni couverture des sujets exclus, ni **conformité P9 globale**.
