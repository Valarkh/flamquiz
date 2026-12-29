# M170-A — Rapport final : architecture de l'identité invitée et migration vers compte adulte

- **Branche** : `feature/m170a-guest-identity-adr-20261229`
- **Parent exact** : `c4916a37b53305bacf37b3cb261e6bb65b78f1fe` (HEAD final M169 validé)
- **Nature** : mission de **conception uniquement** — aucun code applicatif, aucune migration SQL, aucun secret, aucun appel fournisseur, aucune dépense.
- **Livrables** :
  - `architecture/M170A-ADR-IDENTITE-INVITEE.md` — ADR complet (constats code, comparaison A/B/C/D, décision, modèle d'identité et frontières F1–F5, contrat de rattachement, modèle de menace T1–T13, décisions produit P1–P9, plan de tests L0→L4, découpage M170-B en lots B0–B4) ;
  - `architecture/M170A-SEQUENCES-MAPPING.md` — 4 diagrammes de séquence Mermaid (premier lancement invité + générations IA, rattachement, perte de réponse/idempotence, second appareil après rattachement) + mapping des 19 tables et stockages locaux + rappels opérationnels pour M170-B ;
  - le présent rapport.

## 1. Recommandation

**Option A — Supabase Auth anonyme (`signInAnonymously`) avec garde-fous métier**, sous réserve des arbitrages du propriétaire (P1–P9) et de vérifications préalables sur stack locale jetable (lot B0).

Raisons décisives, ancrées dans le code M169 :
1. **Réutilisation de la chaîne d'authentification éprouvée** (`backend/src/auth.js` : `getUser`, claim `session_id`, enrôlement device, `authorize()` famille/profil, `lockActiveSession`) — pas de nouveau système d'auth à sécuriser.
2. **Stabilité de `auth.users.id` à la conversion** anonyme→email : `families.owner_account_id`, `devices.account_id` et les 19 tables scopées `(family_id, profile_id)` **n'ont pas à être remappées**. Le rattachement devient une conversion d'identité + finalisation métier idempotente, au lieu d'une migration de données entre comptes (option B), avec tous les risques CAS/sessions que cela évite.
3. **Distinction invité/adulte fiable côté serveur** (`user.is_anonymous` via `getUser` admin), pas une valeur client.
4. Mono-appareil de facto avant rattachement, **cohérent avec la décision produit** « synchronisation complète après rattachement ».

Options écartées : **B** (double autorité + remapping des 19 tables + surface d'attaque nouvelle), **C** (contraire aux décisions produit validées sur les 3 générations gratuites), **D** (cumule les deux autorités sans avantage).

**Limite commune à toutes les options à secret navigateur** : l'anti-reset des crédits invité (suppression du stockage = nouvelle identité). Elle ne départage pas les options ; elle est documentée comme limite structurelle (menace T2) et soumise à arbitrage (P4), avec attestation honnête dans l'ADR plutôt qu'une pseudo-solution.

## 2. Ce qui est défini sans ambiguïté pour M170-B

- **Principaux et frontières** : invité = utilisateur anonyme + device + session + famille owner + profil ; adulte = non anonyme + email vérifié ; matrice d'autorisation invité/adulte route par route (F3) ; isolation famille/profil/device **inchangée**.
- **Contrat de rattachement** : conversion `updateUser` à `accountId` stable → `POST /account/complete-registration` → finalisation **à état observé, idempotente, verrouillée** (`pg_advisory_xact_lock(account_id)`) : `parent_accounts`, `converted_at`, rattachement `session_devices` au nouveau `session_id`, révocation de l'ancienne session, snapshot famille à révision incrémentée. **Perte de réponse** : la finalisation rejoue sans effet de bord, y compris au simple boot suivant.
- **Mapping des données** : tout est conservé sans remapping (quiz, documents, tentatives, récompenses, badges, progression, `ai_generations`, **`profile_ai_usage` — crédits non réinitialisés**, PIN, `session-quiz` actif ou cleared, outbox, pending IA) ; seul `session_devices` est remappé (nouveau `session_id`) ; les anciens tokens sont révoqués.
- **Modèle de menace** T1–T13 avec mitigations et niveaux de preuve.
- **Découpage M170-B** : lots B0 (vérifications Supabase sur stack jetable) → B1 (socle invité) → B2 (crédits) → B3 (rattachement) → B4 (durcissement/L4), chacun conditionné aux arbitrages.

## 3. Décisions produit isolées pour le propriétaire (aucune tranchée dans l'ADR)

P1 portée des 3 crédits · P2 nombre de profils invité · P3 multi-appareil avant rattachement · P4 perte de l'espace invité · P5 rattachement à un compte **existant** · P6 crédits consommés après rattachement · P7 niveau/PIN en invité · **P8 activation du provider Supabase « anonymous » (configuration distante — autorisation requise)** · **P9 conformité mineurs sans adulte présent (bloquant produit)**.

Recommandations techniques proposées pour chacune (dans l'ADR §7), **sans les prendre pour des décisions**.

## 4. Risques et limites

- Les comportements Supabase anonymes (claim `session_id`, conversion `updateUser`, révocation des tokens, email existant, limites du provider) sont **à vérifier en lot B0** sur stack locale jetable ; l'ADR ne les tient pas pour acquis.
- L'anti-reset des crédits invité reste une **limite structurelle** de toute identité à secret navigateur (T2/P4).
- Le cas « rattachement à un compte email existant » est **recommandé en refus non destructif** ; une migration entre deux `account_id` resterait un chantier lourd hors M170-B.
- Fenêtre résiduelle M169 inchangée : tant que l'appareil n'est pas reconnecté, un second appareil peut lire l'ancien état de session (documenté en M169, non modifié ici).
- **CI** : aucun workflow ne se déclenche sur cette branche (les workflows existants sont filtrés par branche) — normal pour une mission documentaire ; la validation repose sur la relecture du propriétaire. Vérifications effectuées : ancrage de chaque constat dans le code (références fichiers), cohérence des clés de tables avec les migrations réelles, syntaxe des diagrammes relue.

## 5. Gouvernance respectée

Branche dédiée créée depuis le HEAD M169 exact ; `main` intact (`7c66278daa1d6be77b0b0ef79eaebc4660657147`) ; `preserved/`, `legacy/` et branches M160→M169 non touchés ; chantier offline M169 non modifié ; aucun merge/PR/déploiement/changement d'hébergement ; aucun secret réel, appel IA réel ou dépense ; une seule mission active. Seuls 3 fichiers Markdown ont été ajoutés.

## 6. Prochaine action proposée

Relecture de l'ADR par le propriétaire, puis arbitrage des questions **P1–P9** (P8 et P9 étant les plus bloquantes). Après validation, M170-B pourra démarrer par le **lot B0** (vérifications Supabase anonymes sur stack locale jetable, sans secret réel ni dépense) puis B1.

**Je m'arrête ici pour validation.**
