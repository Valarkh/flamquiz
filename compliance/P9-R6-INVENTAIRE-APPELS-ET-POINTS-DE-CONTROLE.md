# P9-R6 — Inventaire vérifié des appels et points de contrôle

**Nature :** inventaire statique du code, en lecture seule ; aucun fichier applicatif modifié.  
**Branche d'analyse :** `vibe/p9-r4-pre-auth-gates-634a74`.  
**HEAD étudié :** P9-R4 final `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Branche documentaire :** `prep/p9-r6-pre-auth-architecture-20261229`.  
**But :** donner à la future implémentation R6 une carte vérifiable du chemin d'exécution, sans toucher aux fichiers de la mission R5 active.

## 1. Résumé exécutif

L'analyse du code confirme que le contrôle P9 ne peut pas être ajouté à un seul écran ou à une seule route :

1. le document HTML déclenche des connexions et chargements de ressources tierces avant l'exécution de l'application ;
2. `boot()` charge `/runtime-config.json`, puis construit immédiatement le client Supabase ;
3. le client Auth conserve les sessions et active le renouvellement automatique ;
4. une session restaurée entraîne `loadFamily()` sans contrôle P9 préalable ;
5. le bouton « Découvrir sans compte » appelle directement `signInAnonymously()` ;
6. l'enrôlement appareil est une étape séparée, déclenchée avant le bootstrap invité ;
7. les méthodes runtime vérifient principalement session et appareil, mais ne transmettent aucun contexte de finalité/version ;
8. les contrôles backend existants vérifient Auth, type d'identité, appareil, famille et profil, mais l'inventaire examiné ne montre pas de contrôle transversal P9 par finalité.

La future solution doit donc agir sur les chemins de démarrage, d'Auth, de runtime et du backend, et non uniquement sur le rendu UI.

## 2. Sources et empreintes des fichiers lus

Toutes les sources ci-dessous ont été lues sur `vibe/p9-r4-pre-auth-gates-634a74`, sans modification.

| Fichier | Blob SHA |
|---|---|
| `runtime-app/index.html` | `3d1d6147ce5078715ed824326330471e66135ec4` |
| `runtime-app/src/main.js` | `038276c05bfd99cdb58a4f2f0429c2b0cee2679b` |
| `runtime/src/config.js` | `964c37df6b9dc966b64eeb5b181fdb025f299f1c` |
| `runtime/src/supabase-auth.js` | `b3939c6a8204464aeab8e99a76428dc4ced9e4bf` |
| `runtime/src/runtime.js` | `167bb267ef8fe5d94182b920742e77a32e701f1a` |
| `runtime/src/api-client.js` | `61b574077856924847959970f1726d73890a7265` |
| `backend/src/auth.js` | `17c6e498ce4f85d133e2e4b1ff1d1ab69795ce3b` |

Les lignes sont indiquées selon ces versions précises ; elles peuvent changer après R5 ou toute autre livraison. Refaire l'inventaire sur le HEAD réel avant implémentation.

## 3. Graphe du démarrage

### 3.1 Avant JavaScript applicatif

Dans `runtime-app/index.html` :

- `preconnect` vers `fonts.googleapis.com` ;
- `preconnect` vers `fonts.gstatic.com` ;
- feuille de style Google Fonts chargée depuis `fonts.googleapis.com` ;
- logo et ressources locales chargés par le navigateur.

Ces requêtes peuvent se produire avant tout contrôle applicatif. Elles ne sont pas des traitements métier, mais elles doivent figurer dans l'inventaire des destinataires et transferts. Une police système ou embarquée localement permettrait d'éviter cette dépendance réseau tierce ; ce changement reste à planifier séparément, sans être appliqué dans cette mission.

### 3.2 Boot

Dans `runtime-app/src/main.js`, fonction `boot()` (vers lignes 1125–1164) :

1. appelle `loadRuntimeConfig()` ;
2. construit `createFlamQuizRuntime()` ;
3. enregistre `auth.onChange()` ;
4. lit l'intention de conversion locale ;
5. appelle `getSession()` ;
6. si session + paramètre conversion, lance `handleConversionIntent()` ;
7. si session sans conversion, lance immédiatement `loadFamily()` ;
8. sans session, affiche `renderAuth()`.

Aucun appel à un gate de finalité n'est présent entre les étapes 1 à 7.

### 3.3 Chargement configuration

Dans `runtime/src/config.js` :

- `loadRuntimeConfig()` exécute un GET `/runtime-config.json`, avec `cache: no-store` et `credentials: omit` ;
- la réponse est validée (URLs, schéma, clé publique, fournisseur IA) ;
- la fonction n'exige aucune session, ce qui est logique pour récupérer la configuration nécessaire à l'initialisation, mais son contenu et sa provenance restent à inventorier dans la politique de découverte locale.

Le chargement de configuration est distinct de la création d'identité ; il ne faut pas le bloquer arbitrairement si une décision validée le classe comme nécessaire et acceptable.

## 4. Auth et restauration

Dans `runtime/src/supabase-auth.js` :

- le client Supabase est créé avec `persistSession: true` ;
- `autoRefreshToken: true` ;
- `detectSessionInUrl: true` ;
- `getSession()` lit la session ;
- `signInAnonymously()` appelle directement `client.auth.signInAnonymously()` ;
- `onChange()` relaie les événements Auth.

Le code client ne distingue pas une session Auth valide d'une session dont les conditions P9 seraient absentes, retirées ou devenues obsolètes. Ce contrôle doit être ajouté comme couche distincte ; il ne faut pas désactiver aveuglément le mécanisme de persistance qui est nécessaire au parcours invité durable validé.

### 4.1 Création invité depuis l'écran

Dans `runtime-app/src/main.js`, gestionnaire `#guest-start` (vers lignes 197–210) :

