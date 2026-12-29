# P9-R6-A — Contrat technique des contrôles avant authentification

- **Date :** 2026-12-29
- **Branche :** `vibe/p9-r6-a-pre-auth-contract-634a74`
- **Base obligatoire vérifiée :** `vibe/p9-r5-guest-erasure-634a74` @ `08df85c36545fa3aeea0a17e5a79b44fe066d678`
- **Nature :** analyse et conception technique uniquement ; aucun changement applicatif, test ajouté, migration ou schéma modifié.
- **Statut :** proposition non implémentée. **P9 n’est pas déclarée conforme.** Aucune base légale, finalité juridique, notice, méthode de consentement, règle d’âge ou durée de conservation n’est choisie ici.

## 1. Méthode, lignée et labels

Lectures effectuées sur le HEAD R5 : `backend/src/guest-erasure.js`, `runtime/src/guest-erasure.js`, leurs tests L1, `tests/l3/p9_r5.test.js`, `runtime-app/test/integrated/p9-r5.e2e.test.js`, le rapport R5, puis les chemins réels de démarrage, Auth, enrôlement, conversion, génération IA, session, outbox, révocation et completions.

La préparation R4 et le rapport R4 sont les documents de préparation des contrôles pré-auth utilisés ici. La section « R6 — Effacement sélectif et anti-reset » du rapport R1 traite un sujet connexe mais distinct ; elle est reprise explicitement pour le quota après effacement, sans être confondue avec le présent lot R6-A. Aucun autre document de préparation R6-A autonome n’a été trouvé et aucun constat supplémentaire n’a été inventé.

Preuve de lignée importante : entre R4 final `911b8ec3421cfa1a36df43a6ae1c809785571c47` et R5 `08df85c…`, le diff est **vide** pour `runtime-app/src/main.js`, `runtime-app/index.html`, `runtime/src/{runtime,supabase-auth,api-client,claude-compat,quiz-session}.js`, `backend/src/{app,auth,ai-generations,completions}.js`, les migrations et les tests R4. Le run R5 **52519643294**, sur le HEAD R5 exact, est vert et rejoue les suites R3/R4/R5. Cela permet de confirmer statiquement les constats R4 tout en distinguant les mesures R4/R5 déjà établies des nouveaux risques seulement déduits du code en R6-A.

Labels :

- **[V]** fait vérifié directement dans le code ou les tests du HEAD R5 ;
- **[CI-R5]** comportement déjà mesuré par les preuves R4/R5 citées, non rejoué en R6-A ;
- **[R]** risque déduit d’un ordonnancement du code, non injecté dynamiquement en R6-A ;
- **[P]** contrat ou recommandation proposé, non implémenté ;
- **[ND]** non démontré sur R5 ;
- **[J]** décision juridique/produit externe requise.

Aucune stack ni aucun provider n’a été relancé pour cette mission documentaire. M171, postérieur à la base, n’est ni intégré ni modifié.

## 2. Constats R4 confirmés, infirmés ou à réexaminer sur R5

