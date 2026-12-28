# M168 — Contrat d'erreurs, délais et idempotence de la génération IA

Statut : analyse préparatoire basée sur le code M166 ; aucune modification applicative.
Référence observée : branche `feature/m166-e2e-integrated-20261228`, HEAD rapporté `608a273d394f72923bbf3b2a1b57ad05e5881a63`. Les fichiers applicatifs consultés sont identifiés ci-dessous par leur blob SHA. À revalider après intégration visuelle M167.
Branche de travail documentaire : `prep/m168-ai-quality-20261228`.

## 1. Constat confirmé dans le code consulté

### Parcours de génération

- Le jeu historique appelle `sample.json(..., { signal: ctl.signal })` dans `runtime-app/public/legacy/index.html` (blob `88189e64d54eddd1024bdd98a97bd1c80f588719`).
- Le pont `runtime/src/claude-compat.js` (blob `af56533464af12754e14b70485f558487b02b7ee`) transmet ce signal à `runtime.generateQuiz`.
- `runtime/src/runtime.js` (blob `16147d0c3f6ae5687f9764607417695eb96ab774`) le transmet à `api.request` pour `POST /profiles/:id/ai/quiz`.
- `runtime/src/api-client.js` (blob `23e4244c4d06e415afd14c2d5accb19c92d6cd61`) transmet bien le signal à `fetchImpl` et propage `AbortError`.
- En revanche, `backend/src/app.js` (blob `8980723e5815d0f1f1bb2f0a3cd7c326d4f27070`) appelle `generateQuiz({ prompt, images })` sans signal d'annulation serveur.
- `backend/src/ai.js` (blob `abd0ea1000c3c1527b0acfa6e34cb172c4b918f2`) n'accepte que `prompt` et `images` et appelle le fournisseur avec `fetchImpl` sans `AbortSignal`, délai maximal ni durée globale bornée.

**Conséquence :** l'annulation du fetch navigateur interrompt l'attente côté client, mais le code consulté ne relie pas la déconnexion/annulation HTTP à l'appel fournisseur. Il ne faut donc pas présenter le bouton Annuler comme la garantie que le fournisseur cesse son travail ou sa facturation. La prise en compte effective de la déconnexion par Node et le fournisseur doit être testée.

### Publication avant confirmation du client

Dans la route IA de `backend/src/app.js`, la séquence est :
1. générer le quiz ;
2. créer un nouvel identifiant `ai-<UUID>` ;
3. publier une version immuable via `publishQuizVersion` ;
4. construire les questions d'affichage ;
5. répondre au client.

Le client n'ajoute ensuite le quiz à son état local et à son document familial qu'après réception et validation de la réponse.

**Risque déduit de cette séquence :** si la génération et la publication aboutissent côté serveur, mais que la réponse HTTP est perdue ou annulée avant d'être reçue, le serveur peut conserver une version publiée que le client ne connaît pas. Une nouvelle tentative produit un nouvel UUID et peut créer un second quiz. Ce cas n'est pas prouvé comme observé en production ; c'est un scénario de panne à tester et à traiter.

### Double soumission

- Le jeu historique possède déjà un verrou local `if (creation) return` dans sa fonction `create(files, level)`. Il faut conserver cette protection.
- Ce verrou ne couvre pas deux onglets, deux appareils, un retry après perte de réponse, ni une requête répétée par un client modifié.
- La route serveur génère un nouvel UUID à chaque demande et le contrat observé ne comporte pas de clé d'idempotence de génération.
- Ne pas confondre l'idempotence déjà présente pour les complétions de quiz (M153/M166) avec l'idempotence de la génération IA : ce sont deux opérations différentes.

## 2. Contrat cible proposé

### Identifiant d'opération

Le client crée un `generationId` aléatoire et stable pour une intention de création. Il le réutilise pour les reprises réseau de cette même intention et en crée un nouveau seulement lorsque le parent demande explicitement une nouvelle génération.

