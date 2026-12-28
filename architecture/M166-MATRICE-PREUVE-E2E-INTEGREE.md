# M166 — matrice de preuve pour la jonction navigateur réel + backend réel

> Préparation indépendante, non normative. Complète `PREPARATION-JONCTION-L2-L3-CHROMIUM-BACKEND.md` et `COMPLEMENT-EXECUTION-JONCTION-L2-L3.md`. Base de lecture : M164 `61e1ea0076a3a05abd5a00117ee332dfb4f895b4` et M165 `aaf79f6890c80249d5a14173a32efcf7e4ef72d2`. Revalider après M165.1.

## Pourquoi un vrai test vertical est nécessaire

Les preuves existantes ne sont pas une jonction :
- M163 L2 Chromium exerce l'interface et le jeu, mais intercepte Auth, enrôlement, snapshots, documents et complétions. Il valide l'interface, pas le backend réel.
- M163 L3 exerce GoTrue/PostgreSQL/backend réels, mais sans navigateur ni IndexedDB Chromium.
- M165 L2 vérifie le panneau de progression et le `lessonId` avec des réponses backend simulées.
- M165 L3 vérifie les projections et les écritures SQL réelles sans interface navigateur.

M166 ne doit donc pas seulement lancer ces suites séparément dans un même workflow. Il doit prouver au moins un parcours navigateur qui traverse réellement l'authentification, l'API backend, PostgreSQL, le snapshot et le jeu.

## Parcours vertical minimal conseillé

### A. Préparation isolée

1. Supabase local uniquement, base éphémère créée par le job.
2. Démarrer le backend réel sur loopback et Vite sur `127.0.0.1:4173`.
3. Injecter une configuration publique avec URL Supabase locale, clé anon/publishable locale et URL backend loopback.
4. Chromium sans interception des routes Auth, enroll, family, profiles, documents, quiz metadata, completions ou snapshots.
5. Le test doit échouer si le navigateur contacte un projet Supabase hébergé ou un backend public. Pas de secret serveur dans le navigateur.

### B. Parcours UI parent/enfant

1. Créer un compte synthétique dans GoTrue local avec confirmation email de test activée côté stack locale.
2. Ouvrir l'app, se connecter via le vrai formulaire parent.
3. Créer l'espace familial via l'UI si absent.
4. Créer un profil enfant via l'UI.
5. Ouvrir ce profil et attendre l'iframe historique.
6. Vérifier en SQL que compte, famille, profil, appareil enrôlé et agrégats appartiennent à la même famille.
7. Créer une seconde famille synthétique indépendante pour les assertions d'isolation, sans réutiliser les identifiants du premier contexte.

### C. Quiz et complétion de bout en bout

Éviter de dépendre d'un fournisseur IA externe. Utiliser un quiz fixture déterministe et versionné dans la base locale :
1. Publier ou insérer une version de quiz par le mécanisme de fixture serveur existant, avec questions/correctChoiceIds et métadonnées immuables cohérentes.
2. Rendre ce quiz visible au jeu via le document de profil que le jeu historique sait lister, sans fabriquer une réponse HTTP interceptée.
3. Lancer le quiz depuis l'iframe et répondre par les vrais contrôles.
4. Terminer le quiz et laisser le pont/runtime envoyer la complétion au vrai backend.
5. Attendre la confirmation et recharger le snapshot par le vrai endpoint.
6. Vérifier dans PostgreSQL : une attempt, un receipt/opération, les reward_events attendus, progression calculée depuis les lignes vérifiées, revision monotone et projection cohérente.
7. Répéter la même opération/idempotency key uniquement si le protocole public le permet ; sinon tester le rejeu par le mécanisme d'outbox prévu, sans simuler une deuxième tentative utilisateur.
8. Vérifier que le snapshot navigateur affiche les valeurs serveur et ne lit pas une valeur locale forgée.

La fixture doit être publiée/seedée côté serveur et ensuite consommée par le jeu réel. Ne pas appeler directement `completeQuiz` depuis le test Node pour prétendre avoir prouvé le clic de fin dans Chromium.

