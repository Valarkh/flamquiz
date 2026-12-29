# P9-R1 — Revue technique de faisabilité de la conformité mineurs

**Date de revue :** 2026-12-29
**Branche de revue :** `vibe/p9-r1-feasibility-634a74`
**Baseline documentaire :** `prep/p9-minors-compliance-20261229` @ `6e6f814573476731966eeed24500d8bd0725fbce`
**Base applicative comparée :** M170-B2 @ `2666946c542a81276b6096ad18841b6eaf27705e`
**Nature :** revue statique en lecture seule ; aucun test d’exécution, aucune suppression, aucun appel à un service métier distant
**Statut :** faisabilité technique partielle documentée ; **P9 n’est pas déclarée conforme et reste bloquante**

## 1. Conclusion exécutive

La mise en place de contrôles P9 est **techniquement faisable par ajouts successifs** autour de l’authentification, des autorisations famille/profil, de la machine d’états M168 et du quota M170-B2. Il n’est pas nécessaire de réécrire le socle B1/B2 pour introduire un moteur de finalités, des preuves distinctes et des gates serveur.

En revanche, **une activation réelle auprès d’enfants n’est pas finalisable sur le code actuel ni sur le seul fondement des documents P9** :

1. le parcours actuel crée une identité Supabase anonyme avant tout contrôle P9 ; un middleware backend seul ne peut pas rétroactivement autoriser ce traitement ;
2. l’e-mail confirmé participe actuellement à l’ouverture du statut `adult_finalized` et des fonctions dites parentales, sans déclaration de majorité, attestation d’autorité parentale ou consentement par finalité distincts ;
3. le rattachement conserve le même `user.id` et transforme le principal invité en adulte ; si le parcours juridique retenu exige un parent distinct, le modèle d’identité et le transfert B2 devront être revus ;
4. la génération photo n’a aucun gate de finalité, accepte un prompt libre construit côté client et ne garantit pas la suppression EXIF/GPS sur tous les chemins ;
5. aucune demande de droits, purge planifiée ou orchestration d’effacement applicatif/Auth/prestataires/sauvegardes n’est livrée ; plusieurs contraintes SQL et stockages locaux empêchent de présumer un effacement sélectif fonctionnel ;
6. les bases légales, textes, responsable de traitement, durées, rôles des prestataires, régions, sauvegardes et garanties du fournisseur IA restent indéterminés.

**Recommandation :** poursuivre uniquement des lots synthétiques et réversibles, avec refus par défaut `not_configured`. Ne pas activer de traitement réel tant que les arbitrages juridiques et contractuels listés en section 9 ne sont pas formalisés.

## 2. Méthode et niveaux de preuve

### 2.1 Labels utilisés

- **[V] Vérifié :** fait directement observé dans les fichiers du HEAD examiné.
- **[S] Supposé ou conditionnel :** interprétation qui dépend d’un arbitrage produit/juridique ou d’une configuration non fournie.
- **[P] Proposé :** architecture ou lot recommandé, non implémenté.
- **[ND] Non démontré :** absence de preuve dans le dépôt ou impossibilité de conclure par lecture statique.

### 2.2 Limites de la revue

- **[V]** Le HEAD documentaire est un descendant direct de `2666946c542a81276b6096ad18841b6eaf27705e` ; son diff par rapport à B2 ajoute uniquement les fichiers `compliance/`. Le code comparé est donc bien le code B2 final.
- **[V]** Aucun fichier applicatif, aucune migration et aucune configuration n’ont été modifiés pendant la revue.
- **[ND]** Les migrations portent la mention « Local test schema only » pour la reconstruction M159. Le schéma et la configuration réellement déployés, s’ils existent, ne sont pas démontrés par ce dépôt.
- **[ND]** Aucun test L1/L2/L3/L4 n’a été exécuté pour cette mission. Les tests existants ont été lus pour identifier leur portée, pas relancés.
- **[ND]** Les journaux de l’hébergeur, de Supabase Auth/PostgreSQL, du fournisseur IA, les sauvegardes, replicas, caches et accès support n’ont pas été inspectés.
- **[ND]** Les références juridiques présentes dans les documents préparatoires n’ont pas fait l’objet d’une validation juridique indépendante dans cette mission.

## 3. Documents et fichiers réellement examinés

### 3.1 Documents P9

Les six documents demandés ont été lus intégralement :

- `compliance/P9-SPECIFICATION-TECHNIQUE-CONTROLES.md` ;
- `compliance/P9-MATRICE-CONSERVATION-EFFACEMENT.md` ;
- `compliance/P9-DECISION-PRODUIT-CONTROLE-AGE-SANS-IDENTITE.md` ;
- `compliance/P9-PARCOURS-DIRECT-ENFANT-ET-GATES.md` ;
- `compliance/P9-CARTOGRAPHIE-DONNEES-FLUX-RESPONSABILITES.md` ;
- `compliance/P9-MATRICE-BASES-LEGALES-PAR-FINALITE.md`.

Les douze documents associés présents au même HEAD ont également été lus pour éviter de contredire les décisions produit et les revues préparatoires :

