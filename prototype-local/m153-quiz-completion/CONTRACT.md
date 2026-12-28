# Contrat M153 — noyau de fin de quiz hors ligne idempotent

## 1. Statut et portée

Ce contrat définit un prototype neutre, isolé et sans interface. Il ne modifie ni le HTML actif, ni V6, ni les prototypes Identity M149/M151. Il ne prétend ni intégrer ni exécuter le moteur V6 complet.

Le niveau de preuve visé est :

- L0 : revue statique des contrats, du code et des invariants ;
- L1 : tests Node déterministes avec des adaptateurs simulés et des données fictives.

Les niveaux L2 navigateur réel, L3 backend de test réel et L4 appareils réels ne sont pas atteints. Les doublures ne prouvent ni IndexedDB natif, ni Cloudflare D1, ni concurrence distribuée, ni authentification de production.

## 2. Identifiants et canonicalisation

### 2.1 Identifiants stables

- `operationId` identifie une opération de synchronisation dans le scope `(familyId, profileId)`.
- `attemptId` identifie une tentative métier dans le même scope. Il est indépendant de `operationId`, des métadonnées de transport, de `baseRevision` et de l’égalité JSON complète.
- `quizId` et `quizVersion` identifient la version du quiz dans le catalogue serveur du profil.
- Les identifiants sont des chaînes de 1 à 128 caractères correspondant à `^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$`. `quizVersion` accepte la même forme bornée.
- Le client doit conserver ces identifiants dans l’enregistrement durable local avant tout envoi. Un nouvel identifiant ne doit pas être généré à chaque retry.
- Le scope évite qu’un même `quizId` ou `attemptId` dans deux profils entre en collision. Il ne constitue jamais une preuve d’autorisation.

### 2.2 Charge métier canonique

La charge canonique `business` contient exactement :

```text
familyId, profileId, attemptId, quizId, quizVersion, answers[]
```

`answers[]` est trié par `questionId`. Chaque entrée contient seulement `questionId` et `choiceId`. Les doublons de question, questions inconnues, choix inconnus et questions manquantes sont refusés par le serveur.

Sont exclus de cette charge : `operationId`, `baseRevision`, dates client, état réseau, métadonnées de device et empreintes déclarées. `baseRevision` pourra donc être actualisé après restauration sans changer l’identité de la tentative.

Deux empreintes SHA-256 sont calculées sur la canonicalisation JSON à clés triées :

- `payloadHash = SHA-256(canonical(business))`, qui identifie le contenu métier de la tentative ;
- `operationFingerprint = SHA-256(canonical({operationId, business}))`, qui identifie l’opération.

SHA-256 est utilisé comme empreinte d’intégrité, pas comme signature, authentification ou preuve d’autorisation. Le serveur recalcule toujours ces valeurs ; celles du client ne sont jamais fiables.

## 3. Autorité et autorisation

Le seul credential accepté par le service simulé est `sessionToken`, résolu par `AuthorizationPort`. Le port retourne un principal serveur contenant `accountId`, `familyId`, `profileId`, `sessionId` et `deviceId`.

Pour chaque restauration et chaque opération :

1. le serveur résout la session active et l’autorisation explicite sur `profileId` ;
2. il dérive `familyId` et `profileId` du principal, pas d’un identifiant libre du navigateur ;
3. toute `familyId` fournie et différente est refusée ;
4. le quiz est rechargé dans le catalogue scopé `(familyId, profileId, quizId)` ;
5. une session inconnue, révoquée ou un profil étranger est refusé sans divulguer les données voisines.

Le noyau local est instancié pour un couple `(installationId, familyId, profileId)`. Un changement de profil actif utilise une autre instance et un autre scope de stockage. Conformément à DEC-030/DEC-031, la sélection libre entre profils ne réattribue jamais une opération : son `profileId` d’origine est capturé dans `business` et revérifié par le serveur lors de la synchronisation.

Les champs `score`, `correctCount`, `stars`, `starsAwarded`, `progress`, `total` ou une révision imposée par le client sont refusés. Le serveur calcule le score, les étoiles et la progression.

## 4. Ports de transaction

### 4.1 `ServerTransactionPort`

`transaction(scope, callback)` doit fournir un état isolé et ne publier qu’à la fin :

- toutes les lectures et écritures de l’opération appartiennent à la même transaction logique ;
- toute exception abandonne l’intégralité du brouillon ;
- la publication est atomique pour le scope ;
- deux transactions concurrentes sur le même scope sont sérialisées ou détectées par CAS ;
- les contraintes d’unicité `(scope, operationId)` et `(scope, attemptId)` sont imposées par le backend réel.

