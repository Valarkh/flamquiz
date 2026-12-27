# Flam’Quiz — synchronisation multi-appareils V6

V6 est une simulation locale au-dessus de V5. Elle ne modifie ni la copie HTML, ni l’interface générale, ni les animations, la mascotte ou les fonctionnalités pédagogiques. Tous les comptes, appareils, profils et contenus de test sont fictifs. Aucun service distant n’est contacté et ce prototype n’est pas prêt pour de vrais enfants ou de vraies familles.

## Architecture

```text
deux contextes navigateur indépendants (A et B)
  →IndexedDB et outbox locaux propres à chaque appareil
  → v6/browser-adapters.cjs
      → traduction des documents V5 en opérations V6
  → v6/worker.js
      → sessions enfants V4 et familles V5 vérifiées serveur
      → registre d’appareils V6
      → journal d’opérations et états V6
  → D1 local + projection idempotente vers les tables historiques
```

Chaque appareil a ses propres cookies de session, son stockage IndexedDB et ses identifiants d’appareil. Les deux appareils peuvent ouvrir le même profil familial, mais aucun stockage IndexedDB n’est partagé artificiellement. Le HTML existant conserve ses contrats `sample`, `db` et `user`.

## Appareils et sécurité

- L’enrôlement exige une session enfant valide et l’appartenance du profil à une famille V5.
- Le navigateur fournit une `deviceKey`; le serveur crée un identifiant d’appareil et un jeton aléatoire de 256 bits. Seule la variante SHA-256 du jeton est stockée en D1.
- Le réenrôlement du même `deviceKey` avec une session valide rota le jeton du même appareil. Cela permet de reprendre après une réponse d’enrôlement perdue sans créer de doublon.
- Les requêtes de synchronisation exigent la session enfant, l’identifiant d’appareil et son jeton. Le profil et la famille sont toujours déduits côté serveur; ils ne sont jamais acceptés comme une identité fiable depuis le navigateur.
- La session adulte et la session enfant restent séparées. Une session adulte active interdit les routes enfant V6.
- La révocation d’un appareil est immédiate pour les nouvelles requêtes. Les opérations déjà confirmées sont conservées; une opération non confirmée reste dans l'outbox local pour examen et ne doit pas être rejouée avec un appareil révoqué.
- Les sessions expirées ou révoquées sont refusées. Une nouvelle connexion enfant ne rouvre pas un appareil révoqué.

Routes locales :

| Route | Accès |
|---|---|
| `POST /api/v6/devices/register` | session enfant + `deviceKey` |
| `GET /api/v6/devices` | appareils du profil courant, sans jeton ni hash |
| `POST /api/v6/devices/:id/revoke` | propriétaire du profil |
| `GET /api/v6/sync/pull` | session + appareil actif |
| `POST /api/v6/sync/operations` | session + appareil actif |

## Format des opérations

Une opération contient :

```json
{
  "id": "device-id:operation-key",
  "key": "operation-key",
  "kind": "quiz | document | stars | profile",
  "targetId": "identifiant cible",
  "baseRevision": 0,
  "document": {},
  "baseDocument": {},
  "deviceCreatedAt": "date technique facultative"
}
```

Le serveur ajoute le profil, la famille, l’appareil, le hash de la requête, la révision serveur, l’état (`applied`, `conflict`, `rejected`) et les dates techniques. L’unicité `(profile_id, device_id, operation_key)` et le hash de requête rendent les répétitions idempotentes. Une même clé avec un contenu différent produit `idempotency_conflict`.

`deviceCreatedAt` est seulement une donnée de provenance. Il n’est jamais utilisé pour choisir la version gagnante. Les horloges incorrectes ou décalées des appareils ne peuvent donc pas déterminer la fraîcheur d’une donnée.

## Versions et lecture

- `v6_profile_state.revision` est une révision globale monotone attribuée par le serveur.
- Les révisions `profile`, `stars` et `quiz:<id>` / `document:<id>` permettent à chaque appareil de connaître la base de ses prochaines opérations.
- Une revendocation atomique de révision en D1 est suivie d’une nouvelle tentative en cas de course. Le verrou local du Worker sérialise aussi lectures et écritures dans la simulation.
- La lecture retourne l’état complet, les révisions, les résultats, les conflits et la provenance des opérations. Elle n’a pas besoin d’un curseur d’horloge.
- Les quiz legacy absents de l’état V6 sont importés sans écraser la version V6 existante. La projection des étoiles vers les tables V3 est idempotente et peut être rejouée après une interruption.

