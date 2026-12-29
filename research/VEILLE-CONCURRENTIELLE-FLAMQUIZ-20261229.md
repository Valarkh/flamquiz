# Veille concurrentielle — première comparaison Flam’Quiz
Date : 2026-12-29
Statut : première photographie, à enrichir régulièrement.
Périmètre : fonctionnalités documentées/testées dans Flam’Quiz jusqu’aux lots M169 et M170-B2, comparées aux pages officielles publiques des produits. Cette note n'est ni un audit exhaustif des applications mobiles ni une validation juridique.

## 1. Positionnement actuel de Flam’Quiz

Flam’Quiz ne cherche pas à être une plateforme généraliste pour étudiants ou enseignants. Son angle distinctif est un parcours familial/enfant :
- un enfant peut commencer directement en espace invité, sans compte adulte préalable, avec un périmètre volontairement limité ;
- l'espace invité comprend un seul profil, un seul appareil et trois générations IA gratuites ; les crédits restants sont conservés au rattachement adulte ;
- profil et progression invités doivent rester conservés sur le même appareil indépendamment de l'abonnement, sans expiration courte automatique ; perte de l'appareil/données locales avant rattachement = perte irrécupérable annoncée ;
- création de quiz à partir de photos de cours, avec génération IA structurée (8 questions dans le contrat actuel), correction et explication pendant le jeu ;
- progression certifiée côté serveur : leçons, niveaux, badges acquis, étoiles/récompenses et historique ;
- sessions de quiz reprenables après fermeture/rechargement ; résilience à une coupure réseau pendant un quiz déjà ouvert, avec sauvegarde locale et resynchronisation ;
- séparation enfant/parent, PIN parental et isolation des familles ;
- identité visuelle ludique et mascotte Flamme.

État technique à ne pas sur-vendre : M166 à M169 et M170-B1/B2 ont des preuves techniques CI sur des environnements synthétiques/réels locaux. Cela ne vaut pas validation L4 sur appareils physiques, ni ouverture publique. P9 conformité mineurs est toujours bloquante. P9-R2, portant sur l'assainissement photo fail-closed, est en cours de préparation/exécution côté Vibe et ne doit pas être présentée comme déjà livrée.

## 2. Échantillon de concurrents pertinents

### Quizlet
- Génère des tests, flashcards et guides à partir de notes, documents, diapositives et photos de notes manuscrites.
- Les Practice Tests permettent de choisir la longueur, les types de questions et parfois une limite de temps.
- Les Study Guides peuvent transformer les documents en plans, résumés, flashcards et tests.
- Smart Assist présente un brouillon modifiable avant publication.
- Des restrictions d'âge et d'éligibilité s'appliquent à certaines fonctions IA ; la page d'aide indique notamment 18 ans en France pour plusieurs outils de génération.
Sources : https://quizlet.com/features/ai-test-generator ; https://quizlet.com/features/ai-flashcard-generator ; https://help.quizlet.com/hc/en-us/articles/39606772122509-Creating-study-sets-with-Smart-Assist ; https://help.quizlet.com/hc/en-us/articles/25946589648013-Studying-with-Practice-Tests

### StudySmarter
- Transforme des photos, PDF, PowerPoint et Word en contenus de révision.
- Propose flashcards, résumés, chapitres/leçons, questions, examens blancs, planning de révision et synchronisation multi-appareils.
- Les questions faibles peuvent revenir plus souvent ; corrections et explications accompagnent les sessions.
- Le modèle gratuit existe, avec des limites d'usage IA et des fonctions Premium.
Sources : https://www.studysmarter.fr/ ; https://www.studysmarter.co.uk/ai/

### Knowt
- Transforme une photo de notes ou de manuel en résumé, flashcards, quiz et questions à poser à l'IA.
- Propose plusieurs modes : Learn, test pratique, répétition espacée, cartes et jeu d'association.
- En répétition espacée, l'apprenant évalue la difficulté ; les cartes difficiles reviennent plus vite et les cartes maîtrisées plus tard.
- Le plan gratuit est généreux pour les modes d'étude, mais certaines fonctions de synthèse IA sont limitées.
Sources : https://knowt.com/ai-image-summarizer ; https://knowt.com/learn-mode ; https://help.knowt.com/en/articles/10714645-how-do-i-use-spaced-repetition-mode ; https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students