| Constat R4 | Statut sur R5 | Vérification et conséquence |
|---|---|---|
| Découverte initiale sans identité, mais pas zéro réseau | **Confirmé [V]** | `boot()` charge `/runtime-config.json` avant `getSession()` (`runtime-app/src/main.js:1125-1152`) ; `runtime-app/index.html:9-11` conserve preconnect et Google Fonts. Aucun gate local interactif isolé n’existe. La réception tierce n’a pas été retestée **[ND]**. |
| Clic invité : Auth anonyme puis appareil/snapshot avant bootstrap | **Confirmé [V][CI-R5]** | `main.js:197-207` appelle `signInAnonymously()` puis `loadFamily()` ; `runtime/src/runtime.js:37-52,113-116` fait `ensureDevice()` avant le snapshot. `backend/src/auth.js:173-223` enrôle réellement l’appareil. |
| La préparation créait une intention de conversion au clic | **Toujours inexact [V]** | Comme déjà corrigé dans le rapport R4, `storeConversionIntent(null)` supprime la clé ; il n’y a pas d’écriture d’intention à ce clic. |
| Session persistée restaurée puis `loadFamily()` direct | **Confirmé [V]** | `main.js:1144-1152` restaure la session et charge la famille. `runtime/src/supabase-auth.js:8-15` conserve `persistSession`, `autoRefreshToken` et `detectSessionInUrl`. L’absence de refresh sur un rechargement court R4 ne prouve toujours pas son absence dans tous les cas **[ND]**. |
| Aucun registre/gate P9 ; JWT + appareil suffisants pour le métier | **Confirmé [V]** | `backend/src/auth.js:84-170` établit Auth/device/famille/profil, sans politique P9. `backend/src/ai-generations.js:479-558` enchaîne registre/réservation/provider/finalisation sans décision de finalité. Aucun registre `purpose/notice/consent/rule` n’a été trouvé dans les migrations. |
| Contrôles Auth/device/scope existants autoritaires | **Confirmés, avec limite de révocation [V]** | Les contrôles de session, appareil, famille, profil et rôle sont toujours présents. R5 prouve aussi ancien JWT `401`, refresh `400/401` et ancienne outbox `401` après purge (`tests/l3/p9_r5.test.js:351-361`). La révocation distribuée a toutefois un risque de retry décrit en §7. |
| Outbox hors ligne durable et rejeu idempotent, sans réévaluation P9 | **Confirmé [V][CI-R5]** | `runtime/src/claude-compat.js:216-220,441` synchronise au retour `online` ; `prototype-local/.../offline-core.js:89-170` restaure puis envoie les opérations pending. `backend/src/completions.js` conserve les reçus/CAS mais aucune règle P9. |
| Refus, retrait, ancienne version et finalité A/B non exécutables | **Toujours exact [V]** | R5 ajoute des refus d’**effacement** (`adult_forbidden`, `operation_in_progress`, etc.), pas un registre de refus/retrait P9. Ces statuts ne doivent pas être réutilisés comme preuve de consentement ou de retrait. |
| Compatibilité R3+R4 non démontrée sur la lignée R4 | **Infirmé techniquement sur R5 [V][CI-R5]** | R5 réintègre sélectivement R3 et le run `52519643294` rejoue R3/R4/R5 avec succès. Cela clôt uniquement l’écart de lignée/test dans le périmètre exécuté, pas les questions juridiques ni une conformité P9. |
| R1/R6 connexe : effacement sélectif et anti-reset du quota | **Confirmé sur R5 [V], abus non testé [ND]** | Le quota est attaché à l’identité et supprimé avec elle ; `lockGuestAllocation()` attribue au nouveau profil `greatest(3, usage)` (`backend/src/guest-quota.js:32-64`). Aucun registre inter-identités anti-abus n’existe. Le test R5 prouve l’absence de collision d’IDs, pas l’impossibilité de recréer un crédit après purge. Toute trace anti-reset reste **[J]**. |
| Issue provider certaine (formulation M168 à revisiter) | **À réexaminer [V][R]** | Le commentaire `ai-generations.js:347-357` est exact pour la **publication atomique**, pas pour la divulgation externe. Un timeout peut suivre la réception provider. Seule `AI_REQUEST_ABORTED` est actuellement `outcome_unknown` ; timeout/réseau deviennent `failed_retryable` et permettent une reprise. |
| Point R5 nouveau : révocation SQL puis Auth et retry de sécurité | **À réexaminer [V][R]** | `backend/src/auth.js:549-562` révoque SQL puis appelle Auth. En cas d’échec Auth, un retry passe par `authorize()` et peut être bloqué par le statut déjà révoqué avant de retenter `admin.signOut`. Aucun test d’injection de cette panne n’a été trouvé **[ND]**. |
| Effacement R5 comme primitive de cycle de vie | **Confirmé, sans gate P9 [V]** | Purge transactionnelle et nettoyage navigateur scopé existent, mais le service n’est importé ni par `createApp` ni par le runtime applicatif ; les routes testées restent `404` (`tests/l3/p9_r5.test.js:276-300`). |

**Aucun constat central R4 sur l’absence de gate n’est infirmé par R5.** R5 améliore l’effacement et la non-résurrection après purge, mais ne déplace pas la création Auth et ne crée aucune autorité de finalité.

## 3. Apports R5 à préserver et limites à ne pas effacer

### Garanties déjà démontrées [V][CI-R5]

