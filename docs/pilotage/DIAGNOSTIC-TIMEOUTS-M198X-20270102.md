# Diagnostic M198.X — timeouts multi-images et restauration Chromium

Date : 2 janvier 2027  
Base de travail : `fix/m198x-tip-grounding-20270102` @ `0910f14a7da2bf3402a13ce5911b3c44686d1e7b`

## Périmètre et précautions

Analyse statique des sources et des journaux CI déjà disponibles. Aucun appel réel au fournisseur IA, aucun changement de timeout, aucune modification du parcours utilisateur, aucun changement de quota. Cette branche est documentaire et n'est pas destinée à être fusionnée telle quelle.

## 1. Parcours trois photos

### Faits établis dans le code

- `runtime-app/src/native-photo.js` valide les images à la sélection avec `sanitizeImage`, puis transmet toutes les images validées dans un seul appel `sample.json`.
- `runtime-app/public/shared/image-sanitizer.js` redimensionne chaque image à 1280 px maximum et encode en JPEG qualité 0,82 dans le snapshot de code inspecté.
- `runtime/src/claude-compat.js` convertit les images en data URLs avant d'appeler `runtime.generateQuiz`.
- `runtime/src/runtime.js` transmet les images dans un seul POST JSON.
- `backend/src/ai.js` ajoute chaque image au même message multimodal Mistral et applique un timeout serveur par défaut de 60 000 ms.
- Le backend n'effectue pas de retry automatique.
- Le benchmark M198.X a observé quatre timeouts trois-photos à 60 s, répartis entre les profils A et B. Les images plus petites du profil B n'ont donc pas suffi à faire réussir ce parcours.

### Interprétation

Le timeout est situé sur le chemin de génération fournisseur, après validation/optimisation locale et après construction du payload. Les éléments actuels ne permettent pas de distinguer :
1. le temps de traitement vision côté fournisseur ;
2. le temps de génération des huit questions à partir de plusieurs pages ;
3. une latence de transport ou une saturation transitoire.

Il serait incorrect d'attribuer ces expirations à la seule taille des images ou d'augmenter le timeout sans mesure.

### Instrumentation recommandée avant tout nouvel appel réel

- Ajouter des métriques non sensibles par génération : nombre d'images, octets JPEG cumulés, dimensions, durée de sanitization, durée de conversion data URL, durée totale du POST, statut HTTP et code d'erreur.
- Ne jamais journaliser les images, data URLs, prompt, clés, contenu de quiz ou données enfant.
- En test simulé, mesurer séparément le coût local de préparation pour 1 et 3 images.
- Préparer ensuite un test fournisseur contrôlé, avec un petit nombre de cas identiques et une fenêtre de timeout explicitement décidée. Ne pas relancer une campagne complète M198.X à ce stade.

## 2. Restauration Chromium et `#child-picker`

### Faits établis

- Le run `53342672503` a échoué dans le job L1-L2, à l'étape Chromium.
- Les deux échecs rapportés se situent dans `runtime-app/test/home-native.e2e.test.js`, aux attentes de `#child-picker` après `page.reload()` (lignes 612 et 680 dans le snapshot examiné).
- Les deux scénarios installent des routes qui font échouer les requêtes `/profiles/*/snapshot` et `/profiles/*/documents`.
- Ils ne coupent pas la route `/family/snapshot`, qui reste simulée avec une réponse réussie.
- `main.js` exécute `loadFamily()` au démarrage ; celui-ci tente `refreshFamily()`, puis utilise `restoreFamilyCache()` si le rafraîchissement échoue.
- `restoreFamilyCache()` dépend d'une session accessible et d'un cache familial valide. Le rendu du sélecteur dépend de l'achèvement de cette séquence.

### Interprétation

Le test nommé « API indisponible » ne simule pas une indisponibilité générale de l'API : il coupe les routes de profil, mais laisse l'API familiale disponible. Le timeout sur `#child-picker` survient avant les assertions qui testent le cache de profil. Les données disponibles ne prouvent donc pas encore que le cache familial ou l'authentification est fautif.

Il faut distinguer au minimum :
- session Supabase restaurée ou non ;
- appel `/family/snapshot` démarré, réussi ou échoué ;
- entrée dans le fallback `restoreFamilyCache()` ;
- résultat de lecture/validation du cache familial ;
- rendu final : sélecteur, formulaire de connexion ou état d'erreur.

### Instrumentation recommandée

Ajouter au test E2E une trace de diagnostic sur échec uniquement, sans modifier les critères de réussite :
- requêtes échouées (méthode, chemin, erreur réseau, sans en-têtes ni corps) ;
- état du document et URL ;
- présence des éléments `#auth-form`, `#child-picker`, `[data-screen]` ;
- texte visible limité et expurgé ;
- noms des clés de stockage local uniquement, jamais leurs valeurs.

Ajouter ensuite un test dédié qui coupe aussi `/family/snapshot` afin de vérifier réellement le fallback familial hors ligne. Garder le scénario actuel distinct pour couvrir l'indisponibilité limitée aux API de profil.

## 3. Ordre de travail

1. Ajouter l'instrumentation E2E non intrusive et reproduire le timeout Chromium.
2. Corriger uniquement la cause démontrée, puis exécuter le test ciblé plusieurs fois et la suite L2 complète.
3. Ajouter les métriques de préparation d'images et une simulation locale 1 vs 3 images.
4. Réexaminer les journaux et décider si un nouvel appel fournisseur contrôlé est justifié.

## 4. Non-décisions

- Le profil A 1600 px / JPEG 85 % reste la référence de secours selon le verdict M198.X ; ce document ne promeut pas le profil B.
- Aucun changement du timeout fournisseur.
- Aucun changement des quotas M201, de la facturation, des parcours, ni de la politique de retry.
- Aucune conclusion de qualité ou de latence fournisseur au-delà des quatre expirations observées.
