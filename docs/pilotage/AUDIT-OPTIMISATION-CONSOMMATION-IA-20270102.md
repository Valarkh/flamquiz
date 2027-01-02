# Audit préparatoire — réduction de la consommation IA Flam'Quiz
Date : 2 janvier 2027
Branche de préparation : `prep/ai-consumption-audit-20270102`
Base examinée : `test/mistral-eu-auth-20270102` @ `4a826a76b28a430ed73127011403e34f6dbd0cf5`

## 1. Objectif et périmètre

Préparer les optimisations de consommation API sans interférer avec le benchmark A/B des photos mené par Vibe. Ce document est une analyse et une proposition de séquencement ; il ne modifie aucun comportement applicatif.

Fournisseur cible : Mistral, modèle primaire Mistral Small 4. Les essais comparatifs de modèles ne doivent pas rouvrir le choix fournisseur déjà arrêté.

## 2. État existant constaté dans le code examiné

### 2.1 Idempotence et réutilisation
- `backend/src/ai-generations.js` implémente un registre durable des générations.
- L'idempotence est indexée par (famille, profil, generationId).
- Une empreinte SHA-256 versionnée couvre le prompt, le niveau, les empreintes des images dans l'ordre, et les paramètres de révision / nombre de questions.
- Une répétition avec le même generationId et le même contenu restitue l'état existant ; la réutilisation du même identifiant avec un contenu différent est rejetée.
- Une reprise fournisseur n'est pas automatique ; le registre prévoit les états d'incertitude et de récupération.
- Limite : cette garantie protège les répétitions d'une même opération identifiée, mais ne constitue pas un cache sémantique entre deux nouveaux generationId. Une déduplication inter-sessions ne doit pas être ajoutée sans décision produit et vérification stricte du contexte pédagogique.

### 2.2 Mesure de consommation
- Le registre expose déjà inputTokens, outputTokens, generatedBytes, imageCount, questionCount, durée, nombre de tentatives et nombre d'appels fournisseur.
- Le schéma M168 stocke les compteurs d'usage des générations.
- La vue publique de génération renvoie les compteurs techniques, mais le coût est explicitement nul/non calculé.
- Il existe donc une base de télémétrie par génération ; le manque principal à étudier est son agrégation exploitable (par modèle, matière, type de génération, profil/période, taille d'image, résultat et taux d'échec), avec minimisation des données.

### 2.3 Appel fournisseur et prompts
- `backend/src/ai.js` construit un prompt système détaillé et ajoute le prompt utilisateur et les images.
- La limite de prompt utilisateur est de 12 000 caractères.
- Le corps Mistral/OpenAI utilise JSON mode et température 0,2 ; aucun plafond explicite de tokens de sortie n'est visible dans le chemin Mistral/OpenAI examiné.
- Le chemin Anthropic a un plafond max_tokens, mais ce n'est pas le fournisseur cible.
- L'usage fournisseur est extrait et retourné par l'adaptateur lorsqu'il est disponible.
- Toute réduction du prompt doit préserver les contrats de validation, la classification SIMPLE/VISUEL/INTERACTIF, la provenance et les règles de non-invention. Il faut mesurer les tokens avant/après, pas seulement le nombre de caractères.

### 2.4 Quotas et contrôle de concurrence
- Le service réserve et débite atomiquement le quota par profil et période.
- Le nombre de générations simultanées est borné (par défaut une).
- Ces mécanismes contrôlent l'accès et les quotas ; ils ne réduisent pas à eux seuls les tokens d'une génération.
- Ne pas confondre quota en unités/générations et consommation réelle en tokens ou coût fournisseur.

### 2.5 Images
- Le backend valide le MIME réel, la signature binaire, les dimensions, le nombre de pixels et la taille.
- Le client dispose déjà d'un sanitiseur et d'une optimisation de photo. Le benchmark photo A/B en cours doit rester isolé et être terminé avant toute autre modification de ce chemin.
- Le cache/déduplication par empreinte exacte existe dans l'identité de requête ; les octets d'image ne sont pas conservés dans le registre.

## 3. Opportunités classées

### P0 — Instrumentation économique fiable (sans changer la génération)
1. Construire une agrégation interne des champs déjà persistés : tokens d'entrée/sortie, appels fournisseur, latence, poids et nombre d'images, nombre de questions, statut.
2. Ajouter la dimension fournisseur/modèle/version de prompt à la mesure si elle n'est pas déjà enregistrée de manière non ambiguë.
3. Définir un coût estimatif versionné à partir du tarif contractuel réellement applicable, sans coder de tarif supposé et sans journaliser les secrets ou le contenu.
4. Suivre les indicateurs : tokens/génération réussie, tokens/question, coût estimé/quiz, taux de timeout, taux de reprise et appels évités.

Critères : données réconciliables avec les retours usage du fournisseur ; valeurs inconnues restent nulles, jamais zéro inventé ; aucune donnée d'image, prompt, réponse brute ou identifiant enfant dans un tableau de bord non autorisé.

