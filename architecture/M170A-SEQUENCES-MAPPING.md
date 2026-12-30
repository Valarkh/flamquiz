# M170-A — Schémas de séquence et mapping des données

Complément de `architecture/M170A-ADR-IDENTITE-INVITEE.md` (option recommandée : **A — Supabase Auth anonyme**). Baseline M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe`. Conception initiale, **révision M170-A.1** R1–R4. **Addendum normatif M170-B1 ci-dessous** : les sections 2, 3, 5 et 6 décrivent le flux réellement implémenté et testé.

## 1.Premier lancement invité et générations IA (avant rattachement)

**Limite B1 :** le quota invité de trois générations et l’anti-abus décrits dans ce diagramme initial appartiennent à **B2**, exclu de B1. Le bootstrap, lui, est bien implémenté et testé en B1.

```mermaid
sequenceDiagram
    autonumber
    actor E as Enfant (navigateur)
    participant S as Shell/runtime
    participant G as GoTrue (Supabase Auth local)
    participant B as Backend Flam'Quiz
    participant DB as PostgreSQL
    participant P as Fournisseur IA (simulé en tests)

    E->>S: Premier lancement (aucun compte)
    S->>G: signInAnonymously()
    G-->>S: session anonyme (JWT + session_id, is_anonymous=true)
    S->>B: POST /devices/enroll (Bearer anonyme, nom appareil)
    B->>G: admin.auth.getUser(token)
    G-->>B: user{id, is_anonymous=true}
    B->>DB: devices + session_devices (account_id, session_id)
    B-->>S: deviceId
    S->>B: POST /guest/bootstrap (R2 : atomique + idempotent, verrou advisory account_id)
    B->>DB: transaction unique : families(owner_account_id=account anonyme) + UN profil + aggregates
    Note over B,DB: retry/double clic = SANS effet (pas de 2e famille/profil) ;
    Note over B,DB: parent_accounts NON créé (F1) ; famille "invitée" ;
    Note over B,DB: après bootstrap : plus aucune création de profil (F3)
    E->>S: Photo de leçon → créer un quiz
    S->>B: POST /profiles/:id/ai/quiz (generationId, images)
    B->>DB: beginGeneration : réserve 1 crédit dans profile_ai_usage(période 'guest')
    B->>P: appel fournisseur (timeout borné, zéro retry)
    P-->>B: quiz JSON
    B->>DB: transaction unique : quiz_versions + profile_documents + ai_generations=completed + débit quota
    B-->>S: quiz + documentRevision + generation{status:completed}
    Note over S,DB: 3 générations puis AI_QUOTA_EXCEEDED ; erreurs techniques non débitées (M168 inchangé)
```

## 2. Rattachement d'un espace invité à un compte adulte — contrat B1 réel

```mermaid
sequenceDiagram
    autonumber
    actor A as Adulte
    participant S as Shell/runtime
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    A->>S: Écran 1 : adresse email uniquement
    S->>B: POST /account/conversion/start (intentId, email)
    B->>DB: conversion_intents + verrou advisory(account_id)
    B->>G: PUT /auth/v1/user (email, redirect_to avec intentId)
    alt email déjà utilisé
        G-->>B: 422 error_code=email_exists
        B->>DB: conversion_rejected_existing_email
        B-->>S: 409 EMAIL_EXISTS — aucun parent_accounts, aucune fusion
    else demande acceptée
        G-->>B: identité stable, email pending ou autoconfirmé
        B->>DB: adult_conversion_pending_email_confirmation
        B-->>S: attente — espace invité utilisable, aucun droit parental
    end
    A->>G: clique le lien de confirmation réelle
    G-->>S: callback avec NOUVELLE session amr=otp, même user.id
    S->>B: GET /account/conversion/status?intent=intentId
    B->>G: getUser(token) + vérification email et claims
    B-->>S: readyForFinalization=true uniquement si OTP + nouveau session_id
    A->>S: Écran 2 : mot de passe en mémoire uniquement
    S->>G: updateUser({password}) puis refreshSession()
    S->>B: POST /account/complete-registration (intentId, token OTP)
    B->>G: getUser(token)
    B->>B: même user.id + email confirmé + amr=otp + nouveau session_id
    alt preuve absente ou autoconfirmation seule
        B-->>S: 403 EMAIL_CONFIRMATION_PROOF_REQUIRED — principal toujours invité
    else preuve valide
        B->>DB: transaction : parent_accounts + account_identities=adult
        Note over B,DB: conversion_intents=adult_finalized + proof_session_id
        Note over B,DB: anciennes session_devices révoquées ; nouvelle session OTP attachée au device
        B-->>S: snapshot inchangé + access={kind:adult,state:adult_finalized}
    end