- efface l'intention de conversion locale ;
- appelle `state.runtime.signInAnonymously()` ;
- définit l'accès invité ;
- appelle `loadFamily()`.

L'appel Auth intervient donc avant l'affichage du formulaire de création du profil invité.

### 4.2 Session déjà présente

Dans `boot()`, une session restaurée entraîne `loadFamily()` ou `handleConversionIntent()`. Le callback Auth traite notamment les événements de récupération de mot de passe et l'absence de session, mais n'impose pas de contrôle P9 avant la restauration métier.

Il faut traiter le cas d'une session déjà existante comme un chemin d'entrée équivalent à une nouvelle connexion : état de règle et version doivent être vérifiés avant tout appel métier protégé.

## 5. Chemin d'enrôlement et bootstrap invité

Dans `runtime/src/runtime.js` :

- `bootstrapGuest()` appelle `requireSession()` ;
- puis `ensureDevice()` ;
- si aucun appareil local n'existe, `enrollDevice()` envoie `POST /devices/enroll` ;
- enfin `bootstrapGuest()` envoie `POST /guest/bootstrap`.

Dans `backend/src/auth.js` :

- `enroll()` authentifie l'identité ;
- crée au besoin `account_identities` pour un principal invité ;
- contrôle les appareils invités actifs ;
- crée `devices` et `session_devices` dans une transaction.
- `bootstrap()` utilise `authorizeGuest()`, vérifie l'appareil actif, puis crée famille, agrégats, profil et association `guest_profiles` dans une transaction.

Le contrôle R6 doit donc couvrir les deux endpoints et leurs effets, pas uniquement `/guest/bootstrap`. Il faut aussi vérifier le moment où `account_identities` est créé dans `enroll()`.

## 6. Inventaire des méthodes runtime et opérations protégées

Dans `runtime/src/runtime.js`, les méthodes ci-dessous appellent `requireSession()` et, pour la plupart, `ensureDevice()`. L'API client ajoute le JWT et l'identifiant d'appareil, mais aucun identifiant de finalité ou version de règle n'est transmis par ces méthodes dans le code examiné.