- `backend/src/guest-erasure.js:31-267` utilise une transaction, un verrou consultatif de compte, des verrous de scope et un ordre de suppression couvrant les dépendances ; adulte, converti, périmètre ambigu et opération active sont refusés.
- Les générations `accepted`, `running`, `outcome_unknown` et les réservations bloquent la purge (`guest-erasure.js:126-150`) ; le test L3 avec provider simulé tenu en cours d’appel vérifie le refus pendant `running`, puis la purge après finalisation (`tests/l3/p9_r5.test.js:419-445`).
- `runtime/src/guest-erasure.js:271-324` ne nettoie qu’après `{ok:true, status:'purged'}` exact. `already_absent`, y compris avec `ok:true`, une erreur réseau ou un statut inconnu donnent `server_not_confirmed` sans suppression (`runtime/test/guest-erasure.test.js:109-126`).
- Le nettoyage couvre Auth/web storage, IndexedDB, caches et Service Workers par scope ; un échec donne `local_incomplete`, jamais un faux succès.

### Limites qui deviennent des exigences R6

1. **Confirmation perdue après commit.** Après suppression des identités, `guest-erasure.js:49-53` retourne `already_absent` sans pouvoir distinguer « jamais existé » de « déjà purgé ». C’est une limite explicitement consignée dans le rapport R5, §9.1.
2. **Retry après nettoyage partiel.** Si un premier nettoyage confirmé supprime certains stockage puis échoue sur IndexedDB, il retourne `local_incomplete`. Au retry, le serveur retourne `already_absent` et `cleanupGuestBrowser()` sort avant toute nouvelle suppression (`runtime/src/guest-erasure.js:286-290`). Les tests couvrent séparément `already_absent` et IndexedDB bloqué, pas cette séquence combinée **[V][R][ND]**.
3. **Onglets ouverts.** Le rapport R5 exige de quiescer/fermer les pages. Une suppression IndexedDB bloquée est détectée, mais un onglet tiers peut recréer des données locales après le nettoyage ; le module ne peut pas le garantir à lui seul **[R]**.
4. **Systèmes externes.** Provider, backups, logs distants, autres appareils et stockages tiers ne sont pas effacés ni réconciliés par R5.
5. **Pas d’exposition.** Aucune route ou UI R5 ne doit être ajoutée par R6-A/B/C ; une éventuelle intégration future exige une autorisation produit/juridique distincte **[J]**.

## 4. Cartographie des opérations et points de contrôle

Les opérations ci-dessous sont des **classes techniques [P]**, pas des finalités juridiques approuvées. Leur correspondance avec une finalité, une base légale et une notice reste **[J]**.

| Opération et comportement R5 [V] | Effet distant/local à contrôler | Contrôle préalable recommandé [P] |
|---|---|---|
| Découverte et `boot()` : config same-origin, Google Fonts, création du client Auth | Lecture config/ressource tierce, initialisation AutoRefresh, stockage de session | Si un mode découverte isolé est approuvé : aucun client Auth, appel métier ou ressource tierce avant le gate ; ressources et stockages inventoriés. Sinon, état fermé `not_configured`. |
| Première identité invitée : `signInAnonymously()` immédiat | `POST Auth /signup`, utilisateur anonyme et session persistée | Gate client avant tout appel Auth. Le backend applicatif ne peut pas annuler rétroactivement ce signup ; un contrôle Auth provider/gateway direct reste à étudier **[ND][J]**. |
| Enrôlement appareil et `ensureDevice()` avant même des GET | Insertion `devices` + `session_devices`, identifiant local global | Gate client **avant `ensureDevice()`**, pas seulement avant le POST ; politique serveur dans la transaction d’enrôlement. Une lecture/recovery ne doit pas enrôler silencieusement. |
| Bootstrap invité/profil | Famille, profil, agrégats, lien invité, allocation, état `guest_active` | Information/parcours approuvé côté client ; décision serveur dans la même transaction et sous les mêmes verrous avant toute mutation. Rejeu idempotent soumis à la même réévaluation. |
| Session restaurée, refresh, second onglet | Snapshot, quota, documents, refresh Auth possible, reprises automatiques | Préflight minimal sans mutation métier avant `loadFamily()` ; décision serveur à chaque requête. Différer ou qualifier explicitement AutoRefresh ; ne jamais assimiler JWT restauré à un grant P9. |
| Reprise de quiz, snapshots, documents, progression | Lectures distantes, CAS, écriture `session-quiz`, marqueur `cleared` | Réévaluation lecture et écriture selon la règle approuvée. Reprise locale uniquement si ce traitement local est approuvé ; serveur autoritaire au retour réseau. |
| Conversion : intention, e-mail Auth, statut, finalisation | `conversion_intents`, appel Auth externe/e-mail, révocation d’anciennes sessions, transfert quota, changement adulte | Gates distincts avant intention/appel Auth et avant finalisation/transfert. L’OTP/e-mail reste une preuve technique B1/B2, pas un consentement global **[J]**. Réconcilier toute réponse externe perdue. |
| Génération IA et recovery | Pending local/fingerprint, réserve quota, images au provider, publication/document/débit | Gate avant traitement photo/pending si requis ; serveur avant réserve, **immédiatement avant dispatch provider**, et avant publication/débit. Recovery GET et quota classés explicitement, sans enrôlement implicite. |
| Complétion offline et rejeu outbox | Écriture IndexedDB locale, restore snapshot, POST completion, reçu/progression | Gate avant `completeOffline()` si l’écriture locale est protégée. Version de règle dans l’opération ; au retour réseau, préflight puis lecture du statut/reçu avant tout renvoi aveugle. |
| Logout, révocation device/session | Révocation SQL puis Auth, suppression locale du token/device | Chemin de **sécurité indépendant des grants de finalité**. Ne jamais bloquer la réduction d’accès par `not_configured`. Distinguer logout local, révocation serveur confirmée et réconciliation incertaine. |
| Effacement R5 serveur/navigateur | Purge Auth/PostgreSQL puis suppressions locales multiples | Appelant interne autorisé séparément **[J]** ; blocage des opérations actives/incertaines ; confirmation propre à l’opération et au scope avant cleanup. Jamais de suppression locale sur `already_absent`. Aucune route/UI en R6-A. |
| Nouvel invité après purge | Nouveaux IDs serveur prouvés sans collision, mais ancien `flamquiz.device-id.v1`/outbox potentiellement présent et nouveau crédit guest possible | Bloquer la création tant que l’ancien scope local n’est pas réconcilié, ou créer un namespace strictement nouveau sans supprimer l’ancien. Ne jamais réutiliser ancien device/outbox/profil. Ne pas résoudre le reset de quota par une trace cachée **[R][J]**. |

