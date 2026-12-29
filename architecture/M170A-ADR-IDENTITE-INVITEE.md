# ADR M170-A — Identité invitée et rattachement à un compte adulte

- **Statut** : proposé, en attente de validation du propriétaire (mission de conception, aucun code).
- **Branche** : `feature/m170a-guest-identity-adr-20261229`
- **Baseline** : HEAD M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe` (parent M168 `0aa53ce5fb3f3317887c838d9dcfc54938880ae7`)
- **Documents associés** : `architecture/M170A-SEQUENCES-MAPPING.md` (schémas de séquence + mapping des données), `reports/M170A-RAPPORT-FINAL-20261229.md`.
- **Périmètre** : conception uniquement. Aucun code applicatif, aucune migration SQL, aucun secret, aucun appel fournisseur.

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
- **Stabilité de `accountId` à la conversion** : Supabase convertit un utilisateur anonyme en compte email par `updateUser({email, password})` **en conservant `auth.users.id`**. Donc `families.owner_account_id`, `devices.account_id`, et toutes les données `(family_id, profile_id)` (C4, C5) **restent dans le bon scope sans migration de FK** : la « migration » devient une conversion d'identité + finalisation métier, pas un remapping de 19 tables.
- **Distinction fiable invité/adulte côté serveur** : `admin.auth.getUser()` expose `user.is_anonymous` — ce n'est **pas une valeur client** (répond au point de vigilance du cadrage).
- Mono-appareil de facto avant rattachement (pas d'email/password à saisir sur un second appareil), ce qui **correspond à la décision produit** « synchronisation complète après rattachement ».

**Risques / limites**
- **Anti-reset structurel** : l'identité anonyme vit dans le stockage du navigateur ; le supprimer (ou réinstaller) crée un **nouveau** compte anonyme donc de **nouveaux crédits**. Aucune option à secret navigateur ne résout cela (voir §7, question P4). Atténuations possibles : avertissement clair, détection de réinstallation impossible de façon fiable sans empreinte invasive — **limite à assumer et à arbitrer**, pas à dissimuler.
- **Anti-abus** : création massive de comptes anonymes → rate limits Supabase + contrôles métier à ajouter (Lot B4).
- **Activation du provider « anonymous »** dans la configuration Supabase du projet : **changement de configuration d'un service distant, nécessitant l'autorisation explicite du propriétaire** avant M170-B.
- **Email déjà existant** : `updateUser({email})` échoue si l'email est déjà pris → cas « rattachement à un compte existant » à traiter séparément (§6, P5).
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

### 4.1 Principaux

| Principal | Définition | Preuve côté serveur |
|---|---|---|
| **Invité** | utilisateur Supabase **anonyme** + device enrôlé + session active + famille dont il est owner + profil(s) enfant | `user.is_anonymous === true` via `admin.auth.getUser()` (C1) |
| **Adulte** | utilisateur Supabase **non anonyme** avec email vérifié + device enrôlé + session active | `user.is_anonymous === false` + email présent/confirmé |
| **Famille** | `families` dont `owner_account_id` = le compte (initié ou adulte) ; une famille a **un** owner (FK unique, C4) | jointure `owner_account_id` |
| **Profil enfant** | `profiles` rattaché à la famille, autorisation = famille + profil + device + session (C2, inchangée) | `authorize()` existant |
| **Appareil** | `devices` + `session_devices` liés au compte et à la session (C3) | `authorize()` / `lockActiveSession()` existants |

### 4.2 Frontières (règles d'autorisation cible)

- **F1 — Invité ≠ adulte métier** : `parent_accounts` n'est **pas** créé pour un anonyme (correctif de C1 en M170-B) ; les routes « parentales » exigent `is_adult`.
- **F2 — Famille invitée** : une famille peut être créée par un invité (nécessaire pour porter profils/quotas M168, C5/C6) ; elle « devient » famille adulte par **conversion de son owner** (même `account_id`), sans changement de `family_id`.
- **F3 — Matrice d'autorisation cible** (à implémenter en M170-B lot B1) :

| Capacité | Invité | Adulte |
|---|---|---|
| Jouer les quiz, documents, progression, reprise de session M164/M169 | oui | oui |
| Générations IA dans la limite des crédits invité (3) | oui (quota serveur) | selon quota du profil |
| Créer/modifier la famille, ajouter/supprimer des profils | **non** | oui |
| Changer le niveau d'un profil (M165.1.1) | **non** (niveau initial fixé à la création du profil invité — voir P7) | oui |
| PIN enfant (activation/modification par l'enfant) | à arbitrer (P7) | oui |
| Suppression parentale du PIN, barrière parentale | **non** (pas d'adulte) | oui |
| Révocation d'appareils/sessions, gestion du compte | **non** | oui |
| Achats / Premium | **non** | oui |
| Rattachement (conversion) | **oui, c'est le but** | n/a |

- **F4 — Synchronisation** : avant rattachement, mono-appareil de facto (aucun secret partageable) ; les mécanismes M164/M169 (copie locale, outbox, cleared) fonctionnent **à l'identique** sur le compte anonyme — aucun changement du chantier offline.
- **F5 — Isolation** : les contrôles famille/profil/device existants (C2) s'appliquent **à l'identique** aux invités ; un invité ne peut jamais lire l'espace d'un autre invité ni d'une famille adulte.

## 5. Contrat de rattachement (conversion invité → adulte)

Avec l'option A, la « migration » est une **conversion d'identité à `accountId` stable** + une **finalisation métier idempotente**. Aucun remapping de `(family_id, profile_id)`.

### 5.1 Séquence normative

1. L'adulte saisit email + mot de passe dans l'écran de rattachement de l'app (session anonyme courante).
2. Le client appelle `supabase.auth.updateUser({ email, password })` : Supabase convertit le compte **en conservant `auth.users.id`** et émet une nouvelle session.
3. Le client appelle `POST /account/complete-registration` avec le **nouveau** token.
4. Le backend `authenticate()` : `is_anonymous === false` désormais ; il **finalise** (transaction unique) :
   - insert `parent_accounts` (désormais autorisé, F1) ;
   - marque la famille comme ratt achée (`converted_at`, état invitée→adulte) ;
   - **rattache le device courant à la nouvelle session** : insert `session_devices(nouveau session_id, account_id, device_id)` et révocation de l'ancien `session_devices` de la session anonyme (C3) ;
   - révoque les autres sessions anonymes restantes (ancien refresh token) ;
   - retourne un **snapshot famille cohérent** (révision incrémentée, DEC-035).
5. Le client remplace la session, recharge le snapshot famille, et la **synchronisation multi-appareil s'active** (l'adulte peut désormais se connecter sur d'autres appareils).

### 5.2 Atomicité et idempotence (point clé)

La conversion Supabase (étape 2) et la finalisation backend (étape 4) ne partagent **pas** de transaction. Le contrat est donc **à état observé, pas à appel unique** :

- la finalisation est **déclenchée par l'état** : à chaque `authenticate()` d'un utilisateur **non anonyme** possédant une famille **sans** `parent_accounts`/`converted_at`, le backend **finalise à la volée** (même au simple boot suivant) ;
- **perte de réponse** après l'étape 2 ou 4 : au retry (ou au boot suivant), l'état observé est déjà « adulte à finaliser » → la finalisation rejoue **sans effet de bord** (inserts `on conflict do nothing`, rattachement device idempotent, révocation idempotente) ;
- **deux conversions concurrentes** : verrou `pg_advisory_xact_lock` sur `account_id` (pattern `enroll()`, C3) + contrôle « déjà finalisé » → une seule finalisation effective ;
- **jamais de réinitialisation des crédits** : `profile_ai_usage.debited_units` n'est **pas** modifié par la finalisation (recommandation P6).

### 5.3 Conservation des données (mapping détaillé en document associé)

- **Conservé sans remapping** (même `account_id`/`family_id`/`profile_id`) : quiz publiés et versions immuables, documents affichables, tentatives, reçus, récompenses, badges, progression et agrégats, **`ai_generations` et `profile_ai_usage` (crédits consommés)**, PIN enfant, document `session-quiz` (active **ou** cleared, M169), outbox de complétions en attente (operationId/attemptId inchangés → idempotence serveur existante).
- **Remappé** : `session_devices` (nouveau `session_id` après conversion, §5.1.4) ; tokens (nouvelle session, anciens révoqués).
- **Volontairement exclu** : rien n'est supprimé ; l'historique invité devient l'historique du profil adulte.

### 5.4 Cas « email déjà existant » (P5)

`updateUser` échoue si l'email appartient à un autre compte. Deux sous-cas à arbitrer (P5) : (a) **refus clair** « ce email est déjà utilisé — connecte-toi d'abord avec ce compte » (l'espace invité reste intact, non destructif) — **recommandé** ; (b) flux de **migration de données entre deux `account_id`** (beaucoup plus lourd : remapping des 19 tables, conflits CAS, sessions) — déconseillé pour M170-B, à reconsidérer plus tard si le besoin produit est confirmé.

## 6. Modèle de menace

| # | Menace | Mitigation prévue | Niveau de preuve visé |
|---|---|---|---|
| T1 | Vol/rejeu du token anonyme sur navigateur partagé | tokens Supabase (rotation refresh), révocation à la conversion, device enrôlé requis (C2/C3) ; avertissement « appareil partagé » | L2/L3 |
| T2 | **Reset des 3 crédits** par suppression du stockage/réinstallation/nouveau token | **limite structurelle assumée** (toutes options à secret navigateur) ; avertissement clair ; anti-abus serveur sur créations massives ; arbitrage P4 | L3 + document |
| T3 | Création massive de comptes anonymes (coût fournisseur IA) | rate limits Supabase + anti-abus métier (compteurs par empreinte technique non invasive, coupe-circuit) — lot B4 | L3 |
| T4 | Usurpation d'un autre invité ou d'une famille | `authorize()` famille/profil/device inchangé (C2) ; tests d'isolation inter-invités et invité/famille | L3 |
| T5 | Deux conversions concurrentes / double finalisation | verrou advisory sur `account_id` + finalisation à état observé idempotente (§5.2) | L3 |
| T6 | Perte de réponse pendant la conversion | finalisation rejouable à l'état observé (§5.2) ; retry client sans doublon | L3 |
| T7 | Rattachement à un email non possédé | vérification email Supabase requise avant de traiter le compte comme adulte (F1) ; cas email existant = refus non destructif (P5a) | L3 |
| T8 | Conflit de révision/session plus récente pendant le rattachement | CAS et règle de fraîcheur existants (M165.1.1, M169) inchangés ; aucun reset de révision à la conversion | L3 |
| T9 | Session de quiz terminée ressuscitée après conversion | document `session-quiz` conservé tel quel (actif **ou** cleared) ; tests M169 rejoués post-conversion | L3 |
| T10 | Fuite de données pédagogiques entre invités/familles | scoping `(family_id, profile_id)` inchangé ; aucune photo/prompt dans les logs (M168) | L3 |
| T11 | Révocation de l'ancien secret après conversion | révocation des sessions anonymes à la finalisation ; à vérifier avec le comportement réel Supabase (lot B0) | L3 |
| T12 | Comportement hors ligne pendant/après conversion | outbox M153/M169 et listener `online` inchangés ; synchronisation différée testée post-conversion | L2/L3 |
| T13 | Abus du PIN en contexte invité (pas d'adulte pour débloquer) | arbitrage P7 ; à défaut, PIN désactivé en invité | L2/L3 |

## 7. Décisions produit requises (aucune n'est tranchée ici)

| # | Question | Options | Recommandation technique (à valider) |
|---|---|---|---|
| P1 | Portée des 3 générations : par navigateur, par espace invité, par foyer, par profil ? | 4 options | **par espace invité** (compte anonyme) : simple, serveur, non rechargeable par simple rejeu de token ; la limite anti-reset reste documentée (T2) |
| P2 | Nombre de profils enfant en invité | 1 / plusieurs | **1 profil** : cohérent avec l'absence d'adulte pour gérer des profils (F3) |
| P3 | Multi-appareil avant rattachement | oui / non | **non** (mono-appareil de facto avec A) ; à confirmer explicitement |
| P4 | Perte de l'espace invité (stockage perdu) | irrécupérable assumé + avertissement / code de récupération | **avertissement clair + irrécupérabilité acceptée** ; un code de récupération = nouveau système de secret à sécuriser (reprend B) |
| P5 | Rattachement à un compte adulte **existant** | refus clair / migration entre comptes | **refus clair non destructif** (§5.4a) ; migration entre comptes hors M170-B |
| P6 | Crédits consommés après rattachement | conservés / réinitialisés | **conservés** (pas de renouvellement) — cohérent avec « quotas synchronisés côté serveur après rattachement » |
| P7 | Réglages en invité : niveau du profil, PIN enfant | modifiables / figés / PIN désactivé | niveau **fixé à la création** du profil invité ; PIN **désactivé** en invité (pas d'adulte pour débloquer, T13) — à arbitrer |
| P8 | **Activation du provider Supabase « anonymous sign-ins »** (configuration du service distant) | autoriser / refuser | **autorisation explicite requise avant M170-B lot B1** ; alternative si refus : reconsidérer B |
| P9 | Conformité mineurs sans adulte présent (âge, consentement, photos de leçons) | à définir par le propriétaire | **bloquant produit** : l'usage invité par un enfant seul doit être validé (rappel : ne pas faire utiliser la page par un enfant sans cadre adulte validé) |

## 8. Plan de tests (M170-B)

- **L0/B0 (préalable, sans code produit)** : vérifier sur un projet Supabase **local jetable** les comportements anonymes : claim `session_id` du JWT anonyme, `user.is_anonymous` via `getUser`, `updateUser` de conversion (stabilité de l'id, rotation/révocation des tokens), comportement si email existant, limites du provider. **Aucun secret réel, aucun coût.**
- **L1** : matrice d'autorisation invité/adulte (F3) route par route ; finalisation idempotente (double appel, état observé) ; machine à états invitée→adulte ; mapping de migration (aucune perte, crédits conservés) ; anti-rejeu de token révoqué.
- **L2 Chromium réel** : parcours invité complet (premier lancement → 3 générations → épuisement → message) ; écran de rattachement ; perte de réponse pendant conversion puis boot ; PIN/refus parentaux en invité ; responsive.
- **L3 réel (GoTrue + PostgreSQL + backend + Chromium)** : isolation inter-invités et invité/famille ; concurrence de deux conversions ; retry après perte de réponse ; conservation quiz/historique/crédits/sessions ; outbox offline resynchronisée post-conversion sans doublon ; session cleared non ressuscitée post-conversion (rejouer M169) ; révocation de l'ancien token ; non-régression M160→M169 complète.
- **L4** : deux appareils physiques (un invité converti, un second appareil qui se connecte après rattachement) — hors CI, à planifier avec le propriétaire.
- **Toujours exclus** : fournisseur IA réel, secrets réels, dépense.

## 9. Découpage proposé de M170-B (implémentation, sur autorisation distincte)

| Lot | Contenu | Dépendances |
|---|---|---|
| **B0** | Vérifications Supabase anonymes sur stack locale jetable + validation des arbitrages P1–P9 | validation propriétaire préalable |
| **B1** | Socle invité : `signInAnonymously` client, `authenticate()` distinguant `is_anonymous` (F1), matrice F3, création famille/profil invité, enrôlement device invité | B0 + P1/P2/P3/P7/P8 |
| **B2** | Crédits invité : quota serveur de 3 générations (période dédiée `guest` dans `profile_ai_usage`), réutilisation du registre M168, erreurs techniques non débitées, messages enfant | B1 + P1/P6 |
| **B3** | Rattachement : écran adulte, `updateUser`, `POST /account/complete-registration`, finalisation à état observé idempotente, rattachement `session_devices`, révocation ancienne session, snapshot famille | B1 + P5/P6 |
| **B4** | Durcissement : anti-abus (T2/T3), tests de menace T1–T13, L4 avec le propriétaire, documentation exploitation | B2+B3 |

**Critère de sortie de M170-A** : la recommandation A est argumentée à partir du code réel, les frontières F1–F5 et le contrat §5 sont assez précis pour développer B1–B3 sans ambiguïté, et les arbitrages P1–P9 sont isolés pour le propriétaire. **Les lots B1+ ne démarrent qu'après validation de ce document et des arbitrages.**
