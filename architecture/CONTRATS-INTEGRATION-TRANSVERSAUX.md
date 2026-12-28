# Contrats d'intégration transversaux — identité, profils, quiz, progression et synchronisation

> Proposition préparatoire, non normative. Rédigée à partir des interfaces visibles sur `feature/m161-m136-baseline` avant M163. M163 peut les avoir modifiées : Vibe doit les comparer au HEAD réel, corriger les noms/signatures et supprimer les doublons. Ce document ne demande pas de réécrire les modules existants.

## 1. Pourquoi ce contrat existe

Les modules peuvent réussir leurs tests isolés tout en divergeant lorsqu'ils sont assemblés : un quiz est publié sous un identifiant, la progression le classe sous un autre ; un profil change pendant une opération ; une tentative offline est réessayée après un timeout ; un document est synchronisé alors qu'une récompense est déjà confirmée.

Ce contrat fixe les frontières et invariants à partager. Les signatures ci-dessous sont conceptuelles : les API déjà en place restent la référence jusqu'à décision explicite de migration.

## 2. Contextes et autorité

### 2.1 Contexte d'une opération

Toute opération métier doit être rattachée sans ambiguïté à :
- `accountId` : compte parent authentifié ;
- `familyId` : famille dérivée et autorisée par le serveur ;
- `profileId` : profil enfant actif, vérifié côté serveur si l'opération le concerne ;
- `deviceId` / `sessionId` : appareil et session autorisés ;
- `requestId` : corrélation d'une requête, non preuve d'autorisation.

Le client peut fournir `profileId` pour cibler un profil, mais ne peut pas déclarer lui-même son `familyId`, rôle ou droit. Le backend construit le principal après vérification Auth + session/appareil + appartenance famille/profil.

### 2.2 Source de vérité par donnée

| Donnée | Autorité | Cache client autorisé |
|---|---|---|
| identité parentale | fournisseur Auth + backend | session persistée selon règles Auth |
| famille et profils | backend / base | dernier snapshot connu, non autoritaire |
| appareils et révocations | backend | copie d'affichage, jamais autorité |
| PIN en ligne et révision | backend | matériel offline borné à l'appareil |
| versions publiées de quiz | backend, immuables | cache lecture |
| réponses choisies / outbox offline | client jusqu'à sync | oui, état pending explicite |
| score et récompenses confirmés | backend | projection/cache |
| badges, flamme, révisions, progression | projection serveur à terme | cache recalculable |
| documents non critiques | CAS backend | copie locale avec revision |
| tombstones suppression | backend | copie monotone, ne peut être annulée par ancien snapshot |
| backup | service de sauvegarde indépendant | manifeste/métadonnées, pas autorité opérationnelle |

## 3. Identifiants canoniques

Ne pas réutiliser un identifiant pour deux concepts.

- `accountId` : identité parentale authentifiée.
- `familyId` : agrégat famille.
- `profileId` : profil enfant.
- `deviceId` : appareil inscrit.
- `sessionId` : session d'authentification/appareil.
- `quizId` : identité logique d'un quiz publié.
- `quizVersion` : version immuable d'un contenu de quiz.
- `lessonId` : identité stable d'une leçon de catalogue, indépendante des questions générées.
- `attemptId` : tentative unique.
- `operationId` : commande de synchronisation idempotente ; une même commande rejouée conserve cet ID.
- `rewardEventId` : événement de récompense confirmé.
- `requestId` : corrélation HTTP, renouvelée par requête.
- `backupId` / `restoreId` : opérations de sauvegarde/restauration.

Les IDs générés par le navigateur ne donnent aucun droit. Les IDs de quiz et versions sont validés contre les enregistrements serveur avant complétion.

## 4. Enveloppe de commande / réponse

Toute commande mutante devrait pouvoir être tracée avec une enveloppe conceptuelle :

```json
{
  "operationId": "stable-id-for-retry",
  "profileId": "target-profile-id",
  "baseRevision": 12,
  "payload": {}
}
```

Le serveur ajoute son contexte authentifié, valide le scope, calcule le hash canonique et exécute la mutation en transaction/CAS. Le client ne fournit jamais une date de crédit, un score, un total d'étoiles ou un rôle comme valeur autoritaire.

Réponse conceptuelle :
- `status`: applied / duplicate / pending / conflict / rejected ;
- `operationId` et, si pertinent, `attemptId` ;
- `serverRevision` ;
- `receipt` durable après commit ;
- `snapshot` ou indication de rechargement si conflit ;
- `requestId` de corrélation.

Ne pas changer les réponses API existantes juste pour uniformiser leur forme. Introduire une enveloppe commune seulement si elle réduit vraiment les branches d'erreur et après compatibilité vérifiée.

## 5. Contrats entre modules

### 5.1 Authentification → famille/appareils

Entrées :
- session Auth valide ;
- device enrollment/identifiant appareil ;
- éventuelle preuve de réauth pour mutation sensible.

