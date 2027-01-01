# M184 — Audit initial de la suppression d’un profil enfant

- Date : 2027-01-01.
- Dépôt : `Valarkh/flamquiz`.
- Base d’intégration vérifiée locale et distante : `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- Branche dédiée créée depuis cette base : `vibe/m184-suppression-profil-c4823e`.
- Aucun changement M184 n’était présent au démarrage de la branche.
- Périmètre exclu et preserved : `main`, `preserved/`, corpus pédagogique, roadmap centrale, PR #69/M183.

## 1. Architecture réelle examinée

L’implémentation active est dans `backend/`, `runtime/` et `runtime-app/`. Les descriptions de `docs/ARCHITECTURE.md` qui présentent encore une SPA `main` ne décrivent pas ce chemin d’exécution. L’audit et les tests ciblent donc les routes HTTP, les migrations PostgreSQL, le runtime de synchronisation et l’application Vite réellement utilisés par la CI HOME.

### Authentification et autorisation

- Supabase Auth authentifie le compte ; `backend/src/auth.js` charge l’identité applicative, la famille, la session et l’appareil enregistré.
- `authorizeAdult()` exige un compte adulte finalisé et un jeton non anonyme.
- Un profil enfant n’est pas un compte Auth autonome. La sélection d’un profil ne doit donc jamais être considérée comme une autorisation parentale.
- La réauthentification par mot de passe existe déjà pour la suppression parentale du PIN. Sa vérification est réutilisable, sans réutiliser le parcours d’effacement invité.
- `lockActiveSession()` vérifie et verrouille la session et l’appareil dans la transaction sensible.

### Données rattachées à un profil

L’inventaire PostgreSQL après application des migrations existantes a trouvé seize tables portant `family_id`/`profile_id` :

1. `ai_generations` ;
2. `attempts` ;
3. `conflicts` ;
4. `guest_ai_allocations` ;
5. `guest_profiles` ;
6. `operations` ;
7. `profile_aggregates` ;
8. `profile_ai_usage` ;
9. `profile_badges` ;
10. `profile_documents` ;
11. `profile_pin_credentials` ;
12. `profile_pin_devices` ;
13. `profiles` ;
14. `quiz_versions` ;
15. `receipts` ;
16. `reward_events`.

Les dépendances importantes sont les suivantes :

- `reward_events` référence `attempts` ;
- `attempts`, `conflicts` et `receipts` référencent `operations` ;
- plusieurs tables référencent `(family_id, profile_id)` dans `profiles` ;
- les suppressions doivent donc être ordonnées et transactionnelles.

Après M173, les autorisations et validations du catalogue officiel ne portent plus `family_id`/`profile_id`. Les soumissions et contributions éditoriales conservent en revanche des identifiants de quiz source sans contrainte de clé étrangère vers la ligne profil. Une suppression silencieuse de ces sources laisserait un historique partagé incohérent : ce cas doit être refusé explicitement plutôt que purgé sans revue.

### Synchronisation et stockage local

- Les complétions hors ligne sont conservées dans une outbox IndexedDB puis rejouées par le runtime.
- Les données locales sont réparties entre localStorage, sessionStorage et deux familles de bases IndexedDB scopées par appareil/famille/profil.
- Une suppression serveur sans pierre tombale permettrait à une ancienne session ou à une outbox obsolète de tenter de recréer des données.
- Le parcours `guest-erasure.js` efface une identité invitée et son compte ; il ne vérifie ni la propriété parentale d’un profil familial ni la confirmation d’un profil précis. Il ne constitue pas une implémentation de M184.

## 2. Risques retenus

1. Suppression du mauvais profil ou d’un profil appartenant à une autre famille.
2. Action déclenchée depuis un espace enfant sans réauthentification du parent.
3. Suppression partielle après une erreur SQL ou un verrou métier non résolu.
4. Double clic, nouvelle tentative réseau et réutilisation d’un identifiant de demande pour une autre opération.
5. Concurrence avec une génération IA, un quota réservé, une completion ou une modification de famille.
6. Écriture tardive depuis un snapshot obsolète après suppression.
7. Résurrection locale par une outbox ou un cache IndexedDB sur un second appareil.
8. Purge locale trop large supprimant l’authentification parent, l’enrollment de l’appareil, les autres profils ou les caches partagés.
9. Suppression de contenus éditoriaux partagés protégés par des règles append-only.
10. Conservation de sauvegardes et durées de rétention non démontrées par un test sur la base courante.

## 3. Composants réutilisables et décision

- Réutiliser `authorizeAdult()`, `lockActiveSession()`, la vérification du mot de passe parent, les transactions `sql.begin`, les verrous consultatifs et le CAS de révision famille.
- Ajouter une route dédiée `POST /profiles/:id/delete`, distincte de l’effacement invité.
- Exiger le nom exact du profil, une phrase de confirmation, le mot de passe parent, une révision famille et un `deletionId` UUID.
- Écrire une pierre tombale minimale dans une nouvelle table pour réconcilier les appareils et refuser les anciennes écritures avec `410 PROFILE_DELETED`.
- Verrouiller le profil et la famille, refuser les opérations actives et les contenus partagés, puis supprimer dans l’ordre des dépendances en une seule transaction.
- Ajouter `GET /family/deletions` et une réconciliation locale scopée, exécutée au chargement, au retour en ligne et lors des synchronisations.
- Conserver les autres profils, le compte parent, l’appareil et les caches non scopés. Signaler tout nettoyage local incomplet au lieu de le déclarer réussi.

## 4. Preuves minimales décidées

- Tests unitaires backend pour l’ordre, les refus, l’idempotence et la sanitation des erreurs.
- Tests unitaires runtime pour la portée exacte de la purge et les bases inconnues/bloquées.
- Tests L3 avec vrai Supabase Auth et vrai PostgreSQL pour les autorisations, les comptages SQL, le rollback et les écritures obsolètes.
- Test Chromium intégré avec deux contextes Navigateur, une vraie outbox hors ligne, une nouvelle tentative réseau, une suppression parent et une réconciliation du second appareil.
- Captures mobiles synthétiques et exécution des suites de non-régression complètes.
- Statut M184 maintenu à `PARTIEL` tant que la CI du SHA final, les appareils physiques et les limites de conservation/sauvegarde ne sont pas démontrés.
