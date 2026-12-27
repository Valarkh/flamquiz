# M138 — Protocole de tests d’acceptation P0

## 1. Modes de preuve et règles communes

- **S — Simulation :** utile pour valider la logique client et les ordres d’événements ; ne démontre aucune garantie serveur.
- **B — Backend réel ou préproduction isolée :** indispensable pour CAS, transactions, déduplication, règles d’accès, révisions et récompenses.
- **N — Navigateur réel :** indispensable pour IndexedDB natif, suspension, `pagehide`, Web Locks et interface de résolution.
- **D — Deux appareils physiques :** indispensable pour revendiquer la garantie multi-appareils de bout en bout.

Tous les essais utilisent des comptes, profils, quiz et récompenses synthétiques. Aucun secret n’est consigné. Les interruptions et injections de faute ont lieu uniquement dans un environnement jetable autorisé, jamais dans la session de travail actuelle. Les journaux contiennent `operationId`, révisions et empreintes de fixtures, jamais de jetons ni de données d’enfants.

**Règle de clôture :** les tests S peuvent préparer un correctif, mais la validation P0 exige aussi tous les tests B, N et D applicables. Une simulation seule ne permet pas l’ouverture aux familles.

## 2. Scénarios reproductibles

### T01 — Deux appareils simultanés sur la même base

- **Préconditions :** document synthetic à `baseRevision=7` sur A et B ; `operationId=A-001` et `B-001`, payloads différents.
- **Actions :** envoyer les deux opérations en même temps, puis inverser l’ordre d’arrivée dans une seconde exécution.
- **Attendu mesurable :** une seule opération acceptée, l’autre reçoit `conflict` avec le document et la révision distante complets ; une seule incrémentation de révision ; aucune perte des deux payloads.
- **Modes :** S pour préparer, **B+D obligatoires** pour la garantie. Preuves : reçus serveur, révisions et hash avant/après.

### T02 — A hors ligne pendant que B écrit

- **Préconditions :** A et B partent de `baseRevision=7` ; A crée `A-local` hors ligne, B écrit `B-remote` en ligne et obtient la révision 8.
- **Actions :** recevoir le snapshot B sur A, reconnecter A et renvoyer `A-001` avec `baseRevision=7`.
- **Attendu :** A n’écrase pas B ; serveur retourne `conflict` et la révision 8 ; base, version A et version B restent exportables. Après résolution explicite seulement, une nouvelle opération peut produire la révision 9.
- **Modes :** S+B+D. Preuves : état outbox A avant/après, reçu de conflit et export des trois versions.

### T03 — Réponse perdue après écriture effective

- **Préconditions :** serveur configuré pour appliquer `operationId=OP-303`, produire la révision 8 et son reçu, puis perdre la réponse.
- **Actions :** laisser expirer le client, puis renvoyer exactement `OP-303` et le même `payloadHash`.
- **Attendu :** le serveur retourne `duplicate` avec la révision 8 d’origine ; un seul effet document et une seule récompense éventuelle, malgré deux requêtes réseau.
- **Modes :** S pour le timeout client, **B obligatoire** pour la déduplication, D recommandé. Preuves : nombre d’effets serveur et reçu unique.

### T04 — Répétition séquentielle et parallèle

- **Actions :** répéter dix fois la même opération, puis dix fois en parallèle ; dans une variante, réutiliser le même `operationId` avec un payload différent.
- **Attendu :** même `operationId` + même hash = un seul reçu et un seul effet ; même `operationId` + hash différent = refus/conflit sans écrasement et conservation des deux payloads pour investigation.
- **Modes :** S+B. Preuves : nombre de reçus, révisions et hash comparés.

### T05 — Snapshot ancien et trou de révision

- **Actions :** appliquer le snapshot révision 10, puis le snapshot 9 ; dans une variante, recevoir la révision 12 alors que `lastSeenRevision=10` sans disposer du document complet intermédiaire.
- **Attendu :** révision 9 ignorée sans régression ni faux conflit ; `lastSeenRevision` reste 10. Pour un trou, aucune application partielle : resynchronisation complète avant toute application.
- **Modes :** S+B+N. Preuves : journal des révisions appliquées et état `lastSeenRevision`.

### T06 — Conflit puis résolution

- **Actions :** créer un conflit base/local/distant, puis exécuter séparément quatre fixtures : choisir local, choisir distant, fusionner et exporter sans résoudre.
- **Attendu :** avant choix, les trois payloads et leurs hash sont présents. Choisir local ou fusion crée une nouvelle opération fondée sur la révision distante ; choisir distant archive l’intention locale sans effacer son historique ; exporter ne résout rien. Une nouvelle course pendant la résolution rouvre le conflit sans perte.
- **Modes :** S+B+N, D recommandé. Preuves : captures de l’écran adulte, exports et reçus de résolution.

### T07 — Interruption pendant l’acquittement

- **Actions :** dans un environnement jetable autorisé, interrompre après le reçu serveur mais avant la suppression locale, puis redémarrer. Varier avec une opération plus récente et un conflit non résolu sur le même document.
- **Attendu :** au redémarrage, le client interroge le reçu par `operationId`, ne renvoie pas l’effet et n’acquitte que l’opération concernée. L’opération récente et le conflit restent intacts.
- **Modes :** S+B+N+D selon l’injection. Preuves : état avant/après redémarrage et nombre d’effets.

