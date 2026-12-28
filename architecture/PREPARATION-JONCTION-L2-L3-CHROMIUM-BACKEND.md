# Préparation M165 — jonction Chromium L2 + backend/Supabase L3

> Document de préparation non normatif, construit sur le code M164 `61e1ea0076a3a05abd5a00117ee332dfb4f895b4`. Il ne remplace ni les tests M163/M164 ni leur preuve. Vibe doit revalider chaque chemin et contrat sur le HEAD de sa mission avant implémentation.

## 1. Objectif limité

Ajouter une preuve bout en bout où **le vrai navigateur Chromium** exécute le runtime et le jeu legacy, tandis que les requêtes applicatives vont au **vrai backend local**, adossé au **vrai Supabase Auth + PostgreSQL local** lancé par Supabase CLI/Docker.

Cette preuve doit combler le trou entre :
- L2 M163/M164 : Chromium, DOM, iframe, localStorage et IndexedDB réels, mais routes Auth/backend interceptées ;
- L3 M163 : backend, GoTrue et PostgreSQL réels, mais test Node sans navigateur et store M153 mémoire simulé.

Ne pas requalifier les tests existants : les conserver comme suites rapides et diagnostics isolés. Le nouveau test doit être identifié séparément comme intégration navigateur + backend réel local (L2+L3 assemblés, pas L4).

## 2. Périmètre initial conseillé

Commencer par un seul scénario vertical minimal et robuste, puis étendre :
1. démarrer Supabase local et appliquer les migrations ;
2. démarrer le backend réel sur loopback avec CORS autorisant exactement l'origine Vite ;
3. démarrer Vite sur `http://127.0.0.1:4173` ;
4. ouvrir Chromium sans interception des routes Auth, API, documents ou complétions ;
5. créer un compte parent synthétique via GoTrue, se connecter, enrôler l'appareil, créer famille et profil via le parcours réel ;
6. charger le jeu dans l'iframe et vérifier le profil courant ;
7. terminer un quiz publié en fixture SQL immuable, puis vérifier résultat visible et lignes PostgreSQL `attempts`, `receipts`, `reward_events` ;
8. rejouer la même opération et prouver l'idempotence SQL ;
9. vérifier qu'un deuxième compte/famille ne peut pas lire le profil du premier.

Le quiz photo peut être inséré par SQL dans le test, comme M163, car sa publication client est volontairement interdite. Ce seed SQL doit rester une fixture de test explicite, pas être présenté comme un parcours utilisateur de publication photo.

Après stabilité de ce vertical, ajouter dans un test distinct la reprise de session M164 avec IndexedDB navigateur réel et document `session-quiz` persisté en PostgreSQL, sans mock réseau. Éviter de mélanger immédiatement tous les scénarios PIN, offline, changement de profil et session quiz dans un test monolithique.

## 3. Topologie de test

| Composant | Instance | Réel / simulé |
|---|---|---|
| Navigateur | Playwright Chromium headless | Réel |
| App Vite | `127.0.0.1:4173` | Réel |
| Runtime + iframe legacy | code de la branche testée | Réel |
| Backend HTTP | `127.0.0.1:43229` (ou port libre explicite) | Réel |
| Supabase GoTrue | Supabase CLI local | Réel |
| PostgreSQL / migrations | Supabase CLI local | Réel |
| IndexedDB / localStorage | profil Chromium | Réel |
| Fournisseur IA | non configuré | Hors périmètre ; quiz seedé |
| Données de test | comptes/familles/profils synthétiques | Réelles dans la base locale éphémère |

Aucune URL distante, compte réel, clé réelle, secret dans le navigateur ou projet Supabase hébergé ne doit intervenir.

## 4. Pièges d'intégration déjà identifiés dans le code

### 4.1 CORS

`backend/src/app.js` refuse toute origine non présente dans `allowedOrigins`, y compris OPTIONS. Le serveur lit `CORS_ALLOWED_ORIGINS` dans `backend/src/server.js`.

- L'origine Vite doit être exactement `http://127.0.0.1:4173` (ne pas mélanger `localhost` et `127.0.0.1`).
- Définir `CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`.
- Le préflight doit autoriser `authorization`, `content-type`, `x-device-id`.
- Ne jamais contourner CORS avec `page.route`, proxy permissif ou `--disable-web-security` dans le test d'intégration.

### 4.2 runtime-config

Le navigateur a besoin d'une configuration publique contenant seulement :
- `api.baseUrl` vers le backend loopback ;
- `supabase.url` vers Supabase local ;
- clé anon/publishable locale.

Il ne doit jamais recevoir `SUPABASE_SERVICE_ROLE_KEY), `DATABASE_URL), `PIN_PEPPER` ni autre secret backend. Le test peut fournir uniquement `runtime-config.json` par fixture contrôlée si nécessaire, mais ne doit intercepter aucun appel Auth ou API. Vérifier la stratégie de service statique de la configuration sur le HEAD courant.

### 4.3 Ports et origines

- Vite doit rester sur `127.0.0.1:4173` (strictPort est activé dans `vite.config.js`).
- Le backend écoute sur loopback ; son port doit correspondre exactement à `api.baseUrl`.
- Supabase CLI fournit les ports et clés de test ; les récupérer dans l'environnement du job sans les imprimer.
- Attendre les endpoints de santé/ready avec une boucle bornée et un timeout clair, pas un sleep fixe arbitraire.

### 4.4 Authentification réelle