## 5. Contrat technique commun recommandé [P]

### 5.1 Trois autorités à ne pas confondre

1. **Indice client pré-auth (`client-hint`)** : empêche l’UI d’appeler Auth/réseau tant que le prérequis approuvé n’est pas satisfait. Il est toujours non autoritaire et `not_configured` par défaut. Un booléen `p9Accepted`, un localStorage ou un champ forgé ne suffit jamais.
2. **Décision serveur (`server`)** : seule autorité pour une opération backend. Le sujet, la session, l’appareil, la famille, le profil, la règle et la preuve sont dérivés côté serveur ; les identifiants client ne sont que des indices à vérifier.
3. **Autorisation d’opération (`operation-lease`)** : pour une intention longue/outbox/provider, lie la décision au sujet, à l’opération, au hash du contenu et à la version de règle. Elle est réévaluée avant dispatch externe et avant commit final ; ce n’est pas un jeton de consentement mutable dans le JWT.

Les contrôles AuthN/AuthZ existants restent obligatoires et cumulatifs. Logout/révocation/réconciliation de sécurité forment un quatrième chemin séparé : ils ne doivent pas être refusés parce qu’une finalité marketing/IA est `not_configured`. L’effacement reste une primitive interne soumise à son propre appelant autorisé **[J]**.

### 5.2 Structures minimales, sans schéma imposé en R6-A

```text
RuleRef {
  purposeId,                 // identifiant stable issu du registre approuvé, jamais du texte libre client
  ruleVersion,               // version exacte évaluée
  operation                  // operation technique couverte par cette version
}

SubjectScope {
  preIdentityIntentId?,      // scope local aléatoire avant Auth ; aucun accountId inventé
  accountId?, sessionId?, deviceId?, familyId?, profileId?
                            // après Auth : valeurs dérivées/vérifiées par le serveur
}

AuthorizationQuery {
  subject: SubjectScope,
  operation,
  operationId,               // intention idempotente stable
  payloadHash,               // même contenu = même intention ; baseRevision exclue si déjà prévu
  clientRuleVersion?         // indice UX seulement, jamais une autorisation
}

AuthorizationDecision {
  authority: "server" | "client-hint",
  state: "not_configured" | "not_required" | "required" | "granted"
       | "denied" | "withdrawn" | "stale" | "unknown",
  purposeId,
  ruleVersion,
  requiredRuleVersion?,
  allowed,                   // true seulement pour granted courant ou not_required explicite versionné
  reasonCode,
  retryable,
  evidenceRef?,              // référence serveur minimale, jamais une preuve brute dans le client
  evaluatedAt
}

OperationAuthorization {
  operationId,
  subject: SubjectScope,
  operation,
  payloadHash,
  purposeId,
  ruleVersion,
  state,
  externalDispatch: "not_sent" | "sent" | "outcome_unknown" | "reconciled",
  attempt
}
```

