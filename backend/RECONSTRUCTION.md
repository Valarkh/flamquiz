# M159 — reprise autonome et traçabilité

Date de reprise : 2026-12-28.

## Origine et périmètre

Cette branche est une reprise indépendante de M159, autorisée par le propriétaire après indisponibilité persistante de l'environnement Mistral Vibe.

- Branche : `recovery/m159-independent-20261228`.
- Base immuable de travail : M157 `35056b6e5a705c2c123970f2cee309776c57377c`.
- Parent historique M153 : `80f2ca744c4239aa9dabd8185555ff74ac42b09d`.
- Cette branche ne remplace ni `main`, ni les branches M153/M157/M149/M151, ni les archives et prototypes historiques.
- Aucun merge, aucune PR, aucun déploiement, aucune migration de données réelles et aucune dépense ne sont autorisés par cette reprise.

Si Vibe redevient accessible, ses fichiers et rapports pourront être comparés à cette branche. Aucun fichier reconstruit ici ne devra être présenté comme un original M159 retrouvé.

## Provenance des éléments

Trois catégories doivent rester distinctes :

1. **Original récupéré** : contenu complet transmis dans la conversation ou retrouvé sur un commit GitHub, avec référence/hash.
2. **Modification ultérieure rapportée** : changement décrit séparément, sans prétendre posséder le fichier complet avant/après.
3. **Reconstruction autonome** : nouveau contenu écrit à partir des contrats et décisions validés. Il porte une provenance et une date propres.

Les 11 fichiers M159 ont été transmis dans les échanges précédents, mais la compaction ne conserve pas le texte intégral de chacun. Les contenus intégralement présents dans le contexte exploitable seront préservés comme références. Les autres ne seront pas recréés sous l'étiquette « original ».

### Modifications ultérieures rapportées

- `backend/src/auth.js` : ajout de l'option `familyRequired` à `authorize`, assertion conditionnelle et `familyId` nullable.
- `backend/src/app.js` : valeur initiale de métrique HTTP changée de `INTERNAL_ERROR` à `OK`.
- `backend/supabase/config.jsonc` : `project_id` changé de `backend` à `flamquiz-m159`; exposition automatique de nouvelles tables désactivée; realtime, studio, local SMTP, storage, edge runtime et analytics désactivés. `enable_manual_linking=false` et `enable_confirmations=false` étaient déjà présentes dans le fichier généré.
- `backend/package.json` : ajout de `node --check scripts/run-l3.mjs` au script `check`; script `test:l3` remplacé par `node scripts/run-l3.mjs`.
- `tests/l3/m159.test.js` : ajout rapporté de lectures de snapshots familiaux A/B et d'assertions de révision familiale à 1.

Ces notes ne constituent pas les fichiers originaux ni des patchs complets.

### Éléments non récupérés

- Le contenu intégral des deux lectures originales de `backend/supabase/config.jsonc`.
- Les contenus intégraux originaux de `backend/package.json` et `tests/l3/m159.test.js`.
- Le patch exact des modifications ci-dessus.
- Le `backend/package-lock.json` **original M159** reste introuvable. Un nouveau `backend/package-lock.json` a depuis été généré par CI à partir du `package.json` reconstruit et commité séparément comme artefact de cette reprise ; il ne prétend pas restaurer l'original.

## Contrats de reconstruction obligatoires

- Supabase Auth e-mail/mot de passe pour ce premier vertical; Google OAuth reste désactivé.
- Authentification serveur à chaque requête sensible; le compte, la famille et le profil autorisés sont dérivés/vérifiés côté serveur.
- Registre de sessions/appareils vérifié pour chaque mutation sensible; révocation locale, par appareil et globale explicite.
- Schéma métier PostgreSQL privé; RLS activée et contrôles d'autorisation explicites dans l'API même si une clé privilégiée est utilisée côté serveur.
- Aucune clé service, clé secrète ou donnée d'identification dans le client, les réponses ou les journaux.
- Calcul du score et des récompenses exclusivement côté serveur à partir d'une version de quiz immuable autorisée.
- Transaction atomique pour opération, tentative, événement de récompense, projection, révision et reçu.
- Idempotence par `operationId`; dédoublonnage par `attemptId`; collisions conservées/rejetées explicitement.
- DEC-035 : révision JSON de type number, entier sûr non négatif, initialisée à 0, attribuée exclusivement par le serveur et strictement monotone par agrégat famille et profil. CAS, unicité et reçu dans une transaction atomique.
- Snapshots avec portée explicite, révision, données canoniques et `payloadHash`. Aucun cast silencieux string/number.
- Formats historiques M153 et cible DEC-035 explicitement séparés; aucun changement rétroactif des prototypes M153/M157.
- Récompenses de test provisoires uniquement; aucun seuil produit n'est arbitré par cette reprise.

