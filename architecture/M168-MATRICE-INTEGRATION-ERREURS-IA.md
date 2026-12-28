# M168 — Matrice d'intégration des erreurs IA et messages utilisateur

Statut : préparation fondée sur le code M166 consulté ; aucune modification applicative ni test exécuté.
Branche documentaire : `prep/m168-ai-quality-20261228`.
Référence applicative observée : `feature/m166-e2e-integrated-20261228`, HEAD rapporté `608a273d394f72923bbf3b2a1b57ad05e5881a63`.

## 1. Défaut d'intégration confirmé dans le mapping des erreurs

La génération traverse deux conventions d'erreur différentes :

- Le backend renvoie des codes stables en majuscules, par exemple `AI_PROVIDER_NOT_CONFIGURED`, `AI_PROVIDER_ERROR`, `AI_PROVIDER_UNAVAILABLE`, `AI_RESPONSE_INVALID`, `AI_PROMPT_INVALID`.
- Le runtime propage ces codes dans `RuntimeApiError` sans les traduire.
- L'écran de création du jeu historique utilise `erreurQuiz(e)`, qui reconnaît principalement les codes de la compatibilité Claude en minuscules (`rate_limited`, `image_rejected`, `empty_completion`, `invalid_json`, etc.). Les codes backend IA en majuscules tombent donc dans son message générique.
- Le shell `runtime-app/src/main.js` a un dictionnaire distinct `errorMessage`, mais l'écran enfant monte le jeu historique dans une iframe. Il ne faut donc pas supposer que le dictionnaire du shell traite les erreurs de génération de l'iframe.

Fichiers observés :
- `backend/src/ai.js` blob `abd0ea1000c3c1527b0acfa6e34cb172c4b918f2`
- `backend/src/app.js` blob `8980723e5815d0f1f1bb2f0a3cd7c326d4f27070`
- `runtime/src/runtime.js` blob `16147d0c3f6ae5687f9764607417695eb96ab774`
- `runtime/src/api-client.js` blob `23e4244c4d06e415afd14c2d5accb19c92d6cd61`
- `runtime/src/claude-compat.js` blob `af56533464af12754e14b70485f558487b02b7ee`
- `runtime-app/src/main.js` blob `69310c73b96244c8e2b1011b714227fa4e86eb8b`
- `runtime-app/public/legacy/index.html` blob `88189e64d54eddd1024bdd98a97bd1c80f588719`

Ce constat est un défaut de cohérence des messages, pas une preuve d'échec de génération. Le fallback actuel évite de montrer un détail technique à l'enfant, mais perd la distinction entre panne temporaire, photo à refaire et fonction non configurée.

## 2. Contrat de responsabilité proposé

- **Backend** : émettre un code machine stable, un statut HTTP cohérent, `retryable` exact et un message technique non sensible. Ne jamais inclure le corps brut fournisseur, les secrets ou les images.
- **Runtime API client** : conserver le code, statut et `retryable`; ne pas inventer une seconde taxonomie.
- **Adaptateur runtime/legacy** : traduire uniquement les erreurs de transport/contrat nécessaires, sans masquer le code backend d'origine.
- **Interface enfant** : convertir les codes connus en phrases courtes, rassurantes et actionnables. Toujours prévoir un message générique de secours.
- **Interface parent** : peut fournir davantage de contexte opérationnel, sans exposer de secrets ni de prompt brut.

Éviter de faire dépendre la logique métier des textes affichés. Les tests doivent vérifier le code et l'action UI séparément.

## 3. Table de correspondance proposée pour l'écran enfant

| Code backend/runtime | Message enfant recommandé | Action |
|---|---|---|
| `AI_PROVIDER_NOT_CONFIGURED` | La création de quiz n’est pas encore disponible. Demande à un adulte. | Pas de retry |
| `AI_SOURCE_UNUSABLE` (à créer) | Je n’arrive pas à lire cette leçon. Reprends une photo bien nette et bien éclairée. | Refaire photo |
| `AI_IMAGE_INVALID` | Cette photo ne peut pas être utilisée. Choisis une autre image. | Changer photo |
| `AI_IMAGE_TOO_LARGE` | Cette photo est trop grande. Choisis une autre photo. | Changer photo |
| `AI_PROVIDER_RATE_LIMITED` (à normaliser) | Le service est très occupé. Attends un peu, puis réessaie. | Retry différé |
| `AI_PROVIDER_TIMEOUT` (à créer) | La création prend trop de temps. Tu peux réessayer dans un instant. | Retry borné |
| `AI_PROVIDER_UNAVAILABLE` | Le service ne répond pas pour le moment. Réessaie plus tard. | Retry |
| `AI_PROVIDER_ERROR` | Un problème empêche la création du quiz. Réessaie plus tard. | Selon retryable |
| `AI_RESPONSE_INVALID` | Les questions n’ont pas été reçues correctement. Réessaie. | Retry explicite |
| `AI_QUIZ_INVALID` (à créer) | Je n’ai pas réussi à préparer un quiz fiable. Essaie une autre photo. | Nouvelle photo |
| `NETWORK_UNAVAILABLE` | La connexion a été interrompue. Vérifie internet puis réessaie. | Retry |
| `SESSION_REQUIRED` / `SESSION_INVALID` | La session parent doit être reconnectée. Demande à un adulte. | Parent |
| `AI_GENERATION_IN_PROGRESS` (futur) | La création est toujours en cours. Patiente un instant. | Récupérer état |

