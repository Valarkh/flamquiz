# M184 — Suppression effective d’un profil enfant par le parent

## 1. Identité et décision

- Date des preuves locales : 2027-01-01.
- Base : `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- Branche : `vibe/m184-suppression-profil-c4823e`.
- Cible prévue : `integration/progression-hardening-m171-20261229`.
- **Statut à la rédaction : PARTIEL.** L’implémentation et les preuves locales sont disponibles ; la CI du SHA final n’a pas encore été exécutée et les limites de conservation/sauvegarde restent ouvertes.
- Aucun merge, déploiement, appel IA réel, achat, service externe nouveau ou exposition publique.
- `main`, `preserved/`, le corpus pédagogique, la roadmap centrale et la PR #69/M183 n’ont pas été modifiés.

## 2. Livrables

- Audit : `reports/m184/AUDIT-INITIAL.md`.
- Architecture et contrat : `reports/m184/ARCHITECTURE.md`.
- Migration : `backend/supabase/migrations/20270101000000_m184_profile_deletion.sql`.
- Service transactionnel : `backend/src/profile-deletion.js`.
- Réconciliation locale : `runtime/src/profile-deletion.js`.
- Interface parent : `runtime-app/src/main.js`.
- Tests backend, runtime, L3 et Chromium intégrés.
- Quatre captures mobiles synthétiques dans `reports/m184/captures/`.

### Fichiers modifiés

- `.github/workflows/home-native-v1.yml`
- `.github/workflows/progression-hardening-m171.yml`
- `backend/package.json`
- `backend/src/app.js`
- `backend/src/auth.js`
- `runtime/package.json`
- `runtime/src/claude-compat.js`
- `runtime/src/index.js`
- `runtime/src/runtime.js`
- `runtime-app/src/main.js`

### Fichiers ajoutés

- `backend/src/profile-deletion.js`
- `backend/supabase/migrations/20270101000000_m184_profile_deletion.sql`
- `backend/test/profile-deletion.test.js`
- `runtime/src/profile-deletion.js`
- `runtime/test/profile-deletion.test.js`
- `runtime-app/test/integrated/m184.e2e.test.js`
- `tests/l3/m184.test.js`
- `reports/m184/AUDIT-INITIAL.md`
- `reports/m184/ARCHITECTURE.md`
- `reports/m184/RAPPORT-FINAL.md`
- `reports/m184/captures/*.png`

## 3. Critères d’acceptation

Les statuts ci-dessous qualifient les preuves locales à la date du rapport, pas la future CI.

| Critère | Statut local | Preuve |
|---|---|---|
| Le parent supprime un profil de sa famille | VALIDÉ | L3 autorisé + parcours Chromium parent |
| Un enfant/compte invité ne peut pas supprimer | VALIDÉ | `403 ADULT_REQUIRED` ; mauvaise réauthentification parentale : `403 REAUTH_FAILED` |
| Un parent d’une autre famille est refusé | VALIDÉ | `403 PROFILE_FORBIDDEN`, aucune pierre tombale créée |
| Un identifiant inexistant est refusé | VALIDÉ | `404 PROFILE_NOT_FOUND` |
| Le nom de confirmation est vérifié | VALIDÉ | `409 PROFILE_CONFIRMATION_MISMATCH` |
| Les données du profil sont supprimées en base réelle | VALIDÉ | Comptages SQL avant/après sur Auth + PostgreSQL |
| Les autres profils sont conservés | VALIDÉ | Comptages du profil frère identiques et présence dans les deux UI |
| Double demande et double clic réseau | VALIDÉ | Même `deletionId` : doublon `200` ; autre ID : `409` |
| Erreur serveur sans suppression partielle | VALIDÉ | Injection avant commit : rollback complet puis nouvelle tentative réussie |
| Opération IA active | VALIDÉ | Suppression refusée tant que la génération est `running`, puis succès après résolution |
| Ancienne écriture/outbox ne ressuscite pas le profil | VALIDÉ | `410 PROFILE_DELETED` et E2E hors ligne sur second contexte |
| Réconciliation d’un second appareil | VALIDÉ | Clés et bases cible retirées ; appareil, authentification et profil frère préservés |
| Tests unitaires, L3 et E2E | VALIDÉ | Résultats détaillés ci-dessous |
| CI GitHub du SHA final | NON TESTÉ | Branche pas encore poussée à la rédaction de ce rapport |
| Appareils physiques | NON TESTÉ | Deux contextes Chromium mobile uniquement |
| Sauvegardes externes et durées de rétention | BLOQUÉ | Aucune sauvegarde externe de test ; durées exactes encore à arbitrer dans les décisions |
| Profil lié à un contenu éditorial partagé | PARTIEL | Refus explicite `PROFILE_SHARED_CONTENT_PRESENT`, revue distincte requise |

## 4. Preuves de suppression réelle

### Auth et PostgreSQL — `tests/l3/m184.test.js`

Le test ne simule ni Auth ni PostgreSQL. Il crée de vraies identités et familles, inscrit de vrais appareils, peuple les données par les routes puis supprime par la nouvelle route HTTP.

- Quatorze tables sont explicitement peuplées avant la suppression ; les seize tables de l’inventaire profil sont à zéro après.
- Les comptages du profil frère sont profondément identiques avant/après.
- Une seule pierre tombale existe après la suppression.
- La même requête avec le même `deletionId` retourne `duplicate: true` sans nouvelle suppression.
- Un autre `deletionId` pour le même profil retourne `409 PROFILE_ALREADY_DELETED`.
- Les écritures tardives de snapshot, completion et document retournent `410 PROFILE_DELETED` et ne recréent aucune ligne.
- L’injection d’une erreur à `before_commit` laisse toutes les données, la révision famille et l’absence de pierre tombale inchangés ; la même requête réussit ensuite.
- Une génération `running` bloque la suppression ; après passage à `failed_final`, la suppression aboutit.

### Chromium intégré — `runtime-app/test/integrated/m184.e2e.test.js`

Le parcours utilise deux vrais contextes Chromium mobile à 360 × 640, le backend HTTP réel, Supabase Auth et PostgreSQL :

1. création UI de deux profils synthétiques ;
2. ouverture du profil Alice sur le second appareil ;
3. passage hors ligne et completion réelle de l'outbox IndexedDB, sans tentative serveur ;
4. refus du mauvais mot de passe parent sans suppression ;
5. échec de suppression hors ligne, formulaire conservé et même `deletionId` ;
6. retour en ligne, nouvelle tentative et suppression effective ;
7. disparition d’Alice et conservation de Bob dans la liste parent ;
8. rejeu API idempotent et vérification SQL des documents/profils ;
9. retour en ligne du second appareil, purge des clés et bases d’Alice, conservation de ceux de Bob et de `flamquiz.device-id.v1` ;
10. absence de recréation des bases après attente, absence de tentative resuscitée et absence de requête externe ou d’erreur de page.

Les noms contiennent un horodatage jetable ; ce ne sont pas des numéros de téléphone ni des données réelles d’enfants.

## 5. Captures mobiles

- [Confirmation parent](captures/m184-parent-confirmation-mobile.png)
- [Erreur hors ligne et possibilité de réessayer](captures/m184-parent-offline-error-mobile.png)
- [Liste parent après suppression](captures/m184-parent-after-deletion-mobile.png)
- [Réconciliation du second appareil](captures/m184-device-reconciliation-mobile.png)

Les captures ont été inspectées : texte lisible, pas de chevauchement, profil cible explicite et profil frère visible lorsqu’il doit être conservé.

## 6. Tests exécutés localement

| Suite | Résultat |
|---|---:|
| Tests unitaires backend M184 ciblés | 6/6 |
| Tests unitaires runtime M184 ciblés | 5/5 |
| L3 M184 ciblé, Auth + PostgreSQL réels | 6/6 |
| E2E M184 ciblé | 1/1 |
| Backend L1 complet + `npm run check` | 218/218 |
| Runtime L1 HOME complet + `npm run check` | 192/192 |
| Application L1 | 64/64 |
| Frontières progression/récompenses/catalogue | 55/55 |
| Build Vite | 85 modules, succès |
| Chromium L2 applicable | 88/88 |
| L3 complète après reset, M184 incluse | 142 réussites, 0 échec, 1 skip |
| Intégrations M166/M169/M174/M175/M177/Child Path/M178/M180/M184 | 57/57 |
| Canari de clé privée dans configuration et bundle | absent |

Le skip L3 est le test préexistant M170-B1 `autoconfirmation never grants adult rights without OTP proof`, conditionné à `AUTOCONFIRM` absent. Il n’est pas lié à M184.

Commandes ciblées :

```bash
cd backend && node --test --test-concurrency=1 test/profile-deletion.test.js
node --test --test-concurrency=1 runtime/test/profile-deletion.test.js
node --test --test-concurrency=1 tests/l3/m184.test.js
cd runtime-app && node --test --test-concurrency=1 test/integrated/m184.e2e.test.js
```

Les commandes complètes sont celles des workflows `.github/workflows/home-native-v1.yml` et `.github/workflows/progression-hardening-m171.yml`.

### Incidents d’environnement rencontrés pendant la mise au point

- Le fichier d’environnement Supabase portait `PORT=3030`, déjà occupé ; le backend a été relancé explicitement sur `127.0.0.1:43229`.
- Chromium ne trouvait pas les bibliothèques Debian et Fontconfig ne trouvait aucune police. Les dépendances ont été téléchargées puis extraites sans installation système dans `/tmp/m184-chromium-deps`, avec configuration Fontconfig jetable.
- Ces incidents ont empêché des exécutions initiales ; ils ne sont pas comptés comme des régressions applicatives. Les résultats finaux ci-dessus proviennent des exécutions après correction de l’environnement.

## 7. CI

La CI GitHub du SHA final n’est pas encore disponible à la rédaction. Les workflows ont été préparés pour :

- exécuter `tests/l3/m184.test.js` dans HOME-NATIVE-V1 ;
- exécuter `test/integrated/m184.e2e.test.js` dans le job intégré ;
- publier les captures dans l’artifact `home-native-v1-proof` ;
- déclencher HOME-NATIVE-V1 et Progression/runtime sur les PR ciblant la branche d’intégration.

Aucun numéro de run ou résultat GitHub n’est inventé dans ce rapport.

## 8. Limites restantes et suite proposée

1. **CI finale** : exécuter et inspecter chaque job sur le SHA poussé ; conserver `PARTIEL` en cas d’échec ou de check externe non résolu.
2. **Conservation** : arbitrer la durée et l’anonymisation des pierres tombales (`profile_id`, `deleted_by`, hash de demande), puis documenter et tester la purge des sauvegardes selon le calendrier produit.
3. **Contenus partagés** : définir une revue qui préserve l’historique éditorial append-only tout en traitant le profil source.
4. **Nettoyage local dégradé** : tester sur navigateurs/appareils physiques le cas IndexedDB bloqué ; l’interface signale déjà `local_incomplete` et réessaie.
5. **IA réelle** : seule une génération active synthétique est utilisée pour le verrou M184. Aucun véritable fournisseur IA n’a été appelé ; ce blocage M183 reste distinct.
6. **Hors ligne complet** : M184 prouve l'outbox et la réconciliation de suppression, pas le rechargement complet du shell hors ligne qui reste un blocage M183 séparé.
7. **Compte et export** : la suppression du compte adulte, l’export préalable et la suppression de famille ne sont pas ajoutés par M184.

## 9. Décision

**ENCORE PARTIEL.** La suppression parentale est réelle et démontrée localement, y compris les refus d’autorisation, la purge SQL, le rollback, l’idempotence et la non-resurrection sur deux contextes Chromium. La mission ne sera pas déclarée terminée sur la seule base de ces tests : il manque la CI du SHA final et les preuves de cycle de vie/conservation listées ci-dessus.
