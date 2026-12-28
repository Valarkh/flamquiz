# M166 — Détails d'exécution et matrice de preuve L2 + L3

Ce complément précise les points concrets vérifiés dans `backend/src/app.js`, `backend/src/snapshots.js`, `runtime/src/runtime.js` et les tests Chromium M163/M164. Il reste préparatoire : Vibe doit le confronter au HEAD M165.1 avant d'implémenter.

## A. Matrice des appels HTTP réels

| Étape | Appel attendu | Preuve côté serveur |
|---|---|---|
| Santé backend | `GET /health` | backend répond sur loopback |
| Connexion parent | Supabase Auth local `/auth/v1/token` | utilisateur Auth local authentifié |
| Enrôlement | `POST /devices/enroll` | appareil/session persistés |
| Famille | `GET /family/snapshot` ou `POST /family` si première connexion | famille propriétaire confirmée |
| Création profil | `POST /profiles` si aucun profil | profil + aggregate créés |
| Snapshot famille | `GET /family/snapshot` | profil présent dans le snapshot |
| Snapshot profil | `GET /profiles/:id/snapshot` | projection serveur + progression |
| Documents | `GET /profiles/:id/documents` | documents du seul profil courant |
| Session M164 | `PUT /profiles/:id/documents/session-quiz` | révision serveur du document |
| Publication quiz d'entraînement | `POST /profiles/:id/quizzes` | version immuable en base |
| Complétion | `POST /profiles/:id/completions` | tentative, reçu, récompense et révision SQL |

Le test doit observer les requêtes réellement émises depuis Chromium vers ces services. Un simple `request.get()` Node parallèle ne prouve pas que le runtime navigateur est correctement raccordé.

## B. Deux parcours de publication à distinguer

Le backend actuel interdit volontairement au client de publier un quiz photo générique via `POST /profiles/:id/quizzes` : seules les publications `training`, `bonus` ou assimilées sont autorisées par cette route.

En conséquence :

1. **Scénario entraînement jouable de bout en bout** : publier un quiz `training` depuis le runtime, avec les questions normalisées attendues par `backend/src/quizzes.js`. Cela prouve le vrai parcours navigateur → publication → jeu → complétion.
2. **Scénario photo / récompenses certifiées** : préparer une version photo immuable dans PostgreSQL avec une fixture SQL de test explicite, puis la charger par le runtime et terminer le quiz dans Chromium. Cela prouve la complétion photo et la projection, mais ne prouve pas le fournisseur IA ni la génération photo.

Ne jamais présenter le seed SQL comme une génération IA ou comme un parcours utilisateur de création de quiz photo.

## C. Forme de la version de quiz immuable

Sur le code M165, la publication backend normalise notamment :
- `quizId`, `chapterId`, `title`, `subject`, `level` ;
- `quizType` ;
- `lessonId` facultatif, qui doit correspondre exactement à une entrée de `LESSON_CATALOGUE` pour contribuer aux leçons ;
- `questions[]` avec `id`, `choices[].id` et `correctChoiceId`.

La version calculée est immuable et identifiée par un hash de son contenu normalisé. Pour un seed photo, utiliser la même structure de données que la route `publishQuizVersion`, y compris un `lesson_id` valide lorsqu'on veut tester la progression de leçon. Ne pas injecter directement un `attempt` ou un `reward_event` : ils doivent être créés par la vraie route de complétion.

## D. Matrice SQL après complétion

Pour chaque scénario positif, vérifier en SQL avec le rôle de test côté Node uniquement :

- une ligne `flamquiz.attempts` pour la famille/profil/attempt attendus ;
- une ligne `flamquiz.receipts` correspondante ;
- une ligne `flamquiz.operations` appliquée ;
- les `flamquiz.reward_events` calculés côté serveur ;
- `flamquiz.profile_aggregates.revision` monotone ;
- le snapshot renvoie `projection` historique inchangée et `progression` additive.