- `P9-CADRAGE-MINEURS-DONNEES-IA.md` ;
- `P9-CONSERVATION-ESPACE-INVITE-PROGRESSION.md` ;
- `P9-DECISION-PARCOURS-INVITE-ENFANT.md` ;
- `P9-DECISION-PRODUIT-VERIFICATION-PROPORTIONNEE.md` ;
- `P9-GRILLE-QUALIFICATION-PRESTATAIRE-IA.md` ;
- `P9-HYPOTHESE-PORTEUR-INDIVIDUEL.md` ;
- `P9-INFORMATION-ENFANT-PARENT-TEXTES-PROVISOIRES.md` ;
- `P9-MATRICE-CONSERVATION-SUPPRESSION.md` ;
- `P9-PARCOURS-EFFACEMENT-DONNEES.md` ;
- `P9-REVUE-SCHEMA-M168-M170-RETENTION.md` ;
- `P9-VERIFICATION-AGE-AUTORITE-PARENTALE.md` ;
- `P9-VERIFICATION-TECHNIQUE-RETENTION-IA-ET-SUPPRESSION.md`.

### 3.2 Backend et schéma

- Routes et composition : `backend/src/app.js`, `backend/src/http.js`, `backend/src/server.js`.
- Identité et autorisation : `backend/src/auth.js`, `backend/src/guest-quota.js`.
- IA : `backend/src/ai.js`, `backend/src/ai-generations.js`.
- Données pédagogiques et sécurité : `backend/src/completions.js`, `backend/src/documents.js`, `backend/src/quizzes.js`, `backend/src/snapshots.js`, `backend/src/pin.js`.
- Les dix migrations de `backend/supabase/migrations/`, de `20261228000000_m159_reconstruction.sql` à `20261229010000_m170b2_guest_quota.sql`.
- Configuration locale non secrète : `backend/supabase/config.jsonc`, `backend/package.json`.

### 3.3 Runtime, navigateur et stockage local

- `runtime/src/runtime.js`, `supabase-auth.js`, `api-client.js`, `config.js`, `claude-compat.js`.
- `runtime/src/quiz-session.js`, `session-protocol.js`, `pin.js`.
- `runtime-app/src/main.js`.
- Lecture ciblée, sans modification, de `runtime-app/public/legacy/index.html` pour la sélection/réduction des photos, IndexedDB et le cache de progression.
- `prototype-local/m153-l2/src/indexeddb-store.js` et `prototype-local/m153-quiz-completion/src/model.js`.

### 3.4 Tests lus pour leur périmètre

- `backend/test/guest-identity.test.js`, `backend/test/guest-quota.test.js`.
- `runtime/test/guest-identity.test.js`, `runtime/test/guest-quota.test.js`.
- `tests/l3/m170b1.test.js`, `tests/l3/m170b2.test.js`, `tests/l3/m168.test.js`.
- `runtime-app/test/integrated/m170b1.e2e.test.js`, `m170b2.e2e.test.js`, `m168.e2e.test.js`.
- Nettoyage de `tests/l3/m159.test.js`, notamment son usage de `flamquiz.allow_purge` et de `deleteUser` dans un bloc qui ignore les erreurs.

## 4. Exigences techniques extraites de P9

**[V] Les documents candidat demandent notamment :**

1. une configuration versionnée par `purposeId`, avec base légale approuvée, notice, règle d’âge, preuve attendue, opérations bloquées, retrait et conservation ;
2. un refus serveur par défaut lorsqu’une finalité est `not_configured` ; `not_required` doit être une décision approuvée, pas une valeur par défaut ;
3. des états explicites `pending`, `granted`, `refused`, `withdrawn`, `blocked`, `expired`, sans booléen global `p9Accepted` ;
4. la séparation technique de l’identité Auth, du profil enfant, du compte adulte, de `email_confirmed`, de la déclaration de majorité, de l’attestation d’autorité parentale, du choix de l’enfant, du consentement parental et de l’abonnement ;
5. un gate backend avant réserve de quota et avant tout appel au fournisseur photo, ainsi qu’une information enfant avant sélection/transmission selon le texte approuvé ;
6. un retrait par finalité qui bloque les traitements futurs sans effacer automatiquement toute la progression pédagogique ;
7. des durées par catégorie et des workflows d’effacement sélectif, idempotents, propagés aux sous-traitants et compatibles avec les sauvegardes ;
8. aucune pièce d’identité, selfie ou biométrie systématique, et aucune déduction de majorité/autorité parentale depuis un e-mail confirmé ou un paiement ;
9. la conservation de la progression invitée indépendamment de l’abonnement, sans expiration courte, tout en respectant les droits à l’effacement et une durée maximale à valider.

**[S] Ces exigences sont un contrat candidat, pas une validation juridique.** Les bases légales et plusieurs parcours restent explicitement à arbitrer dans les documents eux-mêmes.

## 5. Faits techniques vérifiés sur le code B1/B2

### 5.1 Séparation des identités et des preuves

