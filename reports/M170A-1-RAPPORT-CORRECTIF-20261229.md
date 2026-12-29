# M170-A.1 — Rapport correctif de l'ADR identité invitée (revue R1–R4)

- **Branche** : `feature/m170a-guest-identity-adr-20261229` (inchangée, mission corrective)
- **HEAD avant intervention** : `c89f804c55f8bf91a9719fcdb6a48fd03e26035a` (vérifié)
- **Baseline** : M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe`
- **Sources** : revue indépendante `architecture/REVUE-INDEPENDANTE-M170A-20261229.md` (commit `e85ce071`) + **documentation officielle Supabase** [Convert an anonymous user](https://supabase.com/docs/guides/auth/auth-anonymous/convert), consultée le 2026-12-29 (page datée 2026-12-17).
- **Nature** : corrections documentaires uniquement — aucun code applicatif, aucune migration, aucun provider activé, aucun lot B0/B1 démarré.

## 1. Sections modifiées

| Document | Sections corrigées | Point de revue |
|---|---|---|
| `architecture/M170A-ADR-IDENTITE-INVITEE.md` | en-tête (statut/révision) ; §3 option A (risques conversion, stabilité de l'id à vérifier) ; §4.1 (4 états d'identité distincts) ; §4.2 F1–F3 (**bootstrap contrôlé + matrice route × état**) ; **§5 réécrit** (5.0 configuration email, 5.1 machine à états, 5.2 séquence, 5.3 reprise après incident, 5.4 révocation, 5.5 conservation, 5.6 email existant) ; §6 menaces T7/T11 ; §7 arbitrages (P1, P4, P5, P9 précisés, **P10 ajouté**) ; §8 tests B0/L3 enrichis ; §9 lots B0/B1/B2/B3 ; critère de sortie | R1, R2, R3, R4 |
| `architecture/M170A-SEQUENCES-MAPPING.md` | diagramme 1 (`POST /guest/bootstrap` au lieu de `/families`+`/profiles`) ; **diagrammes 2 et 3 réécrits** (pending confirmation, OTP/lien, mot de passe après confirmation, `refreshSession()`, vérifications serveur `is_anonymous`/`user.id`, révocation applicative, reprise après fermeture) ; mapping (`session_devices` après finalisation vérifiée, tokens, **état de conversion persisté**) ; §6 rappels opérationnels | R1, R2, R3, R4 |
| `reports/M170A-1-RAPPORT-CORRECTIF-20261229.md` | présent rapport | — |

**Analyses et décisions déjà valides conservées** : recommandation option A et ses raisons, options B/C/D écartées, constats C1–C9, mapping de conservation des données, menaces T1–T13 (mis à jour sans suppression), découpage B0–B4 (ajusté sans changer la structure).

## 2. Hypothèses confirmées ou infirmées

**Confirmées par la documentation officielle** :
- Avec confirmations email activées, `updateUser({email})` envoie une confirmation et **l'utilisateur reste anonyme jusqu'au clic** ; le mot de passe ne se définit qu'**après** confirmation (R1) ; sans confirmations, conversion immédiate mais email non vérifié.
- **L'access token déjà émis conserve `is_anonymous: true` jusqu'au `refreshSession()`** (R1/R3/R4) ; les policies RLS continuent de traiter l'utilisateur comme anonyme jusqu'alors.
- Email déjà pris : **422 `email_exists`** ; la doc décrit un flux « se connecter puis copier les données » avec avertissement sur les raccourcis dangereux (`security definer` par id anonyme).
- Il faut `updateUser()`, **pas `signUp()`** (qui créerait un second utilisateur).
- OTP possible : code 6 chiffres + `verifyOtp({type: 'email_change'})`.

**Infirmées / corrigées dans l'ADR initial** :
- « conversion immédiatement finalisée par un appel `updateUser({email, password})` puis `complete-registration` » → **faux en configuration avec confirmation** ; remplacé par la machine à états §5.1 (R1).
- « la saisie de l'email / le retour initial de `updateUser` prouve la conversion » → **faux** ; remplacé par les vérifications serveur après confirmation **et** refresh (R3).
- « révocation de tous les anciens tokens garantie » → **non garantie** ; l'ancien JWT peut rester valide jusqu'à expiration ; protection par **révocation applicative** `session_devices`/`devices` revérifiée à chaque requête (R4).
- « stabilité de `auth.users.id` pour le flux email `updateUser` » → documentée pour la liaison d'identité en général (« keep their data », « same user ID » pour OAuth) mais **à confirmer empiriquement pour `updateUser` email en B0** ; l'ADR impose désormais une **vérification serveur d'égalité stricte de `user.id`** au lieu de la présumer.
- Contradiction bootstrap/gestion parentale (R2) → résolue par `POST /guest/bootstrap` atomique/idempotent + matrice route × état.

## 3. Comportements Supabase effectivement vérifiés

- **Vérifiés documentairement** (documentation officielle citée ci-dessus, consultée le 2026-12-29) : tous les points de la section 2 « Confirmées ».
- **Non vérifiés empiriquement** (aucun test réel exécuté dans cette mission, conformément au périmètre) : présence du claim `session_id` dans les JWT anonymes, égalité de `user.id` avant/après `updateUser` email, comportement exact des refresh tokens après conversion, validité résiduelle de l'ancien access token, limites du provider anonyme, comportement en configuration confirmations désactivées. **Tous sont explicitement affectés au lot B0 sur stack locale jetable** (ADR §8 et §5.4), et **B1 reste interdit tant que B0 et les arbitrages ne sont pas clos**.

## 4. Limites restant ouvertes

- Configuration de confirmation email **non décidée** → nouvel arbitrage **P10** (recommandation : activées).
- Anti-reset des crédits invité : limite structurelle inchangée (T2/P4), avertissement désormais spécifié **avant** usage et génération.
- Flux officiel de copie vers un compte existant : documenté mais **recommandé en refus non destructif pour M170-B** (P5a) ; évolution ultérieure avec contrat dédié si besoin.
- Reconnexion sans mot de passe défini (fermeture entre confirmation et définition) : à spécifier en B3 avec les parcours réels (lien magique/OTP).
- Fenêtre résiduelle M169 (second appareil avant reconnexion de l'appareil terminant) : inchangée, documentée en M169.
- Aucun test réel exécuté dans cette mission ; la validation repose sur la documentation officielle + relecture.

## 5. Arbitrages toujours en attente (aucun tranché)

**P1** portée des 3 crédits (précision : source illisible et erreurs techniques non débitées, M168 inchangé) · **P2** profil unique invité (bootstrap conçu en conséquence) · **P3** mono-appareil avant rattachement · **P4** perte irrécupérable avec avertissement **avant** usage/génération · **P5** email existant : refus non destructif, retour à l'espace invité possible, aucun rattachement partiel · **P6** crédits consommés conservés · **P7** PIN invité (désactivé plausible avec profil unique, à valider car il modifie l'expérience) · **P8** activation du provider anonyme distant — **autorisation explicite requise, rien activé** · **P9** conformité mineurs France/UE — **blocage produit** (information, base légale/consentement selon l'âge, minimisation, rétention, sous-traitants, traitement des images) avant tout usage réel · **P10 (nouveau)** configuration de confirmation email.

## 6. Gouvernance

Branche dédiée existante conservée ; HEAD de départ vérifié ; `main`, `preserved/`, `legacy/` et branches M160–M169 non touchés ; **aucun code applicatif ni migration modifié** ; **provider anonyme distant non activé** ; aucun secret réel, appel fournisseur IA réel ou dépense ; aucun merge/PR/déploiement ; **B0/B1 et lots suivants non commencés** ; une seule mission active. Trois fichiers Markdown modifiés/ajoutés.

**Je m'arrête ici pour validation.**
