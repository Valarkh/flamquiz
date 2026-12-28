# Architecture préparatoire — génération IA pédagogique

> Proposition non normative. À confronter au code réel après M163. Aucun fournisseur, modèle, hébergement, budget ou secret n'est choisi ici. Aucun appel IA réel ni modification du runtime n'est effectué par ce document.

## 1. Objectif produit

La génération IA doit permettre à un parent de photographier une leçon et d'obtenir un quiz fiable, compréhensible et adapté à la classe de l'enfant, sans devoir corriger une sortie technique.

Priorités :
1. exactitude pédagogique et fidélité au document fourni ;
2. protection des enfants et des données familiales ;
3. parcours simple et messages d'erreur compréhensibles ;
4. coût et latence maîtrisés ;
5. indépendance vis-à-vis d'un fournisseur unique ;
6. traçabilité suffisante pour diagnostiquer une génération incorrecte.

## 2. État de référence observé avant M163

Fichiers inspectés en lecture seule sur `feature/m161-m136-baseline` :
- `backend/src/ai.js`, blob `...` : adaptateurs Anthropic/OpenAI, validation stricte de sortie, images JPEG/PNG/WebP, 1 à 3 images, 4 MiB décodés par image, prompt borné à 12 000 caractères, huit questions attendues, 3 ou 4 choix, réponse par index, explication et astuce obligatoires.
- `backend/src/app.js`, blob `4e8bc935c2c2c1e38991fdf9eb16beb1a4235d5c` : création du générateur et route dédiée de quiz IA (à relire dans son contexte après M163).
- `backend/src/server.js`, blob `56a21eb6b4b93c8c6160ad60fa74957dbfe865b3` : configuration serveur par variables `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`.
- `backend/test/ai.test.js`, blob `71cf767e49b91864db3f635a602143d54a3b141d` : tests unitaires avec fetch simulé pour les deux adaptateurs et les sorties invalides.
- `runtime/src/claude-compat.js`, blob `001b41896e54cd5e29868dd09837b88ab8d855bd` : pont historique de génération, conversion des images et adaptation vers le runtime.

Ces éléments constituent un état de référence antérieur à M163, pas une preuve du comportement final. Vibe doit revalider les routes, les contrôles d'accès, les limites de corps HTTP, les quotas et le flux complet après packaging.

## 3. Architecture logique proposée

Séparer le service en étapes explicites, sans imposer de fournisseur :

1. **Request boundary** : authentifier le parent/appareil, vérifier famille et profil, appliquer taille/format/quotas.
2. **Input normalizer** : normaliser les métadonnées de classe, matière, chapitre et consigne ; valider et décoder les images.
3. **Safety and privacy gate** : limiter les données au strict nécessaire, détecter les demandes hors sujet ou dangereuses et ne jamais transmettre identifiants de famille, PIN, jetons ou documents sans rapport.
4. **Provider-neutral generation contract** : transmettre un prompt système versionné, les images et un schéma de sortie explicite.
5. **Provider adapter** : Anthropic, OpenAI ou futur fournisseur derrière le même contrat ; timeout, annulation et erreurs normalisées.
6. **Output validator** : parser le JSON, vérifier structure, longueurs, réponses, choix, cohérence et complétude.
7. **Pedagogical quality gate** : contrôler le niveau, la matière, la fidélité aux images et l'absence de doublons ; une validation structurelle seule ne prouve pas l'exactitude.
8. **Publication** : seulement après validation, publier une version de quiz immuable côté serveur.
9. **Result envelope** : retourner quizId/version, métadonnées, état de génération et identifiant de corrélation non sensible.

Le fournisseur ne doit jamais pouvoir publier directement dans la base ni attribuer des étoiles/récompenses.

## 4. Contrat de génération

