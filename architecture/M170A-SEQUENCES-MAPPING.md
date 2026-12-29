# M170-A — Schémas de séquence et mapping des données

Complément de `architecture/M170A-ADR-IDENTITE-INVITEE.md` (option recommandée : **A — Supabase Auth anonyme**). Baseline M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe`. Conception uniquement.

## 1.Premier lancement invité et générations IA (avant rattachement)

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
    S->>B: POST /families puis POST /profiles (parcours invité, F3)
    B->>DB: families(owner_account_id=account anonyme), profiles, aggregates
    Note over B,DB: parent_accounts NON créé (F1) ; famille "invitée"
    E->>S: Photo de leçon → créer un quiz
    S->>B: POST /profiles/:id/ai/quiz (generationId, images)
    B->>DB: beginGeneration : réserve 1 crédit dans profile_ai_usage(période 'guest')
    B->>P: appel fournisseur (timeout borné, zéro retry)
    P-->>B: quiz JSON
    B->>DB: transaction unique : quiz_versions + profile_documents + ai_generations=completed + débit quota
    B-->>S: quiz + documentRevision + generation{status:completed}
    Note over S,DB: 3 générations puis AI_QUOTA_EXCEEDED ; erreurs techniques non débitées (M168 inchangé)
```

## 2. Rattachement à un compte adulte (conversion)

```mermaid
sequenceDiagram
    autonumber
    actor A as Adulte
    participant S as Shell/runtime
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    A->>S: Saisit email + mot de passe (écran de rattachement)
    S->>G: updateUser({email, password}) sur la session anonyme
    alt email déjà utilisé
        G-->>S: erreur
        S-->>A: message clair, espace invité intact (P5a, non destructif)
    else conversion acceptée
        G-->>S: nouvelle session (MÊME auth.users.id, is_anonymous=false)
        S->>B: POST /account/complete-registration (nouveau token)
        B->>G: admin.auth.getUser(token) → is_anonymous=false
        B->>DB: transaction + verrou advisory(account_id) :
        Note over B,DB: insert parent_accounts (on conflict do nothing) ;
        Note over B,DB: families.converted_at ; session_devices nouveau session_id
        Note over B,DB: + révocation ancien session_device ; révision famille +1
        B->>G: révocation des autres sessions anonymes
        B-->>S: snapshot famille cohérent (DEC-035)
        S-->>A: espace familial adulte ; synchronisation multi-appareil activée
    end
```

## 3. Perte de réponse pendant le rattachement (idempotence)

```mermaid
sequenceDiagram
    autonumber
    participant S as Shell/runtime
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    S->>G: updateUser({email, password})
    G-->>S: nouvelle session (conversion faite)
    S->>B: POST /account/complete-registration
    Note over S,B: réponse perdue (coupure) — la finalisation a peut-être eu lieu
    S->>B: retry POST /account/complete-registration (même token)
    B->>DB: authenticate() : is_anonymous=false + famille sans converted_at
    B->>DB: finalisation à l'état observé : inserts on conflict do nothing,
    Note over B,DB: verrou advisory(account_id) → une seule finalisation effective
    B-->>S: snapshot famille (même résultat qu'au premier appel)
    Note over S,DB: Au simple boot suivant, authenticate() détecte l'état
    Note over S,DB: "adulte à finaliser" et finalise à la volée : aucun blocage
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
| `families` | `family_id`, `owner_account_id` | **conservée** ; ajout `converted_at` | même owner (id stable) ; la famille « invitée » devient adulte |
| `family_aggregates` | `family_id`, `revision` | conservée ; **révision +1** à la finalisation (snapshot famille, DEC-035) | le snapshot change d'état (adulte) |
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
| `session_devices` | `(session_id, account_id, device_id)` | **remappé** : nouveau `session_id` (nouvelle session post-conversion) + révocation de l'ancien | seul vrai remapping d'identité |
| Tokens Supabase | session anonyme | **nouvelle session** ; anciens refresh tokens **révoqués** (T11, à vérifier en B0) | — |
| Outbox IndexedDB (M153/M169) | operationId/attemptId scopés profil | **conservée** ; se synchronise après rattachement sans doublon (idempotence serveur) | T12 |
| Copie locale session M169 (`localStorage`) | `flamquiz.quiz-session.v1.<profileId>` | **conservée** ; listener `online` et reprise inchangés | chantier offline intact |
| Pending IA M168 (`flamquiz.ai-pending.<profileId>`) | generationId + empreinte | **conservé** ; `getAiGeneration` fonctionne post-conversion (mêmes clés) | récupération après perte de réponse |

**Volontairement exclu de toute migration** : aucune suppression de données ; aucun reset de révision ; aucun nouveau `family_id`/`profile_id`.

## 6. Frontières d'autorisation — rappel opérationnel pour M170-B

1. `authenticate()` doit exposer `isAnonymous` (depuis `user.is_anonymous`) et **ne pas** insérer `parent_accounts` pour un anonyme.
2. Les routes parentales (famille, profils, niveau, PIN parental, révocations, achats) vérifient `is_adult = !isAnonymous && email vérifié`.
3. Les routes enfant (quiz, documents, complétions, sessions, générations IA dans la limite des crédits) fonctionnent avec le principal invité **aux mêmes contrôles famille/profil/device/session** qu'aujourd'hui.
4. La finalisation `complete-registration` est **idempotente et déclenchée par l'état observé** (§5.2 de l'ADR), verrouillée par `pg_advisory_xact_lock(account_id)`.
5. Aucun changement des mécanismes M164/M165/M168/M169 : mêmes clés, mêmes CAS, mêmes files, mêmes marqueurs.