Règles d’état :

- `not_configured` est l’état initial et **toujours bloquant**. `not_required` n’est acceptable que s’il résulte d’une décision explicite, approuvée et versionnée **[J]**.
- `required` signifie règle applicable mais preuve/prérequis absent ; `granted` est lié au scope, à l’opération et à la version, pas à tout le compte.
- `denied` et `withdrawn` bloquent les nouveaux traitements concernés. `stale` bloque tant que la nouvelle version n’a pas été réévaluée. `unknown` (registre inaccessible, réseau, réponse ambiguë) ne devient jamais `granted` par défaut.
- Une nouvelle version rend les anciennes décisions `stale` pour les nouvelles opérations. Le sort des opérations déjà acceptées/appliquées et des données existantes dépend d’une politique de transition approuvée **[J]**, pas d’une suppression automatique déduite du code.
- La preuve minimale reste côté serveur : scope, finalité technique, versions, acteur/rôle si approuvé, décision et horodatages nécessaires. Jamais token, image, prompt brut, pièce d’identité ou date de naissance complète dans cette enveloppe.

### 5.3 Refus commun fail-closed

| Situation | Code/HTTP proposé [P] | Effet obligatoire |
|---|---|---|
| Règle absente | `P9_RULE_NOT_CONFIGURED`, 403 | Aucun Auth initié par l’UI, aucun enroll/bootstrap/mutation/réserve/provider ; configuration requise. |
| Prérequis absent ou refus | `P9_AUTHORIZATION_REQUIRED` / `P9_AUTHORIZATION_DENIED`, 403 | Aucune nouvelle opération dans le scope refusé. |
| Retrait | `P9_AUTHORIZATION_WITHDRAWN`, 403 | Blocage serveur immédiat des nouveaux traitements concernés ; pas d’effacement automatique non arbitré. |
| Ancienne version | `P9_RULE_VERSION_CHANGED`, 409 | Pas de rejeu automatique ; réautorisation explicite à la version requise. |
| Même operationId, contenu/scope différent | `P9_OPERATION_CONFLICT`, 409 | Aucun écrasement ni nouvelle mutation ; conservation pour investigation. |
| Politique indisponible/réponse inconnue | `P9_AUTHORIZATION_UNAVAILABLE`, 503 ou erreur locale `P9_AUTHORIZATION_UNKNOWN` | Fail closed, conservation de l’intention, aucune assimilation à un grant ; retry seulement après nouvelle évaluation. |

La réponse contient seulement les codes, `purposeId`, versions requise/courante, `operationId` et `retryable`. Elle ne contient ni notice brute, preuve sensible, token, image, prompt ou détail SQL. Pour une opération déjà acceptée avant un changement de règle, le refus interdit tout **nouvel** effet ; il ne prétend pas annuler un effet externe déjà produit.

## 6. Scénarios de reprise précis [P]

### 6.1 Session restaurée

1. Lire la session persistée sans appeler `loadFamily()`, `ensureDevice()`, quota, documents ou synchronisation.
2. Évaluer la règle courante via un préflight minimal sans mutation métier. Si AutoRefresh peut partir avant cette étape, le différer ou le qualifier par une règle de sécurité approuvée ; son silence sur un test court ne suffit pas.
3. N’ouvrir le snapshot que si le préflight et la politique serveur l’autorisent. Le backend réévalue de toute façon Auth, session/device, scope, règle et version à chaque requête.
4. Règle absente/ancienne/indisponible : écran bloqué, zéro mutation et zéro reprise outbox. Ancienne session effacée : conserver le `401`, ne créer aucune identité de remplacement automatique.

### 6.2 Onglet secondaire et concurrence entre onglets

- Chaque onglet peut avoir son client Auth, son AutoRefresh et ses listeners `online` ; le stockage est partagé. Un `tabId` sert au diagnostic, jamais à l’autorisation.
- Réévaluer au boot, au retour au premier plan, au retour réseau et avant chaque opération. `BroadcastChannel`/événements storage peuvent invalider l’UX, mais sont des indices non autoritaires.
- Le serveur sérialise par compte/session/profil/opération. Même `operationId` + même hash : au plus une application, l’autre reçoit un doublon après réévaluation. Même ID + hash différent : conflit, aucune mutation.
- Un onglet ne marque jamais une opération comme acquittée sur la seule foi de l’UI d’un autre onglet : seul un reçu serveur scopé le permet.
- Si le retrait survive entre deux requêtes, l’ordre des verrous détermine quelle opération était déjà appliquée ; l’autre est bloquée. Le premier effet n’est pas rétroactivement nié et son sort suit la politique de transition **[J]**.

