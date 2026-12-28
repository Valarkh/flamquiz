# M138-RUNTIME-01 — Identification du runtime `window.claude` de Flam’Quiz

- **Mission :** investigation documentaire en lecture seule préparant la validation M138. Ce chantier n’est pas M139.
- **Statut : PARTIALLY_RESOLVED.** La plateforme **claude.ai Artifacts est PROBABLE avec des indices forts et concordants**, mais son utilisation effective par Flam’Quiz n’est pas confirmée.
- **Conclusion : DÉCISION IMPOSSIBLE À CE STADE** entre conservation et migration. Une conservation n’est envisageable qu’après identification du contrat réel ; une migration ou adaptation est probable si l’hébergeur standard et les garanties P0 de M138 sont exigés.
- **M138 : NON VALIDÉE.** Les garanties CAS, idempotence, révisions, ordre des snapshots, règles d’accès et reprise ne sont pas démontrées.
- **Date des observations :** 2026-12-27 UTC.
- **Branche inspectée :** `vibe/m115-mises-a-jour-transparentes-b6438e`.
- **HEAD :** `c220474b60c64762441b8e0c368f0062a5e4be74`.
- **Working tree :** `FlamQuiz-vivante.html` contient les modifications locales M136 ; son SHA-256 est `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. La version dans HEAD a pour SHA-256 `e94f85117d97b1f19266946f049fabe515f79ac31bc055b745998b528b9cad8a`.
- **Publication :** présent rapport local et non suivi uniquement. Aucun commit, staging, push, merge, déploiement ou changement de PR.
- **Coût :** 0 €. Aucun appel IA applicatif, aucun service payant, aucun secret ou donnée réelle d’enfant consulté.

## 1. Résumé exécutif

### Réponse courte

1. **Qui injecte `window.claude` ? — PROBABLE :** l’hôte d’exécution d’un artefact claude.ai injecte l’objet et accorde séparément les capacités `sample`, `db` et `user`. Le mécanisme exact et son application à Flam’Quiz restent **INCONNUS**.
2. **Quelle plateforme ? — PROBABLE :** claude.ai Artifacts / runtime d’artefacts publié. Les URL Cloudflare et GitHub Pages identifiées dans M121 sont des hôtes statiques du HTML, pas la preuve du runtime fonctionnel.
3. **Quel fournisseur IA ? — PROBABLE :** Anthropic/Claude **si** Flam’Quiz s’exécute bien comme artefact AI-powered. Le modèle, la route, le compte facturé et les quotas exacts sont **INCONNUS**.
4. **Quelle base ? — PROBABLE pour le service, INCONNU pour la technologie :** le stockage d’artefacts de la plateforme claude.ai est le candidat le plus concordant. Le SGBD, les endpoints, la région et l’éventuel sous-traitant sont **INCONNUS**. Rien ne permet de nommer Firebase, Firestore, Supabase ou un autre produit.
5. **Quelle identité ? — PROBABLE :** le compte Claude de l’utilisateur, avec une instance propre à chaque utilisateur pour les artefacts qui appellent Claude. La correspondance entre `user.id()`, le compte Claude et l’artefact est **INCONNUE**.
6. **Peut-on conserver le backend ? — NON DÉCIDABLE.** Les documents généraux confirment des capacités de plateforme, pas leur configuration ni leurs garanties pour Flam’Quiz.

### Précision importante par rapport à M138

Le code confirme une **dépendance à un runtime externe**. Il ne confirme pas que `window.claude` est réellement injecté chez chaque visiteur. La formulation « runtime injecté » de M138 doit donc être lue comme une attente du client, pas comme une observation de l’injection effective.

### Indices principaux

- Le HTML contient dès le commit initial le meta `claude:search`, les appels `window.claude.use('sample'|'db'|'user')`, `sample.json()`, `collection()`, `doc().set()` et `onSnapshot()`.
- Des tickets du dépôt officiel `anthropics/claude-code` utilisent exactement le vocabulaire `window.claude`, `claude.use('sample'|'db'|'user')`, les capacités déclarées et `onSnapshot` pour des artefacts claude.ai.
- La documentation officielle confirme que des artefacts peuvent appeler Claude sans clé API, utiliser le compte de chaque utilisateur et conserver des données personnelles ou partagées.
- Aucun script SDK, endpoint, affectation de `window.claude` ou fichier de déclaration de capacités n’a été trouvé dans les fichiers applicatifs inspectés.

Ces indices sont concordants, mais **ne constituent pas une preuve directe que l’artefact Flam’Quiz existe, est publié ou sert actuellement les utilisateurs**.

## 2. Méthode et échelle de preuve

- **CONFIRMÉ :** preuve directe dans le code, la configuration, l’historique ou une documentation officielle correspondant précisément au service. Pour les tickets, seul le contenu du signalement est confirmé, pas le comportement rapporté.
- **PROBABLE :** indices concordants, mais chaîne de preuve incomplète.
- **INCONNU :** aucune preuve exploitable dans le périmètre accessible.

Les documentations officielles sont datées de leur consultation, le 2026-12-27. Elles décrivent l’état actuel général de la plateforme et peuvent différer du contrat exécuté par une version précédente de Flam’Quiz.

Les recherches publiques exactes sur `FlamQuiz`, `Flam'Quiz`, `FlamQuiz-vivante` et le texte du meta n’ont pas trouvé d’URL d’artefact Flam’Quiz. Ce résultat négatif n’est **pas une preuve d’absence** : un artefact privé, non indexé ou supprimé serait invisible.