### P1 — Cache sûr des résultats déjà générés
1. Cartographier le cycle de vie de generationId dans le client et le serveur.
2. Vérifier si une même action utilisateur peut obtenir un nouvel identifiant lors d'un retry réseau, d'un double tap ou d'une reprise d'écran.
3. Garantir que le même identifiant est conservé pour la même intention logique, jusqu'à résolution définitive.
4. Ajouter des tests de double clic, retry après perte de réponse, retour arrière, rafraîchissement et reconnexion.
5. Étudier ensuite seulement un cache de contenu exact inter-générations, avec clé incluant prompt version, modèle, paramètres, profil/niveau, matière, révision, images, autorisations et contexte ; durée de vie courte et invalidation claire.

Ne jamais réutiliser un quiz entre profils/enfants, ni entre niveaux, ni quand le prompt, le modèle ou le contenu source diffère. Pas de cache sémantique approximatif pour les contenus scolaires.

### P1 — Réduire les tokens du prompt et des sorties
1. Capturer un baseline des tokens entrée/sortie par scénario.
2. Identifier les consignes redondantes et les champs qui peuvent être déduits/validés côté serveur.
3. Garder les règles de sécurité, exactitude, provenance et contrat de sortie.
4. Définir une limite de sortie adaptée au nombre de questions demandé, après benchmark de la longueur réelle des réponses.
5. Mesurer séparément tokens d'entrée et sortie ; ne pas tronquer silencieusement les réponses.

### P1 — Réduire les appels inutiles
- Vérifier les chemins client qui déclenchent plusieurs demandes pour une seule intention.
- Auditer les retries côté client et serveur, les erreurs réseau et les états outcome_unknown.
- Maintenir zéro retry fournisseur automatique tant que le risque de double facturation d'un résultat incertain n'est pas maîtrisé.
- Déplacer les contrôles déterministes (arithmétique, unicité, format, cohérence d'indices) vers le code local/serveur ; une validation locale ne doit pas déclencher un nouvel appel IA.

### P2 — Prétraitement local et OCR conditionnel
- Étudier un OCR local pour les pages principalement textuelles, avec score de confiance.
- Utiliser le texte seul seulement si l'OCR est suffisamment fiable et si aucun schéma, tableau, mise en page, notation ou contexte visuel n'est nécessaire.
- Conserver le chemin vision Mistral pour les images complexes ou OCR incertain.
- Ne pas ajouter un appel OCR cloud : cela déplacerait la consommation vers un autre fournisseur.
- Prototype hors parcours élève, benchmarké sur les mêmes corpus synthétiques.

### P2 — Génération déterministe et catalogue
- Réutiliser prioritairement les quiz validés du catalogue quand ils correspondent exactement au niveau, à la notion et à la progression.
- Étudier la génération algorithmique pour les familles d'exercices fermées (calculs simples, tables, conversions déterministes) avec tests pédagogiques.
- Réserver Mistral à l'interprétation d'une photo, à la compréhension d'un texte libre et aux tâches réellement génératives.
- Ne jamais substituer une question générique à un contenu qui doit être ancré dans la photo de l'élève.

## 4. Ordre de travail recommandé

1. Terminer le benchmark A/B des photos de Vibe ; aucune modification concurrente du sanitiseur ou du flux photo.
2. Réaliser un audit ciblé du cycle generationId côté client et serveur et vérifier l'usage des champs déjà enregistrés.
3. Produire un rapport baseline de tokens par génération à partir des données existantes.
4. Implémenter l'instrumentation agrégée, minimisée et non bloquante.
5. Tester la compaction des prompts et le plafonnement de sortie sur corpus contrôlé.
6. Tester OCR local et génération déterministe en prototypes isolés.
7. Mesurer les économies cumulées et contrôler la qualité pédagogique avant toute intégration.

## 5. Garde-fous

- Ne jamais afficher, demander, committer ou journaliser une clé API.
- Données synthétiques uniquement pour les tests IA contrôlés.
- Ne pas toucher à `main` ni à `preserved/`.
- Ne pas fusionner de PR, déployer, supprimer de branche ou modifier la facturation.
- Ne pas modifier le benchmark photo de Vibe ni ses fichiers pendant son exécution.
- Ne pas baisser les validateurs ni accepter un contenu pédagogiquement invalide pour améliorer artificiellement les taux.
- Aucun appel API supplémentaire pour mesurer les tokens si le retour usage du fournisseur suffit.
- Conserver Mistral Small 4 comme modèle primaire retenu.

## 6. Livrable attendu de la prochaine mission

Un audit avec preuves de code et tests, puis une proposition de petites modifications indépendantes, classées par économie mesurée, risque pédagogique, coût d'implémentation et réversibilité. Aucune modification du parcours de production avant validation explicite des résultats.

## 7. Conclusion initiale

Flam'Quiz possède déjà une fondation utile : idempotence par identifiant de génération, empreinte de requête, quotas atomiques, limite de concurrence, journalisation de compteurs de tokens et absence de retry automatique. Les gains les plus rapides ne consistent donc pas à recréer un cache ou un système de quotas, mais à mieux exploiter ces fondations : s'assurer que les retries réutilisent le même generationId, agréger les métriques existantes, réduire prudemment le prompt/la sortie, puis éviter les appels IA pour les contenus déjà validés ou déterministes.
