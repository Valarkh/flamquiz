# M170-A.2 — Rapport correctif : derniers correctifs ADR identité invitée

**Date :** 2026-12-29
**Branche :** `feature/m170a-guest-identity-adr-20261229`
**HEAD de départ (vérifié) :** `5f7efdc5cb73561d5536450eb746e15b5a0c2128` (M170-A.1)
**Baseline fonctionnelle :** M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe` (inchangée)
**Nature :** mission **documentaire uniquement** — aucun code applicatif, aucune migration SQL.

---

## 1. Objet

Corriger les trois dernières incohérences relevées en revue indépendante de M170-A.1 :

- **C1** — Confirmation email obligatoire pour finaliser le compte adulte.
- **C2** — Séparer la saisie email et la définition du mot de passe ; jamais de mot de passe en stockage persistant.
- **C3** — Cohérence ADR ↔ diagrammes Mermaid (acteurs déclarés, états et transitions identiques).

## 2. Changements appliqués

### C1 — Confirmation email obligatoire (ADR)

Fichier : `architecture/M170A-ADR-IDENTITE-INVITEE.md`

- **§5.0** : règle impérative ajoutée — la finalisation adulte **exige une adresse email effectivement confirmée**. Si les confirmations sont désactivées, les autorisations parentales ne sont **jamais** ouvertes sur la seule base de `is_anonymous === false`. Recommandation « confirmations activées en production » conservée (arbitrage P10). Test B0 des deux configurations **conservé** ; aucune configuration distante modifiée.
- **§5.1** : nouvel état **`email_unverified`** (cas confirmations désactivées) avec comportement applicatif explicite : espace invité toujours utilisable, **aucun droit parental**, aucun `parent_accounts`, aucune finalisation ; l'écran propose de vérifier l'adresse. `adult_finalized` exige désormais un email confirmé **dans tous les cas**.
- **§5.1 (vérifications serveur)** : `email_confirmed_at` renseigné ajouté comme **condition éliminatoire dans les deux configurations**.
- **§5.1 (cas confirmations désactivées)** : réécrit — sans email confirmé l'application reste en `email_unverified` ; la séquence n'aboutit à `adult_finalized` qu'après vérification effective de l'adresse, `refreshSession()` et vérifications serveur.
- **§4.1 (règle d'or R3+C1)** : un simple `is_anonymous === false` ne constitue pas une preuve de conversion ; tant que l'adresse n'est pas vérifiée, l'application reste en `email_unverified`.
- **§4.2 (matrice F3)** : ligne `complete-registration` — refus en pending **ou** `email_unverified` ; finalisation seulement après vérifications §5 dont email confirmé.
- **§9 (B0)** : test des deux configurations explicitement **conservé**, avec refus de finalisation si email non confirmé.

### C2 — Séparation email / mot de passe (ADR + diagrammes)

Fichiers : `architecture/M170A-ADR-IDENTITE-INVITEE.md`, `architecture/M170A-SEQUENCES-MAPPING.md`

- **§5.2 étape 1** : **écran 1 = adresse email seule** → `updateUser({email})`. Aucun mot de passe demandé à cet écran. Rappel : `updateUser()`, pas `signUp()`.
- **§5.2 étape 2** : interdiction formelle — le mot de passe n'est **jamais** stocké dans `localStorage`, `IndexedDB`, ni aucun état persistant ; seul l'**état** « conversion en attente » (sans secret) est persisté. Espace invité pleinement utilisable pendant l'attente.
- **§5.2 étape 4** : **écran 2 = mot de passe, après confirmation uniquement** → `updateUser({password})` **en mémoire uniquement**, puis `refreshSession()`. Jamais affiché, journalisé ni persisté.
- **§5.3 (reprise)** : réécrite — **reprise sans ressaisie inutile** : email déjà saisi/confirmé jamais redemandé ; fermeture pendant l'attente → renvoi de l'email puis reprise à l'écran 2 ; fermeture après confirmation avant mot de passe → seul l'écran 2 est présenté ; session expirée → reconnexion par lien magique/OTP puis `refreshSession()`.
- **Diagramme 2 (séquences)** : réécrit — écran 1 email seul, branche `email_unverified` (C1) pour confirmations désactivées, écran 2 mot de passe après confirmation avec note « mémoire uniquement », vérifications serveur incluant `email_confirmed_at`.
- **Diagramme 3 (perte de réponse)** : réécrit — état pending persisté sans secret, email non redemandé au boot, écran 2 seul après confirmation, `updateUser({password})` en mémoire puis `refreshSession()`.

### C3 — Cohérence ADR ↔ diagrammes

Fichier : `architecture/M170A-SEQUENCES-MAPPING.md`

- **Diagramme 3** : ajout de la déclaration **`actor A as Adulte`** (l'acteur était utilisé sans être déclaré — défaut Mermaid).
- **Vérification automatisée des 4 diagrammes** : tous les acteurs/participants utilisés (`A`, `E`, `S`, `S2`, `G`, `B`, `DB`, `P`) sont désormais **déclarés** dans chaque diagramme où ils apparaissent.
- **Harmonisation des états** : les 6 états (`invited`, `conversion_pending_email_confirmation`, `email_confirmed`, `session_refreshed`, `email_unverified`, `adult_finalized`) sont présents et nommés **à l'identique** dans l'ADR §5.1 et dans les diagrammes. Transitions alignées (écran 1 → pending/email_unverified → email_confirmed → écran 2 → session_refreshed → adult_finalized).

## 3. Vérifications effectuées

- HEAD de départ contrôlé : `5f7efdc5cb73561d5536450eb746e15b5a0c2128` conforme.
- Recherche résiduelle de « email + mot de passe » / « email et mot de passe » dans les deux documents : **aucune occurrence problématique** (une occurrence légitime en §3 décrivant l'absence de saisie sur second appareil avant rattachement).
- Contrôle automatisé Mermaid : 4/4 diagrammes sans acteur non déclaré ; 6/6 états cohérents ADR ↔ diagrammes.
- `git status` : seuls les deux fichiers documentaires sont modifiés (+ le présent rapport). Aucun code applicatif, aucune migration, aucun fichier `preserved/` ou `legacy/` touché.

## 4. Hypothèses confirmées ou infirmées

- **Confirmée (documentaire)** : la séparation email puis mot de passe est compatible avec la documentation officielle Supabase (mot de passe définissable après confirmation ; immédiatement si confirmations désactivées — d'où la règle C1 qui impose dans ce cas une vérification d'adresse avant toute finalisation).
- **Aucun test empirique Supabase réalisé** dans cette mission (B0 non démarré, interdit) : les comportements restent des faits **documentaires**, à valider sur stack locale jetable en B0.

## 5. Points restant à arbitrer (inchangés)

- **P1 à P9** : arbitrages produit de M170-A / M170-A.1 toujours ouverts (dont **P8** activation du provider anonyme distant — autorisation explicite requise, rien activé ; **P9** conformité mineurs France/UE — bloquant produit).
- **P10** : configuration de confirmation email en production — recommandation **activées** ; la règle C1 garantit que, dans les deux configurations, aucune finalisation n'a lieu sans email vérifié.

## 6. Limites

- Mission documentaire : aucun comportement n'a été exécuté ni testé en conditions réelles.
- Les parcours de reprise (C2) et le refus de finalisation (C1) sont **spécifiés** mais seront validés en B0/B3.
- Aucun merge, PR, déploiement, secret réel, appel fournisseur IA ou dépense effectué.

## 7. Critères de sortie — statut

| Critère | Statut |
|---|---|
| Aucune finalisation adulte possible avec email non confirmé | ✅ Spécifié (C1 : `email_confirmed_at` éliminatoire, état `email_unverified`, matrice F3, diagrammes) |
| Aucun mot de passe conservé dans un stockage persistant | ✅ Spécifié (C2 : interdiction formelle §5.2, notes diagrammes 2 et 3) |
| Parcours de reprise cohérent et documenté | ✅ Spécifié (§5.3 réécrit, diagramme 3) |
| Diagrammes et ADR sans contradiction | ✅ Vérifié automatisé (acteurs 4/4, états 6/6) |
| Branche dédiée, parent exact vérifié | ✅ `5f7efdc…` contrôlé |
| Rapport final livré | ✅ présent document |

**Mission M170-A.2 terminée au niveau documentaire. En attente de validation du propriétaire.** B0/B1 restent interdits tant que les arbitrages P1–P10 et cette validation ne sont pas clos.