Des résultats pointant vers des dépôts de prompts système prétendument divulgués n’ont pas été ouverts ni utilisés.

## 3. Preuves dans le code et l’historique

### 3.1 Code actuel

| Élément | Statut | Preuve locale | Limite |
|---|---|---|---|
| Meta de recherche Claude | **CONFIRMÉ** | `FlamQuiz-vivante.html:5`, `<meta name="claude:search" ...>` | Ne prouve ni publication ni injection |
| Dépendance au runtime | **CONFIRMÉ** | `FlamQuiz-vivante.html:2900-2909` : `window.claude?.use`, puis `sample`, `db`, `user` | Présence effective chez le visiteur non testée |
| Génération avec images | **CONFIRMÉ** | `FlamQuiz-vivante.html:2028` : `sample.json(prompt,{images,cache:false,signal,onText})` | Fournisseur, modèle, destination et rétention inconnus |
| Codes d’erreur de capacités/session | **CONFIRMÉ** | `FlamQuiz-vivante.html:1995-2002` : `rate_limited`, `session_expired`, `sampling_disabled`, `not_declared`, `capability_disabled`, `capability_removed`, `images_unavailable`, etc. | Le client gère des codes ; leur définition officielle n’est pas accessible |
| Collection distante | **CONFIRMÉ** | `FlamQuiz-vivante.html:2905` : `db.collection('data/users/'+userId)` | Technologie et règles serveur inconnues |
| Écriture distante | **CONFIRMÉ** | `FlamQuiz-vivante.html:2272` : `col.doc(current.documentId).set(copyStoreData(syncing.value))` | Sémantique réelle de `set()` inconnue |
| Confirmation après `set()` | **CONFIRMÉ** | `FlamQuiz-vivante.html:2274-2275` : passage à `confirmed`/`remoteConfirmed:true` après résolution de la promesse | Aucun reçu serveur ou snapshot exigé par ce code |
| Forme des snapshots | **CONFIRMÉ** | `FlamQuiz-vivante.html:2330-2396` : `snap.docs`, `doc.data()`, `snap.metadata?.fromCache` | Ordre, fraîcheur et atomicité non démontrés |
| Profil enfant | **CONFIRMÉ** | `FlamQuiz-vivante.html:1933` : `PROFIL='p1'` ; `2108-2116` : scope IndexedDB `[userId,profile]` | `profileId` absent du chemin distant |
| Scripts externes | **CONFIRMÉ dans le périmètre inspecté** | Seul `<script src="update-client.js">` à `FlamQuiz-vivante.html:2925` ; autres scripts inline | Un hôte peut injecter hors du document HTTP |
| Injection dans le dépôt | **CONFIRMÉ : absent des fichiers applicatifs inspectés** | Recherche d’affectation `window.claude=`, `declare_capabilities`, `capabilities`, `artifact.publish`, types `*.d.ts` : aucun résultat dans HTML/Worker/client racine | Ne prouve pas l’absence de métadonnées externes à l’artefact |
| Runtime fictif M117 | **CONFIRMÉ : test uniquement** | `tests/M117/runtime-fictif.js:3-15` exige `M117-LOCAL-ONLY`, refuse de remplacer un runtime existant, puis affecte `root.claude` | Ne doit jamais être confondu avec le runtime réel |

### 3.2 Historique Git ciblé