```

En autoconfirmation, `email_confirmed_at` peut être renseigné immédiatement sans preuve de possession. Sans callback OTP, le statut reste `readyForFinalization=false` et aucune autorisation parentale n'est ouverte.

## 3. Perte de réponse / fermeture / redémarrage — contrat B1 réel

```mermaid
sequenceDiagram
    autonumber
    actor A as Adulte
    participant S as Shell/runtime
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    Note over S,DB: intentId persisté dans localStorage, aucun mot de passe persisté
    S->>B: GET /account/conversion/status après rechargement
    alt confirmation encore absente
        B-->>S: readyForFinalization=false
        S-->>A: espace invité + renvoi explicite de l'email
    else callback initial perdu après confirmation
        S->>B: POST /account/conversion/start avec resend=true
        B->>G: POST /auth/v1/otp (email, create_user=false)
        G-->>A: nouveau lien OTP de récupération, même user.id
        A->>G: clique le nouveau lien
        G-->>S: nouvelle session amr=otp
    end
    A->>S: définit le mot de passe en mémoire
    S->>G: updateUser({password}) + refreshSession()
    S->>B: POST /account/complete-registration
    Note over S,B: réponse perdue après transaction possible
    S->>B: retry avec la même intentId et la même preuve
    B->>DB: état adult_finalized déjà présent + verrou advisory(account_id)
    B-->>S: duplicate=true, même snapshot, aucun doublon
```

## 4. Second appareil après rattachement (synchronisation activée)

```mermaid
sequenceDiagram
    autonumber
    actor A as Adulte
    participant S2 as Second appareil
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    A->>S2: signInWithPassword(email, password) — désormais possible
    G-->>S2: session adulte
    S2->>B: POST /devices/enroll (nouvel appareil)
    B->>DB: devices + session_devices (même account_id)
    S2->>B: GET snapshot famille / documents / progression
    B->>DB: lectures scopées (family_id, profile_id) — données invitées conservées
    B-->>S2: quiz, historique, crédits consommés, progression
    Note over S2,DB: Les sessions de quiz M164/M169 et l'outbox se comportent
    Note over S2,DB: à l'identique (conflits CAS, cleared, reprise)