### 6.3 Reprise offline et outbox

- N’appeler `completeOffline()` que si la création de cette donnée locale est approuvée. Sinon, ne pas transformer le mode hors ligne en contournement du gate.
- Chaque entrée outbox porte `operationId`, scope, `payloadHash`, `purposeId`, `ruleVersion` et état local. Le booléen client n’est pas une preuve serveur.
- Au retour réseau : préflight de la version courante, puis lecture du statut/reçu de l’opération **avant** tout POST aveugle. Une réponse perdue peut suivre un commit.
- Version ancienne/retrait/indisponibilité : marquer `blocked`/`stale`, préserver l’entrée et ne rien renvoyer. Ne pas supprimer l’outbox automatiquement.
- Rejouer le même ID seulement après autorisation courante et réconciliation ; ne jamais en créer un nouveau pour contourner le gate. Le marqueur `cleared` de `quiz-session` suit la même réévaluation pour éviter sa résurrection.

### 6.4 Opération déjà envoyée au fournisseur

1. Sous les verrous compte/session/profil/opération, réévaluer session et règle puis passer `accepted → dispatch_authorized`. C’est nécessaire car le `markRunning()` actuel (`ai-generations.js:219-230`) ne revérifie pas la session entre `beginGeneration()` et l’appel provider.
2. Enregistrer l’attempt puis `externalDispatch=sent` immédiatement avant le fetch ; une interruption dans cette fenêtre reste conservativement `outcome_unknown`. Après dispatch, timeout, abort, 5xx ou réponse perdue : état de **divulgation externe inconnue** jusqu’à réconciliation ; ne pas conclure « rien n’a été transmis ».
3. Avant `completeGeneration`, réévaluer à nouveau session/règle/version sous verrou avant publication, document et débit. Un retrait bloque ces nouveaux effets SQL, mais ne rappelle pas les images déjà transmises.
4. Ne rejouer le même `generationId` + même hash qu’après réconciliation de l’attempt précédent et grant courant. L’idempotence provider éventuelle est **[ND]**. Ne pas changer d’ID pour obtenir un nouvel appel.
5. Conserver les blocages R5 sur `accepted/running/outcome_unknown`/réservations et les étendre à tout dispatch externe non réconcilié. La garantie M168 « pas de double publication » ne doit pas être présentée comme « pas de double divulgation ».

### 6.5 Purge R5 réussie mais confirmation perdue

Le comportement actuel est volontairement conservateur : `already_absent` ne déclenche aucun nettoyage. R6 doit résoudre la réconciliation **sans affaiblir cette règle**.

Contrat séparé proposé, distinct de `AuthorizationDecision` :

```text
ErasureConfirmation {
  operationId,              // même intention que la purge initiale
  subjectScopeRef,          // référence serveur au scope exact, sans identifiant client forgé
  status: "purged",
  confirmationRef,          // preuve serveur récupérable et idempotente
  ruleVersion?              // si une règle d’effacement approuvée existe
}
```

- Le service interne de réconciliation doit pouvoir restituer cette confirmation après perte de la première réponse et pendant les retries de cleanup, liée à l’opération et au scope exacts. Préférer un `operationId` aléatoire et une référence serveur contrôlée : ne pas transformer `subjectScopeRef` en HMAC, fingerprint ou identifiant anti-reset global par défaut.
- Sans cette preuve : `server_not_confirmed`, données locales restantes préservées, nouvelles opérations/identité bloquées et réconciliation manuelle approuvée. **Jamais de cleanup sur un simple `already_absent`, même `ok:true`.**
- Le même `confirmationRef` doit permettre de terminer un `local_incomplete` après fermeture de la base bloquée et de traiter plusieurs onglets du même scope. Les onglets doivent être quiescés ; une diffusion d’invalidation reste un indice.
- Tout tombstone, HMAC linkable, reçu ou durée de conservation associé est une décision **[J]**. Si aucune rétention minimale n’est approuvée, il n’y a pas de contournement technique honnête : conservation locale et procédure manuelle, pas faux succès.