## État final de la reprise autonome — 28/12/2026

- Branche : `recovery/m159-independent-20261228`.
- HEAD vérifié après livraison : `c110b7c90cdd6b46a76fa79b0c21ec01e94d7b62`.
- Base exacte : M157 `35056b6e5a705c2c123970f2cee309776c57377c`.
- Diff par rapport à M157 : 31 chemins ajoutés, 0 modifié, 0 supprimé. Les prototypes M153/M157 restent intacts.
- `main` reste sur `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Aucun PR, merge ou déploiement.

### Preuves obtenues

- L0 : inspection statique et revue de la provenance.
- L1 : M153, 53/53 tests réussis dans le runner GitHub Actions.
- L2 : stabilisation réalisée sur une branche dédiée, sans modifier la branche historique M157. Le test 06 est maintenant séquentiel : le test 05 conserve la concurrence réelle entre deux onglets et le test 06 vérifie séparément les collisions d'identifiants. Sur GitHub Actions `52281714230`, commit testé `3d94f9d9fcf89bd2f7456832c80a34ae8dec98ab`, les 15 contrôles Chromium ont réussi deux fois consécutivement (30 exécutions de contrôles), Playwright 1.66.1, Chromium 161.0.8219.4.
- L3 : réussi sur le même run GitHub Actions `52281714230`, avec Supabase CLI 3.8.0, Auth local réel et PostgreSQL local réel, Node.js 22.24.0 et npm 10.9.9. Configuration, migration, syntaxe, tests unitaires, L1 et L3 : succès. La suite L3 rapporte 2 tests TAP réussis, 0 échec et 0 ignoré.
- Rapport détaillé actualisé : `reports/M159-L2-L3-VALIDATION-20261228.md`.
- Le nouveau lock généré est `backend/package-lock.json`, lockfileVersion 3, avec `@supabase/supabase-js 2.121.0`, `postgres 4.4.0` et `supabase 3.8.0`. Son SHA-256 est `b041a6c6119c8f9c368c4546f1c4f46196bdc52ec87319f677a4342f9b33019b`.

### Contrat M153 conservé par l'adaptateur HTTP

- `operationFingerprint = hashCanonical({ operationId, business })` ; `baseRevision` n'entre pas dans l'empreinte, afin de permettre le rebase du même `operationId`.
- Un conflit de révision est renvoyé comme `REVISION_CONFLICT`, avec `retryable=true`, `conflictId` et snapshot historique M153.
- Le rebase réutilise le même `operationId` ; l'opération passe de conflit de révision à appliquée dans une transition SQL contrôlée. Les événements de conflit restent conservés.
- Les réponses de complétion exposent le champ historique `snapshot` M153, ainsi que les deux formats explicites dans `snapshots` (M153 et DEC-035).
- Le JWT réel est vérifié par Supabase Auth et comparé au bearer s'il est aussi fourni dans le corps ; le validateur M153 reçoit uniquement un marqueur interne borné. Aucun JWT n'est persisté.

### Limites

L3 prouve uniquement le backend local de test exécuté dans GitHub Actions. Il ne valide ni production, ni OAuth Google, ni PIN, ni intégration HTML M136/M138, ni migration de données réelles, ni appareils réels, ni déploiement. Aucun compte familial réel n'a été utilisé.

## Ordre de travail

1. Reprendre les contrats et préserver les prototypes M157.
2. Écrire une implémentation backend autonome, minimaliste et testable.
3. Ajouter une configuration Supabase locale neuve et une migration SQL clairement marquées comme reconstruites.
4. Écrire des tests ciblés de sécurité, isolation, CAS, idempotence, concurrence et rollback.
5. Rejouer les régressions L1/L2 pertinentes sans modifier les sources historiques.
6. N'annoncer L3 réussi qu'après exécution réelle sur PostgreSQL/Auth, sans doublures.
7. Relire le diff, les secrets, les preuves et les références distantes avant toute livraison.

Aucune modification de `main`, aucun merge, aucune PR et aucun déploiement ne sont inclus dans cette mission.