| Notion | Constat **[V]** | Écart P9 |
|---|---|---|
| Identité invitée | Authentification anonyme Supabase ; `account_identities.kind='guest'` ; `authorizeGuest` ; pas de création automatique de `parent_accounts` dans `authenticate()` | Socle réutilisable, mais aucun gate de finalité avant `signInAnonymously`, enrôlement ou bootstrap |
| Profil enfant | `profiles` contient `display_name`, `status`, `level`, famille et dates ; `guest_profiles` impose un lien unique compte/famille/profil | Aucun âge, tranche d’âge, choix enfant ou représentant ; le niveau `6e`/`Seconde` ne doit pas être converti en âge légal |
| Compte adulte | `kind='adult'`, `state='adult_finalized'` et ligne `parent_accounts` | Aucun attribut distinct de majorité ou d’autorité parentale |
| Confirmation e-mail | `hasRealEmailConfirmationProof()` exige identité non anonyme, `email_confirmed_at`, e-mail identique à l’intention, token non anonyme, AMR `otp` et nouvelle session ; `completeConversion()` le vérifie | Preuve P10 réutilisable, mais elle ne prouve ni majorité ni autorité parentale |
| Provision adulte directe | `provisionAdultInTransaction()` exige e-mail confirmé, identité non anonyme et AMR `password` ou `otp`, puis crée le compte adulte | Même réserve : aucun contrôle P9 distinct avant les droits parentaux |
| Déclaration de majorité | Aucun champ, route ou écran trouvé | Absente |
| Autorité parentale | Aucun champ, route ou écran trouvé ; le vocabulaire UI « parent » ne constitue pas une attestation persistée | Absente ; à ne pas déduire de l’e-mail |
| Choix de l’enfant | Aucun registre de choix/assentiment par finalité | Absent |
| Consentement parental | Aucun registre par finalité/version de notice | Absent ; création de compte et PIN ne doivent pas lui être assimilés |
| Abonnement/paiement | Aucune route, table ou intégration de paiement trouvée | Aucune déduction actuelle à corriger, mais toute future intégration devra rester séparée |
| Conservation sans abonnement | Aucun champ d’expiration courte dans B1/B2 et aucun système de paiement conditionnant les acquis | Compatible avec la décision produit ; cela ne définit pas une durée maximale licite |

Références principales : `backend/src/auth.js:34-51`, `backend/src/auth.js:84-169`, `backend/src/auth.js:225-310`, `backend/src/auth.js:379-529`, `runtime-app/src/main.js:198-211`, `runtime-app/src/main.js:960-1080`.

### 5.2 Routes existantes et points d’application P9

**[V] Inventaire statique des routes de `backend/src/app.js` :**

| Route | Autorisation actuelle | Contrôle P9 à ajouter **[P]** |
|---|---|---|
| `GET /health` | Public | Vérifier que les métriques ne contiennent aucune donnée personnelle |
| `POST /devices/enroll` | Principal Auth ; limite mono-appareil invité | Finalité identité/appareil avant insertion ; ne suffit pas à contrôler l’appel Auth initial déjà fait par le navigateur |
| `POST /guest/bootstrap` | `authorizeGuest` + appareil actif | Gate création/maintien du profil, transaction avec le bootstrap ; aucun droit parental |
| `POST /account/adult/provision` | E-mail confirmé + AMR adulte | Finalité compte adulte ; preuves majorité/autorité séparées si requises |
| `POST /account/conversion/start` | Invité + appareil | Notice/finalité de rattachement ; minimisation et durée de l’intention e-mail |
| `GET /account/conversion/status` | Principal Auth, sans appareil obligatoire | Lecture limitée à l’intention ; réévaluer la nécessité du contrôle appareil |
| `POST /account/complete-registration` | Preuve OTP/e-mail réelle + appareil + absence de génération active | Ajouter les preuves P9 sans affaiblir P10 ni le transfert B2 |
| `POST /family` | Principal non invité ; provision adulte dans la transaction | Finalité de gestion familiale et autorité parentale si requise |
| `GET /family/snapshot` | Invité/adulte de sa famille | Finalité de lecture des profils ; ne pas exposer de données adulte à l’enfant |
| `POST /profiles` | `authorizeAdult` | Gestion parentale et lien explicite avec le profil |
| `POST /profiles/:id/level` | Invité ou adulte du profil | Finalité de modification du profil ; préserver le droit invité P7 |
| `POST /profiles/:id/quizzes` et `/metadata` | Invité ou adulte ; publication client limitée | Finalité pédagogique, distincte de l’autorisation fournisseur IA |
| `GET/PUT /profiles/:id/documents` | Invité ou adulte du profil | Lecture/écriture pédagogique, classification et effacement par document |
| Routes `/pin/*` | `authorizeAdult` | Finalité de sécurité parentale ; préserver M160 et la réauthentification |
| `POST /profiles/:id/ai/quiz` | Invité ou adulte du profil | Gate `photo_ai_generation` avant réserve et fournisseur ; re-vérification avant publication |
| `GET /profiles/:id/ai/quota` | Invité ou adulte du profil | Lecture du quota, distincte de l’exécution IA |
| `GET /profiles/:id/ai/quiz/:generationId` | Invité ou adulte du profil | Lecture d’un résultat existant, à distinguer d’une nouvelle génération |
| `GET /profiles/:id/snapshot` et `/attempts/:attemptId` | Invité ou adulte du profil | Finalité de lecture de la progression |
| `POST /profiles/:id/completions` | Invité ou adulte du profil | Finalité de complétion pédagogique ; ne pas la confondre avec une nouvelle génération IA |
| `/sessions/logout`, `/sessions/revoke-all`, `/devices/:id/revoke` | Principal et appareil actif | Fonctions de sécurité à laisser disponibles ; révocation ≠ effacement |

**[V] Aucune route `DELETE`, aucun endpoint de choix/notice/retrait, aucune demande d’accès/export/effacement et aucune tâche de rétention n’existent dans `app.js`.**

### 5.3 Données serveur réellement prévues par les migrations