## Stratégie de conflit

Il n’y a pas de règle globale « dernier appareil gagnant ».

| Données | Règle |
|---|---|
| Quiz et documents | Création ou modification avec révision de base optimistic. Deux identifiants différents sont fusionnés. Deux contenus différents pour le même identifiant produisent un conflit conservé, sans écrasement silencieux. |
| Pseudonyme, avatar, classe | Fusion champ par champ si les changements sont compatibles. Un changement incompatible du même champ produit un conflit. L’unicité du pseudonyme est vérifiée serveur. |
| Résultats | Les événements sont additives. Les suppressions ou modifications d’un résultat existant sont refusées. Les nouvelles entrées sont indexées par opération et insérées une seule fois dans les résultats. |
| Étoiles et progression | Les logs sont fusionnés par événement. Le total repart du total antérieur et ajoute le score des nouvelles entrées uniques. Les champs scalaires incompatibles sont signalés sans supprimer les résultats compatibles. |
| Récompenses | Union des badges par identité. Une récompense déjà présente n’est pas comptée une seconde fois. Les suppressions de récompenses sont refusées. |
| Suppressions | Les suppressions de résultats/récompenses sont refusées. Aucune opération de suppression de quiz n’est exposée en V6. Les charges en conflit restent consultables pour résolution explicite. |

Les conflits incompatibles sont stockés avec les charges de base, d’opération et courantes. Les conflits scalaires non destructifs des étoiles sont renvoyés dans `warnings` et dans la liste des conflits, tandis que les événements compatibles sont conservés.

## Reprise après interruption

- L'outbox V5 et IndexedDB conservent les opérations non confirmées.
- Une nouvelle tentative utilise la même clé d’opération; le serveur renvoie la réponse existante sans réappliquer les effets.
- Une réponse perdue après validation serveur est donc reprise sans doublon.
- Deux appareils hors ligne peuvent créer des opérations indépendantes; leur retour en ligne fusionne les événements compatibles.
- Le redémarrage du Worker ou du navigateur conserve sessions, appareils, outbox et état V6.
- La génération IA `sample.json` elle-même exige encore le backend local. La création hors ligne prend en charge les opérations de documents/quiz via l’outbox, pas une génération IA hors ligne.

## Limites de la simulation

- La garantie de concurrence est démontrée pour un Worker local unique avec D1 local. Elle ne constitue pas une transaction distribuée entre plusieurs processus serveurs, régions ou services.
- Il n’y a ni service de résolution de conflits graphique, ni synchronisation delta, ni file de messages distante, ni chiffrement de bout en bout.
- Les projections historiques sont eventually consistent avec l’état canonique V6; une lecture V6 rejoue la projection si nécessaire.
- Les opérations révoquées ou en conflit doivent être examinées explicitement. Elles ne doivent pas être contournées en changeant leur identité.
- Les données IndexedDB, les exports et les fixtures ne sont pas chiffrés. Les jetons d’appareil ne sont pas stockés en clair côté serveur, mais les sessions et appareils restent des prototypes loopback HTTP.

Pour un futur service distant, il faudra une transaction D1/SQL complète autour de la revendocation et de l’application, un journal d’opérations durable, des curseurs de synchronisation, un service de résolution des conflits, une gestion sûre des jetons et une politique de rétention/chiffrement.

## Tests

```bash
cd prototype-local
npm ci
npx playwright install chromium
npm run test:v6
npm test
```

Les tests V6 couvrent deux appareils indépendants, les deux sens de synchronisation, les quiz et generations fictives, les résultats, les étoiles, les récompenses, la progression, les conflits quiz/profil, les opérations simultanées, l’idempotence, les coupures, les réponses perdues, le double hors-ligne, les redémarrages, la révocation, l’expiration, la falsification et l’isolation entre familles. Les suites V0 à V5 sont relancées avec `npm test`.
