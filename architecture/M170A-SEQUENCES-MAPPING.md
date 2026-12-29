# M170-A — Schémas de séquence et mapping des données

Complément de `architecture/M170A-ADR-IDENTITE-INVITEE.md` (option recommandée : **A — Supabase Auth anonyme**). Baseline M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe`. Conception uniquement. **Révision M170-A.1** : diagrammes corrigés R1–R4 (bootstrap contrôlé, confirmation email, refresh de session, vérifications serveur, révocation à prouver).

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

## 2. Rattachement à un compte adulte (conversion) — corrigé R1/R3

```mermaid
sequenceDiagram
    autonumber
    actor A as Adulte
    participant S as Shell/runtime
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    A->>S: Saisit email + mot de passe (écran de rattachement)
    S->>G: updateUser({email}) — PAS signUp() (doc officielle)
    alt email déjà utilisé
        G-->>S: 422 email_exists (fait documenté)
        S-->>A: message clair ; espace invité INTACT et réutilisable (P5a)
    else confirmations email ACTIVÉES (P10, recommandé)
        G-->>S: email de confirmation envoyé
        Note over S,G: ÉTAT conversion_pending_email_confirmation :
        Note over S,G: l'utilisateur RESTE anonyme ; espace invité utilisable ;
        Note over S,G: aucune finalisation, aucun droit parental
        A->>G: clique le lien de confirmation (ou OTP email_change)
        Note over S,G: ÉTAT email_confirmed
        S->>G: updateUser({password}) — possible seulement après confirmation
        S->>G: refreshSession() — indispensable : l'ancien JWT garde is_anonymous=true
        Note over S,G: ÉTAT session_refreshed : le nouveau JWT porte is_anonymous=false
        S->>B: POST /account/complete-registration (token rafraîchi)
        B->>G: admin.auth.getUser(token)
        B->>B: VÉRIFICATIONS (R3) : is_anonymous===false ET email confirmé
        B->>B: ET user.id === identité invitée initiale (strictement identique)
        alt vérifications échouées
            B-->>S: refus — aucune finalisation, aucune fusion de données
        else vérifications OK
            B->>DB: transaction + verrou advisory(account_id) : parent_accounts,
            Note over B,DB: converted_at, révision famille +1, session_devices nouveau
            Note over B,DB: session_id + RÉVOCATION applicative de l'ancien session_device
            B-->>S: snapshot famille cohérent (DEC-035)
            S-->>A: compte adulte finalisé ; synchronisation multi-appareil activée
        end
    else confirmations email DÉSACTIVÉES (configuration non décidée, P10)
        G-->>S: conversion immédiate MAIS email non vérifié (risque T7)
        S->>G: refreshSession() puis même vérifications serveur et finalisation
    end
```

## 3. Perte de réponse / fermeture / redémarrage pendant le rattachement (R1)

```mermaid
sequenceDiagram
    autonumber
    participant S as Shell/runtime
    participant G as GoTrue
    participant B as Backend
    participant DB as PostgreSQL

    S->>G: updateUser({email})
    G-->>S: email de confirmation envoyé (état pending persisté en localStorage)
    Note over S: FERMETURE / REDÉMARRAGE pendant l'attente de confirmation
    S->>S: boot suivant : état pending retrouvé
    S-->>S: propose de reprendre la confirmation (renvoyer l'email si besoin)
    Note over S,B: AUCUNE finalisation n'a eu lieu ; espace invité intact
    A->>G: confirme l'email (lien ou OTP)
    S->>G: updateUser({password}) puis refreshSession()
    S->>B: POST /account/complete-registration
    Note over S,B: réponse perdue (coupure) — finalisation peut-être effectuée
    S->>B: retry POST /account/complete-registration (même token rafraîchi)
    B->>G: getUser(token) : is_anonymous=false, email confirmé, user.id identique
    B->>DB: finalisation à l'ÉTAT OBSERVÉ : on conflict do nothing + verrou
    Note over B,DB: advisory(account_id) → une seule finalisation effective, aucun doublon
    B-->>S: snapshot famille (même résultat qu'au premier appel)
    Note over S,DB: Cas « confirmé mais pas encore finalisé » au boot : getUser()
    Note over S,DB: observe déjà l'état adulte → finalisation déclenchée à la volée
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
| `session_devices` | `(session_id, account_id, device_id)` | **remappé uniquement après finalisation vérifiée** (§5.1 ADR) : nouveau `session_id` + **révocation applicative** de l'ancien `session_device` (coupe l'accès immédiatement, R4) | seul vrai remapping d'identité |
| Tokens Supabase | session anonyme | **nouvelle session après `refreshSession()`** ; l'ancien JWT peut rester valide **jusqu'à expiration** (fait documenté R4) → protection par la révocation applicative ci-dessus ; sort des refresh tokens **à tester en B0**, non garanti | T11 |
| État de conversion (nouveau) | localStorage client + état observé serveur | **`conversion_pending_email_confirmation` persisté** pour reprise après fermeture/redémarrage ; aucune finalisation pendant l'attente | R1 |
| Outbox IndexedDB (M153/M169) | operationId/attemptId scopés profil | **conservée** ; se synchronise après rattachement sans doublon (idempotence serveur) | T12 |
| Copie locale session M169 (`localStorage`) | `flamquiz.quiz-session.v1.<profileId>` | **conservée** ; listener `online` et reprise inchangés | chantier offline intact |
| Pending IA M168 (`flamquiz.ai-pending.<profileId>`) | generationId + empreinte | **conservé** ; `getAiGeneration` fonctionne post-conversion (mêmes clés) | récupération après perte de réponse |

**Volontairement exclu de toute migration** : aucune suppression de données ; aucun reset de révision ; aucun nouveau `family_id`/`profile_id`.

## 6. Frontières d'autorisation — rappel opérationnel pour M170-B (révisé R1–R4)

1. `authenticate()` doit exposer `isAnonymous` (depuis `user.is_anonymous`) et **ne pas** insérer `parent_accounts` pour un anonyme **ni pour une conversion en attente**.
2. **Bootstrap** : `POST /guest/bootstrap` atomique et idempotent (famille + profil unique, verrou advisory) ; après bootstrap, **aucune** création de profil supplémentaire ni gestion parentale en invité (matrice F3 de l'ADR).
3. Les routes parentales (famille, profils, niveau, PIN parental, révocations, achats) vérifient le statut **adulte finalisé** : `is_anonymous === false` **observé après confirmation ET `refreshSession()`**, email confirmé, **`user.id` strictement identique** à l'identité invitée — jamais la seule saisie d'un email ou le retour initial de `updateUser()` (R3).
4. La finalisation `complete-registration` est **idempotente et déclenchée par l'état observé** (§5.2/§5.3 de l'ADR), verrouillée par `pg_advisory_xact_lock(account_id)`, avec reprise après perte de réponse, fermeture ou redémarrage pendant la confirmation.
5. **Révocation (R4)** : ne pas compter sur une invalidation Supabase instantanée (l'ancien JWT reste valide jusqu'à expiration) ; **révoquer les `session_devices` applicatifs** à la finalisation — revérifiés à chaque requête — et tester le rejeu de l'ancien token en B0.
6. Aucun changement des mécanismes M164/M165/M168/M169 : mêmes clés, mêmes CAS, mêmes files, mêmes marqueurs ; l'espace invité reste utilisable pendant `conversion_pending_email_confirmation`.