| Groupe | Tables et contenus observés **[V]** |
|---|---|
| Compte et famille | `parent_accounts(account_id, created_at)` ; `account_identities(account_id, kind, state, timestamps)` ; `families(family_id, owner_account_id, name, created_at)` ; `family_aggregates` ; `profiles(profile_id, family_id, display_name, status, level, created_at)` ; `guest_profiles(account_id, family_id, profile_id, created_at)` |
| Conversion | `conversion_intents(intent_id, account_id, email, original_session_id, redirect_to, state, proof_session_id, created_at, updated_at, confirmed_at, finalized_at)` |
| Appareils et sessions | `devices(device_id, account_id, name, status, guest_account_id, timestamps)` ; `session_devices(session_id, account_id, device_id, status, timestamps)` |
| Quiz et documents | `quiz_versions` : identifiants, titre, matière, niveau, chapitre, leçon, type, questions/choix/bonne réponse et récompense ; `profile_documents` : payload JSONB libre borné, révision et hash, incluant quiz affichables, `session-quiz` et journal `etoiles` |
| Progression | `profile_aggregates(projection JSONB)` ; `profile_badges(badge_id, attempt_id, acquired_at)` |
| Complétion | `operations`, `attempts`, `reward_events`, `receipts`, `conflicts` : identifiants, hashes, révisions, statuts, dates ; `attempts.outcome` contient chapitre, points, pourcentage, étoiles et record, pas la liste brute des réponses |
| PIN | `profile_pin_credentials` et `profile_pin_devices` : sels, dérivés scrypt, échecs, verrouillage et révisions ; pas de PIN brut |
| IA et quota | `ai_generations` : famille/profil/génération, `request_hash`, état, références quiz/document, code provider, retry, quota, tokens, nombre d’images et dates ; `profile_ai_usage` : compteurs/période ; `guest_ai_allocations` : compte/profil d’origine, compteurs, état et instantané de transfert |

**[V] Points de minimisation favorables :**

- `ai_generations` ne contient pas de colonne prompt, image, data URL ou réponse brute ; `publicView()` n’expose pas `request_hash` (`backend/src/ai-generations.js:37-56`, migration M168).
- Les documents refusent les chaînes `data:image/` et plusieurs noms de champs sensibles (`backend/src/documents.js:20-48`).
- Les erreurs fournisseur sont normalisées et les deux seuls `console.log` backend trouvés concernent le démarrage/réconciliation, sans payload métier (`backend/src/server.js:38-44`).
- La configuration Supabase locale désactive Storage et Analytics et active les confirmations e-mail ; il s’agit d’une configuration de test, pas d’une preuve de production (`backend/supabase/config.jsonc`).

**[ND] Ces constats ne prouvent pas l’absence de données personnelles dans tous les payloads JSONB, les logs infrastrukturels, les sauvegardes ou chez les prestataires.** Les documents applicatifs acceptent du texte libre ; les hashes restent liés à une famille/un profil et ne sont pas anonymes.

### 5.4 Flux photo et prompt

**[V] Le flux réel est le suivant :**

1. l’iframe propose un `<input type=file>` et une prévisualisation, sans écran P9 préalable (`runtime-app/public/legacy/index.html:1886-1909`) ;
2. `shrink()` redimensionne via canvas et réencode en JPEG, mais son `catch` retourne le fichier original (`runtime-app/public/legacy/index.html:1927-1933`) ;
3. `create()` construit un prompt libre contenant le niveau choisi dans l’iframe, puis appelle `sample.json` (`runtime-app/public/legacy/index.html:2062-2071`) ;
4. le runtime convertit les Blob en data URLs et conserve dans localStorage un `generationId`, une date et une empreinte SHA-256 du prompt et des data URLs, pas les images brutes dans cet enregistrement (`runtime/src/claude-compat.js:281-328`) ;
5. le backend parse le prompt et les images, vérifie la configuration provider, réserve dans `beginGeneration`, puis appelle le fournisseur (`backend/src/ai-generations.js:479-535`) ;
6. le prompt client est transmis tel quel au fournisseur ; le niveau de `profiles.level` est bien utilisé pour le hash et les métadonnées serveur, mais il ne réécrit pas le prompt (`backend/src/ai.js:220-277`).

**Écarts [V] :**

- aucun contrôle de finalité/notice/consentement avant réservation ou appel ;
- aucune garantie EXIF/GPS sur le chemin de repli qui retourne le fichier original ;
- aucun recadrage obligatoire ni avertissement P9 contre les noms/visages/données de tiers dans l’écran examiné ;
- le niveau présent dans le prompt fournisseur reste influencé par le client, malgré le niveau autoritaire utilisé ailleurs ; le prompt libre peut aussi contenir des données non nécessaires ;
- les images et le prompt résident en mémoire dans le navigateur et le backend pendant la requête ; aucune purge mémoire ou temporaire externe n’est démontrable par cette revue.

### 5.5 Stockages navigateur inventoriés