Garanties :
- compte parent unique et identité fournisseur associée selon procédure sécurisée ;
- famille dérivée de l'accountId, jamais choisie librement par client ;
- appareil et session actifs pour mutation ;
- révocation vérifiée sur chaque requête protégée ;
- l'appareil offline n'apprend pas immédiatement sa révocation : le comportement jusqu'à reconnexion/expiration doit être explicite.

Sorties :
- principal autorisé ;
- snapshot famille ;
- session/device state et révisions.

### 5.2 Famille/profil → PIN et espace enfant

- Le sélecteur travaille à partir du snapshot famille.
- Le PIN protège l'accès au profil ; il ne crée pas une nouvelle identité parentale.
- Une mutation PIN incrémente sa révision de manière monotone.
- Une ancienne révision ne remplace jamais une plus récente.
- Le changement de profil met en pause la session quiz du profil précédent ; reprise attribuée au profil d'origine.
- Le mode enfant n'obtient aucun droit parental par le bridge legacy ou une valeur UI.

### 5.3 Catalogue → quiz publié

Métadonnées recommandées :
- `lessonId` stable ;
- `classLevel` normalisé ;
- `subjectId` normalisé ;
- `chapterId` stable ou null explicite ;
- `quizType` photo / training / revision / bonus ;
- titre affiché ;
- provenance (photo, catalogue, import, ancien historique).

Le catalogue fournit une identité stable de leçon même si les questions sont générées aléatoirement. Le backend publie une version immuable de questions/choix/réponse correcte. Le titre ou le contenu ne sert pas d'identifiant stable.

### 5.4 Quiz publié → tentative

Avant démarrage :
- le quiz doit être publié et sa version disponible ;
- le profil est celui du contexte enfant ;
- les choix ont des identifiants stables dans cette version.

À la complétion :
- le client envoie `quizId`, `quizVersion`, `attemptId`, `operationId`, réponses choisies et baseRevision ;
- le backend charge la version immuable et calcule score/récompense ;
- les réponses et le type ne sont pas crus depuis un payload libre si la version publiée les définit ;
- transaction atomique pour tentative, reçu, récompenses et projection ;
- retry avec même operationId retourne le résultat précédent ou un conflit déterministe, jamais une seconde récompense.

### 5.5 Tentative confirmée → progression

Événements de base :
- QuizAttemptConfirmed (attemptId, quizId, quizVersion, lessonId, type, score, timestamps serveur, profileId, rewardEventIds).
- RewardGranted (rewardEventId, attemptId, ruleId, amount, creditedDay, timezone).
- RevisionCompleted (si action distincte et vérifiée).
- LessonMasteryChanged (projection dérivée, pas forcément événement source).

Les noms sont conceptuels. Éviter de créer un système d'event sourcing complet si la table attempts/reward_events suffit. Les projections doivent pouvoir être reconstruites depuis les événements/données canoniques confirmés.

La progression ne doit jamais compter une tentative pending comme confirmée. Les logs legacy non vérifiables peuvent rester visibles comme historique non certifié, sans déclencher récompenses.

### 5.6 Runtime / bridge legacy

Le bridge `window.claude` est une façade de compatibilité, pas une frontière de confiance. Il doit :
- fixer familyId/profileId depuis le contexte parent contrôlé ;
- refuser un chemin famille/profil différent ;
- traduire les opérations legacy vers runtime/backend ;
- préserver les IDs et versions publiés ;
- distinguer pending, confirmed, conflict et rejected ;
- ne jamais exposer service_role, clé IA ou fonctions parentales à l'iframe ;
- disposer les listeners/pollers lors de fermeture ou changement de profil ;
- éviter les écritures legacy qui remplacent un snapshot serveur complet par un objet partiel.

## 6. Synchronisation et conflits

### 6.1 Trois catégories de données

1. **Commandes pending** : outbox durable, operationId stable, retry possible.
2. **Données confirmées** : reçus et projections du serveur, autoritaires.
3. **Données legacy non vérifiées** : conservées avec provenance, jamais promues implicitement.

### 6.2 Règles de conflit

- CAS par agrégat et révision (DEC-035).
- Une mutation rejetée en conflit recharge snapshot canonique puis applique une politique propre au document.
- Ne pas rebaser aveuglément une mutation destructive, une suppression ou une rotation de PIN.
- Une complétion peut être retentée avec même operationId après récupération du snapshot si le contrat le prévoit.
- Une opération pending liée à un profil supprimé/revoked doit être mise en quarantaine/rejetée, pas transférée vers un autre profil.
- La fusion d'historique ne change pas la provenance.

### 6.3 Ordre de synchronisation recommandé

1. vérifier session/device ;
2. obtenir snapshot famille et appliquer révisions monotones (PIN, profils, tombstones) ;
3. restaurer snapshot profil ;
4. traiter commandes pending idempotentes selon ordre/dépendances ;
5. appliquer reçus et projections serveur ;
6. actualiser l'UI ;
7. signaler conflits non résolus sans perdre l'outbox.