### D. Assertions d'isolation et d'intégrité

- Le compte B ne peut lire ni snapshot, ni document, ni quiz, ni progression de la famille A (403/404 selon contrat).
- Un `profileId`, `lessonId`, niveau ou badge falsifié côté navigateur ne devient jamais autoritaire.
- La projection progression est calculée côté serveur à partir des attempts, quiz_versions et reward_events vérifiés.
- La progression d'un profil n'affecte pas un autre profil de la même famille.
- Une complétion répétée avec la même clé idempotente ne crée ni attempt ni reward_event supplémentaire.
- Aucun test n'utilise le service_role dans Chromium.

## Extension ciblée après le premier parcours

Ne pas rendre la première jonction dépendante de toutes les fonctions. Une fois le parcours vertical stable :
- **M164 session** : démarrer un quiz, répondre à une question, changer de profil ou recharger, vérifier IndexedDB réel puis reprise et document de session PostgreSQL réel. Le scénario doit prouver séparément le stockage local et distant.
- **Offline** : couper le réseau backend après une action de jeu, vérifier l'outbox IndexedDB, restaurer le réseau, vérifier la synchronisation réelle et l'idempotence.
- **M165.1 progression** : tester le niveau de profil autoritaire, la conservation des badges acquis, l'absence de rétro-attribution, la réinitialisation de la maîtrise courante à 30 jours et le comportement offline avec dernière projection synchronisée.
- **Deuxième famille** : faire les requêtes réellement signées avec son propre compte, et vérifier que les identifiants de famille/profil de A sont refusés.

## Ordre et découpage CI

1. L1 backend/runtime (rapide).
2. L2 Chromium avec mocks (rapide, conservé pour diagnostic UI).
3. L3 backend + Supabase/PostgreSQL sans navigateur (conservé pour diagnostic serveur).
4. M166 Chromium + backend + Supabase local, séquentiel (preuve intégrée).
5. L4 appareils physiques plus tard, explicitement séparé.

Ne pas exécuter plusieurs scénarios concurrents sur la même base Supabase locale. Chaque étape doit avoir des timeouts, une readiness probe réelle, des journaux expurgés et un nettoyage garanti. En cas d'échec, préserver les artefacts utiles (TAP, console, captures d'écran, logs backend expurgés) sans secrets ni données personnelles.

## Critères d'acceptation M166

- Le test s'exécute dans CI sur une stack locale isolée, sans secrets de production ni appels distants.
- Le navigateur passe réellement par GoTrue local, l'enrôlement, le backend HTTP et PostgreSQL.
- La famille et le profil sont créés par l'interface réelle.
- Un quiz fixture versionné est joué et complété dans l'iframe réelle ; la complétion est persistée par le backend réel.
- Le snapshot relu dans le navigateur contient la progression serveur correspondant aux lignes SQL.
- Idempotence et isolation inter-familles sont vérifiées dans la base réelle.
- Les tests L1/L2/L3 existants restent verts et inchangés dans leur objectif.
- Le rapport distingue clairement les assertions réellement observées des fixtures, mocks résiduels et tests simulés.
- Aucune fusion, publication ou déploiement n'est inclus dans la mission.

## Questions techniques à résoudre pendant l'implémentation, pas avant

- Quel mécanisme existant de seed quiz/document est le plus fidèle au runtime et évite de contourner le parcours utilisateur ?
- Quelle est la clé idempotente réellement persistée par le pont et comment provoquer un rejeu sans créer une nouvelle tentative ?
- Comment isoler deux comptes GoTrue locaux tout en gardant la suite séquentielle ?
- Quel signal UI indique sans ambiguïté que la complétion est confirmée, et non simplement placée en attente ?
- Le snapshot M165.1 doit-il être attendu après une nouvelle lecture explicite, ou la réponse de complétion suffit-elle à mettre à jour le panneau ? Préférer une lecture explicite du snapshot pour certifier la persistance.