### 6.6 Révocation et opération en vol

- Créer une intention de révocation durable et idempotent. Le backend refuse immédiatement les nouvelles opérations dès la révocation SQL, puis réessaie la révocation Auth **sans exiger une session encore active** pour atteindre ce retry.
- Distinguer `local_logout` (réduction locale possible) de `global_revocation_confirmed` et `revocation_unknown`. Ne jamais afficher « révoqué partout » après un échec Auth.
- Réévaluer la session immédiatement avant dispatch provider/conversion et avant finalisation. Une révocation après dispatch bloque la publication si possible, mais laisse une divulgation/externalisation à réconcilier et une réservation à libérer sans perdre de trace.
- Ce chemin de sécurité ne dépend pas d’un grant P9. Il ne doit pas non plus être confondu avec le cleanup R5, qui exige toujours une confirmation de purge exacte.

## 7. Dépendances, courses et résurrection

| Dépendance/course | Garantie actuelle [V] | Risque et invariant R6 [P]/[R] |
|---|---|---|
| Runtime → `ensureDevice()` → backend | L’enrôlement est idempotent et mono-appareil invité | Un GET peut enrôler avant le gate. Contrôler avant `ensureDevice()` et dans la transaction serveur. |
| Auth persist/AutoRefresh → nouveau JWT → registre session/device | JWT validé par Auth puis liaison device vérifiée | Refresh possible avant l’UI et nouveau sessionId. Différer/qualifier le refresh et réévaluer la liaison à chaque opération. |
| PostgreSQL : verrous compte → session → profil → opération | Les chemins AI/purge/completion utilisent déjà plusieurs de ces verrous | Conserver un ordre unique pour règle+mutation afin d’éviter deadlock et double effet. Toute politique doit participer à la même transaction. |
| IndexedDB outbox → snapshot → POST → reçu | Fingerprint, CAS, opération/attempt et reçus idempotents | Pas de version P9. Statut d’abord, règle courante avant rejeu, même ID/hash, jamais de nouvel ID de contournement. |
| Deux onglets → stockage partagé → listeners online | Transactions IndexedDB et reçus serveur existants | Indices UX périmés et double envoi possible. Invalidation locale + autorité serveur + tests deux onglets/retrait. |
| AI : transaction begin → appel provider hors transaction → transaction complete | Publication+document+completed+débit atomiques ; purge bloque running | Fenêtre entre begin et dispatch sans recheck session ; divulgation externe non rollbackable. Recheck pré-dispatch et pré-commit + état unknown. |
| Conversion : intention SQL → appel Auth externe → marquage pending | Les états de conversion bloquent déjà la purge R5 | E-mail/modification Auth possible malgré réponse perdue ou révocation intermédiaire. Attempt externe et réconciliation requis. |
| Révocation SQL → Auth | Le registre applicatif peut déjà bloquer le token | Panne Auth partielle et retry potentiellement bloqué par `authorize()`. Intention durable et retry sécurité indépendant du grant actif. |
| Purge R5 ↔ AI/conversion | Verrou compte et refus des états actifs/réservations | Étendre aux dispatch externes inconnus ; ne jamais purger pour faire disparaître une incertitude provider. |
| Cleanup R5 ↔ onglets/IndexedDB | Scope, allowlist et `local_incomplete` | Cleanup partiel puis `already_absent` peut figer les résidus ; onglet peut recréer. Confirmation récupérable par opération + quiescence + retry prouvé. |
| Nouvel invité ↔ ancien device/outbox local | Nouveaux IDs serveur sans collision testés | Clé device globale et ancien scope peuvent bloquer ou mélanger le nouveau parcours. Namespace strict ou blocage jusqu’à réconciliation, sans suppression sur absence. |

## 8. Décisions juridiques/produit toujours bloquantes [J]