### Kahoot!
- Génère des quiz depuis un thème, PDF, URL, Wikipédia, diapositives et ressources pédagogiques.
- L'utilisateur peut choisir difficulté, longueur, langue et format ; les questions sont proposées en aperçu et peuvent être sélectionnées, modifiées ou supprimées avant publication.
- L'assistant peut aussi vérifier la précision d'une question, augmenter sa difficulté et suggérer des images.
- Les modes individuels comprennent flashcards, Learn et test, en plus du jeu animé collectif.
Sources : https://support.kahoot.com/hc/fr/articles/40803785990675-Comment-g%C3%A9n%C3%A9rer-un-kahoot-avec-l-IA ; https://support.kahoot.com/hc/en-us/articles/36449742465437-How-to-use-Kahoot-Assistant ; https://support.kahoot.com/hc/en-us/articles/360021489353-How-to-use-self-study-modes-in-the-Kahoot-app

### Duolingo (référence UX/gamification, pas concurrent direct)
- Parcours progressif, difficulté ajustée aux forces/faiblesses, pratique ciblée des erreurs, révisions et rappels.
- Séries quotidiennes, objectifs, quêtes et motivation sociale.
- L'offre familiale partage un abonnement entre plusieurs comptes distincts.
Sources : https://blog.duolingo.com/duolingo-teaching-method/ ; https://blog.duolingo.com/guide-to-duolingo-practice-hub/ ; https://www.duolingo.com/help/what-is-a-streak ; https://blog.duolingo.com/plus-family-plan/

## 3. Comparaison fonctionnelle

| Domaine | Flam’Quiz | Concurrents observés | Lecture critique |
|---|---|---|---|
| Source de création | Photos de cours, parcours enfant simple | Photos + PDF + PPT + texte + URL + parfois vidéo/audio | Notre simplicité est un avantage enfant, mais l'import PDF pourrait être utile aux parents plus tard. Ne pas élargir avant d'avoir fiabilisé la photo. |
| Génération | 8 questions, schéma strict, explications | Longueur et types souvent configurables ; certains proposent plusieurs formats | Le format fixe garantit une expérience prévisible, mais peut devenir rigide. À mesurer auprès d'enfants avant de modifier. |
| Contrôle qualité IA | Validation structurelle stricte, anti-doublons, choix non ambigus, erreurs explicites | Kahoot propose aperçu, sélection et vérification de précision ; Quizlet propose brouillon modifiable | Notre validation technique protège la cohérence du jeu, mais ne prouve pas la justesse pédagogique de chaque question par rapport à la photo. C'est un risque important à traiter. |
| Expérience de jeu | Jeu solo enfant, feedback et explication après réponse | Kahoot plus polyvalent ; Knowt/Quizlet plusieurs modes de pratique | Le parcours focalisé est cohérent. Il faudra éviter de devenir monotone si l'enfant enchaîne les quiz. |
| Révisions adaptatives | Progression certifiée et classement par leçons/niveau | Knowt et StudySmarter font revenir les notions difficiles ; Duolingo adapte les exercices et révise les erreurs | C'est probablement le plus gros écart pédagogique à moyen terme : connaître la progression n'est pas encore la même chose que choisir automatiquement quoi réviser ensuite. |
| Gamification | Flamme, étoiles, badges, progression | Duolingo et Kahoot ont des mécaniques très développées | Notre base est suffisante. Ne pas ajouter des mécaniques juste pour imiter les concurrents ; privilégier motivation non culpabilisante. |
| Continuité | Reprise de quiz et outbox/résilience pendant un quiz ouvert | StudySmarter synchronise les sets entre appareils ; les autres ont leurs propres sauvegardes de compte | Notre reprise est un vrai atout technique, mais le shell n'est pas encore rechargeable hors ligne complet et le L4 physique reste ouvert. |
| Enfant/parent | Espace invité enfant, puis rattachement adulte ; PIN et séparation | Les produits étudiés sont surtout conçus autour de comptes d'élèves/étudiants ou d'un organisateur/enseignant | Notre parcours est différenciant, mais aussi plus délicat juridiquement et en matière de protection des données. P9 doit rester un verrou. |
| Modèle gratuit | 3 générations IA invitées, progression conservée indépendamment de l'abonnement | Limites IA variables ; Knowt/StudySmarter ont des modes d'étude gratuits plus étendus | Le quota doit limiter le coût IA, pas donner l'impression que l'enfant perd son travail s'il ne paie pas. Notre décision de séparer progression et abonnement est saine. |
| Protection des données | Architecture d'isolation, absence de stockage photo dans le registre IA ; assainissement photo en cours | Kahoot affirme que les documents IA sont traités temporairement et non utilisés pour entraîner ses modèles ; pratiques variables selon produits | Il faudra une promesse claire et vérifiable sur photos, prestataire, conservation, suppression et transferts. La sécurité technique seule ne remplace pas l'information P9. |