| Stockage | Contenu observé **[V]** |
|---|---|
| Session Supabase | `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true` (`runtime/src/supabase-auth.js:8-17`) |
| localStorage appareil | `flamquiz.device-id.v1` (`runtime/src/runtime.js:248-264`) |
| localStorage conversion | `flamquiz.guest-conversion-intent.v1` (`runtime-app/src/main.js:19-30`) |
| localStorage IA | `flamquiz.ai-pending.<profileId>` : generationId, empreinte, date (`runtime/src/claude-compat.js:285-298`) |
| localStorage PIN | `flamquiz.pin.v1.<profileId>` : état, échecs, verrouillage et vérificateur appareil (`runtime/src/pin.js:33-60`) |
| localStorage session quiz | `flamquiz.quiz-session.v1.<profileId>` : quiz complet avec bonnes réponses, index, réponses, score et dates (`runtime/src/quiz-session.js`, `session-protocol.js`) |
| localStorage progression | `flamquiz.certified-progression.<profileId>` (`runtime-app/public/legacy/index.html:3034-3044`) |
| IndexedDB legacy | Base `flamquiz-sync-<scope famille/profil>`, stores `operations` et `meta` ; un filtre refuse images/fichiers/secrets dans les opérations (`runtime-app/public/legacy/index.html:2152-2185`) |
| IndexedDB M153 | Base `flamquiz-m153-l2:<installation>:<famille>:<profil>`, stores `meta`, `outbox`, `receipts`, `cacheSnapshot`, `conflicts`, `quarantine` (`prototype-local/m153-l2/src/indexeddb-store.js`) |
| Photos en mémoire | `File`/`Blob`, data URLs et object URLs ; leur libération sur tous les chemins d’erreur n’est pas démontrée |

**[V] `signOut()` révoque la session et supprime l’identifiant appareil, mais ne supprime pas les clés de session quiz, PIN, progression certifiée, IA en attente ou conversion, ni les bases IndexedDB legacy/M153.** La déconnexion n’est donc pas un effacement (`runtime/src/runtime.js:91-100`, `runtime-app/src/main.js:1109-1125`).

**[ND] Une suppression serveur ne peut pas garantir l’effacement immédiat des copies hors ligne déjà présentes sur un appareil.** Cette limite devra être expliquée et testée, pas masquée par une confirmation « tout est supprimé ».

### 5.6 Conservation et suppression

**[V] Constats favorables :**

- pas de date d’expiration courte dans `account_identities`, `guest_profiles` ou `guest_ai_allocations` ;
- plusieurs tables pédagogiques ont `ON DELETE CASCADE` depuis `profiles` ;
- les triggers d’immuabilité autorisent explicitement `DELETE` lorsque `flamquiz.allow_purge='on'`, ce qui rend une purge contrôlée techniquement envisageable (`20261228000000_m159_reconstruction.sql:176-245`).

**[V] Obstacles et limites :**

- aucune route métier de suppression de profil, espace invité ou compte adulte ; seul le PIN device possède un `DELETE` applicatif ;
- `attempts`, `reward_events`, `receipts` et `conflicts` ont des FK sans `ON DELETE CASCADE` et des triggers d’immuabilité ; une cascade simple depuis `profiles` ne doit pas être réputée suffisante lorsque des tentatives existent ;
- `guest_ai_allocations` n’a pas de FK vers le couple famille/profil, seulement vers `account_identities` et une contrainte d’unicité ; une suppression du seul profil peut donc laisser une allocation orpheline ;
- `conversion_intents` conserve e-mail, sessions et `redirect_to` après finalisation ; aucune purge par état ou ancienneté n’existe ;
- `ai_generations`, hashes, tokens et compteurs n’ont pas de durée propre indépendante du profil ;
- le nettoyage de `tests/l3/m159.test.js:634-638` utilise `allow_purge` puis `deleteUser` en ignorant les erreurs : ce n’est pas une preuve d’effacement complet ;
- aucun test trouvé ne vérifie un effacement sélectif de bout en bout, les orphelins, les sauvegardes, les prestataires ou les stockages locaux.

## 6. Écarts bloquants et incompatibilités à arbitrer

### R1 — Le premier traitement distant précède tout gate

**[V]** `runtime-app/src/main.js:203` appelle `signInAnonymously()` directement depuis le bouton « Découvrir sans compte ». L’enrôlement et le bootstrap arrivent ensuite. Le backend ne peut donc pas autoriser au préalable la création de l’identité Auth.

**[P]** Privilégier une découverte locale sans appel Auth/API métier tant que la finalité n’est pas configurée et que les preuves requises ne sont pas recueillies. Si une autre option est juridiquement retenue, il faudra préciser qui recueille la preuve avant l’appel Auth direct et comment le backend la vérifie ensuite. Ne pas simplement ajouter un gate à `/guest/bootstrap` et déclarer le problème résolu.

### R2 — E-mail confirmé et fonctions parentales

**[V]** L’e-mail confirmé est nécessaire pour P10, mais il est aussi actuellement suffisant, avec les autres contrôles de session, pour obtenir `adult_finalized` puis les fonctions présentées comme parentales. Aucune attestation distincte n’existe.

**[S]** Si P9 exige une attestation d’autorité parentale avant ces fonctions, le comportement actuel est incompatible. **[P]** Conserver P10 comme contrôle minimal et ajouter une autorisation P9 séparée ; ne pas affaiblir la preuve e-mail et ne pas renommer rétroactivement une attestation en « vérification ».

### R3 — Même identité convertie ou parent distinct

**[V]** B1/B2 conserve `user.id`, transforme `account_identities` en adulte, fait de ce compte le propriétaire de la famille et attache `guest_ai_allocations.account_id` à cette identité.

**[S]** Si le parcours validé impose une session/un compte parent distinct de l’identité enfant, le modèle actuel ne représente pas cette relation. **[P]** Il faudra alors une table de liaison enfant↔parent, une revue de la propriété familiale, des appareils/sessions et un transfert inter-comptes du quota. Une simple case à cocher dans la conversion actuelle ne résoudrait pas cette exigence. Si une conversion assistée sur le même appareil est acceptée, il faut le documenter comme choix explicite et encadrer le parcours adulte dans l’UI.