| Méthode runtime | Route ou effet | Point de contrôle à couvrir |
|---|---|---|
| `signInAnonymously()` | Supabase Auth `signInAnonymously` | Avant création de l'identité |
| `enrollDevice()` | `POST /devices/enroll` | Avant enrôlement et création identité métier |
| `bootstrapGuest()` | `POST /guest/bootstrap` | Avant famille/profil/agrégats |
| `provisionAdult()` | `POST /account/adult/provision` | Finalité/acteur adaptés au compte adulte |
| `startGuestConversion()` | `POST /account/conversion/start` | Avant demande de rattachement |
| `getConversionStatus()` | `GET /account/conversion/status` | Accès au statut et minimisation |
| `completeRegistration()` | `POST /account/complete-registration` | Avant activation des droits parentaux |
| `createFamily()` | `POST /family` | Création données familiales |
| `getFamilySnapshot()` | `GET /family/snapshot` | Lecture/synchronisation famille |
| `createProfile()` | `POST /profiles` | Création profil enfant |
| `setProfileLevel()` | `POST /profiles/:id/level` | Mutation donnée pédagogique |
| `getProfileSnapshot()` | `GET /profiles/:id/snapshot` | Lecture donnée enfant |
| `getProfileDocuments()` | `GET /profiles/:id/documents` | Lecture documents |
| `publishQuizVersion()` | `POST /profiles/:id/quizzes` | Publication quiz |
| `updateQuizMetadata()` | `POST /profiles/:id/quizzes/:quiz/metadata` | Mutation quiz |
| `putProfileDocument()` | `PUT /profiles/:id/documents/:doc` | Écriture document |
| `completeQuiz()` | `POST /profiles/:id/completions` | Enregistrement résultat |
| `getAttempt()` | `GET /profiles/:id/attempts/:attempt` | Lecture tentative |
| `revokeAllDevices()` | `POST /sessions/revoke-all` | Révocation ; prévoir comportement après révocation |
| `setProfilePin()` / `verifyProfilePin()` / `removeProfilePin()` / `getProfilePinDevice()` | routes PIN | Contrôles distincts d'authentification parent/enfant et accès aux données |
| `generateQuiz()` | `POST /profiles/:id/ai/quiz` | Avant upload, traitement IA, écriture génération et débit quota |
| `getAiGeneration()` | `GET /profiles/:id/ai/quiz/:generation` | Lecture résultat IA |
| `getAiQuota()` | `GET /profiles/:id/ai/quota` | Lecture solde/état de quota |

La table est un inventaire de méthodes du runtime et non une preuve que chaque route a été auditée en profondeur. Les routes backend, tâches asynchrones, webhooks, opérations Storage et autres appels directs doivent être recherchés à nouveau avant l'implémentation.

## 7. Couche API et contrôles backend existants

Dans `runtime/src/api-client.js` :

- chaque requête récupère un access token ;
- vérifie l'existence d'un device ID sauf option contraire ;
- envoie `Authorization: Bearer` et `x-device-id` ;
- utilise `credentials: omit`, `cache: no-store`, `redirect: error`.

Cette couche est un point de contrôle client utile, mais elle n'est pas une autorité de sécurité : un appel direct peut la contourner.

Dans `backend/src/auth.js` :

- `authenticate()` valide le token avec Supabase `getUser()` ;
- lit les claims session/anonyme ;
- récupère le type/état d'identité, compte parent et famille ;
- `authorize()` vérifie l'appareil et la famille, puis éventuellement le profil ;
- `authorizeGuest()` et `authorizeAdult()` contrôlent le type d'acteur ;
- `enroll()` et `bootstrap()` utilisent des transactions et des verrous.

Ces protections existantes doivent être conservées. Elles ne remplacent pas un contrôle P9 par finalité. Le futur contrôle doit être ajouté sans affaiblir les garanties d'identité, d'appareil, de famille, de profil, de transaction et d'idempotence déjà présentes.