### T08 — Changement de profil avec événements tardifs

- **Préconditions :** intention pending pour p1, abonnement actif, puis passage à p2 avant l’arrivée d’un snapshot p1 retardé.
- **Actions :** changer de profil, recharger la session et livrer l’ancien événement.
- **Attendu :** ancien abonnement fermé ou génération ignorée ; intention p1 conservée dans son scope ; aucune donnée p1 affichée ou écrite dans p2 ; contexte `userId/profileId` vérifié sur chaque requête.
- **Modes :** S+B+N. Preuves : journal de génération, scopes IndexedDB et autorisations serveur.

### T09 — Tentative d’accès à un autre profil

- **Actions :** avec un compte synthetic autorisé pour p1, tenter lecture, écriture, reçu, snapshot et suppression sur p2 et sur le profil d’un autre utilisateur.
- **Attendu :** zéro lecture et zéro écriture autorisées ; aucune donnée ni métadonnée sensible retournée ; chaque tentative est refusée par les règles serveur.
- **Modes :** **B obligatoire**, N pour l’interface. Une simulation ne peut pas valider cette exigence. Preuves : rapport de tests des règles sans jetons.

### T10 — Double attribution d’une récompense

- **Actions :** répéter dix fois la même tentative avec le même `attemptId` et le même `eventId`, y compris après perte de réponse ; tester séparément une nouvelle tentative volontaire selon la politique produit.
- **Attendu :** une seule ligne de journal, un seul incrément d’étoiles et un seul `rewardEvent` pour la même tentative. Une nouvelle tentative volontaire suit la règle décidée par le propriétaire, jamais un retry réseau.
- **Modes :** S+B, D recommandé. Preuves : compteur d’étoiles, journal et ledger avant/après.

### T11 — Fermeture et redémarrage à trois instants

- **Actions :** sur navigateur réel, fermer/reprendre après commit local avant envoi, après envoi avant réponse, puis après reçu avant acquittement local.
- **Attendu :** toute intention déjà commitée est restaurée ; `sending` redevient `pending` ; le reçu est interrogé avant nouvel envoi ; aucune perte ni double effet.
- **Modes :** S pour préparer, **B+N obligatoires**, D recommandé. Preuves : export IndexedDB avant/après et reçus serveur.

### T12 — Échec du commit local

- **Actions :** injecter un échec IndexedDB avant la fin de la transaction d’intention, puis réessayer et exporter la saisie.
- **Attendu :** message « non enregistré sur cet appareil », zéro appel réseau, aucune fausse confirmation ; saisie récupérable en mémoire ou par export selon le parcours prévu.
- **Modes :** S+N. Preuves : message, absence d’appel et export de secours.

### T13 — Suppression et récupération

- **Actions :** supprimer un document avec `baseRevision` courante, recevoir d’anciens snapshots, puis restaurer une copie exportée.
- **Attendu :** tombstone à révision monotone, aucun ancien snapshot ne ressuscite le document ; la restauration crée une nouvelle révision à partir de la copie et conserve l’historique selon la politique propriétaire.
- **Modes :** B+N, D recommandé. Preuves : révisions, tombstone et hash restauré.

### T14 — Export et restauration vérifiables

- **Actions :** exporter documents, intentions, reçus et conflits, puis restaurer dans un environnement isolé vierge.
- **Attendu :** nombres d’objets et hash identiques par catégorie ; aucune intention ou alternative oubliée ; aucun écrasement de l’environnement source.
- **Modes :** S+N, B pour les reçus distants. Preuves : manifeste de l’export et rapport de comparaison.

### T15 — Atomicité de la progression

- **Actions :** injecter une erreur après l’écriture du quiz mais avant étoiles/journal/récompense, puis inverser l’ordre de faute.
- **Attendu :** transaction entièrement validée ou entièrement annulée ; aucun état où le quiz est confirmé sans sa progression, ou inversement ; retry avec le même `attemptId` sans double effet.
- **Modes :** **B obligatoire**, S+N pour les messages. Preuves : état transactionnel et compteurs avant/après.

## 3. Preuves minimales à conserver

- Identifiants synthétiques `operationId`, `attemptId`, `eventId`, `deviceId` et `profileId`.
- `baseRevision`, révision distante, `lastSeenRevision` et hash des payloads avant/après.
- Nombre d’appels réseau distingué du **nombre d’effets serveur**.
- Export IndexedDB/outbox et manifeste des versions base/locale/distante.
- Résultat des règles de sécurité et reçus serveur expurgés.
- Captures ou journaux navigateur sans données personnelles, secrets ou jetons.

## 4. Critères de sortie mesurables

- Zéro écrasement par `baseRevision` obsolète et zéro snapshot ancien appliqué.
- Exactement un effet serveur et une récompense par `operationId`/`eventId`, quel que soit le nombre de retries.
- Zéro accès inter-profile autorisé et zéro donnée retournée lors des tests négatifs.
- Zéro alternative de conflit supprimée avant résolution et export vérifié.
- Toute intention localement commitée est restaurée ou expliquée par un reçu ; aucune intention orpheline non documentée.
- Tous les tests B, N et D applicables réussis sur données synthétiques, avec zéro constat critique ou élevé ouvert.