- **CONFIRMÉ :** le commit initial `04028ec92736ae441a283e35838b5771df0e0b43` (`2026-12-24T08:55:36Z`, auteur `Vibe Agent <vibe@mistral.ai>`) contient déjà le meta `claude:search`, `sample.json`, `window.claude`, `db.collection`, `user.id` et `onSnapshot`.
- Le commit initial ne contient que `FlamQuiz-vivante.html` à sa racine. Son HTML a pour SHA-256 `ffb581c312a6077174184d594e3de99dcdff019727c3f7799abdca7a69a619d6`.
- Dans cette version initiale, l’initialisation se trouve autour des lignes 2082–2089 et `sample.json` autour de la ligne 1797. Les codes `session_expired`, `sampling_disabled`, `not_declared`, `capability_disabled`, `capability_removed` et `images_unavailable` sont déjà présents.
- **CONFIRMÉ :** l’auteur du commit initial est Vibe Agent. Cela identifie l’auteur du commit Git, **pas** l’outil qui a généré le HTML ni le runtime cible.
- **CONFIRMÉ :** 146 commits étaient accessibles toutes références confondues lors de l’inspection. Les recherches ciblées `-S`/`-G` n’ont pas trouvé d’introduction ultérieure du runtime : il existait dès le commit initial.
- **CONFIRMÉ dans l’inventaire des chemins historiques :** aucun `package.json`, `firebase.json`, `.firebaserc`, `firestore.rules`, configuration Supabase/Appwrite ou SDK backend n’apparaît. Les fichiers non suivis locaux ne sont pas couverts par cette conclusion historique.
- **CONFIRMÉ :** l’ancien `netlify.toml` du commit `82539d24e97861d9abb4c7c59cd31b2ef1c9f367` ne contient que `publish = "."` et des règles de cache. Il est supprimé dans `eada15c11ea407e6f6d2256ecf0430e81df3b04f`. Il ne déclare aucun runtime.
- **CONFIRMÉ :** `_headers` actuel ne contient que `Cache-Control: no-cache` pour `/*` et `/sw.js`. `index.html:6` effectue une redirection `meta refresh` vers `FlamQuiz-vivante.html`.

### 3.3 Rapports antérieurs consultés

- `reports/M110/RESULTAT.md`, section 4 : contrats `sample`, `user`, `db` cartographiés ; aucune injection trouvée ; fournisseur inconnu.
- `reports/M111/RESULTAT.md`, `M111-01.md` et `M111-02.md` : dépendance au runtime et cache/reprise distant non documentés ; simulations seulement.
- `reports/M112/M112-01.md`, lu depuis `vibe/m112-environnement-vibe-b6438e` : audit Vibe/GitHub, pas d’identification du runtime applicatif ; avertissement sur les inventaires Git lourds dans un clone `blob:none`.
- `reports/M113/M113-01.md` : persistance IndexedDB locale et exclusion des photos/secrets ; ne documente pas le fournisseur distant.
- `reports/M117/M117-01.md` et `tests/M117/runtime-fictif.js` : runtime synthétique isolé pour les tests, sans réseau.
- `reports/M120/M120-01.md` et `reports/M121/M121-01.md` : runtime, IA, base et authentification inconnus ; M121 identifie seulement des artefacts statiques à sa date de mesure.
- `reports/M135/M135-01.md`, `reports/M137-SYNC/M137-SYNC-01.md` et `reports/M138/M138-01.md` : risques client et architecture cible, sans preuve du fournisseur.
- `docs/ARCHITECTURE.md`, section 3.3 : indique déjà explicitement que le nom `window.claude` ne démontre ni Anthropic ni un modèle Claude.

## 4. Sources publiques et documentation

### 4.1 Documentation officielle consultée