Vibe doit vérifier que cet ordre est compatible avec les dépendances existantes et ne pas imposer une synchronisation globale bloquante.

## 7. Temps, offline et progression

- L'heure client est indicative uniquement.
- Les tentatives online sont datées côté serveur.
- Les complétions offline n'ont pas de preuve de temps fiable dans le contrat actuel ; jusqu'à nouvel arbitrage, créditer à la synchronisation serveur ou concevoir une preuve offline explicite. La flamme et les révisions doivent partager la même règle.
- Fuseau métier par défaut actuel : Europe/Paris pour les récompenses ; confirmer la politique pour toutes les projections journalières.
- Un changement de jour pendant un retry ne doit pas créer deux récompenses.
- Le calcul de jour doit être déterministe et stocker le jour crédité avec l'événement confirmé.

## 8. Sauvegarde, export et suppression

- Backup copie les données canoniques, pas les caches/jetons/session.
- Chaque backup a un manifeste versionné, hash, scope famille, révisions, horodatage serveur et statut de vérification.
- Restore ne réécrit pas les identifiants d'identité fournisseur ; appareils/sessions doivent être renouvelés ou réautorisés.
- Les PIN et matériel local doivent faire l'objet d'une règle explicite : restaurer l'état protégé côté serveur ou demander une réactivation locale ; ne jamais exporter le PIN brut.
- Suppression produit un tombstone monotone ; sync et restore doivent consulter les tombstones les plus récents avant réhydratation.
- Un export est authentifié, limité au scope autorisé, auditable et exclut secrets/tokens.
- L'ordre entre backup, suppression et rétention doit empêcher la résurrection et la conservation indue.

## 9. Observabilité et erreurs

Chaque requête a un requestId. Les logs peuvent contenir :
- route logique, résultat, durée, code d'erreur, niveau, versions ;
- IDs pseudonymisés si nécessaires et rétention limitée.

Ils ne contiennent jamais :
- mot de passe, PIN, bearer/refresh token, service_role, clé IA ;
- photos, prompts complets, réponses d'enfant ou contenu pédagogique par défaut ;
- exports bruts ou payloads personnels complets.

Codes d'erreur à stabiliser entre API et UI : session requise/expirée, appareil révoqué, profil interdit, conflit de révision, opération déjà appliquée, offline, fournisseur IA indisponible, validation rejetée, backup corrompu, suppression/tombstone. Les messages utilisateurs doivent être simples ; détails techniques restent redacted.

## 10. Contrats de compatibilité et versionnement

- API runtime et bridge legacy doivent documenter les champs obligatoires/optionnels et le comportement de champs inconnus.
- Une évolution additive ne doit pas changer la sémantique d'un champ existant.
- Une modification incompatible nécessite versionnement ou adaptateur temporaire, avec date de retrait.
- Les snapshots ont un format versionné et migration testée.
- Les quiz versions restent immuables ; une nouvelle question produit une nouvelle version.
- Les fixtures legacy sont conservées pour tester le bridge.
- Ne pas garder deux sources de vérité pour progression ou PIN : migration progressive, autorité serveur clairement désignée.

## 11. Tests d'intégration minimum

1. Deux familles : aucune lecture/écriture croisée, y compris via IDs modifiés.
2. Une famille, deux profils : aucune fuite d'historique, PIN ou tentative.
3. Un quiz publié : version immuable, complétion vérifiée, reward unique.
4. Retry après commit/timeout : même reçu, pas de double récompense.
5. Deux onglets : CAS et outbox restent cohérents.
6. Changement profil au milieu quiz : pause et attribution origine.
7. Offline/restart/reconnect : données pending séparées, pas de perte ni doublon.
8. Révocation device : mutation refusée au prochain contact serveur.
9. Suppression puis restauration backup ancien : tombstone gagne.
10. Export : scope exact et secrets absents.
11. Progression : tentative pending/legacy ne débloque pas badge certifié.
12. MàJ runtime : bridge, snapshots et assets restent compatibles.

## 12. Reprise Vibe — questions à trancher uniquement si le code ne permet pas de répondre

- Les champs de contexte/identifiants sont-ils déjà unifiés dans un principal backend ?
- Où vit exactement le catalogue et comment lui attribuer lessonId/classLevel/subjectId/chapterId stables ?
- Quels événements persistants suffisent pour reconstruire les 19 badges, la flamme et les révisions ?
- Quel ordre de sync respecte l'outbox et le bootstrap offline actuels ?
- Quelles données restent documents legacy et lesquelles doivent migrer vers tables canoniques ?
- Quelle règle de crédit offline est adoptée ?
- Quelles versions de snapshot/bridge sont réellement nécessaires après M163 ?

Ne pas créer une nouvelle couche d'abstraction si le code actuel répond déjà proprement à ces questions. Vibe doit annoter les écarts et implémenter seulement ce qui manque.