## 8. Architecture de contrôle à privilégier

Éviter de disperser des appels ad hoc à un endpoint de consentement dans chaque composant UI. Prévoir plutôt :

1. un registre de finalités/version immuable et chargé depuis une source autoritaire ;
2. un service runtime central qui sait quelle opération requiert quelle finalité ;
3. un contrôle client préalable pour éviter une requête manifestement interdite et fournir une expérience claire ;
4. un contrôle backend autoritaire, répété sur chaque endpoint protégé ;
5. une vérification atomique avec mutation, upload, appel provider ou débit quota ;
6. une politique de session : le JWT ne vaut pas preuve P9 et une session restaurée est réévaluée ;
7. un contrôle de chaque opération outbox au moment de sa transmission ;
8. un mode local qui continue de préserver la progression hors ligne sans autoriser le traitement distant.

Ne pas créer une preuve d'autorisation par un booléen envoyé par le client. Le serveur doit retrouver lui-même la preuve/état versionné et vérifier son périmètre, sa révocation et l'acteur habilité.

## 9. Points d'attention supplémentaires

- La police Google est chargée avant le JS et peut exposer l'adresse IP et des métadonnées de requête à un tiers. Une solution locale/système est un levier technique simple, mais sa qualification doit être documentée.
- `/runtime-config.json` est chargé avant l'initialisation Auth. Le fichier ne doit contenir que configuration publique et ne pas inclure de données personnelles ou secrets ; sa disponibilité n'est pas une autorisation à appeler d'autres services.
- `persistSession` et `autoRefreshToken` sont nécessaires au parcours durable, mais imposent une réévaluation des finalités après refresh et avant usage.
- `deviceStorage` conserve `flamquiz.device-id.v1` dans localStorage. L'effacement R5 doit coordonner cette donnée avec l'état serveur, les outbox et les sessions.
- Les contrôles uniquement UI sont contournables. Les endpoints doivent refuser même lorsqu'ils sont appelés directement avec un JWT et un device ID valides.
- Le quota IA doit être débité seulement après le contrôle applicable et dans la même transaction/section critique que l'enregistrement de génération, selon l'architecture backend.
- Une indisponibilité du registre ne doit jamais être convertie en autorisation implicite ; les opérations locales déjà permises doivent rester utilisables.

## 10. Tests de non-régression et de contournement

La future mission d'implémentation doit prouver :

1. première visite : aucune Auth anonyme avant contrôle requis ;
2. chargement local de config : aucun appel métier implicite ;
3. session restaurée valide techniquement mais règle absente : aucun endpoint protégé exécuté ;
4. session après refresh : état P9 revérifié ;
5. appel direct à `/devices/enroll` : refus si la finalité correspondante n'est pas active ;
6. appel direct à `/guest/bootstrap` : refus sans état applicable ;
7. appel direct IA : zéro upload/provider/génération/quota si contrôle absent ;
8. outbox créée avant retrait puis reconnectée après retrait : aucun rejeu protégé ;
9. finalité A autorisée, finalité B non configurée : seules les opérations de A sont possibles ;
10. compte parent authentifié : pas d'autorisation globale implicite pour les traitements enfant ;
11. famille témoin : aucune régression d'isolation ;
12. effacement R5 : session, device ID, outbox et données supprimées ne réapparaissent pas.

## 11. Limites de cet inventaire

- C'est une analyse statique des fichiers listés, pas une capture réseau navigateur.
- Les appels déclenchés par des modules non lus, les service workers, ressources servies par l'hébergement, SDK externes, stockage objet, logs, backups et tâches de fond restent à inventorier.
- Les appels directs backend et routes doivent être confirmés sur la version qui résultera de R5.
- Aucune conclusion juridique n'est formulée.
- Aucun changement applicatif ni migration n'a été effectué.

## 12. Prochaine étape après R5

Quand Vibe aura livré R5 :