```

## 5. Mapping des données au rattachement

Règle directrice de l'option A : **`auth.users.id` est stable à la conversion**, donc `account_id`, `family_id` et `profile_id` ne changent pas. Aucune table métier n'est remappée.

| Table / donnée | Clé actuelle | Devenir au rattachement | Justification |
|---|---|---|---|
| `parent_accounts` | `account_id` | **créé à la finalisation** (F1 : absent pendant l'invité) | marque le compte comme adulte métier |
| `families` | `family_id`, `owner_account_id` | **conservée sans ajout de colonne en B1** | même owner ; le changement d'accès est porté par `account_identities` |
| `family_aggregates` | `family_id`, `revision` | **conservée sans incrément à la finalisation** | les données canoniques du snapshot ne changent pas ; `access` est retourné à côté, DEC-035 préservé |
| `profiles` | `(family_id, profile_id)` | **conservés** (display_name, level, status) | aucune raison de changer |
| `profile_aggregates` | `(family_id, profile_id)`, projection | **conservés** (révision, projection) | progression certifiée M165 intacte |
| `quiz_versions` | `(family_id, profile_id, quiz_id, quiz_version)` | **conservées** (versions immuables) | historique pédagogique |
| `profile_documents` | `(family_id, profile_id, document_id, revision)` | **conservés** y compris `session-quiz` **actif ou cleared** (M169) et documents quiz IA M168 | reprises et affichage inchangés |
| `attempts`, `operations`, `receipts`, `reward_events`, `conflicts` | `(family_id, profile_id, ...)` | **conservés** (operationId/attemptId inchangés) | idempotence des retries et de l'outbox |
| `profile_badges` | `(family_id, profile_id, badge_id)` | **conservés** (acquis définitifs M165.1) | — |
| `ai_generations` | `(family_id, profile_id, generation_id)` | **conservés** (états, quiz_id, quota_debited) | récupération M168 après rattachement possible |
| `profile_ai_usage` | `(family_id, profile_id, period_key)` | **conservé** ; la période invitée `'guest'` n'est **pas réinitialisée** ; les quotas adulte utilisent la période configurée | P6 : pas de renouvellement des crédits |
| `profile_pin_credentials`, `profile_pin_devices` | `(family_id, profile_id)` | **conservés** si le PIN invité est autorisé (P7) ; sinon PIN désactivé en invité donc absent | T13/P7 |
| `devices` | `device_id`, `account_id` | **conservés** (même account_id) | appareil déjà enrôlé |
| `session_devices` | `(session_id, account_id, device_id)` | **remappé uniquement après finalisation vérifiée** (§5.1 ADR) : nouveau `session_id` + **révocation applicative** de l'ancien `session_device` (coupe l'accès immédiatement, R4) | seul vrai remapping d'identité |
| Tokens Supabase | session anonyme | **nouvelle session après `refreshSession()`** ; l'ancien JWT peut rester valide **jusqu'à expiration** (fait documenté R4) → protection par la révocation applicative ci-dessus ; sort des refresh tokens **à tester en B0**, non garanti | T11 |
| `account_identities`, `guest_profiles`, `conversion_intents` | `account_id`, `intent_id` | **créés en B1** ; intention et preuve OTP persistées serveur, `intentId` non secret conservé dans localStorage | séparation invité/adulte, idempotence et reprise |
| Outbox IndexedDB (M153/M169) | operationId/attemptId scopés profil | **conservée** ; se synchronise après rattachement sans doublon (idempotence serveur) | T12 |
| Copie locale session M169 (`localStorage`) | `flamquiz.quiz-session.v1.<profileId>` | **conservée** ; listener `online` et reprise inchangés | chantier offline intact |
| Pending IA M168 (`flamquiz.ai-pending.<profileId>`) | generationId + empreinte | **conservé** ; `getAiGeneration` fonctionne post-conversion (mêmes clés) | récupération après perte de réponse |

**Volontairement exclu de toute migration** : aucune suppression de données ; aucun reset de révision ; aucun nouveau `family_id`/`profile_id`.

## 6. Frontières d'autorisation — rappel opérationnel pour M170-B (révisé R1–R4)

1. `authenticate()` doit exposer `isAnonymous` (depuis `user.is_anonymous`) et **ne pas** insérer `parent_accounts` pour un anonyme **ni pour une conversion en attente**.
2. **Bootstrap** : `POST /guest/bootstrap` atomique et idempotent (famille + profil unique, verrou advisory) ; après bootstrap, **aucune** création de profil supplémentaire ni gestion parentale en invité (matrice F3 de l'ADR).
3. Les routes de gestion parentale (profils supplémentaires, PIN et mutations de famille hors création initiale) exigent **adulte finalisé**. Exception : `POST /family` accepte un `adult_candidate` non invité et effectue le provisioning adulte atomique dans la même transaction que la création de la famille. Le niveau reste modifiable en invité avec CAS/révisions (P7). La conversion d'un invité exige même `user.id`, email confirmé, `amr=otp` et nouveau `session_id` — jamais la seule timestamp ou métadonnée client.
4. La finalisation `complete-registration` est **idempotente et conditionnée à la preuve OTP**, verrouillée par `pg_advisory_xact_lock(account_id)`. `GET /account/conversion/status` ne finalise jamais ; un renvoi OTP `create_user=false` couvre le callback perdu.
5. **Révocation (R4)** : ne pas compter sur une invalidation Supabase instantanée (l'ancien JWT reste valide jusqu'à expiration) ; **révoquer les `session_devices` applicatifs** à la finalisation — revérifiés à chaque requête — et tester le rejeu de l'ancien token en B0.
6. Aucun changement des mécanismes M164/M165/M168/M169 : mêmes clés, mêmes CAS, mêmes files, mêmes marqueurs ; l'espace invité reste utilisable pendant `conversion_pending_email_confirmation`.

7. **Révocation personnelle (D03-A, validée le 30 décembre 2026)** : `POST /sessions/logout`, `POST /sessions/revoke-all` et `POST /devices/:id/revoke` sont accessibles à tout principal authentifié, y compris invité, si session et device courants sont actifs. Leur portée reste limitée au même `account_id` ; elles ne donnent aucun droit parental et ne suppriment aucune donnée pédagogique. `revoke-all` doit rester distinct de la simple déconnexion dans l'UI.