### R4 — Gate IA et concurrence avec le retrait

**[V]** Aucune évaluation P9 n’existe dans `generate()` ; la réserve précède l’appel provider.

**[P]** Évaluer la finalité dans la même transaction que `beginGeneration` et les verrous compte/profil/allocation. Un retrait concurrent doit avoir un ordre déterministe. Comme un retrait peut survenir pendant l’appel fournisseur, il faut aussi :

- re-vérifier le gate avant `completeGeneration` ;
- empêcher toute nouvelle publication/débit après retrait ;
- définir dans la machine M168 le sort de l’opération et la demande de suppression fournisseur ;
- ne pas créer un second registre de génération concurrent.

**[S]** Le sort d’un résultat déjà publié et d’un simple rejeu idempotent après retrait dépend de la politique validée. Les distinguer techniquement d’une nouvelle exécution permet de préserver l’accès pédagogique sans relancer le fournisseur.

### R5 — Rétention B1/B2 et idempotence

**[P]** Purger automatiquement les intentions de conversion ou l’allocation transférée casserait potentiellement la reprise idempotente et l’instantané B2. Il faut séparer l’intention opérationnelle temporaire de la preuve minimale à conserver selon une durée approuvée, puis adapter le contrat de rejeu avant toute purge. Ne pas supprimer ces lignes au nom d’une durée non validée.

### R6 — Effacement sélectif et anti-reset

**[V]** Le quota B2 est attaché à une identité ; aucun registre anti-abus inter-identités n’existe. La suppression d’une identité peut donc permettre un nouveau crédit lors d’une nouvelle identité anonyme.

**[S]** Une conservation anti-reset après effacement et le droit à l’effacement peuvent entrer en tension. **[P]** Toute trace résiduelle doit faire l’objet d’une finalité, base, durée, information et procédure de recours validées. Ne pas conserver `guest_ai_allocations` indéfiniment par effet de bord et ne pas introduire IP/HMAC/fingerprinting dans cette revue.

### R7 — Paiement futur

**[V]** Aucun paiement n’existe. **[P]** Un futur statut commercial devra être stocké séparément des preuves P9 et ne devra ni ouvrir automatiquement les droits parentaux ni conditionner la conservation des acquis.

## 7. Architecture cible proposée

### 7.1 Moteur de finalités et preuves

**[P] Ajouter un module serveur indépendant, appelé après l’authentification/autorisation existante et avant toute mutation sensible :**

`authentifier → autoriser famille/profil → évaluer la finalité et ses preuves → muter ou appeler le prestataire`

Composants conceptuels, sans figer le schéma SQL avant revue :

- `privacy_purpose_versions` : `purposeId`, version, statut de configuration, référence de base légale approuvée, règle d’âge, notice, provider et règle de rétention ;
- `privacy_notice_versions` : identifiant stable et empreinte/contenu approuvé de la notice ;
- `privacy_choices` : sujet, finalité/version, acteur et rôle déclaré, choix, horodatage, canal, méthode de vérification, lien de retrait/remplacement et clé d’idempotence ;
- attestations de majorité et d’autorité parentale dans des enregistrements distincts, avec statut déclaratif et non « vérifié » ;
- aucune photo, pièce d’identité, date de naissance complète, prompt, token ou contenu scolaire dans ces preuves.

Règles :

- `not_configured` refuse les opérations concernées ;
- `not_required` n’est possible que par configuration approuvée ;
- les choix enfant et parent sont des lignes/preuves distinctes ;
- une nouvelle notice ou un nouveau provider invalide ou déclenche la revue définie par la règle ;
- le client ne peut pas fournir les compteurs, rôles ou booléens qui font autorité ;
- logout, révocation et exercice des droits restent disponibles même après retrait.

### 7.2 Parcours invité direct

**[P] Option recommandée sous réserve juridique : découverte locale d’abord.**

1. présenter l’information et les limites sans créer d’identité distante ;
2. n’appeler ni `signInAnonymously`, ni enrôlement, ni bootstrap tant que les conditions de la finalité ne sont pas satisfaites ;
3. après validation, réutiliser B1 pour créer l’identité, l’appareil, le profil unique et l’allocation ;
4. appliquer les gates serveur à chaque opération distante sensible ;
5. conserver les quiz/progression sans abonnement et sans expiration courte.

**[S] Si le responsable de traitement retient un autre modèle, son point de recueil préalable doit être spécifié avant de modifier le code.**

### 7.3 Génération photo

**[P]**

- afficher la notice enfant et recueillir les choix requis avant sélection/transmission ;
- construire le prompt côté serveur à partir d’un gabarit versionné et du `profiles.level` autoritaire ; supprimer le prompt libre et le niveau client de la frontière provider ;
- n’envoyer que les champs strictement nécessaires, sans compte, e-mail, famille, profil, PIN ou token ;
- rendre le réencodage/suppression EXIF-GPS obligatoire : en cas d’échec, refuser la photo plutôt que retourner l’original ; vérifier les octets par tests synthétiques ;
- évaluer le gate dans `beginGeneration` avant toute réserve ;
- re-évaluer avant publication et orchestrer le sort d’une opération dont le gate change pendant l’appel ;
- distinguer exécution, récupération d’un résultat et accès à un quiz existant ;
- conserver le quota et la machine M168 comme autorités uniques.

### 7.4 Rétention et effacement

**[P] Mettre en place :**

