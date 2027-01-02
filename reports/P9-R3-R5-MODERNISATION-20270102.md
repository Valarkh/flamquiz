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

## Validation

- Les fichiers ont été modifiés sur une branche dédiée à partir de la sauvegarde M198.
- Les tests Supabase/PostgreSQL et Chromium n'ont pas été exécutés dans cet environnement de travail.
- **Statut : implémentation candidate, validation CI requise.**
- Aucun résultat PASS n'est revendiqué avant exécution sur le SHA final de cette branche.