1. récupérer son HEAD exact ;
2. comparer les fichiers touchés avec les sources de cet inventaire ;
3. refaire l'inventaire des routes et appels réseau sur le nouveau HEAD ;
4. corriger les écarts introduits par R5 ;
5. transformer les points de contrôle de ce document en mission R6 bornée, avec contrats de données et tests L1/L2/L3 ;
6. maintenir les finalités sans arbitrage en état non configuré et bloqué, sans inventer leur base légale.

**Conclusion :** le graphe réel comporte au moins quatre portes techniques distinctes — chargement de ressources, création/restauration Auth, enrôlement appareil/bootstrap et opérations métier/IA. La conception R6 doit couvrir chacune d'elles, tandis que le backend reste l'autorité finale.

## 13. Vérification complémentaire des routes HTTP — résultat critique

Le routeur `backend/src/app.js` a également été lu sur le même HEAD ; blob SHA `8db15ee7a26f5cae7b41ede62c376d541bc628a1`.

Routes observées :

| Route | Contrôle actuel visible |
|---|---|
| `POST /devices/enroll` | `authenticator.enroll()` |
| `POST /guest/bootstrap` | `authenticator.bootstrap()` |
| `POST /account/adult/provision` | provisionnement Auth/adulte |
| `POST /account/conversion/start` | démarrage conversion |
| `GET /account/conversion/status` | statut conversion |
| `POST /account/complete-registration` | finalisation conversion |
| `POST /family` | authentification puis provisionnement adulte |
| `GET /family/snapshot` | authenticator.authorize |
| `POST /profiles` | authorizeAdult |
| `POST /profiles/:id/level` | authorize |
| `POST /profiles/:id/quizzes/:quiz/metadata` | authorize |
| `POST /profiles/:id/quizzes` | authorize |
| `GET /profiles/:id/documents` | authorize |
| `PUT /profiles/:id/documents/:doc` | authorize |
| `POST /profiles/:id/pin/set` | authorizeAdult |
| `POST /profiles/:id/pin/verify` | authorizeAdult |
| `POST /profiles/:id/pin/remove` | authorizeAdult |
| `GET /profiles/:id/pin/device` | authorizeAdult |
| `POST /profiles/:id/ai/quiz` | lecture du corps JSON puis authorize puis génération |
| `GET /profiles/:id/ai/quota` | authorize |
| `GET /profiles/:id/ai/quiz/:generation` | authorize |
| `GET /profiles/:id/snapshot` | authorize |
| `POST /profiles/:id/completions` | authorize |
| `GET /profiles/:id/attempts/:attempt` | authorize |
| `POST /sessions/logout` | révocation session |
| `POST /sessions/revoke-all` | révocation sessions |
| `POST /devices/:id/revoke` | révocation appareil |

### 13.1 Point critique : ordre lecture du corps / authentification pour l'IA

Dans la route `POST /profiles/:id/ai/quiz`, le code actuel exécute :

1. `await readJson(req, 18 * 1024 * 1024)` ;
2. `await authenticator.authorize(req, profileId)` ;
3. `aiGenerations.generate(...)`.

Ainsi, le backend reçoit et parse potentiellement un corps pouvant atteindre 18 MiB avant le contrôle d'identité/famille/profil. Le contrôle `authorize` précède bien l'orchestration IA et le fournisseur, mais il ne précède pas la réception du corps photo.

**Exigence R6 à ajouter :** pour les routes contenant des données personnelles ou photos, effectuer le contrôle préliminaire d'identité et de finalité avant de consommer le corps volumineux lorsque le protocole le permet. Si le serveur HTTP doit lire le corps pour des raisons de transport, ne pas le stocker, ne pas le journaliser et le rejeter dès que possible ; côté client, ne jamais uploader avant d'avoir obtenu un état d'autorisation valide. Les tests doivent prouver qu'une finalité absente/retirée n'entraîne aucun appel fournisseur, aucune écriture, aucun débit de quota et aucun stockage temporaire persistant. Il faut distinguer « octets reçus par le serveur » de « photo transmise au fournisseur IA ».

