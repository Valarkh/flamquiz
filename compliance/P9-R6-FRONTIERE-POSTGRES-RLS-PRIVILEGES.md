# P9-R6 — Frontière de confiance PostgreSQL, RLS et privilèges du backend

**Baseline :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** lecture statique des migrations SQL et du bootstrap backend. Aucun accès à un projet Supabase hébergé, aucune requête de production.
**Statut :** analyse de la configuration de reconstruction locale ; les privilèges du futur projet hébergé restent inconnus.

## 1. Modèle de confiance observé

Le navigateur n'accède pas directement au schéma métier `flamquiz` :
- la migration initiale révoque les privilèges du schéma `flamquiz` pour `public`, `anon` et `authenticated` ;
- elle accorde `USAGE` à `service_role` ;
- les tables, séquences et fonctions du schéma sont révoquées pour ces rôles, avec des privilèges par défaut révoqués pour les futurs objets ;
- les documents, PIN, registre IA, identités invitées et quotas révoquent également explicitement les rôles client dans les migrations correspondantes ;
- le runtime appelle le backend HTTP ; le backend authentifie le bearer via Supabase Auth puis vérifie famille, profil, appareil et état dans Postgres.

Le backend utilise deux secrets distincts :
- `SUPABASE_SERVICE_ROLE_KEY` pour le client Supabase Admin/Auth ;
- `DATABASE_URL` pour la connexion SQL Postgres via `postgres`.

La clé service role n'est pas incluse dans le runtime-config ; elle est passée au backend par l'environnement serveur.

## 2. Couverture RLS des tables

La migration initiale active RLS sur les tables métier M159 listées dans le script. Les migrations suivantes activent également RLS pour :
- `profile_documents` ;
- `profile_pin_credentials` et `profile_pin_devices` ;
- `ai_generations` et `profile_ai_usage` ;
- `account_identities`, `guest_profiles`, `conversion_intents` ;
- `guest_ai_allocations`.

**Écart de durcissement repéré :** `profile_badges`, créée dans la migration M165.1, n'a pas d'instruction explicite `ENABLE ROW LEVEL SECURITY` ni de `REVOKE` propre dans cette migration. Elle semble dépendre des privilèges par défaut révoqués par la migration initiale. Il faut vérifier les privilèges effectifs après toutes les migrations, et ajouter une protection explicite et testée plutôt que dépendre implicitement de la configuration historique.

Les tables RLS activées ne déclarent pas de policies client dans les migrations examinées. Avec les privilèges client révoqués, le modèle est donc une API exclusivement médiée par le backend, et non une application qui laisse Supabase REST lire directement les tables métier.

## 3. Limite majeure : rôle SQL du backend

Le code backend ouvre une connexion directe avec `DATABASE_URL` via `postgres`. Le dépôt ne contient pas de configuration de rôle SQL dédié au runtime ni de preuve du rôle réellement utilisé en hébergement.

Dans la reconstruction Supabase locale, la variable `DB_URL` issue du CLI peut correspondre au rôle d'administration local. Ce constat ne prouve pas que le futur déploiement utilisera le même rôle, mais il montre que le modèle de privilèges de production doit être spécifié explicitement.

**Exigence proposée avant hébergement réel :**
- rôle propriétaire/migration séparé du rôle runtime ;
- rôle runtime non-superuser et non propriétaire des tables ;
- privilèges minimaux sur les tables et fonctions strictement nécessaires du schéma `flamquiz` ;
- aucun droit DDL, rôle, extension, schéma Auth ou accès arbitraire aux tables système ;
- accès Auth via API Admin seulement, sans exposer la clé service role ;
- secret SQL stocké uniquement dans le gestionnaire de secrets de l'hébergement ;
- rotation et révocation documentées ;
- test négatif prouvant qu'une compromission du compte SQL runtime ne peut ni modifier le schéma ni lire les données Auth non nécessaires.

Le rôle runtime devra néanmoins pouvoir effectuer les opérations transactionnelles requises par le backend, notamment les lectures/écritures, verrous, fonctions et cascades prévus. La liste exacte des privilèges doit être générée à partir des requêtes SQL réellement utilisées et testée avec un rôle non privilégié.

## 4. Tests de sécurité à ajouter

1. Après toutes les migrations, inventorier `information_schema.table_privileges`, `routine_privileges`, `role_table_grants` et `pg_class.relrowsecurity` pour chaque table du schéma.
2. Tester que `anon` et `authenticated` ne peuvent lire, écrire, appeler ni lister les objets métier via PostgREST ou SQL.
3. Vérifier explicitement RLS sur chaque table contenant des données de profil, famille, progression, quiz, PIN, quotas, identités et effacements.
4. Tester `profile_badges` avec les rôles `anon`, `authenticated` et le rôle runtime réel.
5. Créer un rôle SQL runtime non-superuser dans une stack Supabase jetable et rejouer toute la suite L3 ; aucun privilège DDL ou accès à `auth.users` direct ne doit être nécessaire.
6. Tester que le rôle runtime ne peut pas accéder aux schémas/tables non autorisés, même en cas de requête accidentelle.
7. Vérifier que les migrations et outils d'administration utilisent le rôle propriétaire distinct, jamais les identifiants runtime.
8. Inspecter le projet hébergé réel et ses grants avant toute donnée de famille ; les migrations locales ne prouvent pas la configuration distante.

## 5. Conclusion et statut

- **Déjà démontré dans les migrations :** schéma métier séparé, rôles client révoqués, accès métier médié par backend, plusieurs tables protégées par RLS.
- **Écart concret :** `profile_badges` ne déclare pas RLS explicitement ; la sécurité repose sur les privilèges par défaut historiques.
- **À vérifier :** grants effectifs après migration complète et exposition PostgREST.
- **À concevoir :** rôle SQL runtime minimal, séparé du propriétaire/migrateur.
- **Non démontré :** configuration du futur projet Supabase hébergé, privilèges SQL réels, secrets et rôles de déploiement.
- **Non conclu :** conformité globale, sécurité de production ou suffisance des contrôles backend.

Ne pas activer un projet hébergé ni créer de secret réel pour réaliser cette étude.
