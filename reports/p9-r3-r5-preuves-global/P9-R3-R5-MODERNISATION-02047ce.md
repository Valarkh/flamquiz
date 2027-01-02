# Modernisation des preuves P9-R3 / P9-R5 — 2027-01-02

## Base et périmètre

- Dépôt : `Valarkh/flamquiz`
- Branche de travail : `fix/p9-r3-r5-schema-modernization-20270102`
- Base : `9357f47fa71c713fc98b9ed773be451c8826af30` (archive des preuves finales M198)
- Périmètre : inventaire du schéma, scopes d'effacement, fixture badge déterministe.
- Aucun changement de `main`, `preserved/`, migration SQL, route applicative, primitive de purge ou PR existante.

## Causes historiques confirmées

Les preuves M198 archivées indiquent :
- P9-R3 L1/L3 : le manifeste historique ne listait que 23 tables `flamquiz`, alors que les migrations M172/M173/M174/M184 en créent neuf supplémentaires, soit 32.
- P9-R3 : le parcours synthétique de complétion ne créait pas le badge `q1` attendu par le test ; les assertions suivantes échouaient ensuite faute de structure d'évidence initialisée.
- P9-R5 : l'inventaire global attendait exactement 54 tables alors que la stack testée en exposait 63.

## Modifications proposées dans cette branche

1. `tests/p9-r3/schema.mjs`
   - Sépare la liste exhaustive des tables `flamquiz` créées par les migrations de la liste des tables réellement scopées par identité.
   - Répertorie les 32 tables.
   - Ajoute au scope invité les quatre tables portant directement une référence de compte dans le catalogue éditorial immuable : registrars, contributions, audit events et submissions.
   - Ajoute `profile_deletions` au scope profil ; sa suppression suit la cascade de la famille.
   - Les autres tables du catalogue partagé restent inventoriées mais ne sont pas déclarées comme données privées d'un invité.

2. `tests/l3/p9_r3.test.js`
   - Ajoute le nom synthétique au scan des résidus.
   - Crée explicitement un badge `q1` dans la base locale jetable après la complétion, uniquement comme fixture de données à effacer. Cela ne prétend pas tester l'attribution automatique des badges.
   - Vérifie que les tables de catalogue liées directement à un compte et les tombstones de profil sont vides pour les invités synthétiques.

3. `tests/l3/p9_r5.test.js`
   - Remplace les compteurs globaux figés (54 tables, 52 FK, 14 triggers) par une vérification exhaustive des tables Flam'Quiz issues des migrations et par des contrôles ciblés des FK, triggers et fonctions d'intégrité essentiels.
   - Continue d'enregistrer les nombres réellement observés dans les preuves.
   - Vérifie qu'un invité synthétique n'est pas propriétaire d'un historique éditorial immuable.
   - Le scan de résidus conserve l'examen de toutes les tables et colonnes, y compris JSON/JSONB.

## Protection du catalogue partagé

Les tables globales du catalogue (autorisations, validations, permissions et revues) ne sont pas traitées comme des données privées d'un invité. Les références directes de compte qui pourraient empêcher une suppression Auth sont observées dans les snapshots. Aucune ligne éditoriale immuable n'est supprimée ou modifiée par ces tests.

## Validation exécutée

- SHA candidat initial : `608f7b0b529e3a28b0953dae15ad748ff609fc86`.
- SHA de correction effectivement testé : `02047cecca0763b89f243d828576890b1534cd36`.
- Commits de correction : `d4b12ae` pour le nettoyage du cache famille, puis `02047ce` pour la navigation native P9-R3.
- Stack Supabase native jetable sur `127.0.0.1`, reset PostgreSQL `--no-seed`, Auth et Mailpit locaux, Chromium 161.0.8219.4 via Playwright 1.66.1.
- Le worktree était propre au SHA testé avant le démarrage de la stack. Les fichiers techniques générés pendant les tests ont été retirés ensuite.
- Le commit documentaire contenant ce rapport est distinct du SHA de code testé et ne modifie ni code applicatif ni test.

### Résultats sur `02047cecca0763b89f243d828576890b1534cd36`

| Suite | Tests | Réussites | Échecs | Skips |
|---|---:|---:|---:|---:|
| L1 `tests/l1/p9_r3_inventory.test.js` | 2 | 2 | 0 | 0 |
| L3 `tests/l3/p9_r3.test.js` | 5 | 5 | 0 | 0 |
| L3 `tests/l3/p9_r5.test.js` | 7 | 7 | 0 | 0 |
| L3 M171 intégrée complète | 73 | 72 | 0 | 1 |
| E2E Chromium `p9-r3.e2e.test.js` | 1 | 1 | 0 | 0 |
| E2E Chromium `p9-r5.e2e.test.js` | 2 | 2 | 0 | 0 |
| Suite runtime complète, en non-régression | 201 | 201 | 0 | 0 |