Le backend doit associer cette clé au périmètre authentifié famille + profil et à une empreinte canonique de la requête utile (prompt, images normalisées, paramètres de génération). Une même clé :
- même empreinte, opération terminée : restituer le même résultat et les mêmes identifiants de quiz ;
- même empreinte, opération en cours : répondre explicitement `in_progress` sans relancer le fournisseur ;
- empreinte différente : refuser avec un conflit dédié, sans nouvel appel fournisseur ;
- opération échouée avant résultat définitif : appliquer une politique de reprise explicite, sans lancer plusieurs fournisseurs en parallèle.

La clé seule ne suffit pas : elle doit être protégée par une contrainte unique transactionnelle et un état durable si le serveur doit résister aux redémarrages. Définir la durée de conservation des clés et résultats avant implémentation.

### États de génération

États métier recommandés :
- `accepted` : opération enregistrée, pas encore terminée ;
- `in_progress` : un seul traitement fournisseur est propriétaire de l'opération ;
- `completed` : quiz validé et publication confirmée, résultat récupérable avec la même clé ;
- `unusable_source` : source illisible/non pédagogique, aucun quiz publié ;
- `failed_retryable` : échec temporaire, reprise autorisée selon politique ;
- `failed_final` : entrée invalide, réponse modèle invalide ou autre échec qui exige une nouvelle action/photo.

Ne pas exposer des états techniques bruts au jeune enfant. Le parent reçoit une indication utile et une action claire.

### Récupération du résultat

Après timeout réseau ou fermeture d'écran, le client doit pouvoir interroger l'état de `generationId` dans le périmètre famille/profil. Si l'opération est terminée, il récupère le même quiz et l'ajoute au document local/familial sans republier une autre version. Le résultat ne doit jamais être récupérable par une autre famille ou un autre profil non autorisé.

Le endpoint de récupération doit vérifier la session et l'appareil comme les autres opérations privées. Il ne doit jamais renvoyer prompt, image, clé fournisseur ou détails internes inutiles.

## 3. Délais et annulation

Définir des délais configurables côté serveur, avec valeurs validées avant production :
- délai maximum de connexion/réponse fournisseur ;
- délai maximum global d'une génération ;
- marge de finalisation et publication après réponse fournisseur ;
- délai de rétention d'une opération abandonnée/inachevée.

Utiliser un `AbortController` serveur pour borner l'appel fournisseur. Propager l'annulation du client seulement tant que cela est sûr : une déconnexion ne doit pas supprimer une opération déjà publiée ni rendre impossible sa récupération. Si l'appel fournisseur est interrompu, marquer l'opération selon un état déterministe ; ne pas supposer que le fournisseur n'a rien facturé.

Distinguer :
- timeout fournisseur ;
- annulation explicite avant résultat ;
- déconnexion client ;
- timeout global ;
- réponse fournisseur HTTP 429 ;
- erreur fournisseur 5xx ;
- réponse fournisseur vide ou JSON illisible ;
- JSON valide mais schéma métier invalide ;
- source inutilisable demandant une nouvelle photo.

Ne pas effectuer de retry automatique sur 429/5xx/timeout tant que la politique d'idempotence, le nombre maximal de tentatives et le coût maximal par intention ne sont pas définis. Un retry fournisseur peut être facturé même si le premier résultat a été produit mais perdu.

## 4. Table de réponses/API proposée

| Situation | Code stable proposé | Réessai automatique | Action utilisateur |
|---|---|---|---|
| IA non configurée | `AI_PROVIDER_NOT_CONFIGURED` | Non | Informer que la fonction n'est pas encore disponible |
| Source illisible/non pédagogique | `AI_SOURCE_UNUSABLE` | Non | Reprendre la photo |
| Image invalide/trop volumineuse | `AI_IMAGE_INVALID` / `AI_IMAGE_TOO_LARGE` | Non | Choisir une autre photo |
| Fournisseur 429 | `AI_PROVIDER_RATE_LIMITED` | Après délai explicite seulement | Patienter |
| Fournisseur 5xx/indisponible | `AI_PROVIDER_UNAVAILABLE` | Politique bornée | Réessayer plus tard |
| Timeout fournisseur | `AI_PROVIDER_TIMEOUT` | Politique bornée | Réessayer plus tard |
| Sortie JSON invalide | `AI_RESPONSE_INVALID` | Pas de retry silencieux | Nouvelle tentative explicite ou diagnostic |
| Sortie structurelle invalide | `AI_QUIZ_INVALID` | Pas de publication | Nouvelle tentative explicite |
| Génération déjà en cours | `AI_GENERATION_IN_PROGRESS` | Non | Attendre/récupérer l'opération |
| Même clé, autre contenu | `AI_GENERATION_KEY_CONFLICT` | Non | Nouvelle intention explicite |
| Réponse perdue, résultat disponible | `AI_GENERATION_COMPLETED` via récupération | Pas de nouvelle génération | Récupérer le quiz existant |