Entrée conceptuelle :
- classe/niveau connu du profil (pas une valeur arbitraire fournie par l'enfant) ;
- matière dans le vocabulaire canonique : Maths, Français, Histoire, Géographie, Sciences, Anglais, Autres ;
- chapitre facultatif ;
- 1 à 3 images validées ;
- consigne parentale bornée, si le produit permet de la modifier ;
- version du prompt et du schéma.

Sortie :
- titre court ;
- matière canonique ;
- exactement huit questions pour un quiz exploitable ;
- trois ou quatre choix distincts par question ;
- identifiant de choix stable dans le quiz publié ;
- une seule réponse correcte ;
- explication courte et astuce ;
- statut explicite `ready` ou `unusable_source` lorsque les images sont illisibles/inexploitables.

Ne pas traiter `questions: []` comme un quiz jouable. Le front doit afficher une explication utile et inviter à reprendre une photo, sans publier un quiz vide.

La bonne réponse ne doit pas être révélée dans l'écran de préparation ou dans les logs ; elle est conservée dans la version serveur et utilisée par le moteur de complétion.

## 5. Fidélité pédagogique et qualité

La consigne de base doit demander de s'appuyer sur les informations visibles dans les images et de ne pas inventer de faits absents. Cette instruction est nécessaire mais insuffisante.

Contrôles recommandés :
- image lisible et contenu réellement pédagogique ;
- question répondable depuis la leçon ;
- niveau de langue adapté à la classe ;
- une seule bonne réponse non ambiguë ;
- distracteurs plausibles mais faux selon la leçon ;
- explication qui justifie la réponse ;
- astuce utile, sans donner une règle erronée ;
- huit questions suffisamment distinctes ;
- absence de répétition quasi identique ;
- pas de contenu humiliant, discriminatoire, sexuel, violent ou non adapté à l'âge ;
- pas de diagnostic ni de collecte de données personnelles de l'enfant.

Une deuxième passe IA de vérification peut améliorer la qualité mais augmente coût et latence. Ne pas l'activer par défaut sans mesure comparative. Commencer par des contrôles déterministes et un jeu d'évaluation humain représentatif.

## 6. Versionnement et traçabilité

Conserver, pour chaque quiz publié :
- `quizId` et version immuable ;
- `promptVersion` et `schemaVersion` ;
- fournisseur logique et identifiant de modèle configuré (pas la clé) ;
- horodatage serveur ;
- statut de validation ;
- identifiant de requête/corrélation ;
- éventuel motif d'échec normalisé.

Éviter de conserver les images brutes ou les prompts complets au-delà du besoin produit et de la durée approuvée. Préférer un hash de contenu et des métadonnées minimales si une preuve est utile. Ne jamais journaliser images base64, réponses de l'enfant, PIN, jetons ou secrets.

Un changement de modèle ou de prompt doit être versionné et évalué avant d'affecter les familles. Une version de quiz déjà publiée reste immuable même si le prompt ou le modèle change.

## 7. Sécurité, abus et contrôle des coûts

À examiner dans le code après M163 :
- authentification et autorisation sur le profil exact ;
- limites du corps HTTP avant lecture complète, pas seulement après décodage ;
- taille cumulée des images et dimension en pixels, protection contre images démesurées ;
- validation réelle des octets/MIME plutôt que confiance exclusive au type annoncé ;
- protection contre payloads base64 invalides et décompression excessive ;
- rate limit par compte/famille/appareil et plafond de concurrence ;
- budget journalier/mensuel et alertes de consommation ;
- timeout, annulation, retry borné et backoff sur 429/5xx ;
- pas de retry automatique coûteux pour une erreur de validation ou un contenu illisible ;
- idempotence de la demande de génération pour éviter facturation et publications doubles ;
- quotas qui ne peuvent pas être contournés en créant des profils/appareils ;
- secrets uniquement serveur, rotation et absence de fuite dans logs/erreurs/client ;
- origine CORS, SSRF si `AI_BASE_URL` configurable, et allowlist des destinations de production ;
- politique de conservation et suppression des images côté fournisseur à vérifier contractuellement.

Ne jamais exposer le secret fournisseur au navigateur. Les appels IA doivent rester serveur à serveur.

## 8. Résilience et expérience utilisateur

États UI explicites :
- préparation des images ;
- génération en cours ;
- quiz prêt ;
- photo illisible / contenu non exploitable ;
- erreur temporaire avec possibilité de réessayer ;
- quota atteint avec moment de reprise si connu ;
- service IA non configuré/indisponible ;
- annulation par l'utilisateur.

Principes :
- ne pas perdre les images tant que l'utilisateur reste dans le parcours, sauf demande explicite ou contrainte de sécurité ;
- éviter les doubles clics et requêtes simultanées ;
- une seule génération active par profil ou limite définie ;
- pas de spinner infini : timeout et état terminal ;
- ne pas réessayer silencieusement une requête qui peut générer un coût ;
- les erreurs techniques détaillées restent dans les logs redacted, pas dans l'écran enfant.

Le parcours enfant ne doit pas afficher la clé, le nom interne du modèle ou les détails du fournisseur.

## 9. Évaluation de qualité avant changement de modèle

Construire un corpus d'évaluation autorisé et anonymisé couvrant :
- classes et matières prises en charge ;
- photos nettes, inclinées, sombres, recadrées et multi-pages ;
- écritures, schémas, tableaux, calculs et cartes ;
- leçons trop courtes ou illisibles ;
- contenu mixte et matière mal classée ;
- consignes ambiguës ;
- niveaux scolaires différents.

Mesures :
- taux de quiz structurellement valides ;
- taux de questions jugées fidèles à la leçon ;
- taux de réponses correctes et non ambiguës ;
- taux de répétition ;
- taux de bonne classification matière/classe ;
- latence p50/p95 ;
- coût par quiz prêt et par tentative échouée ;
- taux d'erreurs/retry et d'annulation.

L'évaluation de qualité doit inclure une revue humaine. Le taux de JSON valide n'est pas un indicateur suffisant de qualité pédagogique.

## 10. Tests d'acceptation

### L1 — unitaires
- chaque fournisseur simulé respecte le contrat commun ;
- format, taille, nombre d'images, prompt et sortie invalide ;
- JSON tronqué, choix dupliqués, index de réponse invalide, questions manquantes ;
- erreur 429/5xx/timeout et retry borné ;
- secret absent des messages d'erreur et logs ;
- images illisibles/non pédagogiques produisent un état non jouable.

### L2 — navigateur
- import 1 à 3 photos, aperçu/retrait, génération, résultat ;
- double clic et navigation pendant génération ;
- erreur réseau, timeout, retour en ligne ;
- profil A/B ne mélange ni quiz ni images ;
- rafraîchissement/reprise : pas de publication double ;
- l'enfant ne voit pas la réponse correcte avant la question jouée.

### L3 — backend réel de test
- auth, isolation famille/profil et quota ;
- publication atomique d'une seule version ;
- idempotence demande/retry ;
- fournisseur simulé ou sandbox contrôlé, aucun appel facturé non autorisé ;
- les récompenses ne sont jamais créées lors de la simple génération.

### L4 — appareil/famille
- qualité des photos depuis appareils courants ;
- lisibilité des messages et accessibilité ;
- latence réelle sur réseau mobile ;
- vérification des comportements d'annulation et de reprise.

Les tests avec vrai fournisseur et compte payant ne doivent être réalisés qu'après choix explicite, budget/plafond, secrets configurés par le propriétaire et autorisation. Ne pas simuler un test réel en présentant un fetch mock comme un appel fournisseur.

## 11. Décisions à réserver au propriétaire

- fournisseur principal et fournisseur de secours ;
- modèle exact et politique de changement ;
- plafond de dépense et quotas famille ;
- conservation éventuelle des images et durée ;
- autorisation éventuelle d'une seconde passe de contrôle IA ;
- politique de génération en cas de réseau instable et de facturation incertaine.

Ces choix ne sont pas nécessaires pour concevoir et tester l'architecture avec adaptateurs simulés.

## 12. Consignes pour la mission Vibe

Après M163 :
1. revalider les fichiers, routes et contrats sur le HEAD réel ;
2. préserver le pont M136/M138 fonctionnel et le backend de publication ;
3. compléter uniquement les lacunes démontrées ;
4. ne pas introduire un second pipeline de génération ;
5. ajouter d'abord contrôles déterministes, limites, idempotence et observabilité ;
6. préparer un corpus de test anonymisé et les critères de qualité ;
7. demander les arbitrages fournisseur/budget uniquement quand un test réel est nécessaire.

Aucune modification de code, donnée familiale, configuration réelle, clé fournisseur, dépense ou déploiement n'est autorisée par cette proposition.
