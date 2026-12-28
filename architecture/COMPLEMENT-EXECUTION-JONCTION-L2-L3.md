# Complément d'exécution — jonction Chromium + backend réel

> Complément de préparation non normatif au document `PREPARATION-JONCTION-L2-L3-CHROMIUM-BACKEND.md`. Vérifié en lecture seule sur le code M164 `61e1ea0076a3a05abd5a00117ee332dfb4f895b4`. À revalider sur le HEAD M165.1 avant implémentation.

## Constats de code confirmés

### Application navigateur

- `runtime-app/package.json` expose Vite 7.2.2, Playwright 1.66.1, `npm run dev` et `npm run test:e2e`; le test complet exécute `node --test test/*.test.js`. Pour isoler le nouveau scénario, appeler explicitement son fichier avec `node --test test/<nouveau-fichier>.e2e.test.js`.
- `runtime-app/vite.config.js` active déjà `server.strictPort: true`. Le script dev lie déjà Vite à `127.0.0.1`; préciser `--port 4173` au lancement.
- `runtime-app/index.html` charge `/src/main.js`.
- `runtime-app/src/main.js` appelle `loadRuntimeConfig()`, dont le défaut est `/runtime-config.json`. Le fichier doit être fourni dans le `publicDir` de Vite au moment du test. Préférer un fichier temporaire généré avant le lancement Vite, exclu du commit, puis supprimé dans le nettoyage garanti.
- La configuration publique doit contenir seulement `schemaVersion: 1`, `api.baseUrl`, `supabase.url` et `supabase.anonKey`. `runtime/src/config.js` rejette plusieurs noms de secrets et refuse une clé `sb_secret_`; ne pas se reposer uniquement sur ce filtre : ne jamais injecter de secret serveur dans le fichier.
- Le parcours UI est disponible : connexion parent via `#auth-form`; création famille via `#family-form` si le compte n'a pas encore de famille ; ajout profil via `#profile-form` ; ouverture espace enfant via `#child-picker` puis `[data-profile-choice]`. Le code UI crée famille/profil par les appels runtime réels.
- Le document HTML référence Google Fonts depuis `fonts.googleapis.com` et `fonts.gstatic.com`. Pour un test strictement local et reproductible, bloquer uniquement ces ressources de police externes (ou les laisser échouer explicitement), sans bloquer ni détourner les origines Supabase local, backend local ou Vite. Les polices sont décoratives et le test fonctionnel doit rester valide avec la police de secours.

### Backend et CORS

- `backend/src/server.js` exige `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`; il lit aussi `SUPABASE_ANON_KEY` indirectement seulement via la configuration publique fournie au navigateur, `CORS_ALLOWED_ORIGINS`, `PIN_PEPPER` et `PORT`.
- Le serveur écoute sur `127.0.0.1`, port par défaut `43229`, et écrit un JSON de disponibilité sur stdout. Le health-check HTTP est `GET /health`.
- Le backend doit être lancé comme processus enfant Node depuis le dossier `backend` (par exemple `node src/server.js`) avec les variables locales du job. Attendre le vrai `GET /health` avec timeout borné avant de démarrer le navigateur.
- `backend/src/app.js` autorise les origines uniquement si elles sont exactement dans `allowedOrigins`; les préflights `OPTIONS` sont refusés sinon. Configurer exactement `CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`, jamais une liste permissive ou `*`.
- Les en-têtes CORS actuels couvrent `authorization, content-type, x-device-id` et méthodes `GET, POST, PUT, OPTIONS`.

## Séquence d'orchestration recommandée

1. Installer les dépendances épinglées du backend et de runtime-app avec leurs lockfiles.
2. Démarrer Supabase local et réinitialiser uniquement la base locale éphémère créée par ce job ; récupérer ses variables dans l'environnement du job sans les afficher.
3. Générer temporairement `runtime-app/public/runtime-config.json` avec les URL loopback et la clé anon/publishable locale. Vérifier avant lancement que les deux URL sont loopback et que la clé publique n'est pas une clé secrète.
4. Démarrer `node src/server.js` dans `backend/` avec `PORT=43229` et `CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`. Garder le service_role, DATABASE_URL et PIN_PEPPER exclusivement dans l'environnement du processus backend / setup Node, jamais dans Vite.
5. Démarrer Vite avec `npm run dev -- --port 4173` dans `runtime-app/`; attendre une réponse HTTP de disponibilité.
6. Lancer Chromium Playwright. Vérifier les origines des requêtes réellement observées ; aucune interception Auth/API/documents/completions. Autoriser seulement les ressources locales, bloquer les fonts Google externes.
7. Utiliser l'API Admin GoTrue depuis le processus Node du test pour créer des comptes synthétiques confirmés, puis saisir leurs identifiants dans le formulaire UI réel. Le mot de passe de test reste local au job.
8. Réaliser les étapes famille/profil dans l'UI, puis le vertical quiz/complétion et les assertions SQL du document principal.
9. Fermer page/context/browser, arrêter Vite et backend, arrêter Supabase, supprimer le runtime-config temporaire dans un bloc de nettoyage garanti, même si une assertion échoue.

## Contrôles supplémentaires

- Ajouter une assertion qui échoue si une requête de navigateur vise un hôte public autre que les deux domaines Google Fonts identifiés ; ces deux domaines sont bloqués. Aucun appel vers un projet Supabase hébergé n'est permis.
- Vérifier que le fichier temporaire runtime-config ne contient aucune valeur de `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `PIN_PEPPER` ou autre secret.
- Capturer les erreurs console/page et les réponses HTTP non-2xx inattendues, en filtrant les erreurs explicitement attendues par les scénarios.
- Garder le test séquentiel avec la base locale partagée. Les tests mocks L2 et le test L3 Node restent séparés et inchangés.
- Ne pas utiliser `page.route` pour Auth/API, `--disable-web-security`, proxy CORS, ni un store mémoire à la place d'IndexedDB dans cette preuve.
- Ne pas prétendre que le scénario est un test appareil physique (L4), ni que le seed SQL de quiz photo est une publication photo depuis l'interface.

## Points à confirmer sur le HEAD de la mission

- Emplacement réel du `publicDir` et présence éventuelle d'un runtime-config déjà géré par le workflow ; ne pas écraser un fichier existant sans comprendre son origine.
- Mécanisme de génération temporaire et suppression du runtime-config dans le runner Windows/macOS éventuel ; le workflow CI Linux est le premier objectif.
- Sélecteurs UI stables du jeu et chemin d'entrée dans le quiz sur le HEAD M165.1.
- Migrations et variables exactes exposées par la version Supabase CLI épinglée dans le lockfile.
- Si le test de session M164 est ajouté ensuite, distinguer strictement IndexedDB navigateur réel, document PostgreSQL réel, et second contexte Chromium (qui n'est pas un appareil physique).