Ce point n'invalide pas la sanitation photo R2 ; il s'agit d'une porte supplémentaire, en amont du traitement et du provider.

### 13.2 Ne pas oublier les routes de conversion et d'administration de session

R6 doit couvrir aussi les opérations qui ne sont pas des quiz :

- rattachement invité et confirmation e-mail ;
- finalisation de compte adulte ;
- provisionnement familial ;
- logout/révocation de session ;
- révocation d'appareil ;
- consultation des snapshots et documents.

Un login adulte valide ne doit pas être interprété comme une autorisation globale pour toutes les finalités relatives aux données d'enfant. Le contrôle doit être adapté à l'opération et au statut de l'acteur.

### 13.3 Portée

Cette liste reflète les routes visibles dans `backend/src/app.js` au HEAD étudié. Elle ne constitue pas encore un inventaire des endpoints Supabase Storage/Auth, des webhooks ou des services externes ; ceux-ci doivent être inspectés séparément lors de l'implémentation R6.

## 14. Persistance locale réelle — application moderne et jeu legacy

Lecture complémentaire de `runtime-app/public/legacy/index.html` (blob SHA `023020a1899f060abe61b1cdf5ac1b7f97bf8bf9`), de `runtime/src/pin.js` et de `runtime-app/src/main.js`.

### 14.1 IndexedDB du jeu legacy

Le jeu intégré dans l'iframe crée une base IndexedDB dont le nom est :

`flamquiz-sync-${encodeURIComponent(JSON.stringify([userId, profileId]))}`

Elle contient deux object stores :
- `operations` : snapshots de documents et opérations locales, avec état pending/syncing/confirmed/conflict, révision, signature et métadonnées ;
- `meta` : compteur de révision local.

Le scope est construit avec l'identifiant utilisateur renvoyé par le bridge `window.claude.use('user').id()` et le `profileId` transmis à l'iframe. Les opérations sont rejouées au retour réseau via `flushPendingStores()`, `online`, `pageshow` et `visibilitychange`.

**Conséquence effacement :** il ne suffit pas de supprimer une base nommée en dur ou de vider l'object store `outbox`. Le code observé utilise `operations` et `meta` dans une base par couple utilisateur/profil. Il faut retrouver toutes les bases correspondant à l'identité invitée et son profil, fermer les connexions, supprimer les bases, vérifier leur disparition, puis empêcher le runtime/iframe de recréer ou rejouer des opérations après l'effacement. La preuve R3 mentionne une ancienne base M153 et des opérations legacy ; cette différence de noms d'object stores doit rester explicitement testée.

### 14.2 Clés localStorage observées

Dans les sources étudiées :

| Clé / motif | Usage | Portée |
|---|---|---|
| `flamquiz.device-id.v1` | identifiant appareil runtime | origine/navigateur, pas profil |
| `flamquiz.guest-conversion-intent.v1` | intention de rattachement | origine/navigateur |
| `flamquiz.quiz-session.v1.<profileId>` | reprise du quiz | profil |
| `flamquiz.ai-pending.<profileId>` | réconciliation génération IA | profil |
| `flamquiz.certified-progression.<profileId>` | cache de projection pédagogique | profil |
| `flamquiz.pin.v1.<profileId>` | cache/verifier PIN local | profil |
| clé de session Supabase Auth | session et refresh token | identité Auth, configurée par le client Supabase |

La clé Auth effective dépend du projet/configuration Supabase et du comportement du SDK ; elle doit être relevée à l'exécution, pas devinée ou codée en dur.

Le parcours d'effacement doit traiter séparément :
- les clés profil-scopées de l'identité ciblée ;
- l'identifiant appareil et l'intention de conversion, seulement si elles appartiennent bien à l'identité supprimée ;
- la session Auth globale, seulement après confirmation serveur et après vérification que la session active est toujours celle de l'identité cible.

