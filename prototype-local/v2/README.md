# Flam’Quiz — fiabilisation locale V2

V2 est une couche locale isolée au-dessus de V1. La copie HTML V1 et son interface ne sont pas modifiées. Les tests utilisent uniquement des fixtures fictives, D1 local et Chromium local.

## Intégrité D1

- `quizzes` conserve la clé `(profile_id, id)` pour les documents non-quiz comme `etoiles`.
- L’index unique partiel `quizzes_quiz_id_unique` porte sur `id` lorsque `json_extract(payload, '$.questions')` est présent. D1 impose donc l’unicité globale des quiz, y compris sous concurrence entre profils.
- Les lectures et écritures sont limitées par profil. Une collision ou une modification d’un quiz appartenant à un autre profil est refusée ; les payloads historiques ne sont pas réécrits.
- `document_operations` conserve un accusé de réception idempotent par `(profile_id, operation_key)` avec le hash du payload et la réponse confirmée.

## Machine à états des générations

Les statuts SQL restent `reserved`, `completed` et `failed`. L’étape fine est stockée dans `generation_requests.response` :

```text
reserved → generating → validating → saving → completed
```

- `reserved`, `generating` et `validating` conservent la réservation.
- `saving` contient le draft validé et son identifiant.
- La sauvegarde du quiz, la consommation du quota, la réservation et le passage à `completed` sont exécutés dans un batch D1 conditionnel à l’état et au payload attendu.
- `failed` libère la réservation et ne crée pas de quiz.
- L’annulation est arbitrée par l’état SQL et le payload courant. Un quiz modifié n’est pas supprimé.
- Une réponse perdue après `completed` est rejouée avec le même quiz et sans nouvelle consommation.

### Récupération

`POST /api/recovery/run` est réservé à l’administrateur local et accepte `olderThanMs` pour les tests. La récupération automatique utilise `FLAMQUIZ_RECOVERY_STALE_MS`.

- `reserved`, `generating`, `validating` : opération marquée `interrupted`, réservation libérée, aucun quiz.
- `saving` avec draft : finalisation idempotente du quiz et du quota ; si le draft est invalide, échec et libération.
- `completed` : réponse rejouable sans double consommation.
- Les compteurs sont réconciliés depuis `quota_reservations` après récupération.

Il ne s’agit pas d’une transaction distribuée entre le navigateur et le Worker. Les garanties sont limitées à l’état D1, à l’idempotence des requêtes et à la compensation locale. Les effets d’un futur fournisseur IA externe ne sont pas couverts par ce prototype.

Le hook `x-v2-pause` est actif uniquement avec `FLAMQUIZ_TEST_PAUSE=true` pour les tests de crash ; il n’est pas une fonctionnalité utilisateur.

## Outbox navigateur

L’adaptateur V2 utilise `localStorage` avec une clé par profil serveur :

- chaque écriture reçoit une clé d’opération stable ;
- le payload complet est persisté avant l’appel réseau ;
- la file est rejouée à la session, à la connexion et à l’événement `online` ;
- une opération est retirée localement uniquement après confirmation serveur ;
- une réponse perdue est rejouée avec la même clé ; le serveur renvoie l’accusé de réception existant sans nouvelle écriture ;
- une même clé avec un payload différent produit `idempotency_conflict` et conserve l’opération locale ;
- une outbox corrompue ou inaccessible produit une erreur au lieu d’être silencieusement effacée.

Aucun cookie, PIN ou payload n’est écrit dans les journaux. Le fallback en mémoire ne survit pas à un rechargement ; la durabilité réelle repose sur `localStorage`.

## Sources de vérité

| Catégorie | Source V2 |
|---|---|
| Quiz historiques/générés, best score | table `quizzes`, payload JSON et propriétaire |
| Résultats UI, étoiles, badges, progression | document `etoiles` (`stars.log`, `done`, `seen`, etc.) |
| API normalisée V0 results/progress/rewards | tables V0 correspondantes, non synchronisées automatiquement avec `etoiles` |
| Génération et quota | `generation_requests` et `quota_reservations` |
| Idempotence des sauvegardes | `document_operations`, accusés de réception techniques |

Aucune migration générale et aucune duplication automatique de `etoiles.log` ne sont effectuées en V2. Une future migration normalisée nécessite un arbitrage du propriétaire, une version de données et un retour arrière testé.

## Tests

```bash
npm run test:v2
```

Les suites couvrent les collisions SQL, les écritures concurrentes, l’idempotence, les outbox, les arrêts à chaque étape, la récupération, l’export/restauration et Chromium. Les ressources non-loopback sont bloquées dans Playwright.

## Limites et arbitrages

- La politique actuelle pour les opérations interrompues avant `saving` est `interrupted`, pas une reprise de génération.
- La synchronisation multi-appareils, le versionnement des documents et la résolution de conflits restent à définir.
- Le stockage local est sensible à la capacité du navigateur et à la confidentialité des données ; une solution IndexedDB/chiffrée sera à étudier pour un usage réel.
- La source future des résultats normalisés versus `etoiles` nécessite l’arbitrage du propriétaire.
