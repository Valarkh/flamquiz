# Revue indépendante M170-A — points à corriger avant validation

Date : 2026-12-29  
Branche de travail : `prep/m170-after-m169-20261229`  
Baseline : M169 `c4916a37b53305bacf37b3cb261e6bb65b78f1fe`  
ADR Vibe relu : `feature/m170a-guest-identity-adr-20261229` — `c89f804c55f8bf91a9719fcdb6a48fd03e26035a`.

## Verdict

La recommandation **Supabase Auth anonyme (A)** est la meilleure piste à ce stade. La stabilité de `auth.users.id` évite une migration des 19 tables métier et réutilise la chaîne d'authentification existante. La recommandation est techniquement prometteuse, mais l'ADR n'est pas encore assez cohérent pour être déclaré validé ni pour démarrer B1.

Aucun code applicatif n'est modifié dans cette revue.

## Corrections bloquantes

### R1 — Le parcours de conversion email est décrit de façon incorrecte/incomplète

L'ADR décrit un appel unique `updateUser({ email, password })`, puis suppose que la session est immédiatement devenue permanente et que `POST /account/complete-registration` peut être appelé avec le nouveau token.

La documentation Supabase actuelle précise :
- si la confirmation email est activée, `updateUser({ email })` déclenche une confirmation ;
- l'utilisateur **reste anonyme jusqu'à la confirmation** ;
- le mot de passe peut être défini après confirmation ;
- après confirmation, le client doit rafraîchir la session pour obtenir un JWT dont `is_anonymous` est `false` ;
- la conversion doit être vérifiée par `getUser()`, `is_anonymous === false` et conservation du même `user.id`.

Sources officielles : [Convert an anonymous user](https://supabase.com/docs/guides/auth/auth-anonymous/convert) ; [Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous).

**À corriger dans l'ADR et les séquences :**
1. séparer l'état `conversion_pending_email_confirmation` de l'état `converted` ;
2. ne jamais finaliser le compte adulte avant confirmation vérifiée ;
3. après confirmation, rafraîchir la session, relire le user côté serveur et vérifier `is_anonymous === false` ;
4. vérifier que le `user.id` correspond bien à l'identité invitée mémorisée ;
5. traiter la perte de réponse et le redémarrage pendant cette attente ;
6. décider explicitement de la configuration de confirmation email en environnement réel, sans la modifier à ce stade.

L'option A reste valable ; c'est le contrat de conversion proposé qui doit être rectifié.

### R2 — Contradiction sur la création initiale de famille/profil invité

L'ADR §4.2/F3 interdit à l'invité de créer/modifier famille ou profils. Pourtant :
- §4.2/F2 exige une famille invitée ;
- le diagramme de séquence appelle `POST /families` puis `POST /profiles` ;
- le lot B1 annonce la création de famille/profil invité ;
- la recommandation P2 prévoit un profil unique.

**À corriger :** distinguer explicitement le bootstrap initial de la gestion parentale :
- invité neuf : autoriser une seule création atomique/contrôlée de sa famille et de son profil initial (ou une séquence idempotente strictement équivalente) ;
- après bootstrap : interdire ajout/suppression de profil, renommage familial et gestion parentale ;
- adulte converti : ouvrir les routes de gestion parentale après vérification de la conversion ;
- garantir qu'un retry de bootstrap ne crée pas une deuxième famille ou un deuxième profil.

La matrice d'autorisation doit préciser chaque route et chaque état de principal.

### R3 — Le champ email vérifié ne peut pas être présumé au moment de la conversion

La définition d'un adulte exige `is_anonymous === false` et email vérifié. Or avec confirmation activée, le compte reste anonyme jusqu'à confirmation. Il faut donc que la finalisation et les autorisations parentales s'appuient sur les propriétés réellement observées après confirmation, pas sur la simple saisie de l'email ni sur le retour initial de `updateUser`.

### R4 — « Révocation des autres sessions anonymes » à prouver

L'ADR prévoit la révocation des anciennes sessions/refresh tokens. Le lot B0 doit vérifier précisément les capacités et effets Supabase de révocation après liaison d'identité et rafraîchissement. Ne pas présenter cette révocation comme garantie avant test réel sur stack locale. Le token déjà émis peut rester utilisable jusqu'à expiration si le mécanisme ne l'invalide pas immédiatement ; le backend doit donc aussi avoir une politique de session/device révocable qui protège les routes sensibles.

## Arbitrages produit à conserver ouverts

- **P1** : trois générations par espace invité est cohérent si l'espace invité possède un profil unique ; préciser si les générations ratées pour erreur pédagogique (source illisible) restent non débitées conformément M168.
- **P2** : un seul profil invité recommandé, mais le bootstrap doit être conçu en conséquence.
- **P3** : mono-appareil avant rattachement cohérent avec la décision existante.
- **P4** : perte irrécupérable avant rattachement est un vrai choix produit ; afficher l'avertissement avant usage et avant génération, pas après.
- **P5** : refus non destructif pour un email déjà existant est raisonnable pour M170-B. L'utilisateur doit pouvoir revenir à l'espace invité après échec ; aucun effacement ou rattachement partiel.
- **P6** : conserver les générations consommées est le choix anti-contournement le plus cohérent.
- **P7** : PIN invité désactivé est plausible mais nécessite validation car il modifie l'expérience de changement de profil et la protection d'accès ; avec un profil unique, le PIN peut être inutile en invité.
- **P8** : aucune activation de provider distant sans accord explicite.
- **P9** : véritable blocage produit. Ne pas ouvrir un parcours enfant autonome avec collecte de photos/contenus scolaires avant cadrage juridique et de confidentialité adapté aux mineurs en France/UE, notamment information, base légale/consentement selon l'âge et le service, minimisation, rétention, sous-traitants et traitement des images.

## Recommandation de suite

1. Vibe corrige R1–R4 dans les deux documents et les diagrammes.
2. Revue de cohérence finale de l'ADR corrigé.
3. L'utilisateur tranche les choix produit P1–P9 ; P8 requiert une autorisation explicite, P9 une validation conformité avant tout usage réel.
4. Si l'option A et le cadre produit sont validés, démarrer B0 uniquement sur stack Supabase locale jetable. B1 reste interdit tant que les tests B0 et les arbitrages nécessaires ne sont pas clos.

## Conclusion

**Option A : recommandée. M170-A : pas encore validée.**  
La stabilité d'identité est un avantage fort, mais le flux de confirmation email et la frontière entre bootstrap invité et administration parentale doivent être corrigés avant implémentation.
