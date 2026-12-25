# Flam’Quiz — prototype local V0

> Prototype de travail exclusivement local, fictif et non publié. Il ne modifie pas l’application `FlamQuiz-vivante.html`, les documents de `docs/`, le Worker Cloudflare existant ou les services externes.

## Objectif et architecture

Ce socle démontre le fonctionnement indépendant du runtime opaque actuel. Il utilise :

```text
routes HTTP loopback
  → adaptateurs sample / db / user
  → Worker Wrangler local
  → D1 locale + simulateur IA sans réseau
```

Les trois configurations sont séparées :

- `wrangler.development.toml` : développement local ;
- `wrangler.test.toml` : tests automatisés avec bases temporaires ;
- `wrangler.production-sim.toml` : simulation locale de production, sans point d’entrée `main` et avec refus des hôtes non loopback.

La configuration `production-sim` ne doit servir à aucun déploiement. L’absence de `main` empêche un `wrangler deploy` fondé uniquement sur ce fichier de trouver un point d’entrée. Aucun test de déploiement distant n’a été effectué.

## Prérequis

- Node.js 22 ou version compatible ;
- npm ;
- aucun compte Cloudflare, aucune clé API et aucun paiement.

Wrangler est installé comme dépendance de développement locale avec `npm install`. Les commandes D1 ci-dessous utilisent explicitement `--local`.

## Installation et lancement — development

```bash
cd prototype-local
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Le Worker écoute sur `127.0.0.1:8787`. L’état D1 local par défaut est dans `.wrangler/state` de ce dossier. Ne pas remplacer `--local` par `--remote` pour ce prototype.

### Configuration test

```bash
npx wrangler d1 migrations apply flamquiz-local-v0-test \
  --local --config wrangler.test.toml --force
npx wrangler d1 execute flamquiz-local-v0-test \
  --local --config wrangler.test.toml --file fixtures/seed.sql --yes
npm run dev:test
```

Le serveur de test écoute sur `127.0.0.1:8788`.

### Configuration production-sim

```bash
npx wrangler d1 migrations apply flamquiz-local-v0-production-sim \
  --local --config wrangler.production-sim.toml --force
npx wrangler d1 execute flamquiz-local-v0-production-sim \
  --local --config wrangler.production-sim.toml --file fixtures/seed.sql --yes
npm run dev:production-sim
```

Le serveur de simulation écoute sur `127.0.0.1:8789`. La commande de développement fournit explicitement `src/index.js` ; ce fichier de configuration ne doit jamais être utilisé pour un déploiement.

## Fixtures fictives

Les profils et les PIN ci-dessous sont des identifiants publics de test, pas des secrets ni des comptes réels :

| Login | PIN fictif | Profil |
|---|---|---|
| `alice` | `alice-pin` | enfant fictif |
| `bob` | `bob-pin` | enfant fictif |
| `charlie` | `charlie-pin` | enfant fictif |
| `admin` | `admin-pin` | administrateur fictif local |

`fixtures/seed.sql` crée les profils, les quotas de test, deux quiz historiques et des données de progression fictives. `fixtures/auth.sql` crée seulement les identités et quotas nécessaires à la base vierge de restauration. `fixtures/historical-quiz.json` contient volontairement deux questions : il vérifie qu’un quiz ancien n’est pas rejoué à travers `preparer()`.

Aucune photo réelle, donnée d’enfant réelle ou donnée de production n’est utilisée. Le contrat local n’accepte que un à trois descripteurs de la forme `fixture-1`, `fixture-2`, etc.

## Premier appel local

```bash
curl -c /tmp/flamquiz-cookie.txt \
  -H 'content-type: application/json' \
  -d '{"login":"alice","pin":"alice-pin"}' \
  http://127.0.0.1:8787/api/local/login

curl -b /tmp/flamquiz-cookie.txt \
  http://127.0.0.1:8787/api/quizzes

curl -b /tmp/flamquiz-cookie.txt \
  -H 'content-type: application/json' \
  -H 'idempotency-key: exemple-1' \
  -d '{"images":["fixture-1"],"scenario":"valid"}' \
  http://127.0.0.1:8787/api/générations
