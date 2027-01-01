# M184 — Architecture de suppression parentale d’un profil

## 1. Principes

- La suppression est une opération parentale serveur, jamais un simple retrait du sélecteur enfant.
- La sélection d’un profil enfant ne donne aucun droit de suppression.
- La suppression serveur fait autorité sur les copies locales obsolètes.
- Une demande réseau ambiguë peut être rejouée avec le même `deletionId` sans supprimer deux fois.
- Aucune donnée d’un profil frère, du compte parent ou de l’enrollment de l’appareil n’est dans la portée de purge.
- Un nettoyage local incomplet est visible et réessayé ; il n’est jamais présenté comme terminé.

## 2. Contrat HTTP

### `POST /profiles/:id/delete`

Appelée après `authorizeAdult(req)` sans profil cible, puis vérifiée dans le service :

```json
{
  "deletionId": "UUID",
  "displayName": "nom exact du profil",
  "confirmation": "CONFIRM-SUPPRESSION-PROFIL",
  "reauthPassword": "mot de passe du compte parent",
  "baseRevision": 0
}
```

Contrôles :

1. compte adulte finalisé, session et appareil actifs ;
2. UUID du profil et de la demande valides ;
3. réauthentification du parent par Supabase Auth ;
4. propriété du profil par la famille du parent ;
5. nom affiché exact et révision famille courante ;
6. absence de génération IA active ou de quota réservé ;
7. absence de source éditoriale partagée nécessitant une revue distincte.

Le mot de passe n’entre pas dans le hash de la demande et n’est pas journalisé. Le hash sert uniquement à détecter une réutilisation du même `deletionId` pour une autre opération.

Réponses principales :

- `200`, `status: deleted` : suppression transactionnelle effectuée ;
- `200`, `status: already_deleted` : même demande déjà appliquée ;
- `403`, `ADULT_REQUIRED` : identité invitée/enfant refusée ;
- `403`, `REAUTH_FAILED` : mot de passe parent incorrect ;
- `403`, `PROFILE_FORBIDDEN` : profil d’une autre famille ;
- `404`, `PROFILE_NOT_FOUND` : identifiant inexistant ;
- `409`, `DELETION_ID_CONFLICT`, `PROFILE_ALREADY_DELETED`, `FAMILY_REVISION_CONFLICT`, `PROFILE_CONFIRMATION_MISMATCH` ou `PROFILE_OPERATION_IN_PROGRESS` ;
- `409`, `PROFILE_SHARED_CONTENT_PRESENT` : historique éditorial partagé à arbitrer séparément ;
- `503`, `PROFILE_DELETION_FAILED`, `retryable: true` : erreur technique, transaction entièrement annulée.

### `GET /family/deletions`

Retourne les pierres tombales de la famille authentifiée. Cette lecture est nécessaire aux appareils sur lesquels un profil enfant est actif ; elle ne donne aucun droit de suppression.

## 3. Transaction PostgreSQL

La migration `backend/supabase/migrations/20270101000000_m184_profile_deletion.sql` crée `flamquiz.profile_deletions` :

- `deletion_id`, `family_id`, `profile_id`, `deleted_by` ;
- `request_hash`, `family_revision`, `created_at` ;
- unicité `(family_id, profile_id)` ;
- RLS activée et privilèges `public`, `anon`, `authenticated` révoqués.

La transaction :

1. verrouille la session active ;
2. prend un verrou consultatif sur le profil ;
3. verrouille la pierre tombale éventuelle, le profil, son aggregate puis l’aggregate familial ;
4. compare `baseRevision` à la révision serveur ;
5. verrouille les générations et compteurs de quota concernés ;
6. refuse les opérations actives et les contenus éditoriaux partagés ;
7. insère une pierre tombale à `currentRevision + 1` ;
8. active `flamquiz.allow_purge` localement à la transaction pour les tables immuables ;
9. supprime dans l’ordre des dépendances ;
10. vérifie qu’exactement un profil a été supprimé ;
11. incrémente une seule fois la révision famille par CAS ;
12. committe ou annule l’ensemble.

Ordre de purge :

`reward_events` → `receipts` → `conflicts` → `profile_badges` → `attempts` → `operations` → `ai_generations` → `profile_ai_usage` → `profile_pin_devices` → `profile_pin_credentials` → `profile_documents` → `quiz_versions` → `profile_aggregates` → `guest_ai_allocations` → `guest_profiles` → `profiles`.

## 4. Anti-resurrection serveur

`backend/src/auth.js` distingue désormais un profil absent d’un profil tombstone :

- profil actif : autorisation selon les règles existantes ;
- pierre tombale correspondante : `410 PROFILE_DELETED` ;
- autre profil absent ou étranger : refus existant `403 PROFILE_FORBIDDEN`.

Toutes les routes de snapshot, document, quiz, PIN, génération IA, complétion et tentative passent par cette autorisation profil. Une outbox rejouée après suppression ne peut donc pas recréer les lignes supprimées.

## 5. Interface parent

`runtime-app/src/main.js` ajoute :

- un bouton `Supprimer le profil` sur chaque ligne de l’espace familial ;
- un écran nommant explicitement le profil et son niveau ;
- un avertissement irréversible et la liste des conséquences ;
- la saisie du nom exact, de la phrase de confirmation et du mot de passe parent ;
- un `deletionId` stable pendant tout l’écran, y compris après un échec réseau ;
- un bouton désactivé pendant la requête puis réactivé pour permettre la nouvelle tentative ;
- l’actualisation de la liste et un message distinguant succès et nettoyage local incomplet.

Une demande faite hors ligne n’est pas faussement mise en file comme supprimée : l’erreur de connexion reste affichée et le même formulaire permet de réessayer.

## 6. Réconciliation multi-appareils

`runtime/src/profile-deletion.js` est distinct du parcours invité.

La purge locale retire uniquement :

- six familles de clés exactes : IA en attente, révision en attente, session de quiz, progression certifiée, PIN et quiz natifs ;
- les préfixes de catalogue natif et de ressources de révision du profil ;
- `flamquiz-m153-l2:<appareil>:<famille>:<profil>` ;
- `flamquiz-sync-<JSON encodé [famille,profil]>`.

Elle préserve le compte parent, `flamquiz.device-id.v1`, les autres profils et les caches partagés. Une base `flamquiz` contenant les identifiants famille/profil mais n’appartenant pas à la liste reconnue est signalée au lieu d’être supprimée aveuglément. Les suppressions IndexedDB bloquées ou les clés résiduelles produisent `local_incomplete`.

La réconciliation est appelée au chargement de la famille, au retour en ligne et après les erreurs `PROFILE_DELETED`/`PROFILE_NOT_FOUND` pendant la synchronisation de l'outbox. Si le profil actif est supprimé, ses ponts, iframes, listeners et états de quiz sont détruits avant le retour au sélecteur.

## 7. Limites de conception assumées

- Les pierres tombales sont conservées pour empêcher une resurrection ; leur durée de rétention et anonymisation restent à arbitrer avec les durées globales encore `EN ATTENTE` dans `docs/DECISIONS.md`.
- La purge des sauvegardes externes n’est pas démontrée sur la stack locale et n’est pas implémentée par cette migration.
- Un profil ayant alimenté un contenu éditorial partagé est protégé par `PROFILE_SHARED_CONTENT_PRESENT` ; M184 ne modifie pas les journaux append-only.
- Deux contextes Chromium prouvent la réconciliation logicielle, pas le comportement d’appareils physiques ou de navigateurs dont IndexedDB reste bloqué.