La transaction couvre ensemble : opération, tentative/résultat, événement de récompense, projection étoiles/progression, révision et reçu durable. Un verrou JavaScript local ne suffit pas pour un backend distribué. L’adaptateur simulé partage une file et des copies rollback uniquement pour les tests L1.

Pour D1 ou un autre backend, la version réelle devra démontrer une transaction sérialisable ou un CAS conditionné à la révision avec toutes les écritures et contraintes d’unicité dans le même batch atomique. Ce point reste L3.

### 4.2 `LocalTransactionPort`

La transaction locale couvre `outbox`, `receipts`, `cache`, `conflicts` et le compteur de séquence. Une interruption ne doit laisser aucun de ces éléments partiellement mis à jour.

L’adaptateur IndexedDB futur devra utiliser une seule transaction `readwrite` sur les object stores concernés pour enqueue, rebase, snapshot et ACK. Les transactions IndexedDB natives devront être testées entre onglets en L2. Web Locks peut optimiser la sérialisation mais ne remplace pas cette transaction.

Un fallback localStorage en lecture-modification-écriture sans CAS atomique est refusé par le noyau (`LOCAL_TRANSACTION_REQUIRED`). La doublure partagée ne prouve que le comportement L1 dans le processus de test.

## 5. Service serveur

### 5.1 Nouvelle acceptation

Dans l’ordre :

1. autoriser la session et normaliser la charge ;
2. recalculer `payloadHash` et `operationFingerprint` ;
3. rechercher l’opération puis la tentative déjà présentes ;
4. pour une opération nouvelle, exiger `baseRevision === revision` ;
5. charger le quiz scopé et vérifier sa version, ses questions, ses choix et son barème ;
6. calculer les points obtenus, le pourcentage et les étoiles avec la politique serveur ;
7. dans une seule transaction, ajouter l’historique, l’événement de récompense éventuel, reconstruire la projection, incrémenter une seule fois la révision et persiste le reçu ;
8. retourner le reçu et un snapshot cohérent après commit.

### 5.2 Replays et collisions

- Même `operationId` et même `operationFingerprint` après application : retour du reçu existant avec `duplicate=true`, aucune écriture métier.
- Même `attemptId` et même `payloadHash`, même avec un autre `operationId` : retour du reçu de tentative existant avec `duplicateAttempt=true`, aucun double résultat ou reward.
- Même identifiant avec contenu différent : réponse typée `OPERATION_ID_CONFLICT` ou `ATTEMPT_ID_CONFLICT`, jamais une erreur SQLite brute.
- `baseRevision` obsolète : `REVISION_CONFLICT` persistant avec `conflictId` stable au replay. Son inscription atomique avance une fois la révision du journal, sans modifier résultat, récompenses ou progression métier.
- Après restauration, le même contenu métier peut être rebased. S’il est accepté, l’ancien conflit reste dans l’historique et la révision n’avance que pour la nouvelle application.
- Une collision sur un identifiant déjà enregistré ne consomme aucune révision. Un nouveau conflit ou rejet persisté avance le journal une seule fois, sans trou et sans résultat, récompense, projection ou reçu métier partiel.

### 5.3 Validation et projection métier

Le serveur calcule `earnedPoints / maxScore`. Seules les tentatives `completed` et valides alimentent :

- l’historique complet, y compris les tentatives incomplètes éventuellement présentes dans les fixtures ;
- le meilleur pourcentage de référence par `quizId` ;
- la moyenne de chaque chapitre, à poids égal entre quiz distincts après conversion en pourcentage ;
- les identifiants de quiz terminés.

Les tentatives `incomplete` restent dans l’historique mais sont exclues du meilleur résultat et des moyennes. Une tentative moins bonne ne remplace pas le meilleur résultat. Les pourcentages et moyennes sont arrondis à six décimales pour des tests déterministes.

Les rewards sont des événements append-only scopés par `attemptId`. Le total est la somme de ces événements ; un snapshot ancien ou un retry ne peut ni le diminuer ni le compter deux fois. Les seuils de stars présents dans les fixtures sont une politique de prototype à faire valider, pas une nouvelle règle produit universelle.

## 6. Noyau local hors ligne

### 6.1 Enregistrement local

`completeOffline()` persiste d’abord l’opération complète avec :

