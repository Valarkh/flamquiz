# P9 — Revue ciblée du schéma M168 / M170 : champs et rétention

**Statut :** constat technique préparatoire sur migrations et code source ; ne vaut ni audit exhaustif du schéma final, ni validation juridique.
**Références examinées :**
- M168 `20261228070000_m168_ai_generations.sql` et `backend/src/ai-generations.js`
- M170-B1 `20261229000000_m170b1_guest_identity.sql`
- M170-B2 `20261229010000_m170b2_guest_quota.sql`
- branche de référence : `vibe/m170b2-guest-quota-634a74` @ `2666946c542a81276b6096ad18841b6eaf27705e`

Aucun code, migration, collecte réelle, suppression ou changement de production n'est autorisé par cette revue.

## 1. Résumé des constats vérifiés

| Élément | Champs observés | Données / risque | Conclusion P9 |
|---|---|---|---|
| `ai_generations` | family_id, profile_id, generation_id, request_hash, hash_version, status, quiz_id/version, document_id/revision, provider_code, retryable, quota_debited, input_tokens, output_tokens, image_count, timestamps | Identifiants pseudonymes, empreinte de requête, état et métadonnées d'usage | Pas de prompt/image/réponse brute dans cette table ; l'empreinte reste une donnée liée à un profil et ne doit pas être considérée anonyme |
| `profile_ai_usage` | family_id, profile_id, period_key, debited_units, reserved_units, updated_at | Historique d'usage IA lié au profil | Définir durée et nécessité de l'historique après clôture de période / suppression profil |
| `account_identities` | account_id, kind, state, created_at, updated_at, finalized_at | Identité et cycle de vie invité/adulte | Pas de champ d'expiration courte ; durée de vie et suppression liées au compte à documenter |
| `guest_profiles` | account_id, family_id, profile_id, created_at | Lien entre identité invitée, famille et profil | Table de liaison très sensible pour le périmètre d'effacement |
| `conversion_intents` | intent_id, account_id, email, original_session_id, redirect_to, state, proof_session_id, created_at, updated_at, confirmed_at, finalized_at | Adresse e-mail, identifiants de session et URL de redirection stockés | Définir durée courte des intentions terminées/abandonnées ; examiner le contenu de redirect_to et l'accès |
| `devices.guest_account_id` | lien appareil ↔ identité invitée | Relation pseudonyme d'appareil | Effacement et révocation doivent être coordonnés |
| `guest_ai_allocations` | account_id, family_id, profile_id, granted/debited/reserved_units, state, transfer intent/timestamps/snapshot | Quota et rattachement au profil invité | Pas de date d'expiration ; conserver uniquement aussi longtemps que finalité quota / preuve transfert le justifie |

## 2. Minimisation favorable déjà présente

La migration M168 documente explicitement que le registre de génération ne stocke pas :
- prompt ;
- image ou data URL ;
- réponse brute du fournisseur.

Le code calcule une empreinte SHA-256 versionnée de la requête comprenant prompt, niveau et empreintes des octets image, mais ne persiste que l'empreinte finale dans `request_hash`. Le code précise également que cette empreinte n'est pas exposée dans les réponses API ni dans les logs de ce module.

C'est une minimisation utile, mais pas une anonymisation : l'enregistrement reste rattaché à `family_id` et `profile_id`, et peut être corrélé à un quiz ou à une génération. Il doit donc rester dans l'inventaire des données personnelles/pseudonymisées.

## 3. Points à traiter explicitement

### 3.1 Intentions de conversion

La table `conversion_intents` stocke une adresse e-mail et des identifiants de session, ainsi que `redirect_to`. Ce contenu mérite une revue dédiée :
- confirmer que l'adresse e-mail n'est pas recopiée dans d'autres tables ou logs inutilement ;
- valider la liste blanche des URL de redirection et éviter d'y placer des paramètres ou secrets ;
- fixer une durée de vie pour les intentions non terminées et terminées ;
- purger les intentions abandonnées après une période opérationnelle courte, à définir et valider ;
- conserver une preuve minimale d'une conversion achevée uniquement si nécessaire, sans garder toute l'intention et ses champs par défaut.

Aucune durée chiffrée n'est proposée ici sans analyse du parcours, des obligations et des besoins de preuve.

### 3.2 Empreintes et compteurs IA

