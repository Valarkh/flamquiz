# Audit statique ciblé du HTML M136/M138 — première lecture

- **Date :** 27 décembre 2026.
- **Intervenant :** ChatGPT, lecture GitHub en lecture seule.
- **Fichier :** `preserved/M136-M138/core/FlamQuiz-vivante.html`.
- **Branche source :** `vibe/m136-m138-base-centrale-20261227-b6438e`.
- **SHA-256 consigné dans le manifeste M139 :** `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- **Git blob relu :** `ee830ab51e730919773ea031a1a0a6c833544dba`.
- **Taille annoncée par le manifeste :** 264 108 octets.
- **Méthode :** lecture statique du HTML GitHub, recherche des références et lecture de plages ciblées. Aucun code exécuté, aucun navigateur, aucune base, aucun appareil ni backend réel.

## 1. Dépendances Claude confirmées dans le HTML M136/M138

- Ligne 2900 : accès au runtime par `window.claude.use(n)`.
- Ligne 2902 (dans le bloc d'initialisation) : chargement du service `sample`.
- Ligne 2905 : chargement de `db` et `user`, puis construction du chemin `data/users/<userId>`.
- Ligne 2909 : abonnement `col.onSnapshot(...)`.
- Ligne 2028 : appel `sample.json(...)` avec images, `cache:false`, signal d'annulation et callback de progression.
- Ligne 8 : Google Fonts chargé depuis `fonts.googleapis.com`.

La sortie de Claude nécessite donc au minimum de remplacer/encapsuler génération, identité, persistance, synchronisation et session. Les conditions exactes du runtime et les contrats fournisseurs ne sont pas présents dans le HTML.

## 2. Identité et profils

- Ligne 1933 : `const PROFIL='p1'` est codé en dur.
- Ligne 2108 : le scope IndexedDB local est composé de `userId` et du profil.
- Ligne 2905 : `user.id()` est concaténé au chemin distant sans contrôle explicite de nullité dans le bloc observé.

Le scope local distingue techniquement les valeurs user/profil si elles sont différentes, mais cela ne démontre aucune isolation serveur entre enfants. Le profil reste codé en dur et le chemin distant est par compte, pas par profil enfant.

## 3. Persistance locale et synchronisation distante

- Lignes 2110–2148 : IndexedDB est utilisé avec des stores `operations` et `meta`, transactions locales, révisions locales et scope user/profil.
- Lignes 2260–2272 : `syncLocalOperationLocked` vérifie certains états locaux, puis écrit avec `col.doc(current.documentId).set(...)`.
- La fonction d'écriture ne lit pas une révision distante ni ne transmet une `baseRevision` ou un jeton CAS dans l'appel `set`.
- Lignes 2329–2358 : `readSnapshot` compare les signatures locale et distante. Si elles diffèrent, le document local est fusionné dans la vue ; la création d'un conflit via `markConflict` est conditionnée à `latest.remoteConfirmed` dans le chemin observé.
- Lignes 2314–2323 : `acknowledgeSnapshot` supprime les opérations locales du même document dont la révision locale est inférieure ou égale à l'opération reconnue.
- Ligne 2324 : `markConflict` stocke une copie distante dans l'opération conflictuelle.

**Conclusion statique :** M136/M138 possède une outbox IndexedDB et une gestion locale des conflits, mais l'écriture distante reste un `set` sans contrôle de révision serveur visible. Cela confirme le risque structurel DATA-003. L'outbox locale ne suffit pas à garantir l'absence d'écrasement multi-appareils.

**AUD-01 :** le chemin statique décrit par Claude est compatible avec le code M136 : une opération locale pending peut être fusionnée dans la vue face à une valeur distante différente, puis envoyée par `set` sans CAS. La simulation Claude reste une preuve V-sim distincte ; ChatGPT n'a pas exécuté ce scénario.

**AUD-02 :** le code supprime, lors d'un snapshot correspondant à une opération plus récente, toutes les opérations du même document dont la révision locale est inférieure ou égale. Cela peut inclure une opération antérieure marquée conflit si une nouvelle opération est acquittée. Le risque statique est cohérent avec le scénario Claude ; aucune simulation indépendante n'a été exécutée.

## 4. Validation photo

- Ligne 1866 : le champ fichier utilise `accept='image/*'`, qui est un filtre d'interface et non une validation de sécurité.
- Ligne 1886 : l'ajout prend au maximum les trois premières photos disponibles selon la place restante.
- Ligne 1907 : `shrink(file)` utilise `createImageBitmap`, redimensionne le plus grand côté à 1 600 px et produit un JPEG.
- Dans le `catch` de `shrink`, ligne 1912 : le fichier original est retourné si le traitement échoue.
- Ligne 2028 : les images issues de `shrink` sont envoyées à `sample.json`.

Aucune validation MIME réelle ou limite de taille fichier n'est visible dans le flux ciblé consulté. Le fallback vers le fichier original est confirmé statiquement. **APP-004 est donc confirmé sur le HTML M136/M138** pour le fallback ; la couverture complète de toutes les validations doit être recherchée dans le fichier entier avant correction.

## 5. Écriture de la progression en fin de partie

- Ligne 2517 : `saveStars()` est appelé et attendu.
- Ligne 2519 : le quiz est ensuite enregistré séparément via `store(quiz)`.
- Ligne 2520 : le succès global combine les deux résultats après ces deux opérations distinctes.

**AUD-06 est confirmé statiquement sur M136/M138 :** la progression et le quiz ne sont pas enregistrés dans une transaction atomique commune. Une interruption entre les deux écritures peut produire un état partiel. Aucun test d'interruption n'a été exécuté.

## 6. Précision sur AUD-05

Dans M136/M138, `store()` enregistre d'abord l'opération dans IndexedDB, même lorsque `loaded` n'est pas encore vrai ; la synchronisation distante est, elle, différée lorsque `!col || !loaded`. Ainsi, le constat Claude « saveStars n'écrit rien tant que loaded est faux » n'est **pas confirmé pour le HTML M136/M138**. Il peut rester applicable à la version M examinée par Claude (main/blob 69966362), mais ne doit pas être transposé à M136 sans autre preuve.

## 7. Limites et prochaines vérifications

- La lecture est statique et partielle ; aucune exécution réelle ou simulation indépendante.
- Les conditions Anthropic, l'âge minimum, les quotas, le modèle IA et la rétention des photos ne sont pas vérifiés ici.
- Le comportement du fournisseur DB, la durabilité, les règles d'accès et les sauvegardes restent inconnus.
- L'accès multi-compte, multi-profil et multi-appareil n'a pas été testé.
- Le reste du HTML doit être parcouru pour établir un inventaire exhaustif des appels, des services, des ressources et des éventuels chemins de données.
- Ne pas corriger le code avant comparaison et arbitrage de la base de référence, définition du contrat serveur et préparation de tests P0.

## Synthèse

Cette première lecture confirme dans le HTML M136/M138 les dépendances Claude, le profil codé en dur, l'outbox IndexedDB, l'absence de CAS visible avant `set`, le fallback photo vers le fichier original et les écritures séparées quiz/progression. Elle affine l'audit Claude : AUD-01/AUD-02 sont structurellement cohérents avec le code ; AUD-06 est confirmé ; AUD-05 ne se transpose pas à M136/M138 sur le chemin `store()` observé. Aucune anomalie n'est corrigée ou validée en exécution.


## Addendum — ressources, signalements et identité (seconde lecture statique)

### Ressources référencées

- Le HTML référence les fichiers de `illustrations/` par chemins relatifs. Tous les noms d'illustrations extraits du HTML existent dans le dossier racine `illustrations/` de la branche M139 et de `main` au moment de la vérification. Cependant, ce dossier n'est pas dans le manifeste M139 des 21 fichiers transférés ; l'équivalence octet par octet de ces assets avec le workspace M136/M138 n'est donc pas établie par M139.
- Ligne 2925 : le HTML charge `update-client.js`. Le fichier est introuvable (HTTP 404) à la racine de `main` et de la branche d'archives M139 au moment de la vérification. Son rôle exact et sa présence dans un autre environnement restent inconnus.
- `sw.js`, `index.html` et `_headers` existent à la racine de `main` et de la branche M139, mais ne figurent pas dans le manifeste des 21 fichiers M139. Leur correspondance avec le workspace M136/M138 n'est pas prouvée par le transfert.
- Aucune référence `navigator.serviceWorker` ou enregistrement de service worker n'a été trouvée dans le HTML M136/M138 lors de la recherche statique. Le rôle éventuel de `update-client.js` dans cet enregistrement reste inconnu.

### Signalements

- Ligne 1085 : `report(context)` construit un formulaire.
- Ligne 1096 : l'envoi appelle `store({id,type,text,context,date})`.
- Le même `store()` enregistre dans la collection de l'utilisateur connectée ; aucune destination centrale distincte ou boîte de réception multi-familles n'est visible dans le flux inspecté.

**AUD-04 est confirmé statiquement dans M136/M138** : les signalements sont enregistrés dans l'espace privé du compte courant, ce qui ne fournit pas à lui seul un accès transversal au responsable. Il faudra définir une boîte de réception sécurisée côté serveur avec droits adultes explicites.

### Identité

Le bloc d'initialisation vérifie `db&&user`, mais utilise ensuite `await user.id()` et concatène le résultat au chemin `data/users/<id>` sans vérifier explicitement qu'il est non nul ou non vide. AUD-07 est donc confirmé statiquement comme absence de garde visible ; le comportement réel du runtime lorsque l'identifiant est nul reste non testé.

### Limites

Cette lecture reste statique. Les fichiers racine existants ne sont pas déclarés comme copies exactes M136/M138 ; le 404 de `update-client.js` n'exclut pas son existence dans un autre environnement. Aucun fichier ni paramètre n'a été modifié.


## Addendum — stockage local et verrouillage multi-onglets

- La fonction `withDocumentLock` (ligne 2257) utilise `navigator.locks?.request` si disponible, mais appelle directement le callback si Web Locks n'est pas disponible. La sérialisation entre onglets n'est donc pas garantie dans ce fallback. Cela précise DATA-012 ; aucun test navigateur multi-onglets n'a été exécuté.
- Les opérations locales sont stockées dans IndexedDB via `persistenceTransaction` et les stores `operations`/`meta`. Aucune utilisation de `crypto.subtle`, `encrypt` ou `decrypt` n'a été trouvée dans le HTML. Il n'y a donc pas de chiffrement applicatif visible des données IndexedDB dans ce fichier. Cela ne permet pas de conclure sur le chiffrement éventuel du profil navigateur, du disque ou du système d'exploitation.
- Aucune utilisation de `localStorage`, `sessionStorage`, `fetch`, `XMLHttpRequest` ou `BroadcastChannel` n'a été trouvée dans le HTML lors de cette recherche ciblée. Les accès réseau de l'application passent par les services du runtime Claude dans les chemins examinés.


## Addendum — historique Git des ressources

- L'API GitHub indique qu'aucun commit n'a été trouvé pour le chemin `update-client.js` (`commits?path=update-client.js` retourne une liste vide). Il n'est donc pas seulement absent des deux arbres consultés ; aucun historique GitHub de ce chemin n'a été retrouvé. Une copie locale non commitée ou un autre nom/emplacement restent possibles.
- Les illustrations ont un historique Git. Le commit `76b2cc65672e135b103e77746851b45a58ff00c1` du 24/12/2026 indique l'extraction de 69 images base64 vers des fichiers WebP sous `illustrations/`. Les noms référencés par le HTML M136/M138 sont présents dans le dossier `illustrations/` de la branche M139 et de `main`. Le commit et la présence des fichiers ne remplacent toutefois pas une comparaison octet par octet avec le workspace M136/M138.


## Addendum — outbox, conflits et fonctionnement hors ligne (lecture détaillée)

### Outbox et persistance locale

- `openPersistence()` ouvre une base IndexedDB nommée à partir du scope `[userId, profil]` et crée deux stores : `operations` et `meta` (compteur de révision locale).
- `enqueueLocalOperation()` écrit chaque snapshot sous forme d'opération avec clé document+signature, révision locale monotone, statut `pending`, date et valeur complète. L'écriture et l'incrément du compteur sont dans une transaction IndexedDB `readwrite`.
- `restorePersistence()` relit les opérations au démarrage, repasse les opérations `syncing` en `pending`, normalise les valeurs et reconstruit l'état local. Les enregistrements invalides sont comptés comme erreurs et ne sont pas supprimés dans le chemin consulté.
- `store()` met d'abord à jour l'état mémoire puis attend l'écriture IndexedDB ; la synchronisation distante vient ensuite. Une erreur locale fait basculer l'état en erreur et n'annonce pas la modification comme conservée.
- `flushPendingStores()` attend les opérations déjà en cours, puis ne retient que la dernière opération par document et la renvoie au serveur si son statut est `pending`.

### Écrasement et conflits

- `syncLocalOperationLocked()` (2260–2272) ne lit pas le document distant avant l'écriture. Quand la connexion revient, il appelle directement `col.doc(id).set(snapshot)`. Il n'existe dans ce chemin ni comparaison de révision distante, ni CAS, ni jeton de version, ni idempotency key serveur.
- `readSnapshot()` (2330–2358) fusionne la dernière valeur locale dans la vue quand la signature distante diffère. Il ne crée un conflit durable que si l'opération locale est déjà `remoteConfirmed`. Une opération encore pending après une période hors ligne n'est donc pas protégée contre l'écrasement de la valeur distante.
- `acknowledgeSnapshot()` (2314–2323) trouve l'opération correspondant à la signature reconnue, puis supprime toutes les opérations du même document dont la révision est inférieure ou égale à cette révision. Si une ancienne opération est marquée `conflict` et qu'une nouvelle opération du même document est ensuite écrite et acquittée, l'ancienne opération conflictuelle peut être supprimée avec les autres. Cela confirme le mécanisme de risque décrit par AUD-02.
- `markConflict()` conserve une copie de la valeur distante et son empreinte dans l'opération locale, mais le mécanisme de sélection/résolution par un adulte n'est pas implémenté dans les fonctions consultées ; `retryStore()` refuse de réessayer si un conflit est présent.

**Conclusion :** l'outbox protège contre une perte locale immédiate si IndexedDB fonctionne, mais elle ne garantit pas la cohérence multi-appareils. L'absence de CAS serveur et la suppression d'opérations conflictuelles lors d'un ACK plus récent rendent AUD-01/AUD-02 bloquants. Il faut remplacer ce protocole par un contrat serveur versionné, idempotent et atomique avant d'utiliser cette file en production.

### Verrouillage et cycle de vie navigateur

- `withDocumentLock()` utilise `navigator.locks.request` si disponible ; sinon, il exécute le callback sans verrou. Deux onglets peuvent donc entrer en concurrence dans le fallback.
- `pagehide` appelle `preserveLocalOperations()`, qui lance des écritures IndexedDB asynchrones. Le code consulté n'attend pas cette promesse dans l'événement `pagehide`. Une fermeture immédiate pendant la fenêtre entre l'édition et la fin de l'écriture locale mérite un test navigateur ; risque candidat, pas incident reproduit.
- `visibilitychange` lance également la préservation lorsque la page devient cachée ; `pageshow` restaure la base locale et relance le flush ; l'événement `online` relance le flush.
- Les opérations locales ne sont pas chiffrées par une primitive applicative visible dans le HTML. Aucun chiffrement applicatif ne doit être présumé ; le chiffrement du profil navigateur ou du disque n'a pas été vérifié.

### Service worker et portée réelle du mode hors ligne

- `sw.js` existe sur `main` et la branche d'archives M139 avec le même blob `dc18eb4a3f09d22d38ad7ed3dce23a5f726bc05c`. Il précache uniquement `FlamQuiz-vivante.html`, puis applique une stratégie réseau d'abord/fallback cache uniquement aux requêtes de navigation. Il ne précache pas les illustrations, les polices, ni les autres ressources.
- `index.html` redirige vers `FlamQuiz-vivante.html`. `_headers` ne définit que `Cache-Control: no-cache` pour `/*` et `/sw.js`.
- Le HTML M136/M138 ne contient aucune référence à `navigator.serviceWorker` ou à `serviceWorker.register`. Il référence `update-client.js` (ligne 2925), mais ce fichier est absent de `main` et de la branche M139 (404) et aucun commit GitHub sur ce chemin n'a été retrouvé. La preuve d'enregistrement du service worker manque donc ; le fichier `sw.js` seul ne rend pas l'application hors ligne.
- La génération est explicitement bloquée si `navigator.onLine===false` et dépend de `sample.json` fourni par Claude. Le chargement de l'interface et l'accès à des données locales peuvent fonctionner partiellement si la page et IndexedDB sont disponibles, mais les illustrations et Google Fonts ne sont pas garanties hors ligne.

### Conséquences pour la sortie de Claude

L'architecture cible doit séparer : (1) identité famille/adulte/enfant, (2) repository serveur avec révisions/CAS/ACK idempotents, (3) outbox locale résistante aux fermetures, (4) générateur IA côté serveur avec quotas et politique photo, (5) boîte de réception des signalements réservée aux adultes. Le mode hors ligne doit être défini comme un périmètre produit explicite, et non déduit de la présence d'IndexedDB ou de `sw.js`.


## Addendum — comparaison directe des fonctions critiques M136/M138 vs M111

### Sources et méthode

- M136/M138 : `preserved/M136-M138/core/FlamQuiz-vivante.html`, branche `vibe/m136-m138-base-centrale-20261227-b6438e`, blob Git `ee830ab51e730919773ea031a1a0a6c833544dba`.
- M111 : `FlamQuiz-vivante.html`, branche `feature/M111-fiabilite-produit`, blob Git `e4b26bba1840855d9d8bdb22749816b37871bdc5`.
- Les fonctions ont été extraites des deux fichiers via lectures GitHub et comparées octet pour octet comme sous-chaînes, sans exécution.

### Résultat de comparaison exacte

| Fonction | Taille M136/M138 | Taille M111 | Résultat |
|---|---:|---:|---|
| `syncLocalOperationLocked` | 1 172 caractères | 1 172 caractères | Identique |
| `acknowledgeSnapshot` | 759 | 759 | Identique |
| `markConflict` + `readSnapshot` | 2 047 | 2 047 | Identique |
| `shrink` | 384 | 384 | Identique |
| `saveStars` + `watchStore` | 497 | 497 | Identique |
| `report` | 1 249 | 1 249 | Identique |

**Conséquence :** les correctifs/fonctions de fiabilisation M111 n'ont pas modifié les chemins critiques ci-dessus par rapport au HTML M136/M138. Les risques DATA-003/AUD-01/AUD-02, APP-004, AUD-04 et AUD-06 restent présents dans les deux versions comparées. Il ne faut donc pas considérer M111 comme une correction de synchronisation ou de validation photo.

### Différence observée : enregistrement du service worker

- M111 contient un bloc inline qui, après l'événement `load`, appelle `navigator.serviceWorker.register('sw.js')` si l'API existe et si le protocole est HTTPS. Les erreurs sont silencieusement ignorées par `.catch(() => {})`.
- Le HTML M136/M138 ne contient pas ce bloc ; il charge `update-client.js` à la fin, mais ce fichier est introuvable dans les arbres Git consultés.
- Le script `sw.js` comparé est identique sur main et la branche M139, et ne précache que le HTML. La présence de l'enregistrement dans M111 ne prouve pas son succès sur un navigateur ni un mode hors ligne complet.

### Portée

Cette comparaison est limitée aux six fonctions nommées et au bloc de registration. Elle ne constitue pas une comparaison exhaustive des interfaces, CSS, contenus pédagogiques, sécurité ou comportement réel. Aucune fusion, correction ni exécution n'a eu lieu.


## Addendum — relecture des preuves M137-SYNC et M138

### M137-SYNC : nature des 19/19 tests

Le rapport primaire M137-SYNC-01 (archivé dans `preserved/M136-M138/core/reports/M137-SYNC/M137-SYNC-01.md`) confirme que les 19/19 tests annoncés sont des diagnostics : 18 simulations Node/VM avec IndexedDB/backend/DOM/Web Locks fictifs et une vérification statique de `pagehide`. **Un test diagnostic réussi signifie que le comportement dangereux attendu a été reproduit**, pas que la sécurité est validée. Aucun backend réel, navigateur réel ou appareil physique n'a été testé.

Le rapport classe F-01 à F-03 critiques et F-04 à F-10 élevés, F-11/F-12 moyens. Les scénarios reproduisent : écrasement hors ligne, suppression d'alternative conflictuelle, partage de la collection distante entre profils, confirmation client après simple résolution de `.set()` dans le faux backend, régression par snapshot ancien, faux conflit sur snapshot ancien, absence de résolution adulte, second `.set()` après réponse perdue, intention locale non restaurée lors d'un échec de commit simulé pendant fermeture, fin de partie non atomique, insuffisance de Web Locks et reprise potentiellement dupliquée après `syncing`.

### Précisions sur les certitudes

- **F-01/F-02 :** mécanismes directement visibles dans le HTML et reproduits dans le banc fictif ; garanties du backend réel inconnues.
- **F-03 :** `PROFIL='p1'` est codé en dur ; le scope IndexedDB inclut le profil, mais la collection distante est `data/users/<userId>`, sans `profileId`. Le test fictif p1/p2 démontre le risque de collision d'un même document distant (notamment `etoiles`). Cela bloque une architecture multi-profils tant qu'un scope et des règles serveur distincts ne sont pas prouvés.
- **F-04 :** le client marque `remoteConfirmed=true` lorsque la promesse `.set()` se résout. Le faux backend peut résoudre sans appliquer d'écriture. Cela révèle une dépendance au contrat du fournisseur, mais ne prouve pas une fausse confirmation dans le runtime Claude réel : la sémantique de résolution de `.set()` reste inconnue.
- **F-05/F-06 :** le client n'a pas de révision monotone ni de garde anti-snapshot ancien ; les tests inversent artificiellement l'ordre. Le comportement réel d'`onSnapshot` doit être confirmé dans le contrat du fournisseur.
- **F-07 :** conflit conservé initialement, mais `retryStore` refuse l'opération et `syncCenter` ne propose pas de choix local/distant/fusion ; confirmé par lecture du code et simulation UI.
- **F-08/F-12 :** reprise et retries peuvent réémettre `.set()` sans identifiant d'opération serveur visible. Le nombre d'effets métier réels dépend du backend et de l'éventuelle logique déclenchée ; pas de test réel.
- **F-09 :** échec de commit local simulé et absence d'attente explicite de la promesse `pagehide`. La perte sur navigateur réel n'a pas été démontrée.
- **F-10 :** écriture `saveStars()` puis `store(quiz)` séparées ; aucun rollback atomique visible.
- **F-11 :** Web Locks ne protège que le navigateur/partition locale et ne remplace jamais le CAS serveur.

### M138 : ce que signifie 50/50

Le rapport M138-01 indique explicitement que les tests fonctionnels T01–T15, backend réel, navigateur et appareils **n'ont pas été exécutés**. `tests/M138/verify_plan.py` est un vérificateur de documentation : il recherche la présence des références F-01–F-12, T01–T15, termes d'architecture, distinctions S/B/N/D et quelques empreintes/regex de secrets. Le résultat 50/50 prouve la complétude documentaire selon ces assertions, pas le fonctionnement du protocole cible.

Le fichier `tests/M138/ACCEPTATION.md` est un protocole de tests P0, non une suite exécutée. Il distingue correctement simulation (S), backend réel (B), navigateur réel (N) et deux appareils (D). Ses critères restent la cible d'acceptation avant ouverture familiale.

### Conclusion

Les preuves M137/M138 sont cohérentes avec l'audit direct du HTML. Elles apportent une bonne cartographie des défaillances client et des tests d'acceptation utiles, mais **aucune correction n'a été implémentée dans M136/M138** et aucun backend réel n'est validé. Ne pas traiter 19/19 ni 50/50 comme des tests de sécurité ou de production réussis.


## Addendum — première comparaison avec le prototype indépendant V5

### Source examinée

- Branche : `backup/v5-v6-export-20261225`.
- HEAD vérifié : `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`.
- Arbre Git : 195 entrées, dont `prototype-local/`, V0–V5, migrations SQL, Worker, adaptateurs et tests.
- Fichiers V5 relus : `prototype-local/v5/README.md`, `worker.js`, `families.js`, `recovery.js`, migration SQL et suites de tests adultes/familles/récupération/transfert/Chromium.

### Ce que V5 apporte déjà comme prototype local

- Un Worker indépendant du runtime Claude, lancé uniquement en loopback et refusant les hôtes non locaux via `FLAMQUIZ_LOCAL_ONLY`.
- Une base D1 locale et des migrations, avec identifiants de profil, famille, adulte et relations parent/enfant.
- Deux sessions distinctes adulte/enfant ; cookie parent `HttpOnly; SameSite=Strict`, sans attribut `Secure` car le prototype utilise HTTP loopback.
- Autorisation familiale fondée côté serveur sur le propriétaire adulte et l'appartenance du profil ; identifiants envoyés par le navigateur non considérés comme preuve d'autorité.
- Export/restauration versionnés, limités à une famille, avec contrôle d'une cible vide ; récupération de profil avec clé d'idempotence et invalidation des sessions enfant.
- Adaptateurs qui exposent des interfaces compatibles `sample`, `db`, `user` à l'interface historique. Le prototype V0 documente un simulateur IA sans réseau et une D1 locale.
- Tests présents pour authentification, refus d'accès croisés, liens concurrents, récupération/idempotence, export/restauration et parcours Chromium local avec réseau externe bloqué.

### Limites explicites de V5

- Toutes les données et identités sont fictives ; Worker et D1 sont locaux, loopback uniquement. Ce n'est pas une authentification, un hébergement ni un backend de production.
- Le README V5 indique que la synchronisation distante, l'enrôlement d'appareils, la résolution des conflits, la révocation globale et les règles de restauration multi-appareils ne sont pas implémentés.
- IndexedDB, fallback local et exports ne sont pas chiffrés.
- Le cookie parent n'a pas `Secure` en raison du HTTP loopback ; ce réglage ne doit pas être repris tel quel sur un environnement servi en HTTPS.
- Les tests Chromium sont des tests automatisés locaux ; ils ne valent pas validation sur appareils physiques ni test d'un service distant.
- Le README V5 rapporte une suite de tests ; aucune de ces suites n'a été exécutée à nouveau pendant le présent audit.

### Comparaison conceptuelle avec M136/M138

M136/M138 est une interface monolithique dépendante de `window.claude` pour identité, génération et stockage. V5 est un prototype d'adaptateurs et de backend local indépendant, avec une structure famille/adulte/profil plus adaptée à la cible produit. V5 ne résout toutefois pas le bloqueur principal de M136/M138 : synchronisation distante multi-appareils, CAS, idempotence globale, conflits et atomicité métier. Il s'agit d'une base de travail potentielle pour les contrats et les tests, pas d'une base validée à reprendre telle quelle.

### V6

Le dépôt conserve également une archive binaire `backups/flamquiz-v5-v6-export-bndotz.tar.gz` (126 408 octets, SHA-256 précédemment consigné dans le rapport M139). Le contenu V6 n'a pas été extrait ni audité dans cette passe ; les éléments V6 connus restent des prototypes/rapports et ne doivent pas être confondus avec une version intégrée ou déployée. Une inspection de l'archive et de son manifeste devra être menée séparément si les octets peuvent être rendus accessibles dans un environnement de travail sûr.

### Décision

Ne pas choisir V5 ou M136/M138 comme base finale sur cette seule comparaison. Conserver M136/M138 comme référence UI/produit à préserver, V5 comme prototype local de contrats/adaptateurs/familles, et V6 comme pièce à inspecter. La décision de base de code viendra après l'examen V6, la comparaison fonctionnelle et les tests P0.