Les tests M163/M164 interceptent `/auth/v1/token`, `/devices/enroll`, `/family/snapshot`, etc. Le nouveau test ne doit pas conserver ces interceptions. Utiliser un utilisateur synthétique créé par Admin Auth local (clé service conservée côté Node), puis faire le login depuis l'UI avec le client Supabase navigateur.

Les tests doivent être séquentiels si la base Supabase locale est partagée dans le même job. Emails uniques au run ; aucun secret ou token dans les logs/assertions.

### 4.5 Store local

Ne pas réutiliser `createLocalStore()` mémoire du test L3 M163 pour cette preuve. Le navigateur doit employer le store IndexedDB réel du runtime. Les tests L2 existants restent utiles pour isoler les scénarios offline, mais la preuve assemblée doit observer le comportement du vrai runtime dans Chromium.

## 5. Séparation des suites et workflow

Garder les scripts/suites existants intacts :
- L1 backend/runtime ;
- L2 mocks Chromium M163/M164 ;
- L3 Node + Supabase local M160/M163.

Ajouter un nouveau fichier de test explicite, par exemple `runtime-app/test/m165-browser-backend.e2e.test.js`, et un workflow CI dédié ou une extension clairement séparée du workflow M163. Choisir le mécanisme de lancement (processus enfant Node ou orchestration CI) après inspection du code actuel ; garantir l'arrêt des processus même en cas d'échec.

Ordre CI recommandé :
1. `npm ci` dans backend et runtime-app selon les lockfiles existants ;
2. installer/valider Chromium Playwright de façon reproductible ;
3. `supabase start`, puis `supabase db reset --local --yes` ;
4. charger les variables locales dans l'environnement sans les afficher ;
5. démarrer backend avec `CORS_ALLOWED_ORIGINS` exact ;
6. démarrer Vite ;
7. attendre readiness, exécuter le seul test M165 ;
8. fermer Chromium, Vite et backend ; arrêter Supabase ;
9. conserver traces/screenshots seulement en cas d'échec et sans données sensibles.

Ne pas lancer les mêmes tests M163/M164 simultanément contre la même instance Supabase si cela peut provoquer collisions, resets ou contamination de données. Le workflow peut les exécuter en série, ou isoler les stacks.

## 6. Assertions minimales de preuve

- Le test échoue si le backend n'est pas joignable ou si CORS est incorrect.
- La page n'a aucune erreur JavaScript non attendue.
- Les requêtes Auth et API aboutissent réellement aux ports locaux attendus ; aucune route applicative n'est interceptée.
- L'appareil est enrôlé et la famille/profil existent en base.
- L'iframe reçoit le bon `profileId`.
- La complétion visible correspond au score calculé par le serveur.
- SQL confirme exactement une tentative, un reçu et les événements de récompense attendus.
- Le replay de la même opération ne crée aucune seconde tentative/récompense.
- Le deuxième compte obtient un refus d'accès au profil du premier et ne crée aucune écriture.
- Les tests notent explicitement les parties encore simulées (ex. seed SQL du quiz, fournisseur IA non configuré).

## 7. Extension M164 — reprise de session avec stockage réel

Une fois le vertical ci-dessus stable :
- démarrer un quiz de plusieurs questions ;
- répondre à une question, changer de profil ou recharger selon le scénario choisi ;
- vérifier le document `session-quiz` dans PostgreSQL et sa copie IndexedDB ;
- relancer Chromium avec le même profil persistant ou un second contexte/appareil autorisé selon le contrat testé ;
- vérifier la restauration de la question, des réponses et du score ;
- terminer puis abandonner une session et vérifier qu'aucun état effacé ne ressuscite ;
- vérifier CAS/conflit à partir de deux contextes réellement concurrents.

Ne pas prétendre qu'un second contexte Chromium est un second appareil physique (L4).

## 8. Critères d'arrêt / sécurité

Arrêter le test avec diagnostic clair si :
- Supabase n'est pas local/loopback ;
- backend ou runtime-config expose une clé service ;
- port/origine ne correspond pas ;
- CORS échoue ;
- migrations ne passent pas ;
- le test risque d'utiliser un projet distant ;
- le serveur n'est pas fermé proprement.

Aucune modification de `main`, aucun merge/PR, aucun déploiement, aucun secret réel et aucune dépense. Ne pas supprimer ou réinitialiser une base qui ne vient pas du Supabase CLI local du job.

## 9. Rapport attendu

Le rapport doit préciser :
- branche, commit, parent et fichiers modifiés ;
- commandes exactes et versions Node/npm/Playwright/Supabase CLI ;
- résultats L0/L1/L2/L3 et nouvelle preuve assemblée séparément ;
- URLs locales et nature réelle/simulée de chaque dépendance (sans exposer les clés) ;
- nombre d'appels Auth/API réellement passés, sans journaliser tokens ;
- assertions SQL et preuves d'isolation/idempotence ;
- scénarios non couverts, flaky éventuels et limites ;
- preuve que `main` est inchangée et qu'aucun service distant n'a été utilisé.

## 10. Consigne d'implémentation

Vibe doit d'abord comparer ce plan à M164 HEAD et aux scripts/workflows réels. Corriger les hypothèses, puis implémenter le plus petit vertical de preuve. Ne pas réécrire les tests existants, ne pas introduire de framework supplémentaire si Node test + Playwright suffisent, et ne pas fusionner les branches préparatoires sans revue explicite.