```

La connexion crée une session aléatoire côté serveur et un cookie `HttpOnly`. Les requêtes suivantes n’acceptent ni `profileId` ni `role` comme source d’identité ou d’administration. Les valeurs de ces champs sont ignorées.

Scénarios du simulateur : `valid`, `invalid_json`, `wrong_count`, `missing_explanation`, `invalid_answer`, `duplicate_choices`, `doubtful`, `timeout`, `cancelled`, `unavailable`.

## Schéma D1 du prototype

Le schéma complet est dans `migrations/0001_init.sql`.

| Table | Contenu prototype |
|---|---|
| `profiles` | identités fictives, connexion locale et rôle administrateur serveur |
| `sessions` | jetons de session et expiration |
| `quizzes` | documents JSON, quiz historiques compris, avec propriétaire et identifiants |
| `results` | résultats et clés d’idempotence |
| `progress` | JSON de progression de chaque profil |
| `rewards` | récompenses indexées par profil et clé |
| `quotas` | limite, consommation et réservations par profil et période |
| `quota_reservations` | états `reserved`, `consumed`, `released` |
| `generation_requests` | idempotence des générations et réponses conservées |
| `events` | événements techniques et de sécurité, sans corps de requête |

Le quota `prototype` avec limite `3` est une fixture de test, pas une limite commerciale validée. Aucun prix, offre Premium ou condition définitive n’est introduit.

## Adaptateurs de compatibilité

- `createSampleAdapter()` expose `sample.json(prompt, options)` avec images, signal `AbortSignal` et callback `onText`. La validation structurelle reste distincte de la génération.
- `createDbAdapter()` expose le chemin exact `data/users/<profil-serveur>`, `doc().get()`, `doc().set()`, `all()` et des snapshots locaux. Il refuse les autres chemins.
- `createUserAdapter()` expose `id()` et `principal()` à partir du jeton de session serveur.
- `parseHistoricalQuiz()` contrôle seulement la forme minimale d’un document historique. Il n’appelle jamais `validateQuizPayload()`/`preparer()` lors de la lecture ou de la restauration.

Ces adaptateurs sont autonomes : l’interface HTML actuelle n’a pas été modifiée pour les utiliser.

## Tests automatisés

```bash
npm run test:unit
npm run test:integration
npm test
```

Résultats réellement exécutés avec Wrangler `4.177.0` et Node.js `22.24.0` :

- `npm run test:unit` : **17 tests réussis, 0 échec** ;
- `npm run test:integration` : **9 tests réussis, 0 échec** ;
- `npm test` : **26 tests réussis, 0 échec** ;
- le test d’intégration démarre et arrête réellement Wrangler, redémarre sur le même état D1 et restaure dans une seconde base locale vierge.

Les suites couvrent notamment :

- isolation de deux profils et refus sans session ;
- ignorances de `profileId` et `role` fournis par le navigateur ;
- préservation des quiz historiques et de leurs index de réponse ;
- huit questions, explications obligatoires et astuces facultatives ;
- les neuf scénarios d’échec du simulateur ;
- absence d’appel `fetch` du simulateur ;
- idempotence des générations et résultats ;
- générations simultanées et dépassement de quota ;
- erreur technique sans consommation et réservation libérée ;
- export sans sessions, PIN ou cookie ;
- persistance après redémarrage et intégrité après restauration ;
- absence des valeurs fictives de connexion et des cookies dans les logs.

## Limites connues et éléments non testés

- Aucun test dans un navigateur réel et aucune intégration avec le runtime `window.claude` actuel.
- Aucun appel IA réel, aucune photo réelle et aucune validation pédagogique réelle : le marqueur `CONTENU_DOUTEUX` appartient uniquement au simulateur.
- Aucune boucle de tentatives de correction n’est implémentée. Une réponse invalide est refusée et sa réservation est libérée ; la politique produit de correction reste à définir.
- Les snapshots de l’adaptateur sont locaux à son instance. Ils ne constituent pas une synchronisation temps réel entre Workers ou navigateurs.
- La sémantique D1 locale ne démontre pas le comportement du D1 distant, les limites CPU/ Workers Free ou la concurrence distribuée.
- La récupération après une coupure entre une réservation et sa finalisation n’est pas démontrée. Les tests de concurrence locale ne valent pas test de charge.
- L’export préserve le sens JSON, les identifiants et les index, pas le formatage octet par octet du texte JSON. La restauration exige une base dont les tables métier sont vides.
- L’authentification par fixtures est uniquement locale. Elle ne vaut ni authentification de production, ni gestion des sessions en masse, ni protection CSRF complète.
- La protection de `production-sim` a été vérifiée statiquement et par démarrage loopback ; aucun déploiement, même à blanc, n’a été tenté.
- Aucune migration des données existantes, aucun test de service worker/hors ligne et aucun service Cloudflare, GitHub ou Netlify n’a été modifié.

## Différences avec le fonctionnement actuel

- Les nouveaux identifiants sont `q-<uuid>` au lieu de `q<Date.now()>`.
- Les images sont des descripteurs fictifs ; le redimensionnement et l’envoi de photos ne sont pas implémentés.
- Les choix ne sont pas mélangés par le prototype.
- Le callback `onText` est appelé une seule fois avec le JSON complet ; aucun streaming n’est simulé.
- Les résultats sont stockés dans une table normalisée avec leur payload historique ; `stars.log` n’est pas synchronisé automatiquement.
- Les erreurs HTTP et la forme `{ ok:false, code, retryable }` sont des conventions du prototype.
- Le quota et la période sont des fixtures locales, sans valeur commerciale définitive.

## Prochaines étapes proposées, seulement avec une autorisation distincte

1. Tester les adaptateurs dans une copie locale de l’interface avec des quiz fixtures.
2. Définir et tester la politique de tentatives de correction.
3. Tester le runtime navigateur et les scénarios hors ligne sur les appareils ciblés.
4. Mesurer les limites Workers/D1 avant toute ressource distante.
5. Demander une autorisation séparée pour tout test non production distant, avec budget et périmètre explicites.