**Protection d'un autre utilisateur :** ne jamais faire un `localStorage.clear()`, supprimer toutes les bases IndexedDB ou appeler un `signOut()` aveugle après une opération asynchrone. Si un autre compte/invité a pris la place entre-temps dans le même navigateur, l'effacement ciblé ne doit pas déconnecter cet autre utilisateur ni effacer ses données. Ajouter un test de changement de session pendant la purge.

### 14.3 Service worker et caches

Le fichier racine `sw.js` (blob SHA `dc18eb4a3f09d22d38ad7ed3dce23a5f726bc05c`) contient une stratégie de cache de navigation sous `flamquiz-v1`, avec fallback sur `FlamQuiz-vivante.html`.

Cependant :
- `runtime-app/index.html` ne charge pas ni n'enregistre de service worker ;
- aucune inscription `navigator.serviceWorker.register()` n'a été trouvée dans le runtime moderne et le jeu legacy inspectés ;
- le test intégré M169 décrit explicitement le bootstrap comme dépourvu de service worker et mesure honnêtement l'échec du rechargement complet hors ligne.

Ne pas conclure que `sw.js` est actif dans le parcours moderne. Vérifier le scope et les registrations réels sur le domaine de déploiement et les anciens chemins d'accès. Le nettoyage R5/R6 doit néanmoins examiner les registrations existantes et Cache Storage, car un ancien déploiement ou une installation antérieure pourrait en avoir laissé.

### 14.4 Limite offline à conserver

M169 prouve la durabilité des opérations locales et leur rejeu après reconnexion, mais pas le démarrage complet de l'application après un rechargement hors ligne. Cette limite est distincte de l'effacement : une donnée peut survivre localement même si l'application ne peut pas redémarrer hors ligne.

R5 doit supprimer les opérations et caches de l'identité ciblée après confirmation serveur ; R6 doit empêcher qu'une session ou outbox résiduelle, éventuellement issue d'un ancien shell, soit rejouée sous une nouvelle identité.

## 15. IndexedDB M153 — base distinct de l'outbox de complétion

Lecture de `runtime/src/claude-compat.js` (blob SHA `4a0581a08df7da36fe4d813f7684b386f8984748`) et `prototype-local/m153-l2/src/indexeddb-store.js` (blob SHA `f56eadaa06e6221526a68a66809a2ee53d665cbb`).

Il existe une deuxième famille de bases IndexedDB, distincte de `flamquiz-sync-<scope>` :

- nom : `flamquiz-m153-l2:<installationId>:<familyId>:<profileId>` (les valeurs du scope sont encodées par le store) ;
- scope : identifiant d'installation/appareil + famille + profil ;
- stores : `meta`, `outbox`, `receipts`, `cacheSnapshot`, `conflicts`, `quarantine` ;
- contenu : opérations de complétion, identifiants d'opération/tentative, reçus, cache snapshot, conflits et éléments en quarantaine.

Le bridge `createClaudeCompatibility()` instancie ce store et l'`OfflineQuizCompletionCore` à la demande, puis `completeQuiz()` écrit localement avant de tenter la synchronisation serveur. `syncPendingCompletions()` peut rejouer les opérations en attente.

**Conclusion : deux systèmes IndexedDB sont présents dans le runtime livré :**
1. M153 complétion : base par installation/famille/profil, object store `outbox` et autres stores ;
2. legacy documents : base par utilisateur/profil, object stores `operations` et `meta`.

Ils ont des scopes et schémas différents. Un effacement qui ne supprime que l'un des deux est incomplet. R5 doit inventorier les bases par nom et par métadonnées de scope, fermer toutes les connexions, supprimer les deux familles pour l'identité ciblée et vérifier l'absence de données ; les tests doivent conserver les bases d'un compte témoin.

Ajouter au test de non-résurrection : un ancien reçu M153, une opération outbox, un conflit/quarantaine et une opération legacy en attente doivent tous être absents après purge ; aucune synchronisation automatique ne doit pouvoir les rejouer.

