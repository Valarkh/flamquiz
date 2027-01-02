# M199 — Préparation de l'optimisation intelligente de la génération IA

Date : 2 janvier 2027  
Branche : `prep/m199-ai-cost-optimisation-20270102`  
Base : `fix/m198x-tip-grounding-20270102` @ `0910f14a7da2bf3402a13ce5911b3c44686d1e7b`  
Statut : cadrage technique et benchmark documentaire uniquement — aucun changement applicatif, aucun appel fournisseur.

## 1. Décision de cadrage

Objectif : réduire le coût complet par quiz exploitable, et non optimiser isolément les tokens d'une réponse HTTP réussie.

Le profil photo A (1600 px / JPEG 85 %) reste la référence. Le profil B (1280 px / JPEG 82 %) n'est pas validé et n'est pas promu. Ne pas réduire davantage la résolution ou la qualité JPEG avant une preuve de lisibilité et de qualité pédagogique.

Fournisseur cible inchangé : Mistral Small 4. Aucun changement de fournisseur, de modèle par défaut, de facturation, de quota produit ou de parcours utilisateur dans ce chantier préparatoire.

## 2. État réel du code examiné

Fichiers examinés sur la base :
- `backend/src/ai.js`
- `backend/src/ai-generations.js`
- `backend/test/ai.test.js`
- audit préparatoire `docs/pilotage/AUDIT-OPTIMISATION-CONSOMMATION-IA-20270102.md`

Constats importants :

1. Le prompt système est construit dans `createQuizGenerator()` et regroupe dans une longue chaîne les règles de source, de JSON, de nombre de questions, de choix, de classification SIMPLE/VISUEL/INTERACTIF, de médias M177, de révision et de source illisible. Le prompt utilisateur est séparé et limité à 12 000 caractères.
2. Le chemin Mistral utilise JSON mode (`response_format: { type: 'json_object' }`) et température 0,2. Il ne transmet actuellement pas de `max_tokens` explicite.
3. Le chemin Mistral/OpenAI rejette les terminaisons `length`/troncature avant validation JSON. Un plafond de sortie ne doit donc être ajouté qu'après mesure des distributions de tokens et tests de non-troncature.
4. Le contrat serveur actuel accepte `expectedQuestionCount === null` ou `8` seulement. Le mode sans nombre attendu permet déjà 1 à 8 questions. Un nombre explicite adaptatif de 1 à 7 demanderait une évolution coordonnée du contrat serveur, du client, de l'empreinte d'idempotence et des tests. Ne pas prétendre que le contrat actuel supporte déjà cette option.
5. Les validations serveur contrôlent déjà le JSON, le nombre de choix, les choix équivalents, l'index de réponse, les doublons de questions, les champs pédagogiques et le contrat de contenu. Elles ne doivent pas être supprimées pour économiser des tokens.
6. Le registre de génération fournit idempotence durable, empreinte du prompt et des images, récupération d'état, compteurs de tokens, d'appels fournisseur, durée, octets générés et nombre de questions. Aucun retry fournisseur automatique n'est souhaité.
7. L'idempotence évite de répéter une même génération identifiée ; ce n'est pas un cache sémantique entre deux nouveaux generationId. Toute réutilisation inter-générations devra démontrer que source, profil, niveau, objectifs et versions pédagogiques sont strictement compatibles.
8. Le backend accepte actuellement 1 à 3 images. Les essais M198.X ont montré que les parcours trois photos étaient tous en timeout sur les quatre essais concernés, quel que soit le profil A/B. Ce chemin doit être mesuré séparément.
9. L'agrégation des tokens a été ajoutée sur une branche distincte, mais elle n'est pas fusionnée ni déployée. Le chantier M199 ne doit pas supposer qu'elle est déjà disponible sur la base examinée.

## 3. Benchmark des applications comparables — sources publiques

Cette comparaison porte sur les parcours et fonctionnalités décrits publiquement par les éditeurs ; elle ne prétend pas connaître leurs architectures internes ni leurs coûts fournisseurs.

### Kahoot!

La documentation française décrit :
- génération à partir de PDF, diapositives et textes ;
- sélection des pages du PDF ;
- extraction des questions déjà présentes, plutôt que leur régénération ;
- réglage de la longueur et du niveau ;
- revue des questions générées avant leur ajout au quiz.

Sources :
- https://support.kahoot.com/hc/fr/articles/40803785990675-Comment-g%C3%A9n%C3%A9rer-un-kahoot-avec-l-IA
- https://support.kahoot.com/hc/fr/articles/40988856361747-Comment-g%C3%A9n%C3%A9rer-Kahoot-questions-avec-l-IA
- https://support.kahoot.com/hc/fr/articles/34251401475101-Comment-choisir-le-bon-format-lors-de-la-cr%C3%A9ation-d-un-kahoot-avec-l-IA

Pistes transposables : ne traiter que les pages utiles ; distinguer extraction de questions existantes et création de nouvelles ; conserver une étape de revue/validation.

### Wayground (anciennement Quizizz)

La documentation officielle propose la génération à partir de documents (PDF, PPTX, DOC/DOCX, PNG/JPG), d'images, de texte, de sites web ou de vidéos. Le nombre de questions, la matière, le niveau et la langue peuvent être paramétrés ; les questions sont éditables avant publication. Une autre page précise que les documents avec moins de tableaux et d'images sont généralement mieux traités.

Sources :
- https://help.wayground.com/support/solutions/articles/158000405091-wayground-ai-generate-assessments-from-prompts-documents-videos-more
- https://help.wayground.com/support/solutions/articles/158000405095-wayground-ai-turn-worksheets-question-banks-more-into-interactive-assessments