| Source officielle | Ce qu’elle confirme pour la plateforme générale | Ce qu’elle ne prouve pas pour Flam’Quiz |
|---|---|---|
| [What are artifacts and how do I use them?](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them), sections « Artifacts that use Claude » et « Store data in an artifact » | Des artefacts appellent Claude sur l’infrastructure Anthropic ; l’utilisateur se connecte avec son compte et utilise sa propre instance ; pas de clé API ; usage imputé au plan de chaque utilisateur ; stockage personnel ou partagé ; limites générales annoncées | Que Flam’Quiz est un artefact, son plan, son modèle, son mode de stockage, ses règles ou son contrat de runtime |
| [Share artifacts](https://support.claude.com/en/articles/9547008-share-artifacts) | Parts privées/par lien/invitation ; les fonctions Claude et connecteurs peuvent être indisponibles sans connexion ; les données stockées peuvent être partagées selon le mode | Le mode de partage réel de Flam’Quiz et les droits de chaque famille |
| [Use Explore to find and make your own artifacts](https://support.claude.com/en/articles/18944521-use-explore-to-find-and-make-your-own-artifacts) | Dans les artefacts publics, sauvegarde et fonctions live peuvent être limitées ; une copie personnelle peut avoir un stockage distinct | Le comportement de l’URL Flam’Quiz et la possibilité de copier ses données |
| [Export your Claude data](https://support.claude.com/en/articles/9450526-export-your-claude-data), section « Artifacts in your export » | L’export de compte liste des liens ; il exclut texte, fichiers, données sauvegardées, commentaires et versions des artefacts ; un download peut aussi exclure les données ; l’import/migration entre comptes personnels n’est pas supporté | L’existence d’un export applicatif Flam’Quiz ou d’une sauvegarde indépendante |
| [Install an artifact as an app](https://support.claude.com/en/articles/18516354-install-an-artifact-as-an-app) | Une app installée reste le même artefact, nécessite en ligne et connexion Claude Desktop ; les apps installées ne sont pas disponibles sur web/mobile dans les limites documentées | La compatibilité de Flam’Quiz avec Chrome Android, Samsung Internet ou Safari iOS |

**Limites chiffrées générales, non transposables automatiquement :** la documentation annonce par défaut 100 Mo et 25 000 documents pour le stockage d’un artefact, 20 Mo et texte seul pour les artefacts legacy, ainsi que des limites distinctes pour les fichiers uploadés. Le plan, le type d’artefact et le contrat de Flam’Quiz sont inconnus. Ces chiffres ne sont **pas** des limites démontrées de `sample.json` ou des photos.

### 4.2 Tickets du dépôt officiel `anthropics/claude-code`

Ces tickets sont des **signalements utilisateurs**, pas des garanties documentées. Leur fermeture pour inactivité ou parce qu’ils ne concernent pas le CLI ne démontre ni correction ni invalidité technique.

| Ticket | Indice confirmé | Portée et réserve |
|---|---|---|
| [#94426 — Artifact db capability, live sync](https://github.com/anthropics/claude-code/issues/94426) | Un utilisateur cite le contrat `0.2.49`, `db.d.ts`, `claude.use("db")`, `collection().get()`, `onSnapshot`, `set()/update()` et une version incrémentée | Il rapporte des lectures obsolètes après rechargement. Comportement non reproduit ici ; aucune garantie CAS ou ordre établie ; fermé pour inactivité |
| [#93261 — reads/writes silently fail](https://github.com/anthropics/claude-code/issues/93261) | Capacité `db` déclarée et lectures via `window.claude.use('db')` | Il rapporte des lectures vides et pertes après refresh. Non reproduit ; fermé pour inactivité |
| [#102232 — `claude.use("sample")` resolves to null](https://github.com/anthropics/claude-code/issues/102232) | `window.claude` existe sur une page claude.ai ; capacité `{"sample":{}}`, contrat `0.2.77` | Il rapporte `null` sur un plan Team. Cela illustre que présence de l’objet et accord de capacité peuvent être distincts ; aucun cas Flam’Quiz |
| [#109593 — Artifact gallery](https://github.com/anthropics/claude-code/issues/109593) | Vocabulaire `db`/`user`, `claude.use('db')`, contrat `0.2.96` | Surtout un bug de vignette ; indice faible de concordance, aucune sémantique de base |
| [#118598 — capabilities in same-origin sub-pages](https://github.com/anthropics/claude-code/issues/118598) | Un utilisateur mesure l’injection de `window.claude` dans un iframe, `use()` à `null`, propriété non modifiable, contrat `0.2.111` | Mécanisme probable d’injection par document et grant séparé. Flam’Quiz utilise une `meta refresh`, pas un iframe : applicabilité inconnue ; ticket fermé comme hors CLI |

### 4.3 Indices tiers, non utilisées comme preuve officielle

- [qjoly/vitrine PR #17](https://github.com/qjoly/vitrine/pull/17) décrit une implémentation compatible avec « claude.ai's sample API » : `claude.use('sample')`, `sample.json`, `onText`, images et `signal`. Cela renforce la concordance lexicale, mais ne prouve rien sur le backend de Flam’Quiz.
- [Guardian38/humanLearningClinic issue #15](https://github.com/Guardian38/humanLearningClinic/issues/15) cite une règle de publication d’artefacts demandant `<meta name="claude:search">`. C’est une source tierce ; le meta de Flam’Quiz reste seulement un indice.
- Les tickets officiels citent des types `db.d.ts` et des « runtime contracts » `0.2.x`, mais ces déclarations et leur documentation complète n’ont pas été trouvées dans les sources publiques consultées. Il faut les obtenir depuis l’environnement de publication, sans secrets.

## 5. Cartographie des responsabilités

### A. Runtime

| Question | Statut | Conclusion et preuve | Reste à vérifier |
|---|---|---|---|
| Origine de `window.claude` | **PROBABLE** | Hôte claude.ai Artifacts ; concordance du meta, des APIs, codes d’erreur et tickets officiels | URL d’artefact et observation dans le navigateur réel |
| Mécanisme d’injection | **PROBABLE** | Injection hôte par document avec capacités accordées séparément ; ticket #118598 et absence d’SDK dans le dépôt | Descripteur de propriété, iframe/top-level, contrat et version exacts |
| Environnement d’exécution | **INCONNU pour Flam’Quiz** | claude.ai web/Desktop/mobile sont des environnements généraux documentés | Environnement réellement utilisé par les familles |
| Déclaration `sample/db/user` | **INCONNU** | Les tickets montrent une déclaration externe de capacités ; aucune déclaration trouvée dans le dépôt | Manifeste de publication et configuration de l’artefact |
| Cycle de vie | **INCONNU** | Documentation générale : artefact privé par défaut, publication/partage, app installée liée au même artefact | Version publiée, mises à jour, suppression, reprise et comportement hors ligne |
| Cloudflare/GitHub Pages/Netlify | **CONFIRMÉ : hôtes statiques seulement dans les preuves disponibles** | M121 et configurations du dépôt | Ils ne fournissent pas, à eux seuls, les capacités `sample/db/user` |

### B. Intelligence artificielle

| Question | Statut | Conclusion et preuve | Reste à vérifier |
|---|---|---|---|
| Fournisseur réel | **PROBABLE** | Anthropic si le runtime claude.ai Artifacts est confirmé ; documentation « Artifacts that use Claude » | Preuve directe de l’artefact et de ses appels |
| Modèle | **INCONNU** | Aucun modèle n’est passé dans `sample.json` à `FlamQuiz-vivante.html:2028` | Modèle/routes choisis par la plateforme, le plan et le contrat |
| API/authentification | **PROBABLE** | Pas de clé API pour les artefacts AI-powered ; compte Claude de l’utilisateur selon documentation générale | Jetons gérés par l’hôte, consentement, expiration et erreurs réelles — sans les copier |
| Quotas/coûts | **CONFIRMÉ pour le principe général, INCONNU pour Flam’Quiz** | Usage compté sur le plan de chaque utilisateur ; aucun coût pour le propriétaire de l’artefact selon la page générale | Plan des familles, limites `sample.limits`, coût réel et politique d’usage |
| Erreurs | **CONFIRMÉ côté client** | Codes gérés à `FlamQuiz-vivante.html:1995-2002` ; tickets publics de `null` et capacités refusées | Signification officielle et comportement actuel |
| Photos/confidentialité | **INCONNU** | Images transmises à `sample.json` ; aucune politique de rétention applicable identifiée | Durée, région, journalisation, entraînement, suppression et sous-traitants |

### C. Persistance

| Question | Statut | Conclusion et preuve | Reste à vérifier |
|---|---|---|---|
| Fournisseur de service | **PROBABLE** | Stockage d’artefacts claude.ai si le runtime est confirmé | Confirmation de l’artefact et du mode personal/shared |
| Technologie de base | **INCONNU** | Aucune preuve Firebase/Supabase/Appwrite ou autre | SGBD, SDK, endpoints, région et sous-traitants |
| Nature du stockage | **PROBABLE** | Documents persistants entre sessions, personnels ou partagés selon documentation générale | Schéma réel `data/users/<userId>` et comportement des documents |
| Sémantique de `set()` | **INCONNU** | Le client attend une promesse puis confirme localement | Remplacement/fusion, accusé, durability, erreur et retry |
| Transactions/CAS | **INCONNU** | Aucun contrat accessible ; un ticket mentionne seulement un champ `version` incrémenté | Transaction atomique, révision attendue, rejeu et reçu idempotent |
| Snapshots | **INCONNU avec signal de risque PROBABLE** | Client attend `docs/data/metadata.fromCache` ; tickets #94426/#93261 rapportent fraîcheur et persistance défaillantes | État initial faisant autorité, ordre, monotonicité, cache, `hasPendingWrites`, reprise |
| Cohérence/reprise | **INCONNUE** | M137 a reproduit des risques avec un serveur fictif, pas avec ce backend | Panne après écriture, réponse perdue, reconnexion et multi-appareils réels |

### D. Identité et sécurité

| Question | Statut | Conclusion et preuve | Reste à vérifier |
|---|---|---|---|
| Fournisseur d’identité | **PROBABLE** | Compte Claude selon documentation générale des artefacts AI-powered | Correspondance exacte de `user.id()` avec compte, artefact ou pseudonyme |
| Authentification réelle | **INCONNU pour Flam’Quiz** | Seul `user.id()` est appelé à `FlamQuiz-vivante.html:2905` | Parcours de connexion, session, MFA, expiration et comportement anonymes |
| Isolation des utilisateurs | **PROBABLE pour le stockage personnel général, INCONNU pour Flam’Quiz** | La documentation dit que les entrées personnelles sont séparées, mais précise qu’un propriétaire/éditeur peut modifier l’artefact pour les lire | Mode de stockage et règles effectives ; ne pas assimiler séparation fonctionnelle et frontière de sécurité absolue |
| Isolation de plusieurs profils enfants | **NON DÉMONTRÉE ; absence côté client Confirmée** | `PROFIL='p1'` et scope IndexedDB local ; chemin distant sans `profileId` | Règles serveur et modèle compte parent/profils enfants |
| Règles d’accès | **INCONNU** | Aucune règle accessible dans le dépôt ou la documentation publique consultée | Lecture/écriture par utilisateur, profil, rôle et artefact ; tests négatifs |

## 6. Comparaison avec les garanties M138

| Garantie M138 | Statut de la garantie | Preuve disponible | État du client Flam’Quiz / conséquence |
|---|---|---|---|
| Transactions atomiques ou CAS | **INCONNUE** | Aucun contrat officiel accessible ; champ `version` seulement rapporté dans un ticket | `.set()` sans `baseRevision` ; bloquant pour P0 |
| Idempotence des opérations | **INCONNUE** | Aucun `operationId`, reçu ou déduplication documenté | Retry client potentiellement répété ; bloquant |
| Contrôle des révisions | **INCONNU** | Indice faible d’un champ `version` dans le ticket #94426, sans sémantique garantie | Aucun `baseRevision`/`lastSeenRevision` distant exploité |
| Ordre et fiabilité des snapshots | **INCONNUE ; risque PROBABLE** | Tickets #94426/#93261 non reproduits ; pas de contrat d’ordre public trouvé | `metadata.fromCache` utilisé, mais pas de révision monotone ; à tester impérativement |
| Isolation `userId` | **PROBABLE pour le mode personnel général ; INCONNUE pour Flam’Quiz** | Documentation générale et réserve sur les éditeurs | Mode de stockage et règles réels inconnus |
| Isolation `profileId` | **INCONNUE côté serveur ; NON DISPONIBLE dans le client actuel** | Chemin distant `data/users/<userId>` sans profil | Deux profils d’un même compte pourraient partager le distant ; à corriger seulement dans une mission autorisée |
| Authentification et règles d’accès | **PROBABLE pour le compte Claude général ; INCONNUE pour les règles** | Documentation de connexion générale ; aucune règle Flam’Quiz | Tests négatifs compte/profil indispensables |
| Gestion des conflits | **INCONNUE pour la plateforme** | Aucun mécanisme serveur documenté | Conservation locale partielle M113/M136, pas de résolution distante P0 |
| Export et restauration | **NON DISPONIBLE via l’export de compte pour les données sauvegardées ; INCONNU pour un export applicatif** | Documentation officielle : export de compte exclut les données d’artefacts et ne permet pas leur migration entre comptes personnels | Ne pas utiliser l’export Claude comme sauvegarde M138 ; export/restauration synthétique à prouver |
| Rétention et suppression | **INCONNUE pour Flam’Quiz** | Règles générales et cas legacy documentés, non transposables sans type d’artefact | Durée, backups, suppression, dépublication et photos à documenter |
| Limites et quotas | **CONFIRMÉE pour quelques limites générales ; INCONNUE pour Flam’Quiz** | Usage AI par plan ; stockage général 100 Mo/25 000 documents par défaut | Plan, contrat, `sample.limits`, photos et quotas réels inconnus |

**Conséquence :** les documents généraux ne ferment aucune des inconnues bloquantes de M138. Ils rendent la plateforme candidate crédible, pas validée.

## 7. Compatibilité avec l’architecture cible M138

### Points favorables conditionnels

- Si le runtime claude.ai est confirmé, il fournit déjà trois séparations logiques utiles : génération (`sample`), identité (`user`) et documents (`db`).
- La documentation générale prévoit un stockage persistant personnel ou partagé et une identité par utilisateur.
- Le client possède déjà une outbox IndexedDB locale M113 et une détection de conflits locale, qui pourraient être conservées dans une adaptation ultérieure autorisée.

### Blocages

1. **Verrouillage fournisseur fort :** le HTML appelle directement le runtime au lieu d’un adaptateur de domaine.
2. **Hébergeur statique insuffisant :** servir le HTML depuis Cloudflare ou GitHub Pages ne fournit pas les capacités de l’hôte d’artefact.
3. **Aucune preuve CAS/idempotence :** l’architecture P0 ne peut pas être garantie par le seul client si le serveur ne fournit pas transaction et reçu atomique.
4. **Profiles enfants non isolés dans le chemin distant :** `userId` seul ne suffit pas pour plusieurs enfants d’un même compte.
5. **Snapshots non contractuels :** les signalements publics de fraîcheur/persistance imposent des tests réels avant toute confiance.
6. **Sauvegarde indépendante absente :** l’export de compte Claude ne contient pas les données sauvegardées des artefacts.
7. **Confidentialité des photos non établie :** le fonctionnement général « sans clé API » ne dit pas où les images sont traitées ni combien de temps elles sont conservées.
8. **Compatibilité mobile non démontrée :** la documentation des apps installées exclut web/mobile pour ce mode ; cela ne préjuge pas des artefacts web, mais aucun support Chrome Android/Samsung Internet n’est prouvé pour ces capacités.

## 8. Conclusion : conservation ou migration

**Décision impossible avec les preuves actuelles.**

- **Conservation possible seulement sous conditions :** le propriétaire confirme l’artefact et son contrat ; les capacités requises existent dans la version utilisée ; les règles d’isolation et la confidentialité sont acceptables ; les tests M138 démontrent CAS ou une alternative atomique, l’idempotence, l’ordre des snapshots et l’export/restauration.
- **Conservation en l’état non recommandable pour une ouverture aux familles :** les garanties P0 ne sont pas démontrées et le profil enfant n’est pas isolé dans le chemin distant.
- **Migration ou adaptation probablement nécessaire** si l’exigence est un hébergement HTTP standard indépendant, une sauvegarde exportable et les garanties M138. Le client devra dans tous les cas être séparé du runtime par des adaptateurs ; aucun nouveau fournisseur n’est choisi ici.
- **Ne pas migrer sur la seule base de cette probabilité :** il faut d’abord éviter une migration destructive et inventorier les données réellement stockées dans l’artefact.

## 9. Étapes techniques nécessaires pour lever les inconnues

1. **Identification propriétaire, sans secrets :** fournir l’URL ou l’identifiant non sensible de l’artefact, l’environnement utilisé, le plan, la date de publication et le numéro de « runtime contract » affiché par l’éditeur.
2. **Contrat de capacités :** exporter ou copier les déclarations `sample`, `db`, `user` et les fichiers `db.d.ts`, `sample.d.ts`, `user.d.ts` ainsi que la documentation `declare_capabilities` disponible dans l’éditeur. Ne fournir aucun jeton, cookie ou clé.
3. **Sémantique `db` :** faire confirmer par la documentation du contrat la sémantique de `set()`, `get()`, `onSnapshot()`, `metadata.fromCache`, les versions, les transactions/CAS, les reçus, les retries et les règles d’accès.
4. **Observation navigateur isolée :** sur un artefact de test et un compte jetable, relever `typeof window.claude`, le descripteur de propriété, le résultat de chaque `use()`, le top-level/iframe, les erreurs console et les domaines réseau **expurgés**. Ne copier ni cookies ni en-têtes d’autorisation.
5. **Vérification des URL statiques :** dans un navigateur réel et un profil jetable, déterminer si Cloudflare/GitHub Pages fournissent ou non `window.claude` et si `use('sample'|'db'|'user')` retourne un objet ou `null`.
6. **Tests M138 séparément autorisés :** utiliser exclusivement des données synthétiques pour CAS, double envoi, réponse perdue, snapshots anciens, deux appareils, changement de profil et accès croisé. Cette mission n’a exécuté aucun de ces tests.
7. **Export/restauration :** prouver sur une copie jetable un export complet des documents et une restauration ; ne pas supprimer, dépublier ou fermer le véritable artefact.
8. **Confidentialité et coûts :** obtenir la politique applicable aux photos, à la rétention, à la région, aux sous-traitants, aux quotas du plan et à l’usage par chaque famille.

## 10. Fichiers consultés et créés

### Principaux fichiers locaux consultés

- `FlamQuiz-vivante.html`, `index.html`, `_headers`, `sw.js`, `sw.template.js`, `update-client.js`.
- `tests/M117/runtime-fictif.js`.
- `coordination/REPORTING_POLICY.md`, `docs/README.md`, `docs/ARCHITECTURE.md`, `tools/README.md`.
- Rapports `m109`, `M110`, `M111`, `M112`, `M113`, `M117`, `M120`, `M121`, `M135`, `M137-SYNC`, `M138` selon les extraits listés en section 3.3.
- Historique ciblé du commit initial `04028ec…`, des configurations `82539d…`/`eada15c…` et des 146 commits accessibles, sans inventaire de tous les blobs.

### Fichier créé

- `reports/M138-RUNTIME/M138-RUNTIME-01.md` — présent rapport, local et non suivi.

Aucun fichier applicatif, test existant, configuration, rapport antérieur ou donnée utilisateur n’a été modifié.

## 11. Vérifications, tests et limites

### Vérifications réellement effectuées

- Lectures statiques ciblées du code, des configurations et des rapports.
- Recherches Git `-S`/`-G` et inventaire des chemins historiques, en lecture seule.
- Calculs SHA-256 du HTML de travail, de la version HEAD et du commit initial.
- Recherche statique d’injection, de SDK externes, de déclarations de capacités et de types de runtime : aucun match dans les fichiers applicatifs racine, hors script local `update-client.js`.
- Consultation de documentations officielles et de tickets publics listés en section 4.

### Tests non exécutés

- Aucun test unitaire ou fonctionnel de l’application.
- Aucun navigateur réel, IndexedDB natif ou Service Worker natif.
- Aucun appel `sample.json`, `set()`, `get()` ou `onSnapshot` sur le backend réel.
- Aucun test d’authentification, de quotas, de concurrence, de conflit, d’export ou de restauration.
- Aucun appareil Windows, Android ou iOS ; aucun dashboard authentifié.

**Résultat :** 0 test produit réussi, 0 test produit échoué, tous les tests fonctionnels non exécutés. Les vérifications documentaires et statiques ci-dessus sont réussies dans leur périmètre, mais ne valident pas le runtime.

### Problèmes et accès manquants

- Une page Claude Academy a retourné « too many redirects » ; son contenu n’a pas été utilisé et d’autres sources officielles ont été consultées.
- Une commande shell de recherche a été refusée par le validateur syntaxique avant exécution ; elle a été remplacée par une recherche Python locale sans effet de bord.
- Les déclarations `*.d.ts` et le contrat complet du runtime n’ont pas été trouvés publiquement.
- L’URL de l’artefact Flam’Quiz, son manifeste de capacités, son plan et son environnement d’exécution sont inaccessibles.
- Aucune preuve directe de l’injection chez un utilisateur Flam’Quiz n’est disponible.

## 12. Ressources système et incident

Le sandbox a été recréé pendant la mission. Les compteurs ne sont donc **pas comparables** aux 79 zombies historiques de M122 ; une nouvelle baseline a été établie.

| Relevé UTC | PID current/max | Mémoire current/max | Zombies | Commentaire |
|---|---:|---:|---:|---|
| Initial, 2026-12-27T14:31:14Z | 24/2357 (1,02 %) | 135516160/4236247040 (3,20 %) | 1 | Nouveau sandbox |
| Après lectures Git/documentaires, 14:34:47Z | 34/2357 (1,44 %) | 157159424/4236247040 (3,71 %) | 9 | 1 `sh`, 8 `git`, tous PPID 1 |
| Avant finalisation, 2026-12-27T14:36:55Z | 34/2357 (1,44 %) | 157425664/4236247040 (3,72 %) | 9 | Stable ; 8 `git` PPID 1 ; aucun Git/gh actif hors zombies |

- PID 1 observé : `sandbox-executo`, état `Ssl`, démarré à 14:28:26Z.
- Zombie initial : PID 76 `sh`, PPID 1, démarré à 14:30:55Z.
- Zombies Git : PID 372, 380, 388, 396, 404, 412, 420 et 468, tous PPID 1, démarrés entre 14:31:37Z et 14:31:57Z.
- **Association temporelle :** ces huit zombies sont apparus pendant le premier lot de lectures `git status`/`git log`. La causalité exacte, le parent initial et le responsable du réapage ne sont pas établis.
- Toutes nouvelles commandes Git ont été suspendues après ce constat. Aucun kill, signal, nettoyage, redémarrage ou modification de PID 1/hooks/configuration.
- Aucun seuil 70/80/90/95 % atteint.

## 13. Décisions réservées au propriétaire

1. Confirmer si Flam’Quiz a été créé/publié comme artefact claude.ai et fournir son environnement, son contrat et ses capacités, sans secrets.
2. Décider si la dépendance à une plateforme propriétaire est acceptable pour le produit et les familles.
3. Arbitrer le modèle compte parent/profils enfants, le mode de stockage personnel/partagé et les droits des éditeurs.
4. Définir les exigences de rétention des photos, d’export, de restauration, de suppression et de migration.
5. Autoriser séparément toute observation authentifiée, tout appel backend synthétique et tout test multi-appareils.
6. Décider ensuite seulement entre conservation conditionnelle, adaptation du backend actuel ou migration ; ne pas commencer M139 sur la base de ce rapport.

**Clôture :** plateforme claude.ai Artifacts probable avec indices forts ; runtime Flam’Quiz, fournisseur effectif, modèle, base, identité et garanties M138 non confirmés. Rapport exploitable pour demander les preuves manquantes, pas pour autoriser une conservation, une migration ou une ouverture aux familles.
