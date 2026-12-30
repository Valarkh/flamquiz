# ADR M170-A — Identité invitée et rattachement à un compte adulte

- **Statut** : proposé, **corrigé après revue indépendante (R1–R4, M170-A.1)**, en attente de validation du propriétaire. Mission de conception, aucun code.
- **Branche** : `feature/m170a-guest-identity-adr-20261229`
- **Baseline** : HEAD M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe` (parent M168 `0aa53ce5fb3f3317887c838d9dcfc54938880ae7`)
- **Révision** : M170-A.1 — corrections R1 (parcours de conversion/confirmation email), R2 (bootstrap invité vs gestion parentale), R3 (preuve de conversion observée), R4 (révocation des sessions à prouver). Sources : revue indépendante `architecture/REVUE-INDEPENDANTE-M170A-20261229.md` et documentation officielle Supabase [Convert an anonymous user](https://supabase.com/docs/guides/auth/auth-anonymous/convert) (consultée le 2026-12-29, page mise à jour le 2026-12-17).
- **Documents associés** : `architecture/M170A-SEQUENCES-MAPPING.md` (schémas de séquence + mapping des données), `reports/M170A-RAPPORT-FINAL-20261229.md`, `reports/M170A-1-RAPPORT-CORRECTIF-20261229.md`.
- **Périmètre initial** : conception uniquement. Aucun code applicatif, aucune migration SQL, aucun secret, aucun appel fournisseur.
- **Addendum normatif M170-B1** : la section 10 décrit le contrat réellement implémenté et testé sur `vibe/m170b1-guest-identity-634a74`. Elle prévaut sur les hypothèses antérieures contredites par B0/B1, notamment P7, l'autoconfirmation, la preuve OTP et les révisions de snapshot.

## 1. Contexte et décisions produit déjà validées (rappel, non remis en cause)

D'après `docs/DECISIONS.md` relu sur le HEAD M169 et le cadrage de préparation :

- le profil doit pouvoir fonctionner **localement avant rattachement** à un compte adulte ;
- la **synchronisation complète entre appareils** intervient **après rattachement** ;
- le compte adulte n'est **pas obligatoire** pour les usages pédagogiques de base ;
- **trois générations IA sont offertes avant rattachement** ;
- une **erreur technique** de génération ne consomme pas une tentative gratuite ;
- quotas par profil **synchronisés côté serveur après rattachement** ;
- seules les **nouvelles générations** consomment un quota ; quiz existants et révisions restent accessibles ;
- achats/abonnements réservés aux adultes ; protections des données identiques gratuit/Premium.

## 2. Constats ancrés dans le code M169 (fait, vérifié)

| # | Constat | Référence |
|---|---|---|
| C1 | `authenticate()` valide le bearer via `admin.auth.getUser(token)`, pose `accountId = user.id`, **insère `parent_accounts` pour tout utilisateur Auth sans distinction**, puis cherche la famille par `owner_account_id` | `backend/src/auth.js:38-48` |
| C2 | `sessionIdFromToken()` lit le claim JWT `session_id` ; `authorize()` exige device enrôlé (`session_devices` + `devices` actifs), famille, et profil actif **dans cette famille** | `backend/src/auth.js:6-17, 49-84` |
| C3 | `enroll()` lie device et session à `accountId` + `sessionId` ; `lockActiveSession()` verrouille `session_devices`/`devices` pour toute mutation | `backend/src/auth.js:19-31, 86-114` |
| C4 | `families.owner_account_id` est une FK **unique** vers `auth.users(id)` ; `devices.account_id` et `parent_accounts.account_id` aussi | `backend/supabase/migrations/20261228000000_m159_reconstruction.sql:10-16, 51-58` |
| C5 | Toute la donnée métier est scopée `(family_id, profile_id)` : `quiz_versions`, `profile_documents`, `attempts`, `operations`, `receipts`, `reward_events`, `profile_badges`, `profile_aggregates`, `ai_generations`, `profile_ai_usage`, `profile_pin_credentials`, `profile_pin_devices` | migrations M159→M168 |
| C6 | La génération IA M168 exige un principal `familyId`+`profileId`+device+session ; quota réservé/débité dans `profile_ai_usage(family_id, profile_id, period_key)` ; registre `ai_generations` clé `(family_id, profile_id, generation_id)` | `backend/src/ai-generations.js`, `backend/src/app.js` (route `/profiles/:id/ai/quiz`) |
| C7 | Côté client, seuls `signUp(email,password)` et `signInWithPassword` existent ; **aucun `signInAnonymously`** | `runtime/src/supabase-auth.js:29-38` |
| C8 | Le shell exige la connexion parentale au boot ; M169 a livré copie locale immédiate, file de synchronisation, marqueur `cleared` propagé au retour réseau (listener `online`) | `runtime-app/src/main.js`, `runtime/src/quiz-session.js` |
| C9 | Le PIN enfant M160 repose sur `profile_pin_credentials`/`profile_pin_devices` scopés famille/profil, avec suppression parentale depuis une session parentale autorisée | migration `20261228040000_m160_child_pin.sql`, `backend/src/pin.js` |

**Conséquence factuelle** : il n'existe aucun principal invité aujourd'hui. Un compteur local ou un faux `familyId` serait insuffisant et dangereux (C2, C5, C6). Toute solution doit produire un **vrai principal serveur** capable de passer `authorize()` et de porter les quotas M168.

## 3. Options comparées

### Option A — Supabase Auth anonyme (`signInAnonymously`)

Un vrai utilisateur `auth.users` marqué anonyme (`user.is_anonymous`, claim JWT correspondant), avec access/refresh tokens et claim `session_id` comme tout utilisateur.

**Avantages**
- **Réutilisation quasi totale de la chaîne éprouvée M159→M169** : `authenticate()` (C1), claim `session_id` (C2), enrôlement appareil (C3), `authorize()` famille/profil, `lockActiveSession`, RLS. M170-B ne réinvente pas l'authentification.
- **Stabilité de `accountId` à la conversion** : la documentation officielle décrit la liaison d'identité **sur le même utilisateur** (« Link an identity to an anonymous user to make them a permanent user and **keep their data** » ; pour OAuth, « the user signs in with the provider and returns to our app with the identity linked to **the same user ID** »). La conservation de `auth.users.id` pour le flux email `updateUser()` est **à confirmer empiriquement en B0** (test d'égalité d'id avant/après) — c'est pourquoi §5.1 impose une **vérification serveur d'égalité stricte de `user.id`** avant toute finalisation, plutôt que de la présumer. Donc `families.owner_account_id`, `devices.account_id`, et toutes les données `(family_id, profile_id)` (C4, C5) **restent dans le bon scope sans migration de FK** : la « migration » devient une conversion d'identité + finalisation métier, pas un remapping de 19 tables.
- **Distinction fiable invité/adulte côté serveur** : `admin.auth.getUser()` expose `user.is_anonymous` — ce n'est **pas une valeur client** (répond au point de vigilance du cadrage).
- Mono-appareil de facto avant rattachement (pas d'email/password à saisir sur un second appareil), ce qui **correspond à la décision produit** « synchronisation complète après rattachement ».

**Risques / limites**
- **Anti-reset structurel** : l'identité anonyme vit dans le stockage du navigateur ; le supprimer (ou réinstaller) crée un **nouveau** compte anonyme donc de **nouveaux crédits**. Aucune option à secret navigateur ne résout cela (voir §7, question P4). Atténuations possibles : avertissement clair, détection de réinstallation impossible de façon fiable sans empreinte invasive — **limite à assumer et à arbitrer**, pas à dissimuler.
- **Anti-abus** : création massive de comptes anonymes → rate limits Supabase + contrôles métier à ajouter (Lot B4).
- **Activation du provider « anonymous »** dans la configuration Supabase du projet : **changement de configuration d'un service distant, nécessitant l'autorisation explicite du propriétaire** avant M170-B.
- **Conversion non instantanée (fait documenté, R1)** : avec confirmations email activées, `updateUser({email})` laisse l'utilisateur **anonyme jusqu'à confirmation** et le mot de passe n'est définissable qu'ensuite ; **sans** confirmations, la conversion est immédiate et GoTrue peut autoconfirmer l'email ; cela ne prouve pas la possession de l'adresse (constat B0). Dans les deux cas, **le token détenu garde `is_anonymous: true` jusqu'au `refreshSession()`**. Le contrat §5 en tient compte (machine à états).
- **Email déjà existant** : `updateUser()` retourne **422 `email_exists`** (fait documenté) → cas « rattachement à un compte existant » traité en §5.6 (P5).
- Vérifications Supabase à faire en M170-B (non vérifiables ici sans service réel) : présence du claim `session_id` dans les JWT anonymes, comportement exact de `updateUser` sur utilisateur anonyme (rotation des tokens, révocation des refresh tokens antérieurs), limites du provider anonyme.

### Option B — Principal invité métier dédié (hors Supabase Auth)

Jeton invité émis par le backend, secret à haute entropie stocké côté client, empreinte stockée serveur, rotation/révocation maison.

**Avantages** : séparation explicite invité/parent ; cycle de vie métier maîtrisable (expiration, révocation, quotas invités dédiés).

**Risques / limites**
- **Double source d'autorité** et **nouveau système d'authentification complet** à sécuriser (émission, stockage hashé, rotation, expiration, révocation, anti-rejeu) : surface d'attaque et maintenance nouvelles.
- **Remapping massif** : `parent_accounts`/`families`/`devices` ont des FK vers `auth.users(id)` (C4) ; un principal hors Auth exige soit des FK nullables, soit des tables miroir, puis une **vraie migration de données** entre `guest_id` et `account_id` lors du rattachement (les 19 tables de C5), avec tous les risques de conflit de révisions CAS M165.1.1 et de sessions M169.
- Ne résout pas mieux l'anti-reset qu'A (secret navigateur supprimable).

### Option C — Tout local avant compte adulte

Profil, quiz et données uniquement locaux ; génération IA impossible avant compte, **sauf** endpoint public anonyme fortement protégé.

- **Sans endpoint public, contredit frontalement la décision produit** (3 générations gratuites avant rattachement) → écartée en l'état.
- **Avec endpoint public anonyme**, on retombe sur une variante de B **avec plus de risques** (endpoint non authentifié exposant un appel fournisseur payant) → écartée.

### Option D — Hybride : amorçage Supabase puis jeton invité métier

Deux sources d'autorité (JWT Supabase + jeton maison) pour les opérations invitées.

- Ajoute la complexité de B **sans supprimer** la dépendance à Supabase ; le cas de conversion cumule les deux cycles de vie. **Écartée** : ne simplifie rien par rapport à A.

### Décision recommandée

> **Retenir l'option A — Supabase Auth anonyme — avec garde-fous métier explicites** (§4, §5), sous réserve de quatre validations préalables du propriétaire : activation du provider anonyme (configuration distante), réponses aux questions produit P1–P6 (§7), vérification des comportements Supabase listés en M170-B lot B0, et arbitrage du cas « email déjà existant ».
>
> Les options B et D sont écartées (double autorité, remapping des 19 tables, surface d'attaque nouvelle) ; C est écartée car contraire aux décisions produit validées.

**Pourquoi A gagne malgré l'anti-reset** : le défaut d'anti-reset est **commun à toutes les options à secret navigateur** (A, B, D) ; il ne départage donc pas les options. À propriétés égales sur ce point, A minimise le code de sécurité nouveau et surtout **évite la migration de données entre comptes** grâce à la stabilité de `auth.users.id` — c'est le critère décisif pour la fiabilité du rattachement (atomicité, idempotence, conservation de l'historique et des crédits).

## 4. Modèle d'identité et frontières d'autorisation

### 4.1 Principaux et états d'identité (R3 : quatre états distincts, jamais confondus)

| Principal / état | Définition | Preuve côté serveur |
|---|---|---|
| **Invité** | utilisateur Supabase **anonyme** + device enrôlé + session active + famille dont il est owner + profil unique issu du bootstrap (§4.2) | `user.is_anonymous === true` via `admin.auth.getUser()` (C1) |
| **Conversion en attente** (`conversion_pending_email_confirmation`) | invité dont un email a été **lié** par `updateUser({email})` mais **pas encore confirmé** : l'utilisateur **reste anonyme** (documentation officielle) | `user.is_anonymous === true` **toujours** ; email de confirmation envoyé ; **aucune autorisation parentale** |
| **Identité liée / email confirmé / session rafraîchie** | trois faits **distincts** : (a) l'email est associé au compte ; (b) l'email est **confirmé** (clic sur le lien ou OTP `email_change`) ; (c) la session a été **rafraîchie** (`refreshSession()`) pour que le JWT porte `is_anonymous: false` — **le token déjà émis conserve `is_anonymous: true` jusqu'au refresh** (documentation officielle) | (a)/(b) observables via `getUser()` (`email_confirmed_at`, `is_anonymous`) ; (c) observable par le claim du token présenté |
| **Adulte (compte métier finalisé)** | `is_anonymous === false` **observé après confirmation ET rafraîchissement**, **`user.id` strictement identique à l'identité invitée initiale**, email confirmé, **et** finalisation métier effectuée (§5) | `getUser()` + comparaison d'id + registre `parent_accounts`/`converted_at` |

**R3 + C1 — règle d'or** : ni la saisie d'un email, ni le retour initial de `updateUser()`, ni un email lié non confirmé, ni un simple `is_anonymous === false` ne constituent une preuve de conversion. Les autorisations parentales et la finalisation métier s'appuient **uniquement sur l'état réellement observé après confirmation de l'adresse ET rafraîchissement de session**, vérifié côté serveur ; **tant que l'adresse n'est pas vérifiée, l'application reste en `email_unverified`** (espace invité utilisable, aucun droit parental).

| Ressource | Définition | Preuve côté serveur |
|---|---|---|
| **Famille** | `families` dont `owner_account_id` = le compte (invité ou adulte) ; une famille a **un** owner (FK unique, C4) | jointure `owner_account_id` |
| **Profil enfant** | `profiles` rattaché à la famille, autorisation = famille + profil + device + session (C2, inchangée) | `authorize()` existant |
| **Appareil** | `devices` + `session_devices` liés au compte et à la session (C3) | `authorize()` / `lockActiveSession()` existants |

### 4.2 Frontières (règles d'autorisation cible, corrigées R2)

- **F1 — Invité ≠ adulte métier** : `parent_accounts` n'est **pas** créé pour un anonyme ni pour une conversion en attente (correctif de C1 en M170-B). Il est créé à la finalisation vérifiée de conversion ou par le provisioning adulte direct. La création de famille `POST /family` peut effectuer ce provisioning atomiquement pour un `adult_candidate` satisfaisant les preuves techniques décrites en §10.6. Les autres routes de gestion parentale exigent le statut **adulte finalisé**, jamais la seule saisie d'un email.
- **F2 — Bootstrap invité contrôlé (R2)** : la création de l'espace invité n'est **pas** une gestion parentale. Elle passe par un **bootstrap initial unique et contrôlé** : `POST /guest/bootstrap` crée **atomiquement** (une transaction, verrou `pg_advisory_xact_lock(account_id)` comme `enroll()` C3) **une famille + un profil unique + leurs agrégats**. Le bootstrap est **idempotent** : un retry ou un double clic **ne crée ni seconde famille ni second profil** (contrôle « déjà bootstrappé » dans la même transaction). **Après le bootstrap**, l'invité ne peut **plus** créer de profil supplémentaire, renommer/supprimer la famille ou le profil : ces opérations redeviennent des routes parentales réservées à l'adulte finalisé.
- **F3 — Matrice d'autorisation route × état du principal (R2, sans ambiguïté)** :

| Route (famille de routes) | Invité **non bootstrappé** | Invité **bootstrappé** | **Conversion en attente** (email lié non confirmé) | **Adulte finalisé** |
|---|---|---|---|---|
| `POST /devices/enroll` | oui | oui | oui | oui |
| `POST /guest/bootstrap` (famille + profil unique, atomique/idempotent) | **oui (une seule fois)** | non (déjà fait, retry sans effet) | non | non (déjà adulte) |
| `POST /families`, `POST /profiles` (gestion) | non | **non** | **non** | oui |
| `POST /profiles/:id/level` (M165.1.1) | non | **oui, avec CAS et révisions profil + famille (P7)** | **oui, avec CAS** | oui |
| `POST /profiles/:id/pin/*` (PIN enfant + suppression parentale) | non | **non** (P7 : PIN désactivé en invité, à valider) | non | oui |
| `GET/POST /profiles/:id/ai/quiz` (génération IA, crédits invité) | non (pas de profil) | **oui** (quota serveur) | **oui** (l'espace reste utilisable pendant l'attente) | oui (quota profil) |
| Quiz, documents, complétions, snapshot, reprise de session M164/M169 | non (pas de profil) | oui | oui | oui |
| `POST /account/complete-registration` (finalisation) | non | non | **non** (email non confirmé : pending **ou** `email_unverified`, C1) | **oui, après vérifications §5 dont email confirmé** (aussi déclenchée à l'état observé) |
| Révocation personnelle (`/sessions/logout`, `/sessions/revoke-all`, `/devices/:id/revoke`) | **oui** | **oui** | **oui** | oui |
| Gestion parentale du compte, achats | non | non | non | oui |

- **F4 — Synchronisation** : avant rattachement, mono-appareil de facto (aucun secret partageable) ; les mécanismes M164/M169 (copie locale, outbox, cleared, listener `online`) fonctionnent **à l'identique** sur le compte anonyme — aucun changement du chantier offline. **Pendant `conversion_pending_email_confirmation`, l'espace invité reste pleinement utilisable** (l'enfant ne perd pas son travail en attendant le clic de confirmation).
- **F5 — Isolation** : les contrôles famille/profil/device existants (C2) s'appliquent **à l'identique** aux invités ; un invité ne peut jamais lire l'espace d'un autre invité ni d'une famille adulte.

## 5. Contrat de rattachement (conversion invité → adulte) — corrigé R1/R3/R4

Avec l'option A, la « migration » est une **conversion d'identité à `accountId` stable** + une **finalisation métier idempotente**, **jamais déclarée terminée sur la seule saisie d'un email**. Le parcours suit la [documentation officielle Supabase « Convert an anonymous user »](https://supabase.com/docs/guides/auth/auth-anonymous/convert) (consultée le 2026-12-29).

### 5.0 Configuration de confirmation email : NON décidée (P10)

Le comportement de conversion **dépend de la configuration du projet Supabase**, qui n'est **pas décidée** à ce stade :
- **confirmations email ACTIVÉES** : `updateUser({email})` envoie un email de confirmation (« Change email address ») ; **l'utilisateur reste anonyme jusqu'au clic** ; le mot de passe ne peut être défini **qu'après** confirmation.
- **confirmations email DÉSACTIVÉES** : l'utilisateur devient permanent **immédiatement** et GoTrue peut renseigner `email_confirmed_at` par autoconfirmation. B0 a mesurée ce comportement : cette timestamp ne prouve **pas** la possession de l'adresse et ne suffit pas à ouvrir les droits parentaux.

**Recommandation (C1)** : confirmations **activées** en production (condition de F1 « email vérifié »), à arbitrer explicitement (P10). **Règle impérative (C1)** : la finalisation du compte adulte **exige une adresse email effectivement confirmée**. Si les confirmations sont désactivées, le compte peut techniquement devenir non anonyme, mais **les autorisations parentales ne sont JAMAIS ouvertes sur la seule base de `is_anonymous === false`** : tant que l'adresse n'est pas vérifiée, l'application reste dans l'état intermédiaire **`email_unverified`** définie en §5.1 (espace invité utilisable, aucun droit parental, proposition de vérifier l'adresse). **Les deux configurations restent couvertes par les tests B0** pour documenter leur comportement réel ; **aucune configuration Supabase distante n'est modifiée dans cette mission**.

### 5.1 Machine à états de la conversion (R1/R3)

| État | Déclencheur | Ce qui est vrai | Ce qui est INTERDIT |
|---|---|---|---|
| `invited` | bootstrap terminé (§4.2/F2) | espace invité utilisable | toute autorisation parentale |
| `conversion_pending_email_confirmation` | `updateUser({email})` avec confirmations activées | email **lié**, email de confirmation envoyé ; **l'utilisateur reste anonyme** (`is_anonymous === true`) ; l'espace invité reste utilisable (F4) | finalisation métier, autorisations parentales, définition du mot de passe (possible **seulement après** confirmation) |
| `email_confirmed` | clic sur le lien de confirmation **ou** OTP 6 chiffres vérifié par `verifyOtp({type: 'email_change'})` | email confirmé ; l'utilisateur peut devenir permanent | finaliser **sans avoir rafraîchi la session** : le token détenu porte encore `is_anonymous: true` |
| `session_refreshed` | `refreshSession()` après confirmation | le **nouveau JWT** porte `is_anonymous: false` ; le mot de passe peut être défini (`updateUser({password})`, après confirmation ; immédiatement si confirmations désactivées) | considérer l'ancien token comme preuve de conversion |
| `email_unverified` (C1, cas confirmations désactivées) | conversion technique immédiate **sans preuve OTP** | `is_anonymous === false` et `email_confirmed_at` possibles **par autoconfirmation, sans preuve de possession** ; **comportement de l'application** : espace invité **toujours utilisable** (quiz, documents, sessions, crédits restants), **aucune autorisation parentale**, aucun `parent_accounts`, aucune finalisation ; l'écran propose de **vérifier l'adresse** (renvoi d'email de confirmation / OTP) pour débloquer le rattachement | ouvrir les autorisations parentales sur la seule base de `is_anonymous === false` ; finaliser le compte métier |
| `adult_finalized` | finalisation backend (§5.2) après **vérifications serveur** | compte métier adulte, autorisations parentales ouvertes ; **exige dans TOUS les cas un email effectivement confirmé** (C1) | finaliser avec un email non confirmé, quelle que soit la configuration |

**Vérifications serveur obligatoires avant toute finalisation (R3 + C1 + B1)** : `admin.auth.getUser(token)` doit retourner le même `user.id`, `is_anonymous === false`, l'email attendu et `email_confirmed_at`. B1 exige **en plus** un JWT non anonyme avec `amr=otp` et un `session_id` différent de la session invitée d'origine. Si l'id diffère ou si l'une de ces preuves manque → refus, aucune finalisation et aucune fusion. `email_confirmed_at` seul ne suffit jamais.

**Cas confirmations désactivées (C1 + B0/B1)** : la conversion technique et l'autoconfirmation peuvent être immédiates, mais le principal métier **reste invité** tant qu'une preuve OTP réelle n'est pas présentée : pas de finalisation et pas de droits parentaux. Un renvoi explicite de lien OTP à l'adresse confirmée permet la reprise ; seul son callback, suivi du refresh et des vérifications serveur, peut aboutir à `adult_finalized`.

### 5.2 Séquence normative et finalisation idempotente

1. **Écran 1 — adresse email seule (C2)** : l'adulte saisit **uniquement son adresse email**. Le runtime appelle `POST /account/conversion/start`, qui persiste l'intention puis effectue le `PUT /auth/v1/user` équivalent à `updateUser({email})` avec le token de l'utilisateur. **N.B. documentation officielle** : il faut `updateUser()`, **pas `signUp()`** (qui créerait un second utilisateur en laissant les données anonymes sur le premier). **Aucun mot de passe n'est demandé à cet écran.**
2. `updateUser({email})` → état `conversion_pending_email_confirmation` (ou conversion technique immédiate si confirmations désactivées, §5.0 → état `email_unverified`, C1). **Attente** : l'espace invité reste **pleinement utilisable**. **Persistance** : seul l'**état** « conversion en attente » (sans aucun secret) est mémorisé côté client (localStorage) pour survivre à une fermeture/redémarrage ; côté serveur, la famille invitée existe déjà. **Interdiction formelle (C2)** : le mot de passe n'est **jamais** stocké dans `localStorage`, `IndexedDB`, ni aucun état persistant destiné à survivre au redémarrage — il n'existe qu'en mémoire le temps de l'appel `updateUser({password})` à l'écran 2.
3. L'adulte clique le lien de confirmation (ou saisit le code OTP `email_change`) → `email_confirmed`.
4. **Écran 2 — définition du mot de passe (C2, après confirmation uniquement)** : le client demande le mot de passe **une seule fois**, à l'écran dédié, le transmet à `updateUser({password})` **en mémoire uniquement**, puis **rafraîchit la session** (`refreshSession()`) → `session_refreshed`. Le mot de passe n'est ni affiché, ni journalisé, ni persisté.
5. Le client appelle `POST /account/complete-registration` avec le **token rafraîchi**. Le backend **revérifie tout** (§5.1) puis **finalise** dans une transaction unique (verrou `pg_advisory_xact_lock(account_id)`) :
   - insert `parent_accounts` (`on conflict do nothing`) ;
   - `account_identities=adult/adult_finalized` + `conversion_intents=adult_finalized` avec `proof_session_id` ; aucune modification des données canoniques de famille, donc aucune incrémentation de révision ;
   - **rattachement du device courant à la nouvelle session** : insert `session_devices(nouveau session_id, account_id, device_id)` + révocation de l'ancien `session_devices` de la session anonyme (C3) ;
   - retourne un **snapshot famille cohérent**.
6. Le client remplace la session, recharge le snapshot ; la **synchronisation multi-appareil s'active**.

### 5.3 Idempotence et reprise après incident (R1)

La conversion Supabase et la finalisation backend ne partagent pas de transaction. Le contrat est **à état observé** :
- **Perte de réponse** à l'étape 5 : au retry, les vérifications §5.1 passent déjà → la finalisation rejoue **sans effet de bord** (inserts `on conflict do nothing`, rattachement device idempotent, verrou advisory contre les doubles finalisations concurrentes).
- **Fermeture/redémarrage pendant `conversion_pending_email_confirmation`** : au boot suivant, le client retrouve l'état persistant et propose de **reprendre la confirmation** (renvoyer l'email si besoin) ; **aucune finalisation n'a eu lieu**, l'espace invité est intact.
- **Fermeture après confirmation mais avant refresh/finalisation** : `getUser()` seul ne déclenche **jamais** la finalisation. Le statut B1 vérifie la preuve OTP ; si le callback a été perdu, un nouveau lien OTP est demandé avec `create_user=false`. Après callback, le mot de passe est défini en mémoire, la session rafraîchie et la finalisation transactionnelle rejouée sans doublon.
- **Reprise sans ressaisie inutile (C2)** : l'**email déjà saisi/confirmé n'est jamais redemandé** — l'état persisté (sans secret) permet de reprendre au bon écran. Si la ferme­ture a eu lieu **pendant l'attente de confirmation**, l'écran propose de renvoyer l'email de confirmation puis reprend à l'écran 2 ; si elle a eu lieu **après confirmation mais avant définition du mot de passe**, seul l'**écran 2** (mot de passe) est présenté, l'email étant déjà confirmé ; si le mot de passe a été défini mais la finalisation pas terminée, la finalisation à l'état observé suffit (§5.3). **Le mot de passe n'est jamais persisté** : en cas de session expirée, la reconnexion passe par les mécanismes Supabase (lien magique/OTP) puis `refreshSession()` — à spécifier précisément en B3 avec les parcours réels testés en B0.
- **Jamais de réinitialisation des crédits** : `profile_ai_usage.debited_units` n'est **pas** modifié par la finalisation (recommandation P6).

### 5.4 Révocation des sessions et tokens (R4 — ne rien garantir avant test)

- **Fait documenté** : après liaison d'identité, **l'access token déjà émis conserve `is_anonymous: true` jusqu'au rafraîchissement de session** (documentation officielle, section « Refresh the session after linking »). Un ancien JWT peut donc **rester utilisable jusqu'à son expiration** si rien ne l'invalide ; le comportement exact de révocation des refresh tokens après conversion **n'est pas garanti par la documentation consultée** et **doit être testé en B0**.
- **Protection applicative (mécanisme existant, à utiliser)** : le backend revérifie **à chaque requête** le statut `session_devices`/`devices` en base (`authorize()` et `lockActiveSession()`, C2/C3). **Révoquer les `session_devices` de l'ancienne session anonyme à la finalisation coupe l'accès applicatif immédiatement**, indépendamment de la validité résiduelle du JWT. C'est la politique de révocation qui protège les routes sensibles ; elle ne dépend pas d'un hypothétique invalidement Supabase instantané.
- **Vérifications concrètes à inclure dans B0 (stack locale jetable)** : (a) après conversion + refresh, **rejouer l'ancien access token anonyme** sur une route sensible → doit être refusé (par Supabase ou par le registre applicatif révoqué) ; (b) mesurer la **validité résiduelle** de l'ancien token (jusqu'à expiration ?) ; (c) tester le sort des **refresh tokens** anonymes après conversion ; (d) vérifier qu'un device révoqué côté backend est bien refusé même avec un JWT encore valide.

### 5.5 Conservation des données (mapping détaillé en document associé)

- **Conservé sans remapping** (même `account_id`/`family_id`/`profile_id`) : quiz publiés et versions immuables, documents affichables, tentatives, reçus, récompenses, badges, progression et agrégats, **`ai_generations` et `profile_ai_usage` (crédits consommés)**, PIN enfant, document `session-quiz` (actif **ou** cleared, M169), outbox de complétions en attente (operationId/attemptId inchangés → idempotence serveur existante).
- **Remappé** : `session_devices` (nouveau `session_id` **après finalisation vérifiée uniquement**, §5.2.5) ; tokens (nouvelle session, ancienne révoquée côté applicatif §5.4).
- **Volontairement exclu** : rien n'est supprimé ; l'historique invité devient l'historique du profil adulte.

### 5.6 Cas « email déjà existant » (P5, fait documenté)

La documentation officielle confirme : si l'adresse appartient à un autre compte, `updateUser()` retourne **422 `email_exists`**, et décrit un flux alternatif « se connecter à ce compte puis **copier les données** de l'invité » — en avertissant que les raccourcis courants (fonction `security definer` prenant l'id anonyme, policy ouvrant les lignes anonymes) **exposent les données de tous les invités**.

**Recommandation maintenue pour M170-B (P5a)** : **refus clair non destructif** (« cet email est déjà utilisé — connecte-toi d'abord avec ce compte »), **l'espace invité reste intact et réutilisable**, aucun effacement ni rattachement partiel. Le flux officiel de copie entre comptes reste une **évolution ultérieure** éventuelle, avec un contrat dédié (résolution de conflits, protection contre l'exposition des données anonymes) — hors périmètre M170-B.

## 6. Modèle de menace

| # | Menace | Mitigation prévue | Niveau de preuve visé |
|---|---|---|---|
| T1 | Vol/rejeu du token anonyme sur navigateur partagé | tokens Supabase (rotation refresh), révocation à la conversion, device enrôlé requis (C2/C3) ; avertissement « appareil partagé » | L2/L3 |
| T2 | **Reset des 3 crédits** par suppression du stockage/réinstallation/nouveau token | **limite structurelle assumée** (toutes options à secret navigateur) ; avertissement clair ; anti-abus serveur sur créations massives ; arbitrage P4 | L3 + document |
| T3 | Création massive de comptes anonymes (coût fournisseur IA) | rate limits Supabase + anti-abus métier (compteurs par empreinte technique non invasive, coupe-circuit) — lot B4 | L3 |
| T4 | Usurpation d'un autre invité ou d'une famille | `authorize()` famille/profil/device inchangé (C2) ; tests d'isolation inter-invités et invité/famille | L3 |
| T5 | Deux conversions concurrentes / double finalisation | verrou advisory sur `account_id` + finalisation à état observé idempotente (§5.2) | L3 |
| T6 | Perte de réponse pendant la conversion | finalisation rejouable à l'état observé (§5.2) ; retry client sans doublon | L3 |
| T7 | Rattachement à un email non possédé | confirmations email **activées** recommandées (P10) + vérification serveur `is_anonymous === false` + email confirmé + `user.id` identique (§5.1) ; cas email existant = 422 `email_exists` documenté → refus non destructif (§5.6) | L3 |
| T8 | Conflit de révision/session plus récente pendant le rattachement | CAS et règle de fraîcheur existants (M165.1.1, M169) inchangés ; aucun reset de révision à la conversion | L3 |
| T9 | Session de quiz terminée ressuscitée après conversion | document `session-quiz` conservé tel quel (actif **ou** cleared) ; tests M169 rejoués post-conversion | L3 |
| T10 | Fuite de données pédagogiques entre invités/familles | scoping `(family_id, profile_id)` inchangé ; aucune photo/prompt dans les logs (M168) | L3 |
| T11 | Ancien token encore valide après conversion | **fait documenté** : l'ancien JWT garde `is_anonymous: true` jusqu'au refresh et peut rester valide jusqu'à expiration ; **révocation applicative immédiate** par `session_devices`/`devices` révoqués à la finalisation (revérifiés à chaque requête, C2/C3) ; comportement Supabase à tester en B0 (§5.4) | L3 |
| T12 | Comportement hors ligne pendant/après conversion | outbox M153/M169 et listener `online` inchangés ; synchronisation différée testée post-conversion | L2/L3 |
| T13 | Abus du PIN en contexte invité (pas d'adulte pour débloquer) | arbitrage P7 ; à défaut, PIN désactivé en invité | L2/L3 |

## 7. Décisions produit requises (aucune n'est tranchée ici)

| # | Question | Options | Recommandation technique (à valider) |
|---|---|---|---|
| P1 | Portée des 3 générations : par navigateur, par espace invité, par foyer, par profil ? | 4 options | **par espace invité** (compte anonyme, profil unique P2) : simple, serveur ; la limite anti-reset reste documentée (T2) ; **rappel M168 inchangé** : source illisible (`unusable_source`) et erreurs techniques **non débitées** |
| P2 | Nombre de profils enfant en invité | 1 / plusieurs | **1 profil** : cohérent avec l'absence d'adulte pour gérer des profils (F3) |
| P3 | Multi-appareil avant rattachement | oui / non | **non** (mono-appareil de facto avec A) ; à confirmer explicitement |
| P4 | Perte de l'espace invité (stockage perdu) | irrécupérable assumé + avertissement / code de récupération | **avertissement clair AVANT le premier usage et AVANT chaque génération** (pas après, précision de la revue) + irrécupérabilité acceptée ; un code de récupération = nouveau système de secret à sécuriser (reprend B) |
| P5 | Rattachement à un compte adulte **existant** | refus clair / migration entre comptes | **refus clair non destructif** (§5.6) : fait documenté 422 `email_exists`, retour possible à l'espace invité intact, aucun effacement ni rattachement partiel ; le flux officiel de copie entre comptes reste une évolution ultérieure avec contrat dédié |
| P6 | Crédits consommés après rattachement | conservés / réinitialisés | **conservés** (pas de renouvellement) — cohérent avec « quotas synchronisés côté serveur après rattachement » |
| P7 | Réglages en invité : niveau du profil, PIN enfant | modifiables / figés / PIN désactivé | **Décision courante validée** : niveau **modifiable à tout moment**, y compris en invité, avec CAS/révisions et historique conservé ; PIN **désactivé** en invité |
| P8 | **Activation du provider Supabase « anonymous sign-ins »** (configuration du service distant) | autoriser / refuser | **autorisation explicite requise avant M170-B lot B1** ; alternative si refus : reconsidérer B |
| P9 | Conformité mineurs sans adulte présent (âge, consentement, photos de leçons) | à définir par le propriétaire | **bloquant produit** : cadrage juridique/confidentialité mineurs France/UE requis (information, base légale/consentement selon l'âge, minimisation, rétention, sous-traitants, traitement des images) **avant tout usage réel** (précision de la revue) |
| P10 | **Configuration de confirmation email** du projet Supabase (activée/désactivée) — conditionne la machine à états §5.1 et la vérification d'email (T7) | activées / désactivées | **activées recommandées** (condition de F1 « email vérifié ») ; **non modifiée à ce stade**, à décider avec P8 |

## 8. Plan de tests (M170-B)

- **L0/B0 (préalable, sans code produit)** : vérifier sur un projet Supabase **local jetable** les comportements anonymes : claim `session_id` du JWT anonyme, `user.is_anonymous` via `getUser`, parcours de conversion **dans les deux configurations de confirmation email — test conservé dans les deux cas pour documenter leur comportement réel (C1)** (état pending / `email_unverified`, confirmation, définition du mot de passe après confirmation, `refreshSession()` et claim `is_anonymous` du nouveau JWT, **refus de finalisation si email non confirmé**), **égalité stricte de `user.id` avant/après**, comportement si email existant (422 `email_exists` documenté), limites du provider, et **révocation (R4)** : rejeu de l'ancien token, validité résiduelle, sort des refresh tokens, refus d'un device révoqué côté backend avec JWT encore valide (§5.4). **Aucun secret réel, aucun coût.**
- **L1** : matrice d'autorisation invité/adulte (F3) route par route ; finalisation idempotente (double appel, état observé) ; machine à états invitée→adulte ; mapping de migration (aucune perte, crédits conservés) ; anti-rejeu de token révoqué.
- **L2 Chromium réel** : parcours invité complet (premier lancement → 3 générations → épuisement → message) ; écran de rattachement ; perte de réponse pendant conversion puis boot ; PIN/refus parentaux en invité ; responsive.
- **L3 réel (GoTrue + PostgreSQL + backend + Chromium)** : isolation inter-invités et invité/famille ; **bootstrap idempotent** (retry/double clic ne crée ni seconde famille ni second profil, R2) ; matrice route × état (F3) ; concurrence de deux conversions ; retry après perte de réponse **et redémarrage pendant `conversion_pending_email_confirmation`** ; refus de finalisation sans confirmation/refresh ou avec `user.id` différent ; conservation quiz/historique/crédits/sessions ; outbox offline resynchronisée post-conversion sans doublon ; session cleared non ressuscitée post-conversion (rejouer M169) ; **rejeu de l'ancien token anonyme refusé** (§5.4) ; non-régression M160→M169 complète.
- **L4** : deux appareils physiques (un invité converti, un second appareil qui se connecte après rattachement) — hors CI, à planifier avec le propriétaire.
- **Toujours exclus** : fournisseur IA réel, secrets réels, dépense.

## 9. Découpage proposé de M170-B (implémentation, sur autorisation distincte)

| Lot | Contenu | Dépendances |
|---|---|---|
| **B0** | Vérifications Supabase anonymes sur stack locale jetable (**les deux configurations de confirmation email**, machine à états §5.1, égalité de `user.id`, 422 `email_exists`, **révocation R4 §5.4**) + validation des arbitrages P1–P10 | validation propriétaire préalable ; **B1 reste interdit tant que B0 et les arbitrages nécessaires ne sont pas clos** (revue) |
| **B1** | Socle invité : `signInAnonymously` client, `authenticate()` distinguant `is_anonymous` (F1), **`POST /guest/bootstrap` atomique et idempotent** (famille + profil unique, R2), matrice route × état F3, enrôlement device invité | B0 clos + P1/P2/P3/P7/P8 |
| **B2** | Crédits invité : quota serveur de 3 générations (période dédiée `guest` dans `profile_ai_usage`), réutilisation du registre M168, erreurs techniques et sources illisibles non débitées, messages enfant, avertissement P4 **avant** génération | B1 + P1/P4/P6 |
| **B3** | Rattachement : écran adulte, machine à états §5.1 (pending confirmation, OTP/lien, mot de passe après confirmation, `refreshSession()`), `POST /account/complete-registration` avec **vérifications serveur §5.1** (is_anonymous false, email confirmé, **user.id identique**), finalisation à état observé idempotente, rattachement `session_devices`, **révocation applicative §5.4**, reprise après fermeture/redémarrage, snapshot famille | B1 + P5/P6/P10 |
| **B4** | Durcissement : anti-abus (T2/T3), tests de menace T1–T13, L4 avec le propriétaire, documentation exploitation | B2+B3 |

**Critère de sortie de M170-A** : la recommandation A est argumentée à partir du code réel, les frontières F1–F5 et le contrat §5 sont assez précis pour développer B1–B3 sans ambiguïté, et les arbitrages P1–P10 sont isolés pour le propriétaire. **Les lots B1+ ne démarrent qu'après validation de ce document, clôture de B0 et arbitrages nécessaires** (revue indépendante).

## 10. Addendum normatif M170-B1 — contrat implémenté et preuve réelle

Cet addendum décrit le code de `vibe/m170b1-guest-identity-634a74`. La mission B1 explicite a également autorisé le rattachement adulte initialement planifié en B3. **B2 reste exclu** : aucun quota invité de trois générations ni registre anti-abus n'est implémenté dans ce lot.

### 10.1 Séparation des principaux

- `authenticate()` vérifie le bearer avec `admin.auth.getUser(token)` et ne crée **aucune** ligne métier. Il lit `account_identities`, `parent_accounts` et la famille pour résoudre un principal `guest`, `adult` ou `adult_candidate`.
- `parent_accounts` est créé uniquement par `POST /account/adult/provision`, par la création explicite `POST /family` d'un adulte, ou par la finalisation d'une conversion invitée. Un JWT anonyme ne provisionne donc jamais un compte parent.
- `authorizeAdult()` exige `kind=adult`, `state=adult_finalized` et un token non anonyme. Les routes de gestion parentale, de profils supplémentaires et toutes les routes PIN utilisent ce garde, à l'exception de `POST /family` qui réalise le provisioning atomique d'un `adult_candidate`. Les routes personnelles de révocation restent accessibles à tout principal authentifié disposant d'une session et d'un device actifs. Les quiz, documents, completions, snapshots et changements de niveau restent accessibles au profil unique invité.
- P7 courant s'applique : le niveau invité est modifiable avec le CAS existant ; une mutation incrémente les révisions profil **et** famille dans la même transaction. Un niveau identique est un no-op. Le PIN est refusé en invité.

### 10.2 Bootstrap et mono-appareil

`POST /guest/bootstrap` exige une identité invitée et un device actif. Une transaction verrouillée par `account_id` crée la famille technique, le profil unique et leurs agrégats. `guest_profiles(account_id)` et les contraintes d'unicité de famille/profil rendent le retry concurrent idempotent. Le retry retourne les mêmes identifiants canoniques sans créer de `parent_accounts`.

Pour les identités créées par B1, `devices.guest_account_id` et l'index partiel `devices_one_active_per_guest` imposent un seul device actif invité, en plus du verrou applicatif. Après finalisation, ce marqueur est retiré et le multi-appareil adulte redevient possible. **Une migration vers un environnement contenant déjà des identités anonymes antérieures à B1 nécessite un audit/backfill dédié** : la migration additive ne devine pas le statut historique de ces comptes.

### 10.3 Preuve de confirmation réelle

B0 a infirmé l'hypothèse selon laquelle la désactivation des confirmations laisserait nécessairement l'email non vérifié : en autoconfirmation, GoTrue peut renseigner immédiatement `email_confirmed_at`. Cette timestamp ne prouve donc pas la possession de l'adresse.

Le contrat B1 exige cumulativement :

1. une intention persistée dans `conversion_intents`, liée au même `account_id`, à l'email normalisé et au `session_id` invité d'origine ;
2. `admin.auth.getUser(token)` renvoyant le même `user.id`, `is_anonymous=false`, l'email attendu et `email_confirmed_at` ;
3. un JWT non anonyme contenant `amr` avec la méthode `otp` ;
4. un `session_id` différent de la session invitée d'origine.

Le callback réel du lien GoTrue produit cette nouvelle session OTP. `GET /account/conversion/status` indique seulement si cette preuve est disponible ; il ne finalise rien. Le mot de passe est ensuite défini en mémoire, la session est rafraîchie, puis `POST /account/complete-registration` vérifie à nouveau toutes les conditions dans une transaction. **Ni `email_confirmed_at`, ni `is_anonymous=false`, ni une métadonnée client ne suffisent seuls.**

En autoconfirmation, l'appel initial reste sans preuve OTP : la finalisation est refusée et le principal demeure invité. Un renvoi explicite peut envoyer un lien OTP de récupération à l'adresse déjà confirmée ; seul le callback de ce lien peut ensuite fournir la preuve. Aucun utilisateur supplémentaire n'est créé (`create_user=false`).

### 10.4 Finalisation, révocation et snapshots

La finalisation insère `parent_accounts`, passe `account_identities` à `adult/adult_finalized`, marque l'intention finalisée avec le `proof_session_id`, révoque les anciennes `session_devices` et associe la nouvelle session OTP au device invité existant. Les anciens access/refresh tokens peuvent rester acceptés par GoTrue : ils sont néanmoins refusés par le backend, car leur session applicative est révoquée et un ancien JWT anonyme ne satisfait pas le garde adulte.

`families`, `family_aggregates`, les profils et leurs données pédagogiques ne sont pas modifiés par la finalisation. L'état d'accès est retourné **à côté** du snapshot dans `access`, pas injecté dans ses données canoniques. **Aucune révision famille n'est incrémentée et aucun `converted_at` n'est ajouté en B1**, puisque le contenu canonique du snapshot ne change pas ; DEC-035 et les hashes existants sont préservés.

### 10.5 Reprise et limites

- L'identifiant d'intention, non secret, est conservé dans `localStorage` pour retrouver l'attente après rechargement. Aucun mot de passe n'y est stocké.
- Un retry de `complete-registration` avec la même preuve retourne le même résultat sans doublon. Si le callback est perdu après confirmation, un nouveau lien OTP peut être demandé depuis la session invitée.
- Le rattachement doit être terminé sur le device invité enrôlé. La perte du stockage/device invité reste irrécupérable en mode découverte (P4) ; aucun mécanisme de récupération n'est ajouté.
- Les quotas invité P1/P6 et l'anti-abus restent à implémenter en B2. La conformité mineurs P9 et l'activation du provider anonyme distant restent des verrous externes. Aucun réglage distant n'a été modifié.
- L4 sur appareils physiques reste à exécuter. Les preuves B1 sont L1, L2 Chromium et L3/intégré avec GoTrue/PostgreSQL réels locaux, dans les deux modes de confirmation.

### 10.6 Décisions produit D03 — révocation invitée et provisioning famille

**D03-A — Auto-révocation invitée (validée le 30 décembre 2026).** Les routes `POST /sessions/logout`, `POST /sessions/revoke-all` et `POST /devices/:id/revoke` sont des mécanismes de sécurité personnels, distincts des routes de gestion parentale. Tout principal authentifié, y compris un invité non bootstrappé, bootstrappé ou en conversion, doit présenter une session et un device courants actifs. Il ne peut révoquer que les sessions et devices rattachés à son propre `account_id`. `logout` révoque la session courante ; `revoke-all` révoque toutes les sessions et tous les devices actifs du compte ; la révocation device cible un device du même compte et ses `session_devices`. Ces opérations ne créent pas `parent_accounts`, n'accordent aucun droit parental et n'effacent pas les données pédagogiques. Si `revoke-all` est ultérieurement exposé dans l'UI, sa portée multi-appareils devra être explicitée. La révocation d'un appareil n'est pas assimilée à un effacement.

**D03-B — Provisioning adulte atomique par `POST /family` (validé le 30 décembre 2026).** `POST /family` est une route de provisioning atomique ouverte à un principal non invité sans famille, authentifié par une session et un device actifs. Pour un `adult_candidate`, elle exige une identité Supabase non anonyme, un e-mail confirmé, un JWT non anonyme et une méthode AMR `password` ou `otp`. Dans la même transaction, elle crée `parent_accounts` et `account_identities adult/adult_finalized`, puis la famille et son agrégat ; tout échec annule l'ensemble. `POST /account/adult/provision` reste une alternative de provisioning sans création de famille. Les autres routes de gestion parentale exigent ensuite `authorizeAdult()`.

**Limite de portée :** le provisioning décrit ici est une preuve technique d'identité/authentification, pas une preuve de majorité, d'autorité parentale ou de consentement. Aucun de ces éléments n'est actuellement collecté ou attesté par ce parcours ; toute exigence supplémentaire doit être définie séparément avant d'être présentée comme satisfaite.