- identifiants et charge canonique ;
- empreintes ;
- `baseRevision` issue du cache local ;
- séquence monotone locale ;
- statut `pending` et `remoteStatus: "pending"`.

Le noyau ne calcule pas de reward faisant autorité et ne retourne `localDurable: true` qu’après commit de la transaction locale. Un échec local ne retourne aucun succès.

Un même contenu local rejoué est dédupliqué. Un même identifiant local avec un contenu différent produit un conflit explicite sans écraser l’original.

### 6.2 Restauration avant envoi

`synchronize()` effectue toujours la restauration serveur avant le premier envoi :

1. appel `restore` autorisé et validation du snapshot ;
2. application monotone du snapshot dans la transaction locale ;
3. rebase des opérations `pending` et des seuls conflits `REVISION_CONFLICT` sur la révision restaurée, en conservant `originalBaseRevision` ;
4. envoi séquentiel par `sequence`, en actualisant la base après chaque ACK ;
5. traitement ciblé du reçu ou conservation explicite du conflit/rejet.

Un cache vide ou ancien ne remplace jamais le snapshot serveur. Si le cache local porte une révision supérieure à celle du serveur, ou si deux contenus différents portent la même révision, la synchronisation s’arrête sans envoi et conserve les deux versions pour arbitrage.

### 6.3 Snapshots et ACK

Un snapshot contient `source: "server"`, `familyId`, `profileId`, `revision`, `data` et `payloadHash`. Le client valide sa forme et recalcule son empreinte.

- Révision inférieure : snapshot ignoré.
- Même révision et même empreinte : aucun changement.
- Révision supérieure et empreinte valide : application.
- Même révision avec empreinte différente : conflit, quarantine et aucun écrasement.

Un ACK est accepté seulement si le reçu correspond au scope, à la tentative, aux empreintes et à une opération locale encore identique. `duplicateAttempt=true` exige en plus que l’historique restauré contienne la même tentative et le même `payloadHash`.

L’ACK retire uniquement l’opération correspondante et conserve son reçu. Il ne supprime jamais une opération plus récente, un autre device ou un conflit non résolu. Une réponse perdue après commit laisse l’opération locale `pending` ; le restore puis le replay retournent le reçu existant sans double effet.

## 7. États locaux conservés

- `pending` : copie durable en attente ou retry réseau ;
- `revision-conflict` : copie conservée, rebase autorisé après une nouvelle restauration ;
- `conflict` : contradiction d’identifiant ou de contenu, conservée sans retry automatique ;
- `rejected` : refus métier, conservé pour diagnostic et arbitrage ;
- reçu local : opération confirmée, sorti de l’outbox active mais conservé dans `receipts`.

Aucun `sync_conflict`, rejet ou ACK global ne supprime silencieusement une copie locale.

## 8. Erreurs typées principales

`INVALID_OPERATION`, `CLIENT_REWARD_FORBIDDEN`, `FORBIDDEN`, `SESSION_INVALID`, `QUIZ_NOT_FOUND`, `QUIZ_VERSION_CONFLICT`, `INVALID_ANSWERS`, `OPERATION_ID_CONFLICT`, `ATTEMPT_ID_CONFLICT`, `REVISION_CONFLICT`, `LOCAL_TRANSACTION_REQUIRED`, `LOCAL_ID_CONFLICT`, `SERVER_RESPONSE_INVALID`, `SNAPSHOT_CONFLICT`, `SERVER_REVISION_REGRESSION`, `RECEIPT_MISMATCH`, `NETWORK_UNAVAILABLE` et `INJECTED_FAILURE`.

Les erreurs ne contiennent ni token de session, ni secret, ni données réelles.

## 9. Preuves et limites

Les tests doivent démontrer les invariants en L1 : rejeu, collisions, rollback, validation, isolation, monotonicité, restauration d’abord, conservation des conflits, ACK ciblé, deux onglets simulés et deux appareils simulés.

Ils ne démontrent pas :

- la durabilité IndexedDB après fermeture réelle du navigateur ;
- la sérialisation native entre onglets ou processus ;
- les transactions D1 et la concurrence entre isolates ;
- l’authentification et l’isolation d’un backend réel ;
- la synchronisation multi-appareils réelle ;
- une quelconque intégration au HTML actif.

La prochaine preuve utile est un adaptateur IndexedDB natif testé en L2, puis un adaptateur transactionnel backend testé en L3, chacun dans une mission explicitement autorisée.