- un registre de règles de rétention versionné par catégorie/finalité, pas une constante globale `retentionDays` ;
- une demande d’effacement avec périmètre figé et états `received → identity_check → scope_review → approved → active_data_deleted → processors_pending/backup_expiry_pending → completed`, plus refus/limitation motivé ;
- un manifeste d’éléments à supprimer et un suivi par système, sans recopier le contenu effacé ;
- une procédure SQL service-role uniquement, transactionnelle lorsque possible, qui verrouille le compte/profil, stoppe les écritures, respecte l’ordre des FK et n’active `allow_purge` que localement dans la transaction contrôlée ;
- une orchestration durable pour Auth et les prestataires, car leur suppression n’est pas dans la même transaction PostgreSQL ;
- des marqueurs de suppression (tombstones) minimaux et expirants pour réappliquer les suppressions après restauration de sauvegarde ;
- un effacement navigateur au mieux des clés localStorage, des deux bases IndexedDB, des sessions et object URLs, avec statut honnête sur les copies hors ligne impossibles à atteindre à distance.

Le retrait IA seul ne doit pas déclencher automatiquement la suppression de toute la progression. Chaque catégorie doit être évaluée selon sa propre règle.

## 8. Tests nécessaires avant toute ouverture

### 8.1 L1 — Unitaires et backend

- `not_configured` refusé, `not_required` uniquement configuré, transitions valides/invalides, notice obsolète, retrait et expiration ;
- matrice prouvant l’indépendance identité invitée / profil / adulte / e-mail / majorité / autorité / choix enfant / consentement parental / paiement ;
- payload client forgé ignoré ; isolation inter-familles et inter-profils ;
- recueil de choix idempotent et concurrent ; retrait face à `beginGeneration` et `completeGeneration` ;
- gate IA invalide : zéro appel provider, zéro ligne de génération, zéro réserve et zéro débit ;
- après retrait IA : comportement explicitement testé pour nouvelle génération, rejeu, lecture d’un quiz existant et complétion pédagogique ;
- prompt serveur autoritaire et liste blanche du payload provider ; refus du repli vers une image originale non assainie ;
- ordre de purge SQL, tables immuables, allocation orpheline, rejeu d’une demande et absence d’effet sur une nouvelle identité ;
- non-régression M160–M169 et B1/B2.

### 8.2 L2 — Chromium

- découverte sans appel Auth/API métier avant les preuves requises ;
- notices lisibles à 360 px, clavier, contraste et lecteur d’écran ; aucun consentement précoché et aucun écran ID/selfie ;
- parcours enfant et adulte distincts selon l’arbitrage retenu ; e-mail confirmé seul ne satisfait pas une preuve P9 supplémentaire ;
- refus photo : aucune requête contenant la photo ne quitte le navigateur et aucun crédit n’est réservé ;
- image JPEG synthétique avec EXIF/GPS : vérifier les octets effectivement transmis et le refus si l’assainissement échoue ;
- retrait sur un appareil puis tentative sur un second ; affichage honnête des opérations hors ligne ;
- progression conservée sans abonnement et après refus IA ; déconnexion clairement distincte de l’effacement ;
- effacement des clés localStorage et bases IndexedDB, y compris pending IA, session quiz, PIN et cache certifié.

### 8.3 L3 — Supabase/PostgreSQL/Chromium réels locaux

- vrai GoTrue et PostgreSQL jetables, provider simulé uniquement à sa frontière HTTP ;
- preuve et bootstrap/conversion transactionnels ; concurrence choix/retrait/génération/conversion ;
- transfert B2 et rejeu de conversion préservés après introduction des preuves P9 ;
- inventaire SQL avant/après suppression d’un profil, d’un espace invité et d’un compte converti, avec deux familles et plusieurs profils ;
- couverture de `attempts`, `reward_events`, `receipts`, `conflicts`, documents, sessions quiz, badges, PIN, générations, quotas et intentions ;
- injection d’échec Auth/provider/sauvegarde puis reprise avec le même request ID ;
- restauration d’une sauvegarde synthétique et réapplication des marqueurs de suppression ;
- inspection des logs et artefacts : aucune photo, prompt, adresse e-mail, nom d’enfant ou token ;
- vérification des copies IndexedDB/localStorage et de la limite des appareils hors ligne.

### 8.4 L4 — Appareils et prestataires réels, après autorisation distincte

- petits écrans, lecteurs d’écran, appareils photo/sélecteurs de fichiers iOS/Android et métadonnées EXIF sur images synthétiques ;
- éviction du stockage, perte d’accès P4 et copies hors ligne ;
- configuration Auth/hosting/logs/sauvegardes réellement déployée ;
- suppression fournisseur et sous-traitants démontrée contractuellement et techniquement, sans données réelles d’enfants tant que l’autorisation spécifique n’est pas donnée.

## 9. Dépendances juridiques, produit et contractuelles

Les points suivants ne peuvent pas être résolus par du code :

1. identité et coordonnées du responsable de traitement, exploitant et contact pour les droits ;
2. qualification du service offert à l’enfant, au parent ou aux deux, et relation contractuelle applicable ;
3. base légale et justification par finalité, tranches d’âge visées et nécessité d’une donnée d’âge ;
4. nécessité et méthode proportionnée de l’autorité parentale, consentement conjoint éventuel, opposition d’un autre titulaire et gestion des conflits ;
5. possibilité et périmètre d’une découverte locale sans traitement distant ;
6. textes enfant/parent définitifs, versions de notice et modalités de retrait ;
7. qui peut lire, exporter, rectifier ou supprimer chaque donnée, et traitement des demandes contradictoires ;
8. durées par catégorie, inactivité longue, intentions de conversion, hashes IA, preuves, logs et anti-abus ;
9. examen AIPD, mesures de sécurité, gestion d’incident et éventuel DPO ;
10. fournisseur IA, entité contractante, régions, support, sous-traitants, transferts, rétention, entraînement, suppression et assistance aux droits ;
11. contrats Supabase/hébergement/e-mail/supervision, sauvegardes, replicas, journaux et restauration ;
12. décision écrite autorisant une population et un périmètre de test réel.