- `request_hash` : donnée pseudonymisée liée au profil ; durée à aligner sur idempotence, contestation et suppression.
- `input_tokens`, `output_tokens`, `image_count` : compteurs techniques ; vérifier s'ils sont réellement nécessaires après facturation/diagnostic.
- `provider_code` : vérifier la liste de valeurs et s'assurer qu'elle ne contient jamais de texte libre ou de message fournisseur incluant des données.
- `generation_id` et références quiz/document : conserver uniquement le temps nécessaire au cycle de vie du quiz et à l'idempotence.

### 3.3 Quotas et allocations invitées

Les tables `profile_ai_usage` et `guest_ai_allocations` conservent des compteurs et dates, mais ne comportent pas de mécanisme de purge temporelle dans ces migrations. Cela ne signifie pas qu'une expiration existe ailleurs. Il faut définir :
- ce qui doit rester après rattachement ;
- ce qui doit rester après suppression du profil/espace ;
- si une preuve minimale anti-fraude est nécessaire et sur quelle base ;
- si cette preuve doit être séparée des données pédagogiques ;
- quelle durée et quel accès sont justifiés.

Les traces anti-abus persistantes évoquées dans P1 ne doivent pas être ajoutées implicitement à ces tables : elles nécessitent une finalité, une base, une proportionnalité, des seuils, des accès et une durée validés séparément.

## 4. Suppression : ce que les migrations suggèrent et ne prouvent pas

Les clés étrangères M170 montrent plusieurs cascades :
- `account_identities.account_id` référence `auth.users(id)` avec `ON DELETE CASCADE` ;
- `guest_profiles` est liée à l'identité, à la famille et au profil avec cascades ;
- `conversion_intents` est liée à l'identité avec cascade ;
- `devices.guest_account_id` est lié à l'identité avec cascade ;
- `guest_ai_allocations.account_id` est lié à l'identité avec cascade ;
- `ai_generations` et `profile_ai_usage` sont liés au couple famille/profil avec cascade.

Ces relations sont encourageantes mais ne prouvent pas à elles seules l'effacement complet. Il faut examiner toutes les migrations antérieures, les relations indirectes, les documents JSON, les outbox locales, les sauvegardes, les journaux et les systèmes prestataires. Une suppression Auth ne doit pas être utilisée comme raccourci avant un test complet sur Supabase local jetable.

## 5. Vérifications techniques à ajouter au futur plan Vibe

1. Générer l'inventaire exhaustif des tables, colonnes, index, FK, triggers, fonctions et politiques RLS du schéma M170-B2.
2. Pour chaque colonne, classer : donnée personnelle directe, pseudonyme, donnée pédagogique, donnée technique, secret, ou donnée non personnelle justifiée.
3. Rechercher les écritures de logs et erreurs pour vérifier qu'aucun e-mail, prompt, contenu image, jeton ou nom d'enfant n'est journalisé.
4. Rechercher les stockages locaux et vérifier l'effacement : session Auth, device ID, IndexedDB, localStorage, cache, outbox, sessions quiz et fichiers temporaires.
5. Tester sur base locale jetable les cascades et les orphelins après suppression profil, invité et compte adulte.
6. Vérifier la purge des intentions de conversion abandonnées selon une durée qui sera décidée.
7. Vérifier que les compteurs d'usage ne permettent pas de reconstituer des données pédagogiques non nécessaires.
8. Documenter les sauvegardes et la purge différée, sans promettre une suppression immédiate impossible.

## 6. Décisions non prises

- Durée de conservation des intentions de conversion et preuves de confirmation.
- Durée des empreintes et états de génération après publication du quiz.
- Durée des compteurs de quota après transfert ou suppression.
- Durée des traces de sécurité / anti-abus, si un tel mécanisme est finalement validé.
- Durée des sauvegardes et journaux chez chaque prestataire.
- Catégories de données qui peuvent être conservées après une demande d'effacement, avec fondement précis.

Ces décisions doivent être prises par le responsable de traitement après analyse des finalités, puis contrôlées par les personnes compétentes.

## 7. Conclusion

M168 présente une minimisation utile dans le registre IA. M170 ajoute néanmoins des données de conversion et de quota qui exigent des règles de rétention et de suppression explicites. Le code consulté ne montre pas de date d'expiration courte pour l'espace invité, ce qui est cohérent avec la décision produit de conserver la progression sur le même appareil ; cela ne dispense pas de définir la purge des données devenues inutiles et le droit à l'effacement.

**P9 reste bloquante** avant les tests avec des familles. Cette revue est documentaire et fondée sur les migrations citées ; elle ne remplace pas l'inventaire exhaustif du schéma final ni les tests de suppression.