Le skip M171 est le test conditionnel historique M170-B1 `autoconfirmation never grants adult rights without OTP proof` (`# SKIP`, configuration `AUTOCONFIRM`). Aucun test P9-R3/P9-R5 n'est skippé.

### Inventaire réellement observé

- Manifeste : **32 tables FlamQuiz**, sans doublon, toutes créées par les migrations versionnées.
- Inventaire P9-R3 : **59 tables** — 27 `auth` et 32 `flamquiz` — avec **68 FK, 33 triggers et 8 fonctions**.
- Inventaire global P9-R5 : **63 tables** — les 59 précédentes plus deux `supabase_functions`, une `supabase_migrations` et une `vault` — avec les mêmes 68 FK, 33 triggers et 8 fonctions ; objets Storage : 0.
- Catalogue partagé inventorié mais non assimilé aux données privées invité : `catalogue_question_validations`, `catalogue_quiz_authorizations`, `catalogue_registrar_permissions`, `catalogue_submission_reviews`.
- Références directes de compte contrôlées : `catalogue_registrars`, `catalogue_contributions`, `catalogue_audit_events`, `catalogue_submissions`. Leur nombre de lignes pour les invités synthétiques est resté à zéro.
- `profile_deletions` est en scope profil et termine à zéro ligne pour la cible.
- Le fixture synthétique `q1` passe de **1 ligne avant purge à 0 après purge**. Ce contrôle vérifie l'effacement d'une fixture, pas l'attribution automatique du badge.
- Scan P9-R5 : **63 tables et 29 colonnes JSON/JSONB examinées, 0 résidu**, 0 orphelin FK. P9-R3 : ancien jeton 401, rejeu identique, 0 identifiant résiduel et 0 ligne scopée restante.

### Isolation témoin et protections

- Égalité exacte des snapshots avant/après du témoin : P9-R3 L3, P9-R5 L3, stockage et serveur du navigateur P9-R3 ; indicateur `controlUnchanged: true` pour P9-R5 navigateur.
- P9-R3 navigateur : suppression Auth effective, ancien jeton 401, outbox pending avant suppression, aucun résidu après suppression, reconnexion ou rechargement ; témoin strictement inchangé.
- P9-R5 navigateur : `server_not_confirmed` hors ligne sans suppression locale, puis `cleaned`, résidus 14 → 0, rejeu ancien 401, aucune collision avec un nouvel invité.
- **26 étapes de rollback vérifiées**. Les scénarios de refus adulte, converti, pending, ambigu et profil réservé passent, ainsi que le fournisseur actif et la concurrence sans collision.
- Les routes client/admin d'effacement restent absentes (404), sans import applicatif ni fonction SQL ajoutée.

### Corrections supplémentaires démontrées

1. **Cache famille P9-R5** : le nettoyage retournait `local_incomplete / unrecognized_scoped_key` pour `flamquiz.family-snapshot.v1.<accountId>`. Le test ciblé passait de 6/9 à 9/9 après autorisation de cette clé exacte pour le compte cible ; le témoin et le refus des clés inconnues sont préservés. Résultats finaux : runtime 201/201 et E2E P9-R5 2/2.
2. **Navigation P9-R3** : le helper attendait l'ancienne iframe `Mes révisions`, alors que l'application ouvre l'accueil natif (`iframeCount: 0`). Les helpers utilisent désormais `.native-hero` et les sélecteurs `[data-photo-*]`, puis lancent le lecteur avec `[data-photo-start]`. Résultat final : E2E P9-R3 1/1. Les assertions de purge, de résidus et d'isolation sont inchangées.
3. **Environnement Chromium** : la première tentative était bloquée par `libglib-2.0.so.0` absent. Les dépendances système Playwright ont été installées ; aucun test n'a été modifié pour contourner cette erreur environnementale.

Aucune assertion de sécurité n'a été supprimée ou affaiblie.

### Preuves et verdict

- Preuves : `reports/p9-r3-r5-preuves-02047ce/`.
- Compteurs : `test-counts.json` ; synthèse calculée depuis les JSON : `observed-summary.json`.
- Causes et corrections : `correction-diagnostics.json` et `diagnostics/`.
- Empreintes : `SHA256SUMS` ; scan de secrets : `verification-securite.txt`.

**Verdict sur le SHA de code `02047cecca0763b89f243d828576890b1534cd36` : P9-R3/P9-R5 VALIDÉES pour le périmètre demandé.**

Limites : données et fournisseur IA exclusivement synthétiques en stack locale jetable ; aucune validation d'un fournisseur externe réel, d'un appareil physique ou de la production. Le skip conditionnel M170-B1 demeure documenté et n'est pas converti en PASS.