1. Responsable de traitement, base légale et finalité de **chaque** classe d’opération ; distinction création Auth, profil, progression, appareil, IA, conversion, sécurité et effacement.
2. Public/âge, rôles enfant-parent, autorité parentale et méthode proportionnée de vérification. Login parent ou OTP ne vaut pas consentement global.
3. Textes de notice approuvés, versions, contenu d’un grant/refus/retrait et effet d’une nouvelle version sur les grants et données existants.
4. Existence et périmètre d’une découverte locale : stockage local autorisé, config, polices, logs, télémétrie et appels tiers acceptables.
5. Faisabilité et autorité du contrôle avant le premier `signup` anonyme direct chez le provider Auth ; un gate uniquement JavaScript ne constitue pas une frontière serveur.
6. Traitement des opérations hors ligne déjà en file après refus/retrait/changement de version : lecture, rejeu, conservation, suppression ou réautorisation.
7. Provider IA/conversion : régions, sous-traitants, rétention, réutilisation, suppression, idempotence et conduite à tenir après dispatch au résultat inconnu.
8. Preuve minimale et éventuel tombstone/reçu d’autorisation ou d’effacement, sa liaison au scope et sa durée ; comportement après perte de confirmation R5.
9. Anti-reset du quota après effacement : finalité, base, durée, information et recours de toute trace inter-identités. Ne pas conserver les allocations indéfiniment par effet de bord et ne pas introduire IP/HMAC/fingerprinting par défaut.
10. Autorisation de l’appelant interne R5, réconciliation manuelle et conditions de toute future exposition. Aucune route n’est implicite.
11. Logs, backups, autres appareils et fournisseurs externes : périmètre réel de révocation/effacement et preuves attendues.

Tant que ces arbitrages manquent, seuls des tests synthétiques avec règles `not_configured` peuvent être développés ; le parcours de production reste fermé.

## 9. Séquencement précis proposé

| Lot | Contenu et dépendances | Critère de sortie mesurable [P] |
|---|---|---|
| **R6-B — Autorité serveur et registre versionné** | À partir du présent contrat : mapping operation→purpose approuvé, registre de règles/preuves minimales, `AuthorizationDecision`, erreurs communes, `OperationAuthorization`, politique dans les transactions et contrôle des appels directs. Conception séparée de la révocation de sécurité et de la confirmation R5. Dépend de la validation minimale des règles utilisées dans les fixtures ; aucune finalité réelle inventée. | Appels directs sans règle/preuve refusés avant toute mutation/reserve/provider ; `not_configured` fermé ; versions A/B, refus, retrait, stale et unknown testés ; même ID/hash idempotent, ID conflit refusé ; ordre de verrous documenté ; aucune UI ni route R5. |
| **R6-C — Orchestration Auth, sessions et offline** | Découverte locale approuvée, gate avant `signInAnonymously()` et avant tout `ensureDevice()`, préflight de session restaurée, traitement d’AutoRefresh, onglets secondaires, version dans outbox et statut-avant-rejeu. Dépend de R6-B et des arbitrages discovery/offline. | Zéro Auth/device/mutation/tiers avant le gate approuvé ; session ancienne/refusée sans snapshot/quota/sync ; deux onglets ne dupliquent ni ne ressuscitent ; offline unknown ne devient jamais grant ; M166/M168/M169/B1/B2/R2→R5 verts. |
| **R6-D — Opérations externes et cycle de vie R5** | Recheck pré-dispatch/pré-commit AI, états de divulgation unknown, conversion externe, retrait/révocation en vol, réconciliation provider, confirmation R5 récupérable par opération, retry après cleanup partiel et multi-onglets. Dépend de R6-B/C et des décisions provider/rétention/effacement. | Timeout après dispatch sans double envoi aveugle ni purge pendant l’incertitude ; retrait avant commit sans nouvelle publication/débit ; purge+réponse perdue puis retry local aboutit seulement avec preuve scopée ; `already_absent` seul ne nettoie toujours rien ; ancien JWT/outbox refusé ; limites externes documentées. Aucune exposition R5 sans validation explicite. |

La validation L4/autres navigateurs reste un lot ultérieur distinct, seulement sur appareils réels et après stabilisation L1/L2/L3.

## 10. Conclusion R6-A

Le contrat recommandé est **fermé par défaut, versionné par opération et autoritaire côté serveur**, avec un indice client uniquement pour empêcher les appels prématurés. Il préserve les contrôles Auth/device/CAS/idempotence et les garde-fous R5, tout en traitant séparément sécurité, longues opérations externes et confirmation d’effacement.

Les points qui empêchent de passer directement à l’implémentation sont : contrôle réel du premier signup Auth, politique juridique par opération, sortie des opérations déjà dispatchées, réconciliation de révocation distribuée et preuve récupérable de purge sans suppression sur `already_absent`.

Ce rapport est le seul livrable de R6-A. Il ne modifie ni le runtime, ni le backend, ni Auth, ni la synchronisation, ni les données, ni M171. **P9 reste non déclarée conforme et toute implémentation R6-B/C/D attend les validations explicites du propriétaire.**