## 4. Premiers constats critiques

### Décisions à conserver
1. **Un enfant peut découvrir et commencer sans devoir créer immédiatement un compte parent.** C'est un vrai différenciateur d'accessibilité, à condition de verrouiller P9 avant tout usage réel.
2. **La progression ne doit pas être conditionnée à l'abonnement.** Le profil invité et ses acquis doivent survivre sur l'appareil ; l'abonnement doit ouvrir des services, pas servir de menace de perte.
3. **La progression certifiée côté serveur et la reprise de quiz sont des fondations solides.** Ce n'est pas visible comme une fonction marketing, mais cela évite pertes, doublons et récompenses falsifiées.
4. **Garder une expérience enfant simple.** Les outils adultes très riches de Quizlet/Kahoot ne sont pas un modèle à reproduire intégralement.

### Points à challenger
1. **Qualité sémantique du quiz** : nos contrôles de format peuvent accepter huit questions parfaitement structurées mais pédagogiquement fausses, hors sujet ou trop difficiles. Une validation de cohérence avec la source et le niveau doit être étudiée, sans exposer l'enfant à une interface de correction compliquée.
2. **Répétition espacée / révision des erreurs** : les concurrents proposent de faire revenir les notions difficiles. Notre progression indique ce qui a été fait, mais une prochaine étape utile serait de recommander automatiquement une courte révision des notions fragiles.
3. **Diversité des exercices** : QCM fixes et séries de huit peuvent devenir répétitifs. Il faudra tester la fatigue et la compréhension avant d'ajouter vrai/faux, réponse courte, association ou autres formats.
4. **Paramétrage parent** : à terme, un parent pourrait choisir une durée ou un nombre de questions, sans donner à l'enfant un éditeur complexe. Ce n'est pas prioritaire.
5. **Promesse hors ligne** : ne jamais présenter Flam’Quiz comme entièrement utilisable hors ligne tant que le démarrage/rechargement du shell n'est pas pris en charge.

## 5. Priorisation proposée (pas une décision de développement)

- **P0 — avant familles** : conformité P9, photo assainie fail-closed, règles de conservation/effacement, validation sur appareils réels, qualité réelle des quiz et parcours d'erreur.
- **P1 — valeur pédagogique** : détection des erreurs récurrentes et mini-révisions ciblées ; contrôle de cohérence des questions par rapport à la source.
- **P2 — expérience** : étudier une petite variété de formats, durée de session et réglage parent simple.
- **P3 — confort** : import PDF parent, synchronisation/usage multi-appareils en fonction du parcours de rattachement et du retour des familles.

## 6. Méthode de veille pour la suite

Pour chaque fonction importante, maintenir une fiche :
- ce que Flam’Quiz fait réellement et niveau de preuve ;
- ce que font 2 à 4 produits comparables (avec sources officielles et, lorsque pertinent, retours utilisateurs) ;
- avantages/inconvénients de notre choix ;
- coût/complexité/risque pour un enfant ;
- décision : conserver, simplifier, améliorer, différer ou abandonner.

Les pages marketing sont des déclarations de fonctionnalités, pas des preuves indépendantes de leur efficacité pédagogique. Les comparaisons devront être complétées par des essais pratiques des applications et des retours utilisateurs quand cela apportera une information concrète.


## 7. Standards acquis — première version (mise à jour 2026-12-29)

Cette section distingue les standards de conception pédagogique des simples fonctions concurrentes. Les standards sont des critères de qualité à intégrer progressivement, pas une obligation d'ajouter un écran ou une mécanique pour chacun.