## 16. Configuration Supabase locale — limites de représentativité

Le fichier `backend/supabase/config.jsonc` (blob SHA `65eeb198896d9e8fb9813a221f5d57c128d420fc`) indique pour la stack de développement :

- Auth activé ; inscriptions et connexions anonymes activées ;
- confirmations e-mail activées, avec SMTP local ;
- Google OAuth désactivé ;
- Storage désactivé ;
- Realtime désactivé ;
- Edge Runtime désactivé ;
- Analytics désactivé.

Cela signifie que les tests Supabase locaux ne prouvent pas le comportement des services externes correspondants en production. L'absence de requêtes Storage, Analytics, Google OAuth ou Edge Functions dans ce contexte n'est pas une preuve qu'ils n'existeront jamais dans la configuration hébergée.

Avant toute ouverture réelle, R6/P9 devra disposer d'un inventaire séparé de la configuration de déploiement effective : Auth providers, e-mail/SMTP, Storage buckets/policies, fonctions, journaux/observabilité, analytics et éventuels fournisseurs IA. Ne pas demander ni exposer de secrets pour cette analyse ; examiner les noms de services, domaines, politiques et comportements, jamais les valeurs secrètes.


## Complément — clés locales exactes à couvrir par le cycle de vie d'effacement

Une relecture ciblée de `runtime-app/src/main.js`, `runtime/src/claude-compat.js`, `runtime/src/quiz-session.js`, `runtime/src/pin.js` et du magasin IndexedDB a précisé les clés suivantes dans la baseline R4 :

| Stockage | Clé / nom | Donnée ou rôle | Précaution d'effacement |
|---|---|---|---|
| localStorage | `flamquiz.device-id.v1` | identifiant appareil inscrit côté serveur | supprimer seulement après confirmation serveur et seulement si l'identifiant correspond à l'appareil du compte effacé ; ne pas casser une autre session/famille |
| localStorage | `flamquiz.guest-conversion-intent.v1` | intention de conversion invitée | supprimer si l'intention appartient au compte effacé ; ne pas effacer une conversion d'une autre session |
| localStorage | `flamquiz.ai-pending.<profileId>` | generationId, empreinte SHA-256 prompt+images, date de création | supprimer pour le profil ciblé ; l'empreinte reste une donnée liée et corrélable, pas un contenu anonyme |
| localStorage | `flamquiz.quiz-session.v1.<profileId>` | état de session quiz | supprimer uniquement pour le profil ciblé |
| localStorage | `flamquiz.pin.v1.<profileId>` | cache/verifier PIN local éventuel | supprimer uniquement pour le profil ciblé ; le PIN invité est désactivé par la décision produit |
| IndexedDB | `flamquiz-m153-l2:<installationId>:<familyId>:<profileId>` | stores `meta`, `outbox`, `receipts`, `cacheSnapshot`, `conflicts`, `quarantine` | fermeture de toutes les connexions/onglets, suppression de la seule base scope concernée, vérification après reload |
| IndexedDB legacy | `flamquiz-sync-...` | opérations/meta du moteur historique | inventaire par nom et scope réel ; ne jamais supprimer les autres familles |

Le hash local `fingerprint` est calculé dans `claude-compat.js` à partir du prompt et des images encodées. Le texte et les octets image sont traités en mémoire pour calculer ce hash ; l'objet pending persistant contient le hash, le generationId et createdAt, pas le prompt ni les images. Il est effacé après succès ou erreur définitive, mais conservé pour reprise sur erreurs temporaires.

**Point de vigilance R5 :** le rapport R3 a observé un résidu `flamquiz.device-id.v1` et une opération outbox. Le nettoyage doit gérer les clés ci-dessus, les bases IndexedDB et les onglets ouverts, tout en préservant les profils et sessions sans rapport avec le compte ciblé. Ne pas faire de `localStorage.clear()`, `indexedDB.deleteDatabase` global ou nettoyage de toutes les bases.