Pour le replay idempotent : même `operationId` et même contenu métier ; réponse duplicate/applied selon le contrat courant ; aucune seconde tentative, reçu ou récompense.

Pour le scénario forgé : modifier localement les valeurs de score, étoiles, badges, niveau ou `lessonId` sans modifier la version immuable / données autoritaires. Vérifier que la projection certifiée n'en tient pas compte. La preuve M165 d'un `lessonId` hors catalogue ignoré doit rester non régressive.

## E. Instrumentation Playwright recommandée

Installer des observateurs avant navigation :
- `page.on('request')` et `page.on('response')` pour compter les appels Auth/backend ;
- `page.on('requestfailed')` pour détecter les pertes réseau attendues et les erreurs inattendues ;
- `page.on('pageerror')` et console error pour les erreurs runtime ;
- inspection `page.frames()` pour confirmer que le jeu legacy est bien chargé dans l'iframe.

Filtrer les journaux : ne jamais conserver les headers Authorization, cookies, mots de passe, access/refresh tokens, clé anon complète ni payloads sensibles. Journaliser uniquement méthode, chemin, statut, origine et identifiant de corrélation synthétique.

Assertions anti-mock :
- aucune interception Playwright de `/auth/v1/*`, `/devices/*`, `/family/*`, `/profiles/*` ;
- aucun `route.fulfill` pour les API ;
- aucun `--disable-web-security` ;
- l'origine réelle de chaque requête correspond à l'URL locale attendue ;
- les erreurs réseau non prévues font échouer le test.

Une interception de `runtime-config.json` peut être tolérée seulement si le serveur statique ne sait pas injecter la configuration de test autrement ; préférer servir un vrai fichier de configuration local éphémère, non commité, avec clés locales seulement.

## F. Isolation et deuxième famille

Le test d'isolation doit utiliser deux comptes Auth locaux distincts, pas deux profils d'une même famille seulement :
1. compte A crée famille A et profil A ;
2. compte B crée famille B et profil B ;
3. navigateur B tente de lire l'URL du profil A avec le token B ;
4. le backend doit répondre 403/404 selon le contrat d'autorisation, sans fuite de contenu ;
5. SQL confirme qu'aucune donnée de B n'a été créée sous A et inversement.

Conserver en complément le test M163 d'isolation entre profils d'une même famille. Les deux tests couvrent des frontières différentes.

## G. Précaution pour M165.1

La mission M165.1 introduit le niveau courant serveur et la conservation des badges. Quand le HEAD de départ M166 est disponible :
- créer les profils avec leur niveau via le vrai contrat serveur M165.1 ;
- vérifier le niveau dans le snapshot famille/profil, jamais en lisant une valeur locale comme preuve ;
- créer une complétion de leçon à chaque niveau et vérifier que les compteurs courants ne mélangent pas les niveaux ;
- vérifier qu'un changement de niveau ne supprime ni les résultats historiques ni les badges déjà acquis ;
- vérifier la projection certifiée après rechargement complet de Chromium.

Ne pas figer aujourd'hui les noms de colonnes ou de routes du niveau : ils dépendront de l'implémentation M165.1. Vibe doit les découvrir sur son HEAD et adapter les fixtures sans contourner le contrat public.

## H. Critère de réussite M166

Une preuve est qualifiée de jonction L2+L3 uniquement si, dans une même exécution contrôlée :
- Chromium réel lance l'application et l'iframe ;
- les appels Auth et API sont réels vers les services locaux ;
- le backend écrit dans PostgreSQL local réel ;
- les assertions SQL confirment les écritures et leurs propriétés ;
- les mocks réseau ne masquent aucun des parcours concernés.

La présence de Supabase local dans un workflow, sans navigateur réel raccordé à lui, ne suffit pas. De même, un navigateur réel avec backend simulé ne suffit pas.

La preuve n'est pas L4 : elle ne remplace pas les essais sur appareils physiques, navigateurs mobiles, coupures réseau matérielles ou mise à jour d'application.