Pistes transposables : préférences pédagogiques explicites ; pipeline distinct selon la source ; OCR/extraction texte à comparer à la vision directe, sans supposer que le texte seul suffit pour les tableaux et schémas.

### Quizlet

La documentation officielle décrit les Study Guides comme un flux qui transforme des notes importées ou collées en plan structuré, fiches et autres supports. Les Practice Tests sont générés à partir des notes ou jeux de fiches, avec choix du nombre de questions, du type et de la durée. Les guides peuvent être modifiés et réutilisés.

Sources :
- https://help.quizlet.com/hc/en-us/articles/18312306436365-Studying-with-Study-Guides
- https://help.quizlet.com/hc/en-us/articles/25946589648013-Studying-with-Practice-Tests

Pistes transposables : conserver une représentation structurée du cours pour produire plusieurs activités ; séparer la compréhension/extraction du support de la génération du quiz ; réutiliser un contenu déjà extrait plutôt que retraiter les images à chaque fois.

## 4. Hypothèses à tester, dans l'ordre

### M199-A — Prompt compact, même contrat

Comparer le prompt actuel à une variante raccourcie, sans modifier les champs JSON ni les validateurs. Retirer seulement les répétitions identifiées ; préserver explicitement :
- ancrage strict dans la source ;
- exactitude des réponses et distracteurs non équivalents ;
- astuces et explications pédagogiquement correctes ;
- classification et champs conditionnels M177 ;
- comportement source illisible ;
- contrat de révision.

Mesures : tokens entrée/sortie, latence, JSON valide, taux de validation, exactitude pédagogique revue à l'aveugle. Même images, même nombre de questions, même modèle, température, ordre alterné des variantes.

### M199-B — Réponse plus concise

Tester des limites éditoriales raisonnables pour `why` et `tip` avec exemples courts, sans rendre ces champs vides ou génériques. Les limites de caractères existantes sont des garde-fous maximums, pas des objectifs de génération. Mesurer tokens de sortie et qualité des explications/astuces.

### M199-C — OCR/extraction structurée en prototype isolé

Comparer, sur les mêmes supports synthétiques :
1. vision directe actuelle ;
2. OCR + texte extrait ;
3. OCR + texte + images seulement pour les schémas/tableaux utiles.

Évaluer erreurs OCR, perte de structure, couverture des notions, exactitude des questions, tokens, latence totale et coût. Un OCR qui ajoute une étape plus coûteuse ou détruit des informations ne sera pas retenu. Ne pas intégrer à l'UI/runtime avant résultat concluant.

### M199-D — Lots et nombre de questions

Le nombre de questions doit refléter la quantité de matière exploitable. Le comportement actuel 1–8 sans nombre attendu est distinct du mode explicite 8. Étudier une évolution de contrat pour 1–8 seulement après vérification des appels clients et du parcours de publication. Ne pas réduire artificiellement le nombre de questions pour afficher une économie.

### M199-E — Reprises et coût complet

Conserver idempotence et absence de retry automatique. Distinguer :
- répétition du même generationId (récupération/idempotence) ;
- nouvelle génération explicitement demandée ;
- reprise après erreur certaine ;
- issue fournisseur inconnue après timeout.

Toute régénération partielle de questions nécessite un contrat d'identité/version et une preuve que les questions déjà validées ne changent pas. Ne pas l'implémenter dans le premier benchmark.

## 5. Protocole de comparaison

- Jeu de supports synthétiques représentatifs : texte dense, calculs, fractions, vocabulaire, histoire, page avec schéma, document multi-page, image illisible.
- Même modèle Mistral Small 4, endpoint EU, mêmes paramètres et mêmes sources pour chaque variante.
- Campagnes courtes d'abord, puis répétitions sur les variantes finalistes ; pas de campagne 36 appels avant correction des défauts de protocole.
- Ordre des variantes alterné pour limiter le biais de charge/latence.
- Évaluation pédagogique indépendante, à l'aveugle sur la variante.
- Ne pas loguer les images, data URLs, prompts, réponses brutes, secrets ou données personnelles/enfants.
- Inclure les timeouts et erreurs dans le dénominateur de coût par quiz exploitable.
- Ne pas fixer `max_tokens` avant d'avoir observé les distributions réelles et validé les cas de réponse longue.

### Indicateurs obligatoires

- tokens entrée/sortie par tentative ;
- appels fournisseur et nombre de tentatives par generationId ;
- durée totale et latence fournisseur ;
- octets/dimensions/nombre d'images, sans contenu ;
- taux de timeout, JSON invalide, validation structurelle et validation pédagogique ;
- coût estimé par quiz valide, avec tarif/version explicitement configurés ; coût inconnu reste null ;
- tokens et coût par question valide, en complément et non à la place du coût par quiz.

## 6. Garde-fous et critères de décision

Aucune variante n'est retenue si elle :
- dégrade l'exactitude des réponses ou des distracteurs ;
- produit des astuces fausses ou génériques ;
- omet les champs contractuels ;
- augmente les timeouts ou les reprises ;
- nécessite de retirer une validation ;
- ne permet pas d'expliquer le coût complet.

Aucun changement de modèle par défaut, de facturation, de quotas, de parcours utilisateur, de production ou de photos A/B dans ce cadrage. Pas de fusion. Pas de déploiement. `main` et `preserved/` restent intacts.

## 7. Ordre d'exécution proposé

1. Établir le jeu de tests et l'évaluation de référence du prompt actuel.
2. Tester M199-A et M199-B ensemble et séparément, sans changer le schéma.
3. Ajouter/valider la mesure agrégée par génération et le calcul coût versionné (sans tarif inventé).
4. Faire le prototype OCR isolé.
5. Décider ensuite si le contrat adaptatif et la génération partielle méritent un chantier dédié.