| Standard | Pourquoi c'est attendu | Situation Flam’Quiz | Orientation |
|---|---|---|---|
| Objectif d'apprentissage clair | Une activité doit aider l'enfant à apprendre une notion identifiable, pas seulement à cliquer ou gagner des points. | Quiz liés au cours et à la matière ; amélioration possible sur l'identification précise des notions. | Acquis : chaque activité doit avoir un objectif pédagogique explicite. |
| Rappel actif | L'enfant doit essayer de retrouver la réponse avant de la revoir. | Le QCM fait déjà pratiquer le rappel actif. | Acquis : préserver la tentative autonome avant l'explication. |
| Feedback correctif et explicatif | Dire seulement « faux » ne suffit pas ; une explication aide à comprendre l'erreur. | Explication affichée après réponse. | Acquis : conserver une explication compréhensible, juste et liée à la question. |
| Réactivation dans le temps | Revoir une notion à plusieurs moments favorise la rétention durable. | Progression certifiée disponible, mais moteur de planification de révisions ciblées à construire/évaluer. | Standard pédagogique à acquérir : proposer de courtes révisions au bon moment. |
| Révision ciblée des erreurs | Les notions mal maîtrisées doivent revenir davantage que celles acquises. | Historique et résultats certifiés constituent une base ; pas encore une planification adaptative démontrée. | À prévoir après les chantiers bloquants. |
| Variété au service de l'apprentissage | Plusieurs formats peuvent tester des compétences différentes ; la variété ne doit pas devenir décorative. | QCM dominant actuellement. | À tester plus tard ; ne pas multiplier les formats avant validation de la qualité. |
| Difficulté et rythme adaptés | Un enfant ne doit être ni constamment bloqué ni artificiellement récompensé. | Niveau scolaire serveur et progression par niveau ; adaptation fine à la performance non démontrée. | Standard à étudier après collecte de retours d'usage. |
| Interface simple et sans distractions | Les décorations, notifications et animations sans fonction pédagogique peuvent détourner l'attention. | Direction visuelle M167 sobre, fond statique, réduction des animations. | Acquis : toute animation/notification doit avoir une raison pédagogique ou de feedback. |
| Autonomie de l'enfant | L'enfant doit comprendre quoi faire et pouvoir progresser sans assistance permanente. | Parcours invité et expérience enfant autonome prévus ; validation réelle avec enfants non faite. | Acquis comme principe UX, à tester en L4 encadré après P9. |
| Accessibilité | Lisibilité, tailles, contraste, temps adapté et commandes compréhensibles doivent servir des enfants différents. | Contraste/focus et responsive testés sur Chromium ; audit accessibilité complet et essais variés non faits. | Standard à acquérir progressivement, au-delà du seul responsive. |
| Protection et transparence des données | L'enfant et le parent doivent comprendre les données utilisées, leur finalité et les tiers impliqués. | P9 en cours ; ne pas considérer la conformité acquise. | Verrou avant familles, pas simple amélioration facultative. |
| Mesurer l'apprentissage, pas seulement l'engagement | Temps passé, séries et badges ne prouvent pas que l'enfant apprend. | Étoiles, badges, progression et scores disponibles. | Acquis : les métriques de jeu ne doivent jamais être présentées comme preuve suffisante d'apprentissage. |

### Références pédagogiques importantes

- Le rapport expert de l'American Psychological Association sur l'apprentissage des enfants et adolescents avec les technologies éducatives recommande les stratégies fondées sur la recherche : rappel actif, révisions espacées, mélange raisonné de notions, exemples et explications. Il met en garde contre les produits qui privilégient les clics, récompenses et temps passé plutôt que l'apprentissage. Source : https://www-apa-org.ezproxy.usc.edu.au/pubs/reports/childrens-adolescents-learning-educational-technology.pdf
- Le même rapport recommande une conception simple qui limite les distractions, et une attention particulière à la protection des données des jeunes. Source : même rapport, recommandations 5 et 9.
- Knowt présente plusieurs modes d'étude, dont Learn, Matching, Test et répétition espacée, avec retour des questions difficiles : https://knowt.com/teachers/independent-learning-study-skills
- Kahoot! met en avant des rapports permettant de repérer les lacunes, des exercices à son rythme et des aménagements comme lecture à voix haute, temps supplémentaire et tailles de police dynamiques : https://kahoot.com/schools/

### Règle de décision

Un standard acquis n'implique pas qu'il faille l'implémenter immédiatement. On vérifie d'abord :
1. le bénéfice réel pour l'apprentissage et l'autonomie de l'enfant ;
2. le risque de distraction, de culpabilisation ou de complexité ;
3. le coût et le risque technique par rapport à l'architecture existante ;
4. le moment approprié dans la roadmap.

Une fonctionnalité concurrente n'est donc jamais ajoutée uniquement parce qu'elle existe chez un concurrent.