**[ND] Aucun de ces points n’est démontré par le code ou par la présente revue.**

## 10. Ordre de développement recommandé

Les lots techniques peuvent être développés avec des configurations synthétiques, mais leur **activation réelle** dépend du lot 0.

| Ordre | Lot indépendant et testable | Dépendances / critère de sortie |
|---|---|---|
| 0 | Verrou gouvernance P9 | Bases, responsable, publics, parcours parent/enfant, notices, durées, rôles, AIPD et prestataires documentés ; sinon aucun traitement réel |
| 1 | Inventaire synthétique exhaustif et modèle de menace | Schéma, payloads, localStorage/IndexedDB, logs, sauvegardes et matrice de suppression relus ; fixtures sans données réelles |
| 2 | Moteur de finalités et preuves en mode synthétique | L1 vert, refus `not_configured`, preuves séparées, aucune activation production |
| 3 | Découverte locale et gates invité | L2/L3 prouvant l’absence d’Auth/API avant autorisation et la non-régression B1/B2 |
| 4 | Minimisation photo et gate IA M168 | Payload serveur minimal, EXIF/GPS testé, zéro appel/débit sur refus, concurrence de retrait |
| 5 | Preuves adultes et autorité parentale | Arbitrage même compte/compte distinct tranché ; P10 et transfert B2 préservés ; parcours d’opposition/retrait |
| 6 | Rétention et effacement sélectif | Dry-run puis L3 SQL/navigateur, orchestration Auth/prestataires/sauvegardes et limite hors ligne documentée |
| 7 | Droits, notices et exploitation | UI enfant/parent accessible, demandes de droits, support, journaux minimisés et suite complète de non-régression |
| 8 | Qualification réelle et L4 | Contrats, configuration de production, tests provider/suppression et autorisation écrite spécifique ; aucun déploiement implicite |

**Dépendance particulière :** si la génération photo requiert une preuve parentale, le lot 5 doit précéder l’activation du lot 4, même si leurs développements synthétiques peuvent avancer séparément. Tout lot paiement futur reste distinct et postérieur à ces arbitrages.

## 11. Synthèse vérifié / supposé / proposé / non démontré

### Vérifié **[V]**

- B1 sépare correctement les gardes invité/adulte et B2 conserve un quota serveur total et transférable.
- La confirmation e-mail OTP est réelle dans le parcours de conversion, mais aucune majorité/autorité/consentement P9 n’existe.
- Aucune expiration courte ou condition d’abonnement n’est codée pour la progression invitée.
- Aucune finalité P9, notice versionnée, demande de droits ou suppression bout en bout n’est implémentée.
- Le registre IA évite les images/prompts/réponses brutes, mais le prompt provider reste libre et la suppression EXIF/GPS n’est pas garantie.
- Les cascades SQL ne suffisent pas à prouver l’effacement ; des FK restrictives, triggers, une allocation sans FK profil et des stockages locaux doivent être traités.

### Supposé ou conditionnel **[S]**

- L’acceptation juridique d’une conversion sur le même compte/appareil.
- La nécessité d’une tranche d’âge, d’une attestation de majorité et d’une autorité parentale pour chaque finalité.
- Le sort d’un quiz déjà publié après retrait IA.
- La compatibilité d’une trace anti-reset résiduelle avec l’effacement.

### Proposé **[P]**

- Découverte locale avant les traitements distants, moteur de finalités à refus par défaut, preuves séparées et gates transactionnels.
- Prompt construit côté serveur, assainissement photo obligatoire et double évaluation avant appel/publication.
- Registre de rétention par finalité et orchestration d’effacement idempotente avec preuve honnête des limites.
- Lots synthétiques incrémentaux avant toute qualification réelle.

### Non démontré **[ND]**

- Conformité juridique ou levée de P9.
- Schéma/configuration de production, durées Auth, logs, sauvegarde et restauration.
- Rétention, réutilisation, localisation et suppression chez un fournisseur IA réel.
- Effacement sélectif réel de toutes les copies serveur, locales, prestataires et sauvegardes.
- Accessibilité L4 et comportement sur appareils physiques.

## 12. Décision de revue

**Faisabilité technique : oui pour des lots additifs synthétiques ; non pour une déclaration de finalisation P9 immédiate.**

Le socle B1/B2 peut être préservé si le parcours retenu reste celui d’un compte converti sur la même identité. Une exigence de parent distinct, une activation directe de l’identité anonyme sans gate préalable ou une conservation anti-abus non arbitrée constituent des changements d’architecture à faire approuver avant implémentation.

Aucun code n’a été modifié, aucune migration n’a été créée, aucun fournisseur distant n’a été activé, aucune donnée réelle d’enfant n’a été collectée et aucune dépense n’a été engagée. Aucune fusion, aucune PR et aucun déploiement ne sont réalisés. `main`, `preserved/` et `legacy/` ne sont pas modifiés.