Ne pas afficher les identifiants de code, noms de fournisseur, statuts HTTP ou messages bruts au jeune enfant.

## 4. Matrice de tests de bout en bout sans IA réelle

Tous les tests utilisent un fournisseur simulé contrôlé et vérifient la chaîne complète backend → RuntimeApiError → adaptateur → écran enfant. Pour chaque cas, capturer :
- statut HTTP et code backend ;
- `retryable` ;
- code reçu dans le jeu ;
- texte effectivement affiché ;
- nombre d'appels fournisseur ;
- nombre de versions publiées et de documents créés ;
- absence de prompt, image, clé ou réponse brute dans les logs.

| Cas | Réponse simulée backend/fournisseur | Attendu technique | Attendu UI |
|---|---|---|---|
| Fonction non configurée | 503 `AI_PROVIDER_NOT_CONFIGURED` | 0 appel fournisseur, 0 publication | Message d'indisponibilité, pas de retry |
| Photo invalide | 400 `AI_IMAGE_INVALID` | 0 appel fournisseur, 0 publication | Demander une autre photo |
| Image trop lourde | 413 `AI_IMAGE_TOO_LARGE` | 0 appel fournisseur, 0 publication | Demander une autre photo |
| Source illisible | sortie structurée vide | 0 quiz publié, 0 document | Demander une nouvelle photo |
| 429 fournisseur | `AI_PROVIDER_RATE_LIMITED` | pas de retry non borné | Attendre puis réessayer |
| 5xx fournisseur | `AI_PROVIDER_UNAVAILABLE` | retryable true, pas de boucle automatique | Réessayer plus tard |
| Timeout fournisseur | `AI_PROVIDER_TIMEOUT` | abort serveur, statut déterministe | Réessayer plus tard |
| JSON malformé | `AI_RESPONSE_INVALID` | aucune publication | Réessayer explicitement |
| Huit questions invalides | `AI_QUIZ_INVALID` | aucune publication | Photo différente ou retry explicite |
| Déconnexion client | abort navigateur pendant appel | état génération récupérable selon futur contrat | Aucun faux succès |
| Réponse perdue après publication | timeout client après publication | même génération récupérable, pas de seconde publication | Récupérer le quiz |
| Deux demandes simultanées même clé | même generationId | un seul appel fournisseur et une seule publication | Attendre/récupérer |
| Même clé, contenu différent | empreinte différente | conflit, zéro nouvel appel | Nouvelle demande explicite |
| Erreur inconnue | erreur non classée | 500 générique sans fuite d'information | Message de secours |

## 5. Tests unitaires précis du mapping

Créer une table de tests paramétrée sur les codes backend :
- chaque code connu donne le message enfant attendu ;
- `retryable` ne doit pas être déduit du texte ni du seul statut ;
- code inconnu, code absent et erreur non-objet donnent un message générique ;
- `AbortError` / annulation volontaire ne doit pas afficher un écran d'échec ;
- erreur de session ne doit pas être présentée comme une photo invalide ;
- un code temporaire ne doit pas déclencher un retry automatique illimité ;
- les messages ne contiennent ni données personnelles ni détails fournisseur.

Le test d'intégration doit inspecter le DOM rendu par l'iframe, pas seulement tester le dictionnaire du shell parent.

## 6. Vérification du chemin succès et refus

Le backend M166 renvoie un objet quiz vide avec HTTP 200 lorsque la sortie IA contient zéro question ; le jeu historique détecte ensuite `questions:[]` et demande une nouvelle photo. Ce chemin est actuellement protégé contre l'enregistrement par le client observé. M168 doit néanmoins tester explicitement :
- zéro publication SQL ;
- zéro document familial créé ;
- aucun affichage « Quiz prêt » ;
- aucun quiz vide dans l'accueil ;
- aucun incrément de progression ou récompense.

Pour le succès, vérifier exactement huit questions valides, un quiz/version publiés, document familial associé et ouverture du quiz. Une réponse partielle ne doit jamais être traitée comme succès.

## 7. Critères d'acceptation M168

- Tous les codes backend de génération sont conservés jusqu'à l'interface.
- Chaque erreur connue produit un message enfant approprié.
- Le fallback reste compréhensible et sans fuite technique.
- Les chemins photo inutilisable, erreur fournisseur, timeout, annulation et succès sont couverts.
- Aucun quiz vide/incomplet n'est publié ou sauvegardé.
- Le nombre d'appels fournisseur et de publications est vérifié dans les tests.
- Aucune régression sur les parcours M160–M166.
- Aucun fournisseur réel ni coût engagé dans les tests déterministes.

## 8. Limites

Ce document décrit une matrice à implémenter et exécuter. Il ne prouve pas que ces tests existent ou passent. Les seuils de timeout, retry et idempotence doivent être fixés avec mesures et décision avant implémentation. Revalider les chemins UI et les blobs sur le HEAD M167 accepté avant de donner ce périmètre à Vibe.