Les noms sont des propositions de contrat, pas des codes déjà implémentés. Garder les messages publics sobres et ne pas inclure les corps d'erreur fournisseur.

## 5. Séquence de persistance recommandée

1. Authentifier famille, profil et appareil.
2. Valider taille/format des entrées avant réservation.
3. Réserver atomiquement `generationId` avec empreinte, statut et horodatage.
4. Si clé déjà connue, retourner son état/résultat sans appeler le fournisseur une seconde fois.
5. Appeler le fournisseur avec timeout borné et signal serveur.
6. Valider la sortie complète ; une sortie vide devient `unusable_source`, jamais un quiz publiable.
7. Publier la version immuable et marquer l'opération `completed` de manière atomique ou avec une stratégie de reprise transactionnelle explicite.
8. Retourner le résultat récupérable.
9. Le client sauvegarde/réconcilie le quiz reçu ; si la réponse a été perdue, il récupère le résultat via `generationId`.

La publication et le passage à `completed` doivent éviter un état intermédiaire où l'un existe sans l'autre. Si les tables ne peuvent pas être modifiées dans la même transaction, documenter une machine à états de reprise et un job de réconciliation.

## 6. Tests déterministes requis (sans fournisseur réel)

- fournisseur qui ne répond jamais : timeout et libération du traitement ;
- client qui annule avant l'appel fournisseur ;
- client qui se déconnecte pendant l'appel fournisseur ;
- fournisseur répond après l'annulation client ;
- timeout après génération mais avant réponse HTTP ;
- publication réussie puis perte de réponse ;
- même `generationId` et même empreinte envoyé deux fois simultanément : un seul appel fournisseur, un seul quiz ;
- même clé avec empreinte différente : conflit, zéro second appel ;
- reprise d'une opération `in_progress` après redémarrage simulé ;
- récupération du résultat par le même profil ;
- refus de récupération par autre profil/famille ;
- 429, 5xx, JSON fournisseur invalide, sortie métier invalide ;
- source vide : aucun enregistrement quiz, aucune progression, aucune récompense ;
- réponse HTTP interrompue pendant que la publication est en cours ;
- vérifier qu'aucune clé, image, prompt ou réponse brute sensible ne se retrouve dans les logs.

Les tests doivent compter explicitement les appels fournisseur simulés, les publications SQL, les versions et les documents client. Le test doit démontrer « un seul traitement » et non simplement « le bouton est désactivé ».

## 7. Limites et décisions à ne pas inventer

- Ne pas choisir maintenant une durée de timeout, une politique de retry, un TTL d'idempotence ou un quota famille sans mesure et arbitrage.
- Ne pas ajouter de stockage des images sources par défaut. L'empreinte doit être calculée sans journaliser ni conserver les photos au-delà du traitement autorisé.
- Ne pas exposer le détail fournisseur aux enfants.
- Ne pas modifier le modèle de récompenses, la progression certifiée, le PIN ou les contrats de complétion.
- Aucun appel IA réel, secret, dépense, changement de fournisseur, merge ou déploiement sans autorisation explicite.
- Revalider ce document sur le HEAD M167 accepté avant d'en faire le périmètre d'une mission Vibe.

## 8. Verdict de préparation

Le code actuel protège le double clic dans une instance du jeu et propage l'annulation HTTP côté navigateur, mais le code consulté ne prouve ni l'arrêt du traitement fournisseur, ni l'idempotence serveur de la génération, ni la récupération d'un résultat après perte de réponse. Ce sont les trois risques prioritaires à tester en M168.

État : **PREPARED**. Aucun de ces correctifs n'est déclaré implémenté ou testé.
