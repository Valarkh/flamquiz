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


## 8. Référentiel élargi des standards — version de travail 2

**Légende de statut**
- **Acquis comme exigence** : principe retenu pour Flam’Quiz ; cela ne signifie pas que tous les écrans ou tests le démontrent.
- **Déjà présent, preuve partielle/technique** : fonction existante, mais validation utilisateur ou appareil réel encore nécessaire.
- **À acquérir** : manque fonctionnel ou contrôle à construire.
- **À vérifier** : les preuves actuelles ne permettent pas de conclure.
- **Option** : utile dans certains contextes, pas un standard universel.

### A. Pédagogie et efficacité d'apprentissage

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Objectif d'apprentissage explicite | Acquis comme exigence | Chaque quiz sert une notion ou compétence identifiable. |
| Rappel actif avant affichage de la solution | Déjà présent | L'enfant doit chercher avant de recevoir la réponse. |
| Feedback correctif, explicatif et compréhensible | Déjà présent, qualité à vérifier | Expliquer pourquoi, pas seulement afficher juste/faux ; éviter les explications fausses ou trop complexes. |
| Réactivation espacée | À acquérir | Faire revenir les notions après un délai adapté, plutôt que seulement proposer de refaire le même quiz immédiatement. |
| Révision prioritaire des notions fragiles | À acquérir | Identifier les erreurs répétées et proposer une courte reprise ciblée. |
| Progression cumulative et consolidation | À vérifier | Vérifier qu'une notion déjà vue réapparaît dans de nouveaux contextes et reste maîtrisée. |
| Mélange raisonné de notions (interleaving) | Option pédagogique à expérimenter | Mélanger des notions proches lorsque cela aide à les distinguer ; éviter le mélange prématuré qui surcharge un débutant. |
| Exemples et indices gradués | À acquérir/étudier | Aider l'enfant à retrouver la démarche sans lui donner immédiatement la réponse. |
| Difficulté ajustée au niveau et aux résultats | Partiel | Le niveau scolaire est autoritaire côté serveur ; l'adaptation fine de la difficulté n'est pas démontrée. |
| Transfert des connaissances | À vérifier | Une bonne performance sur le même QCM ne prouve pas que l'enfant sait appliquer la notion dans un exercice différent. |
| Évaluation formative sans enjeu excessif | Acquis comme exigence | Les erreurs servent à apprendre ; éviter que chaque essai ressemble à un examen ou à une sanction. |
| Mesure de rétention, pas seulement score immédiat | À acquérir | Distinguer réussite immédiate, maîtrise durable et simple répétition d'un contenu connu. |

Ces critères s'appuient notamment sur les travaux de synthèse sur le rappel actif, la pratique distribuée et l'entrelacement. Les bénéfices dépendent toutefois du contenu, de l'âge et de la manière dont la pratique est conçue : ne pas appliquer un algorithme uniforme à toutes les notions. [APA](https://www-apa-org.ezproxy.usc.edu.au/pubs/reports/childrens-adolescents-learning-educational-technology.pdf) ; [méta-analyse en contexte scolaire, 2026](https://link.springer.com/article/10.1007/s10648-026-10225-5) ; [revue Nature Reviews Psychology](https://www.nature.com/articles/s44159-022-00089-1).

### B. Qualité, sûreté et transparence de la génération IA

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Validation structurelle stricte | Déjà présent techniquement | Schéma, nombre de questions, choix et index corrects contrôlés côté serveur. |
| Absence de questions dupliquées ou ambiguës | Déjà présent techniquement | Les doublons et choix équivalents doivent être détectés ; conserver des tests de non-régression. |
| Exactitude par rapport au cours fourni | À acquérir / risque majeur | Chaque question et correction doivent être vérifiables à partir de la source ; une sortie JSON valide ne suffit pas. |
| Respect du niveau scolaire | Partiel | Le niveau est fourni/contrôlé, mais la difficulté réelle et le vocabulaire doivent être évalués. |
| Refus ou signalement si photo illisible/incomplète | À acquérir et sécuriser | Ne pas inventer le contenu manquant ; demander une nouvelle photo ou expliquer clairement l'échec. |
| Prétraitement photo sans fuite de l'original | En cours de traitement P9-R2 | Échec de conversion = arrêt complet ; ne jamais retomber sur le fichier original susceptible de contenir des métadonnées. R2 n'est pas considérée livrée tant que son rapport et ses preuves ne sont pas examinés. |
| Minimisation des données envoyées au modèle | À acquérir / P9 | N'envoyer que ce qui est strictement nécessaire ; éviter nom, établissement, visage et informations personnelles dans les photos/prompts. |
| Explication de l'usage de l'IA à l'enfant | À acquérir dans P9 | Message bref, compréhensible et honnête : l'IA aide à créer le quiz et peut se tromper. |
| Gestion sûre des erreurs et indisponibilités | Déjà présent techniquement, UX à vérifier | Pas de perte de travail, pas de débit de crédit indu, pas de boucle de relance coûteuse ; message utile à l'enfant. |
| Traçabilité sans conservation excessive | Partiel | Conserver les identifiants/états nécessaires à la fiabilité, pas les photos ou réponses brutes sans justification. |
| Contrôle humain/parental proportionné | À définir selon le parcours | Ne pas imposer à chaque enfant un écran d'administration ; donner au parent des moyens compréhensibles de contrôle. |

### C. Expérience enfant et ergonomie

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Une action principale clairement identifiable par écran | Acquis comme exigence, à auditer | L'enfant sait immédiatement quoi faire ensuite. |
| Navigation cohérente et prévisible | À vérifier sur tous les écrans | Même comportement des retours, validations, fermetures et changements d'onglet. |
| Langage adapté à l'âge/niveau | À vérifier | Consignes courtes, concrètes, sans jargon technique ou messages serveur exposés. |
| Feedback immédiat sans surcharge | Déjà présent, qualité à vérifier | Confirmer l'action et son résultat sans multiplier les effets visuels. |
| Prévention des erreurs et récupération simple | À acquérir/renforcer | Annulation ou reprise lorsque possible ; aucune impasse silencieuse. |
| Pas de culpabilisation ni de pression | Acquis comme exigence | Pas de perte punitive de série, honte, classement humiliant ou urgence artificielle. |
| Temps de session raisonnable et pauses | À étudier | Encourager des séances courtes et permettre d'arrêter/reprendre sans pénalité. |
| Animations fonctionnelles et sobres | Acquis comme exigence ; M167 base visuelle | Une animation doit expliquer, confirmer ou récompenser ; respecter réduction des animations. |
| Cohérence visuelle et hiérarchie | Partiel, chantier esthétique ouvert | Palette, typographie, boutons, cartes et états cohérents entre shell, jeu et espace parent. |
| Utilisation à une main et zones tactiles confortables | À tester | Boutons suffisamment grands et espacés sur téléphones courants. |
| États vides, chargement, erreur et hors ligne conçus | À vérifier | Chaque écran doit expliquer quoi faire quand il n'y a pas encore de données ou que le réseau manque. |
| Pas de dark patterns | Acquis comme exigence | Pas de pièges d'abonnement, faux compte à rebours, consentement précoché ou sortie volontairement difficile. |

### D. Accessibilité et inclusion

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Contraste suffisant | Partiel | Contrôler tous les textes, états désactivés, badges et éléments graphiques, pas seulement le bouton principal. |
| Texte redimensionnable sans perte | À tester | Agrandissement du texte sans troncature ni chevauchement. |
| Navigation clavier et focus visible | Partiel | Toutes les fonctions doivent rester utilisables au clavier ; ordre et focus cohérents. |
| Alternatives textuelles aux images utiles | À vérifier | Les images porteuses de sens ne doivent pas être uniquement décoratives ou muettes pour les technologies d'assistance. |
| Information jamais portée par la couleur seule | À vérifier | Ajouter texte, icône ou forme pour les états correct/faux, actif/inactif. |
| Réduction des animations | Partiellement présent | Respecter prefers-reduced-motion dans tous les composants, y compris le jeu. |
| Audio non indispensable | À acquérir comme exigence | Toute consigne sonore doit avoir une alternative visuelle ; sous-titres/transcription si audio informatif. |
| Tolérance aux difficultés de lecture/attention | À étudier | Phrases courtes, mise en page stable, pas de distraction inutile ; ne pas prétendre diagnostiquer un trouble. |
| Tests avec plusieurs tailles et orientations | Partiel | Les tests Chromium existants ne remplacent pas les appareils physiques ni les tests d'accessibilité. |

Référence normative de travail : WCAG 2.2, qui couvre aussi les usages mobiles et recommande de viser la version la plus récente. La conformité ne se déduit pas d'un test de contraste isolé : [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) ; [W3C — accessibilité mobile](https://www.w3.org/WAI/standards-guidelines/mobile/).

### E. Espace parent, confiance et contrôle familial

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Séparation claire espace enfant / espace parent | Déjà présent techniquement, usage à vérifier | Les actions parentales ne doivent pas être accessibles depuis le profil enfant. |
| Contrôle d'accès parental robuste | Partiel | PIN et contrôles serveur existent ; ergonomie, récupération et appareils réels restent à valider. |
| Compréhension des progrès | Partiel | Montrer notions maîtrisées/à revoir avec des mots simples, pas seulement des scores et étoiles. |
| Historique compréhensible | Partiel | Le parent doit pouvoir comprendre ce que l'enfant a fait et quand, sans surveillance excessive. |
| Paramètres utiles mais limités | À étudier | Niveau, profils et éventuelles limites de session ; éviter un panneau de configuration complexe. |
| Transparence sur les photos et l'IA | Bloqué par P9 | Dire quelles données sont envoyées, à qui, pourquoi, combien de temps et comment exercer les droits. |
| Pas de surveillance cachée | Acquis comme exigence | Pas de suivi comportemental publicitaire ni de collecte secrète des habitudes de l'enfant. |

### F. Fiabilité, continuité et qualité logicielle

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Sauvegarde durable des réponses et sessions | Déjà présent techniquement | M164/M169 apportent des preuves CI ; essais appareils réels encore nécessaires. |
| Idempotence et absence de doublons | Déjà présent techniquement | Une action rejouée ne doit pas créer plusieurs tentatives ou récompenses. |
| Synchronisation sans écrasement silencieux | Déjà présent techniquement | Révisions/CAS et conflits traités ; poursuivre la surveillance des cas limites. |
| Isolation stricte des familles/profils | Déjà présent techniquement | Preuves intégrées M166 ; ne pas confondre tests CI et audit de sécurité complet. |
| Gestion des migrations et compatibilité des versions | À maintenir | Un client ancien ne doit pas corrompre les données ou contourner une règle serveur. |
| États hors ligne clairement annoncés | Partiel | Le quiz ouvert résiste à une coupure, mais le shell ne se recharge pas entièrement hors ligne. |
| Récupération après fermeture/redémarrage | Déjà présent techniquement, L4 à faire | Tester fermeture forcée, redémarrage, stockage saturé et changement de réseau sur vrais appareils. |
| Surveillance des erreurs et alertes proportionnées | À acquérir/étudier | Détecter les pannes sans collecter le contenu scolaire ou les données personnelles inutiles. |
| Tests automatisés multi-niveaux | Déjà présent techniquement | L1/L2/L3 CI ; compléter L4 appareils et tests d'usage. |
| Sauvegarde, export et suppression vérifiables | À acquérir dans P9 | Procédures complètes, idempotentes, y compris données locales, fournisseurs et sauvegardes. |

### G. Protection des mineurs, données et sécurité

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Protection des données par défaut et minimisation | Verrou P9 | Collecter le minimum ; réglages protecteurs par défaut. |
| Information adaptée à l'âge | Verrou P9 | Explication enfant courte et information parent complète, accessibles avant le traitement concerné. |
| Base légale et consentement qualifiés par finalité | Verrou P9 | Ne pas confondre accès au service, création de compte, photo/IA, mesure d'audience et abonnement. |
| Vérification proportionnée de l'âge/autorité parentale | À cadrer dans P9 | Pas de collecte systématique de pièces d'identité ; la méthode doit néanmoins être juridiquement et techniquement suffisante pour le risque et la finalité. |
| Durées de conservation documentées par catégorie | À acquérir dans P9 | Distinguer progression, photos, quiz, journaux de sécurité, preuves de consentement et données de facturation. |
| Effacement complet et démontrable | À acquérir dans P9 | Inclure base, Auth, stockage local, IndexedDB, prestataires et cycle des sauvegardes. |
| Sécurité des secrets et des sessions | Partiel / à maintenir | Aucun secret fournisseur dans le client ; rotation/révocation et contrôles backend. |
| Protection contre abus et fraude sans pénaliser les familles | Partiel | Mesures anti-abus à concevoir avec minimisation et seuils proportionnés ; pas de fingerprinting excessif. |
| Pas de publicité ciblée/profilage commercial des enfants | Acquis comme exigence | Modèle économique sans publicité comportementale destinée aux enfants. |
| Transparence prestataires et transferts internationaux | Verrou P9 | Identifier sous-traitants, lieux de traitement, garanties et responsabilités. |
| Analyse d'impact si nécessaire | À évaluer dans P9 | Décision documentée selon les risques réels du traitement. |

Références : [CNIL — recommandation applications mobiles modifiée](https://www.cnil.fr/sites/cnil/files/2025-04/recommandation-applications-mobiles-modifiee.pdf) ; [UNICEF — IA centrée sur l'enfant](https://www.unicef.org/digitalimpact/stories/child-centric-ai) ; [UNICEF — vie privée en ligne](https://www.unicef.org/parenting/child-care/online-privacy).

### H. Modèle économique et relation de confiance

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Prix et limites visibles avant achat | À concevoir avant abonnement | Pas de surprise au moment du paiement. |
| Progression non prise en otage par l'abonnement | Décision produit acquise | La progression invitée reste conservée sur l'appareil ; l'abonnement n'est pas une condition de conservation. |
| Quota IA compréhensible | Déjà spécifié pour invité | Afficher clairement les générations restantes et expliquer ce qui consomme un crédit. |
| Pas de débit sur échec technique | Déjà spécifié/testé B2 | Une génération échouée ou une photo rejetée ne doit pas être facturée comme une réussite. |
| Résiliation et suppression simples | À concevoir | Le parent doit pouvoir arrêter le paiement et exercer ses droits sans parcours dissuasif. |
| Pas d'urgence artificielle ni de vente à l'enfant | Acquis comme exigence | Les décisions financières appartiennent à l'adulte ; aucune pression commerciale sur l'enfant. |
| Valeur gratuite réellement utile | Décision partiellement acquise | Le mode découverte doit permettre de comprendre le produit sans donner une fausse impression de gratuité illimitée. |

### I. Compatibilité, performance et maintenance

| Standard | Statut Flam’Quiz | Attendu / critère de qualité |
|---|---|---|
| Responsive téléphone/tablette/ordinateur | Partiel | M167 a corrigé un débordement mobile ; vérifier tous les écrans et appareils. |
| Performances sur appareils modestes | À tester | Temps de démarrage, mémoire, traitement photo et fluidité mesurés sur appareils représentatifs. |
| Compatibilité navigateurs | À vérifier | Définir les navigateurs et versions supportés, puis tester les fonctions critiques. |
| Résilience réseau variable | Partiel | Coupures pendant quiz gérées ; shell offline complet non disponible. |
| Mise à jour sûre et réversible | À acquérir/maintenir | Déploiements contrôlés, migrations compatibles, possibilité de retour arrière. |
| Support et diagnostic compréhensibles | À concevoir | Messages d'erreur non techniques pour les familles et diagnostic minimal côté support. |

### J. Ce qui n'est pas un standard obligatoire

Les fonctionnalités suivantes existent dans certains produits mais ne doivent pas être ajoutées par réflexe :
- classements publics, compétition entre enfants et partage social ;
- séries quotidiennes punitives, rappels insistants et notifications de rétention ;
- avatars/objets cosmétiques payants ;
- chat libre avec une IA généraliste ;
- import de tous les formats de fichiers dès la première version ;
- dizaines de formats d'exercices ;
- tableau de bord parent avec surveillance détaillée de chaque clic ;
- adaptation algorithmique opaque ou difficulté qui change sans explication ;
- audio, vidéo, réalité augmentée ou IA vocale si cela n'apporte pas de bénéfice pédagogique démontré.

### Synthèse du référentiel

Les standards ne sont pas tous au même niveau :
1. **Fondations déjà solides techniquement** : progression serveur, séparation des profils/familles, idempotence, reprise de quiz, résilience d'une session ouverte, contrôle structurel de génération.
2. **Exigences de conception déjà retenues** : simplicité enfant, autonomie, feedback explicatif, absence de culpabilisation, sobriété des animations, progression indépendante de l'abonnement, pas de publicité comportementale enfant.
3. **Écarts pédagogiques les plus importants** : répétition espacée, révision ciblée, mesure de rétention et contrôle sémantique de la qualité IA.
4. **Verrous avant familles** : P9, assainissement photo fail-closed, conservation/effacement, sous-traitants et bases légales, puis essais L4 sur appareils réels.
5. **Écarts UX/accessibilité à mesurer** : parcours complet enfant/parent, redimensionnement, clavier/focus, alternatives non visuelles, états d'erreur et tests physiques.

Ce référentiel est volontairement plus large que la première liste, mais il n'est pas encore une certification exhaustive : il doit être affiné par des essais concrets des applications concurrentes, des retours d'utilisateurs et des tests de Flam’Quiz. Les standards de conception ne valent jamais preuve de conformité ni preuve d'implémentation.


## 9. Veille approfondie — révisions adaptatives et qualité de l'apprentissage (2026-12-29)

### 9.1 Comparaison plus précise des mécanismes de révision

| Produit | Mécanisme observé dans la documentation officielle | Enseignement pour Flam’Quiz | Limite de la comparaison |
|---|---|---|---|
| Knowt | L'apprenant classe chaque carte « Again / Hard / Good / Easy » ; les cartes difficiles reviennent plus tôt et les faciles plus tard ; possibilité de choisir le nombre de nouvelles cartes quotidiennes et les intervalles. | Une planification par difficulté et intervalles est devenue une fonction identifiable des outils de révision. | L'auto-évaluation d'une carte n'est pas forcément adaptée à un jeune enfant ; les intervalles doivent être adaptés aux notions et aux âges. |
| Quizlet Learn | Questions adaptatives fondées sur le comportement d'étude ; formats QCM, vrai/faux et écrit ; difficulté accrue lorsque les réponses sont correctes ; sessions ciblées sur les notions difficiles. | L'adaptation peut être intégrée à une session courte sans créer un tableau de bord compliqué. | Fonctionnalités et accès varient selon l'abonnement ; ne pas assimiler une adaptation commerciale à une preuve d'efficacité supérieure. |
| StudySmarter | Parcours par chapitres, leçons courtes, test de chapitre, planning jusqu'à une échéance ; le parcours peut être actualisé si les supports changent. | Une organisation par notions/chapitres donne du sens aux résultats et permet de décider quoi réviser. | Produit davantage orienté étudiants/planification d'examens ; trop lourd pour le parcours enfant simple de Flam’Quiz. |
| Kahoot! | Modes individuels Learn et Flashcards ; les questions ratées peuvent être répétées ; sessions commencées conservées pour reprise. | La reprise et le retour ciblé des erreurs peuvent être proposés sans imposer une session collective. | Les rapports détaillés ne sont pas générés dans certains modes solo ; les mécaniques swipe ne sont pas nécessairement pertinentes pour l'apprentissage de chaque matière. |

Sources officielles :
- Knowt, Spaced Repetition Mode (27 octobre 2026) : https://help.knowt.com/en/articles/10714645-how-do-i-use-spaced-repetition-mode
- Quizlet, Learn : https://quizlet.com/features/learn ; modes d'étude : https://quizlet.com/features/study-modes
- StudySmarter, Study Plan : https://www.studysmarter.co.uk/features/study-plan/
- Kahoot!, modes d'étude individuels (mise à jour septembre 2026) : https://support.kahoot.com/hc/en-us/articles/360021489353-How-to-use-self-study-modes-in-the-Kahoot-app

### 9.2 Ce que dit la recherche sur l'apprentissage scolaire

Une méta-analyse de 2026 portant sur 53 études et 7 303 élèves en contexte scolaire (primaire et secondaire) rapporte des effets moyens positifs :
- rappel actif / testing effect : g = 0,37 ;
- pratique espacée : g = 0,20 ;
- entrelacement : g = 0,40.

Les auteurs soulignent que ces effets sont conditionnés par le type de connaissance, la forme de l'évaluation, les délais et la qualité/le moment du feedback. La conclusion opérationnelle est de ne pas utiliser une méthode unique et uniforme pour tous les apprentissages.

Source : Camp et al., *A Meta-Analysis of the Effectiveness and Boundary Conditions of Retrieval Practice, Distributed Practice, and Interleaved Practice in Authentic School Classrooms* (2026), https://link.springer.com/article/10.1007/s10648-026-10225-5

Une revue méta-analytique publiée en 2025 sur la pratique distribuée en classe rapporte également un effet favorable à la pratique distribuée par rapport à la pratique massée (d = 0,54 ; 22 rapports, plus de 3 000 participants), tout en indiquant que les données ne permettent pas une analyse complète de tous les modérateurs.

Source : *The Distributed Practice Effect on Classroom Learning: A Meta-Analytic Review of Applied Research* (2025), https://pmc.ncbi.nlm.nih.gov/articles/PMC12189222/

**Conséquence :** Flam’Quiz devrait favoriser de petites reprises réparties dans le temps, mais ne doit pas imposer un calendrier arbitraire identique à toutes les notions. Le bon délai dépend du contenu, de la difficulté et du niveau de maîtrise observé.

### 9.3 Recommandation produit : une file « À revoir » discrète

Proposition de conception à évaluer, pas décision de développement :
1. À partir des tentatives certifiées, identifier les leçons fragiles (erreurs répétées, réussite irrégulière, absence de réussite récente).
2. Constituer une petite sélection de révision, limitée en durée et en nombre de questions, plutôt qu'un nouveau long quiz systématique.
3. Faire revenir les notions fragiles plus tôt ; espacer celles qui sont maîtrisées.
4. Varier progressivement la formulation ou le contexte pour vérifier la compréhension, pas seulement la mémorisation de la réponse.
5. Montrer à l'enfant une consigne positive (« Quelques notions à revoir »), sans badge rouge, dette, série perdue ou message culpabilisant.
6. Laisser l'enfant terminer une session et revenir plus tard ; ne pas transformer la révision en obligation quotidienne.

**Données nécessaires :** leçon stable, date de tentative, réponse/résultat par question, nombre d'expositions, niveau scolaire et contexte de génération. Le moteur doit s'appuyer sur des résultats fiables et ne jamais accepter une déclaration cliente comme preuve de maîtrise.

**Prudence technique :** la projection M165/M165.1 certifie progression, leçons et badges ; elle ne constitue pas encore, à elle seule, un moteur de planification de répétition espacée. Il faut vérifier si le détail des réponses par question et les versions de quiz suffisent à reconstruire des signaux pédagogiques stables. Ne pas déduire une maîtrise d'une seule bonne réponse ou d'un score global.

### 9.4 Recommandation produit : qualité sémantique du quiz IA

Les concurrents permettent de choisir des formats, de prévisualiser ou de modifier des questions. Cela répond à un problème différent de la validation de schéma.

Pour Flam’Quiz, une validation pédagogique devrait examiner chaque question selon les critères suivants :
- **ancrage source** : la réponse est-elle réellement soutenue par la photo/le cours transmis ?
- **exactitude** : l'énoncé, la bonne réponse et l'explication sont-ils factuellement corrects ?
- **univocité** : une seule réponse est-elle défendable, sans ambiguïté ?
- **niveau** : vocabulaire, calcul et raisonnement sont-ils adaptés au niveau demandé ?
- **couverture** : le quiz couvre-t-il plusieurs notions importantes plutôt que répéter la même information ?
- **valeur cognitive** : la question vérifie-t-elle une compréhension ou seulement un détail trivial, lorsque le cours s'y prête ?
- **feedback** : l'explication corrige-t-elle réellement l'erreur et ne révèle-t-elle pas une règle fausse ?
- **incertitude** : si la source est illisible ou insuffisante, le système doit s'abstenir plutôt que compléter par invention.

Piste technique à étudier : validation secondaire indépendante de la génération, avec référence à la source ou extrait justificatif interne pour chaque réponse. La référence ne doit pas nécessairement être montrée à l'enfant. Toute question rejetée doit être régénérée ou conduire à une erreur explicite ; ne jamais abaisser les critères pour atteindre artificiellement huit questions.

### 9.5 Ce que je recommande de retenir maintenant

| Sujet | Classement | Décision proposée |
|---|---|---|
| Révisions espacées | Standard à acquérir | Ajouter au référentiel fonctionnel, après les verrous P9 et fiabilité. |
| Retour ciblé des notions fragiles | Bonne pratique à adopter | Priorité pédagogique élevée ; commencer simple et déterministe. |
| File de révision courte | Différenciateur possible | Préférer une file utile à un système complexe de cartes ou un planning d'étude adulte. |
| Auto-évaluation Again/Hard/Good/Easy par l'enfant | Option non prioritaire | Ne pas copier Knowt directement ; utiliser d'abord les réponses observées et un vocabulaire enfant. |
| Variété QCM / vrai-faux / réponse courte | Bonne pratique à étudier | Ne pas l'ajouter avant de vérifier la qualité, l'accessibilité et le coût de correction. |
| Planificateur d'examens complet | Option non prioritaire | Inadapté au positionnement familial enfant actuel. |
| Vérification sémantique indépendante des questions IA | Priorité qualité élevée | À étudier avant ouverture familles ; le contrôle de structure seul est insuffisant. |
| Répétition du même QCM jusqu'à réussite | À éviter comme seule stratégie | Risque de mémoriser les réponses sans comprendre la notion. |

### 9.6 Questions ouvertes à réserver à un arbitrage ultérieur

Aucune décision utilisateur n'est nécessaire immédiatement. Lorsque le moteur de révision sera prêt à être conçu, deux choix auront un impact réel :
- faut-il proposer les révisions automatiquement sur l'accueil enfant, ou uniquement dans l'onglet « Révisions » ?
- faut-il privilégier des questions nouvelles générées à partir du cours, ou réutiliser d'abord des questions existantes validées ?

Recommandation provisoire : entrée discrète dans l'accueil + accès complet dans Révisions ; réutilisation contrôlée des questions existantes au départ, puis variantes validées si le stock devient insuffisant. Cela évite de relancer inutilement l'IA et limite les coûts.


## 10. Veille approfondie — parcours enfant/parent, accessibilité et confiance (2026-12-29)

### 10.1 Khan Academy Kids : simplicité enfant, rôle parent et usage hors ligne

Khan Academy Kids (public cible annoncé : 2–8 ans, donc plus jeune que le cœur de cible scolaire de Flam’Quiz) apporte plusieurs repères intéressants :
- parcours d'apprentissage guidé avec un personnage récurrent et des retours encourageants ;
- progression visible dans une section dédiée aux adultes ;
- contrôles parentaux permettant de limiter certaines sections ;
- une partie précise de la bibliothèque est accessible hors ligne, mais l'ensemble du contenu nécessite une connexion ;
- l'offre familiale est gratuite, sans publicité ni achat intégré ; Khan Academy indique ne pas vendre les informations personnelles et recommande un pseudonyme plutôt qu'un nom réel ;
- la création initiale du compte à domicile repose sur l'adresse e-mail d'un parent, afin de sauvegarder et restaurer la progression.

Sources officielles :
- Présentation et confidentialité/prix : https://www.khanacademy.org/kids/pricing
- Parcours, contrôles parentaux et contenu hors ligne : https://khankids.zendesk.com/hc/en-us/articles/360006764812-Parent-and-Home-Account-Users-Getting-Started-and-creating-an-account-with-Khan-Academy-Kids
- Création de compte et restauration : https://khankids.zendesk.com/hc/en-us/articles/360006537272-How-do-I-set-up-an-account
- Tableau de bord parent : https://support.khanacademy.org/hc/en-us/articles/360039664491-What-can-I-do-from-the-Khan-Academy-Parent-Dashboard

**Ce que Flam’Quiz peut en retenir :**
1. Le personnage doit aider à guider et encourager, pas devenir un simple décor. La Flamme a donc une vraie fonction de compagnon, mais elle ne doit pas prendre le pas sur le cours.
2. L'espace parent doit répondre à des questions simples : qu'a travaillé mon enfant, que maîtrise-t-il, que pourrait-il revoir ?
3. Les contrôles parentaux doivent être compréhensibles et limités aux décisions utiles.
4. Le hors-ligne peut être progressif : mieux vaut annoncer précisément les fonctions disponibles hors ligne que prétendre que toute l'application fonctionne sans réseau.
5. Le pseudonyme et la minimisation doivent être privilégiés ; un nom complet n'est pas nécessaire pour un parcours pédagogique familial.

**Différence de positionnement :** Khan Academy Kids exige une adresse parentale pour créer/restaurer l'espace familial. Flam’Quiz a choisi un démarrage enfant direct et limité, avec rattachement adulte ultérieur. Ce choix est plus fluide au premier lancement, mais augmente les exigences de conception P9 : l'absence de compte adulte ne dispense pas de qualifier les bases légales et les traitements déclenchés par l'enfant.

### 10.2 Wayground (anciennement Quizizz) : différenciation pédagogique et accessibilité

La documentation Wayground décrit :
- plus de 18 types de questions et plusieurs ressources interactives (quiz, leçons, passages, flashcards, vidéos interactives) ;
- génération ou import de ressources depuis prompt, document ou URL ;
- adaptation des ressources, traduction, différenciation par difficulté et analyse des rapports ;
- aménagements individuels tels que temps supplémentaire, lecture à voix haute et réduction du nombre de choix ;
- génération IA pouvant produire des erreurs ; les conditions Wayground AI indiquent explicitement que des réponses peuvent être inexactes ;
- usage de fournisseurs IA externes et journalisation interne de certaines entrées/sorties et métadonnées selon ses conditions.

Sources officielles :
- Présentation des fonctions : https://help.wayground.com/support/solutions/articles/158000403991-what-is-wayground-
- Conditions Wayground AI et limites : https://help.wayground.com/support/solutions/articles/158000405101-wayground-ai-terms-of-service
- Politique de confidentialité : https://wayground.com/privacy?lng=es-ES
- Conditions d'utilisation et expérience limitée pour moins de 13 ans : https://quizizz.com/tos

**Ce que Flam’Quiz peut en retenir :**
1. La lecture à voix haute et le temps supplémentaire sont de vrais aménagements d'accessibilité, à considérer au-delà du contraste et du responsive.
2. Réduire le nombre de choix peut aider certains enfants, mais cela change la difficulté de la question : il faut le traiter comme un aménagement explicite et non comme une correction automatique du score.
3. Une variété de formats est intéressante pour enseignants et classes, mais n'est pas nécessairement adaptée à l'interface simple de Flam’Quiz. Sélectionner les formats selon le bénéfice pédagogique et la capacité à corriger de façon fiable.
4. Les concurrents eux-mêmes reconnaissent que l'IA peut se tromper. Flam’Quiz doit être transparent et mettre l'accent sur la validation sémantique, plutôt que promettre des quiz « sans erreur ».
5. La chaîne de sous-traitance IA et la journalisation doivent être documentées avant de traiter des photos de cours d'enfants.

### 10.3 Anki : référence spécialisée pour la répétition espacée

Anki se concentre sur la mémorisation à long terme :
- l'apprenant évalue la facilité de rappel ;
- le système programme la prochaine révision au moment où l'information risque d'être oubliée ;
- les intervalles sont personnalisables ;
- synchronisation AnkiWeb entre appareils ;
- support de médias audio, images et vidéo.

Source officielle : https://apps.ankiweb.net/

**Ce que Flam’Quiz peut en retenir :**
- Le principe de planification par maîtrise est solide et mérite d'inspirer le futur moteur « À revoir ».
- Il ne faut pas copier la complexité d'Anki : la plupart des enfants n'ont pas besoin de régler des intervalles, de gérer des paquets ou d'apprendre un système de notation.
- Le moteur peut rester invisible : l'enfant voit simplement quelques notions à reprendre, tandis que le système calcule les échéances.
- Il faut distinguer la mémorisation d'une réponse isolée et la compréhension d'une notion ; les signaux de planification ne doivent pas se limiter à un bouton « facile/difficile ».

### 10.4 Mise à jour des standards à intégrer au référentiel

| Standard complémentaire | Classement | État Flam’Quiz | Action recommandée |
|---|---|---|---|
| Compagnon visuel au service de l'apprentissage | Recommandé | Flamme déjà présente ; rôle pédagogique/UX à consolider | Conserver la mascotte, limiter les animations décoratives et utiliser des réactions contextuelles utiles. |
| Tableau de bord parent compréhensible | Indispensable | Progression certifiée disponible, lisibilité parent à évaluer | Présenter acquis, points à revoir et activité récente sans métriques opaques. |
| Contrôles parentaux limités et utiles | Recommandé | PIN et séparation technique présents ; couverture fonctionnelle à vérifier | Définir les réglages réellement nécessaires, ne pas multiplier les options. |
| Pseudonyme par défaut | Indispensable pour la minimisation | Décision cohérente avec l'espace enfant ; écrans à vérifier | Ne pas exiger de nom complet ou d'établissement scolaire. |
| Accès hors ligne explicitement délimité | Indispensable | Quiz déjà ouvert résilient ; shell non rechargeable offline | Afficher ce qui reste disponible, et éviter toute promesse globale d'offline. |
| Lecture à voix haute / consignes audio | Recommandé, selon cible | Non démontré | Évaluer un mode de lecture des questions et explications, avec contrôle parent/enfant. |
| Temps supplémentaire | Recommandé, selon besoin | Non démontré | Prévoir une option sans pénalité, sans rendre les exercices chronométrés par défaut. |
| Réduction du nombre de choix | Option d'accessibilité | Non démontré | À tester avec prudence ; ne pas fausser les statistiques de maîtrise. |
| Transparence sur les limites IA | Indispensable | À formaliser dans P9 et UX | Informer que les questions peuvent comporter des erreurs et prévoir un signalement simple. |
| Transparence sous-traitants et journaux IA | Indispensable avant usage réel | P9 en cours | Inventorier fournisseurs, régions, données transmises, logs et rétention. |
| Paramètres de répétition espacée masqués à l'enfant | Recommandé | Moteur à concevoir | Le système gère les échéances ; l'enfant n'a qu'une tâche courte et claire. |

### 10.5 Arbitrage produit qui commence à émerger

Le benchmark renforce une orientation : **Flam’Quiz devrait rester un outil enfant autonome pour apprendre à partir de son cours, accompagné d'un espace parent léger, et non devenir une plateforme de gestion scolaire pour enseignants.**

Cela implique de ne pas reproduire les 18+ formats de Wayground, le tableau de bord institutionnel de Khan Academy ou la complexité de réglage d'Anki. En revanche, il est pertinent de reprendre leurs principes utiles : accompagnement, contrôle familial, aménagements d'accessibilité, révision espacée et transparence sur les limites de l'IA.

Aucun nouvel arbitrage utilisateur n'est requis à ce stade. Les choix actuels de Flam’Quiz restent cohérents avec ce positionnement ; les écarts sont à traiter progressivement après les verrous P9 et les tests réels.


## 11. Veille approfondie — abonnement familial, parcours d'achat et pratiques commerciales responsables (2026-12-29)

### 11.1 Duolingo : ce que montre un modèle familial mature

La documentation officielle Duolingo indique :
- un gestionnaire familial contrôle l'abonnement et les membres ;
- le plan Family peut partager les fonctions premium entre six comptes ;
- chaque membre conserve son propre compte et sa progression ;
- la résiliation du renouvellement ne supprime pas les progrès ni la série ;
- l'accès aux fonctions premium cesse à l'expiration de la période déjà payée ;
- le plan familial est actuellement annuel et facturé en une fois ; les conditions de facturation sont affichées au choix du plan ;
- les membres peuvent quitter le plan ; les liens d'invitation ont une durée limitée.

Sources officielles :
- Gestion du plan familial et conservation de la progression après résiliation : https://duolingotest.zendesk.com/hc/en-us/articles/4546718363021-How-can-I-manage-my-Family-Plan-subscription
- Composition et limites du plan familial : https://duolingotest.zendesk.com/hc/en-us/articles/4546736159373-General-questions-about-Family-Plan
- Facturation annuelle et renouvellement : https://duolingotest.zendesk.com/hc/en-us/articles/6129621797645-Is-a-Super-Duolingo-subscription-billed-annually-or-monthly
- Annulation selon le canal d'achat : https://duolingotest.zendesk.com/hc/en-us/articles/115004068123-How-do-I-cancel-my-Super-Duolingo-subscription

**Enseignement principal pour Flam’Quiz :** l'abonnement peut débloquer des services sans devenir propriétaire de la progression. La décision Flam’Quiz de conserver le profil et les acquis indépendamment de l'abonnement est donc cohérente avec une pratique saine déjà utilisée par un grand acteur.

### 11.2 Parcours enfant et séparation des actions commerciales

Apple indique pour sa Kids Category que les liens externes, possibilités d'achat et distractions destinés aux enfants doivent être placés derrière une parental gate. Apple précise également des exigences particulières de protection des données et de limitation des transmissions à des tiers. Ces règles concernent la Kids Category Apple ; elles ne constituent pas à elles seules une analyse juridique générale applicable à toutes les plateformes.

Sources officielles :
- App Review Guidelines : https://developer.apple.com/app-store/review/guidelines/
- Design safe and age-appropriate experiences : https://developer.apple.com/kids/

**Conséquence pour Flam’Quiz :**
- l'enfant ne doit jamais être poussé à acheter, s'abonner ou réclamer un paiement ;
- les offres, prix, essais et renouvellements doivent être présentés dans un espace adulte protégé ;
- le bouton « continuer gratuitement » ou le retour au jeu ne doit pas être dissimulé ;
- la progression et les récompenses ne doivent pas être utilisées pour créer une pression commerciale ;
- le passage enfant → parent doit être explicite, sans présenter un achat comme une étape obligatoire pour sauvegarder les acquis.

La parental gate Apple est une exigence de plateforme pour la catégorie concernée ; pour Flam’Quiz, il faudra choisir un mécanisme proportionné, robuste et compatible avec les règles applicables au parcours web/mobile réellement retenu.

### 11.3 Transparence du renouvellement et facilité de résiliation

La documentation Duolingo montre que l'annulation dépend du canal d'achat (Apple, Google Play ou web) et que la suppression de l'application ou du compte ne met pas nécessairement fin à l'abonnement. La FTC rappelle aux consommateurs de vérifier les renouvellements, les montants et de conserver une trace de l'annulation. Cette source américaine n'est pas une règle juridique française, mais illustre un enjeu universel de clarté et de confiance.

Sources :
- Duolingo — annulation : https://duolingotest.zendesk.com/hc/en-us/articles/115004068123-How-do-I-cancel-my-Super-Duolingo-subscription
- FTC — free trials et renouvellements automatiques : https://consumer.ftc.gov/articles/getting-and-out-free-trials-auto-renewals-and-negative-option-subscriptions

**Standards à retenir :**
1. afficher le prix total, la périodicité et la date du prochain prélèvement avant confirmation ;
2. distinguer clairement essai gratuit, période payée et renouvellement automatique ;
3. envoyer un rappel de renouvellement lorsque requis et utile, sans sollicitation excessive ;
4. rendre les instructions de résiliation faciles à trouver ;
5. confirmer la résiliation et la date de fin d'accès ;
6. conserver la progression après résiliation ;
7. ne jamais faire croire que supprimer l'application supprime l'abonnement ;
8. ne jamais demander à l'enfant de convaincre son parent d'acheter.

### 11.4 Modèle économique recommandé pour Flam’Quiz

Le modèle actuel envisagé (espace invité limité, trois générations IA, rattachement adulte, puis fonctionnalités supplémentaires selon offre) peut rester simple si les frontières sont strictes :

| Élément | Proposition | Motif |
|---|---|---|
| Espace invité | Gratuit, trois générations selon décision P1 | Permet de découvrir l'utilité réelle du produit. |
| Progression enfant | Conservée sur le même appareil indépendamment de l'abonnement | Ne pas transformer les acquis en levier de conversion commerciale. |
| Rattachement adulte | Gratuit et non destructif | Sépare identité/gestion parentale et achat. |
| Abonnement | Débloque les fonctions explicitement annoncées, pas la sauvegarde des acquis déjà gagnés | Relation commerciale plus claire et plus équitable. |
| Crédits IA | Solde et règles visibles avant génération | Contrôle du coût et prévention des surprises. |
| Échec technique | Aucun crédit débité | Règle déjà adoptée et testée B2. |
| Résiliation | Arrêt du renouvellement, accès premium jusqu'à fin de période, progression conservée | Évite les pratiques punitives. |
| Offre familiale | Si retenue, facturation par adulte gestionnaire et profils enfants distincts | Adaptée à l'usage de plusieurs enfants sans fusionner leurs historiques. |
| Achat dans le parcours enfant | Aucun | L'enfant ne doit pas être la cible de la vente. |

Aucun prix, nombre de profils premium ou cadence de facturation n'est fixé ici : ces paramètres relèvent d'un futur arbitrage économique, après estimation du coût réel des générations IA et de l'infrastructure.

### 11.5 État Flam’Quiz et standards complémentaires

| Standard | Niveau | État actuel | Action |
|---|---|---|---|
| Progression conservée après fin d'abonnement | Indispensable | Principe produit validé pour espace invité ; comportement post-résiliation adulte à formaliser | Écrire un contrat explicite de conservation et de dégradation des droits premium. |
| Aucun achat demandé à l'enfant | Indispensable | Principe recommandé, parcours commercial final non implémenté | Réserver toutes les offres et paiements à l'espace parent protégé. |
| Prix et périodicité visibles avant paiement | Indispensable | À concevoir | Écran adulte avec prix total, taxes, périodicité, renouvellement et conditions. |
| Résiliation claire et confirmée | Indispensable | À concevoir | Gérer le canal de paiement et afficher la date de fin des droits. |
| Aucun dark pattern d'abonnement | Indispensable | Exigence de conception à formaliser | Refuser faux compte à rebours, options précochées, culpabilisation et parcours de sortie caché. |
| Plan familial avec profils séparés | Recommandé | Multi-profils après rattachement adulte prévu ; offre commerciale non décidée | Conserver isolation et progression individuelle ; éviter partage de données entre enfants. |
| Rappel de renouvellement | Recommandé / obligations à vérifier | Non conçu | Définir les obligations selon droit français/UE et le canal de vente. |
| Gestion d'essai gratuit transparente | Indispensable si essai proposé | Aucun essai payant décidé | Ne pas proposer avant d'avoir défini conversion automatique, rappel et résiliation. |
| Historique des factures et reçus | Indispensable si abonnement | Non conçu | Délivrer les justificatifs et accès aux informations de paiement via le prestataire. |
| Suppression de compte distincte de résiliation | Indispensable | À concevoir | Expliquer que supprimer le compte ne résilie pas forcément le paiement et guider vers le bon canal. |

### 11.6 Recommandation et absence d'arbitrage immédiat

La comparaison ne justifie pas de concevoir immédiatement un abonnement familial complexe. La priorité est de verrouiller P9, le parcours adulte et les coûts IA réels.

**Orientation recommandée :** un abonnement géré par l'adulte, avec un ou plusieurs profils enfants isolés, sans paiement ni message commercial dans l'espace enfant ; fin de l'abonnement = perte des seules fonctions premium à échéance, jamais suppression de la progression.

Cette orientation est cohérente avec les décisions déjà prises sur le compte invité, le rattachement et la conservation de la progression. Elle ne fixe pas encore le prix, les limites premium, la durée de facturation ou le nombre de profils.


## 12. Veille approfondie — création de quiz à partir de photos et fidélité à la source (2026-12-29)

### 12.1 Ce que proposent réellement les concurrents

| Produit | Entrées annoncées | Traitement / contrôle proposé | Enseignement pour Flam’Quiz |
|---|---|---|---|
| Knowt | Photos PNG/JPG, notes manuscrites, manuels, PDF, vidéos, présentations, audio et liens | Résumé, notes, flashcards, quiz ; réglage langue, structure et niveau de détail ; Knowt indique que l'écriture manuscrite lisible est généralement reconnue mais que le flou et les petits caractères peuvent faire manquer des mots. | Guider vers une photo nette, bien éclairée et prise de face ; traiter l'incertitude de lecture comme un vrai état, pas la masquer par une génération plausible. |
| Quizlet | Photos de notes manuscrites via mobile, diapositives, notes tapées, PDF et documents | Produit un premier brouillon de flashcards/guides/tests ; l'utilisateur peut modifier les ensembles. | Le brouillon révisable est un standard des outils destinés à des créateurs adultes ; Flam’Quiz doit conserver un parcours enfant simple, mais sa validation interne doit être plus stricte puisque l'enfant ne relit pas un brouillon technique. |
| Kahoot! | PDF, diapositives, URL, sujets, ressources ; extraction de questions existantes d'un PDF | Aperçu des questions/réponses, sélection/désélection, modification ; avertissement explicite que l'IA peut être inexacte ; distinction entre génération de nouvelles questions et extraction de questions déjà présentes. | Distinguer « générer à partir du cours » de « reprendre des questions qui existent déjà ». Utile pour la fidélité et pour éviter de réinventer des exercices présents dans le document. |
| StudySmarter | Photo dans l'application, PDF, PowerPoint, Word, liens web et YouTube | Produit plusieurs supports (flashcards, parcours, quiz, examen blanc, audio) et planifie les révisions. | La photo est un point d'entrée parmi d'autres, mais multiplier les formats augmente fortement la complexité. Priorité à la robustesse de la photo actuelle avant PDF ou vidéo. |

Sources officielles :
- Knowt, fonctionnement et limites de l'image : https://knowt.com/ai-image-summarizer ; centre d'aide : https://help.knowt.com/en/articles/10305785-how-do-i-use-the-ai-summarizers
- Quizlet, AI Flashcard Generator : https://quizlet.com/features/ai-flashcard-generator
- Kahoot!, génération IA et aperçu des questions (mise à jour 16 décembre 2026) : https://support.kahoot.com/hc/fr/articles/40803785990675-Comment-g%C3%A9n%C3%A9rer-un-kahoot-avec-l-IA
- Kahoot!, extracteur de questions et distinction extraction/génération (mise à jour 24 décembre 2026) : https://support.kahoot.com/hc/fr/articles/34251401475101-Comment-choisir-le-bon-format-lors-de-la-cr%C3%A9ation-d-un-kahoot-avec-l-IA
- StudySmarter AI : https://www.studysmarter.co.uk/ai/

### 12.2 Lecture critique : la photo est la première source d'erreur

Une chaîne de génération à partir d'une photo comprend plusieurs étapes qui peuvent chacune introduire une erreur :
1. capture (cadrage, perspective, reflet, ombre, flou, rotation, résolution) ;
2. prétraitement et décodage (format, dimensions, orientation, métadonnées) ;
3. lecture du texte et des éléments visuels (OCR/vision, colonnes, tableaux, formules, schémas, légendes) ;
4. sélection des notions pertinentes ;
5. génération de questions et réponses ;
6. validation de l'exactitude, de l'univocité et de l'adaptation au niveau ;
7. explication pédagogique ;
8. publication du quiz à l'enfant.

Une sortie structurée valide au stade 5 ne prouve pas que les étapes 3 à 7 sont exactes. Un modèle peut produire un QCM convaincant à partir d'un mot mal lu, compléter un schéma absent ou importer une connaissance générale qui contredit le cours fourni.

**Risque principal pour Flam’Quiz :** l'enfant peut faire confiance à une question fausse parce qu'elle est présentée avec assurance et une explication soignée. Le contrôle qualité sémantique est donc plus important que l'ajout rapide de nouveaux formats d'import.

### 12.3 État réel de Flam’Quiz à distinguer

- M168 apporte une validation technique des fichiers (signature/magic bytes, dimensions), du schéma de sortie, du nombre de questions et de la cohérence structurelle. Les tests de fournisseur IA sont simulés : ils ne démontrent pas la qualité du modèle en production.
- Le contrat courant attend exactement huit questions. C'est utile pour stabiliser le jeu, mais cela ne démontre ni couverture complète du cours ni justesse des réponses.
- L'interface de création n'expose pas encore de relecture pédagogique adulte systématique ; la conception historique privilégie l'autonomie de l'enfant et affiche l'explication après sa réponse.
- Le rapport P9-R1 a identifié un risque photo concret : la fonction shrink(file) du shell historique pouvait retourner le fichier original lorsque canvas.toBlob() renvoyait null ou lorsqu'une exception survenait. L'original pouvait donc conserver des métadonnées EXIF/GPS.
- P9-R2 a été préparée pour imposer un prétraitement fail-closed. Tant que le rapport de livraison et les tests ne sont pas examinés, ce correctif ne doit pas être considéré comme acquis.
- Il n'existe pas encore de preuve d'évaluation systématique de la fidélité de questions réelles à leurs photos source, sur un échantillon de cours variés.
- Il n'existe pas de validation L4 sur appareils physiques ni de preuve de qualité sur des photos réelles d'enfants ; aucun vrai contenu d'enfant ne doit être introduit dans les essais préparatoires.

### 12.4 Standards à appliquer à la photo avant génération

| Standard | Niveau | État Flam’Quiz | Critère observable |
|---|---|---|---|
| Contrôle du type réel de fichier | Indispensable | Déjà présent techniquement M168 | Refuser les extensions trompeuses et les signatures inconnues. |
| Limite de dimensions, poids et nombre de photos | Indispensable | Partiel/à vérifier sur tous les chemins | Refus prévisible avant traitement coûteux ; pas de saturation mémoire. |
| Prétraitement fail-closed | Indispensable | P9-R2 en cours de validation | Aucun octet original transmis si conversion échoue ; aucune réservation ou consommation de crédit. |
| Suppression des métadonnées non nécessaires | Indispensable | Non prouvée avant R2 | Le fichier transmis est un nouveau JPEG décodé/réencodé, sans EXIF/GPS conservé. |
| Orientation et rotation correctes | Indispensable | À tester | Texte non renversé après conversion ; orientation EXIF prise en compte avant suppression des métadonnées. |
| Détection d'image floue, sombre, coupée ou inclinée | Recommandé | Non démontrée | Rejeter ou demander une nouvelle photo plutôt que générer à partir d'un contenu illisible. |
| Retour de cadrage concret | Recommandé | À améliorer | Conseils simples : rapprocher, éclairer, éviter l'ombre, inclure toute la page. |
| Lecture des tableaux/formules/schémas | Indispensable si utilisés dans le quiz | Non évaluée systématiquement | Ne pas poser de question dépendant d'un élément visuel mal interprété. |
| Détection des informations manquantes | Indispensable | À acquérir | Si une partie du cours est tronquée, l'IA doit signaler l'incertitude ou s'abstenir. |
| Conservation de la provenance interne | Recommandé | Non démontrée | Pour chaque question, conserver une trace interne de la notion ou portion source qui la justifie, sans exposer de données inutiles. |
| Pas de transmission partielle en cas d'échec | Indispensable | P9-R2 doit le prouver | Si une des photos échoue, aucune requête de génération ne part avec seulement les autres photos. |
| Prévisualisation enfant simple | Option à étudier | Non présente comme contrôle pédagogique | Une confirmation visuelle des photos avant envoi peut aider ; éviter un éditeur complexe. |

### 12.5 Standards de validation pédagogique du quiz

| Contrôle | Niveau | Critère de réussite |
|---|---|---|
| Ancrage à la source | Indispensable | Chaque réponse correcte est justifiée par le cours fourni ou un contenu explicitement signalé comme complémentaire. |
| Exactitude factuelle | Indispensable | L'énoncé, la bonne réponse et l'explication sont cohérents entre eux et avec la source. |
| Réponse unique défendable | Indispensable | Aucune autre option ne peut raisonnablement être considérée correcte selon le cours. |
| Couverture équilibrée | Recommandé | Les questions couvrent plusieurs notions importantes plutôt que huit variantes du même détail. |
| Niveau et vocabulaire | Indispensable | Le raisonnement demandé et les mots sont adaptés au niveau scolaire. |
| Diversité cognitive | Recommandé | Quand le cours le permet, alterner compréhension, application et rappel ; éviter uniquement les détails triviaux. |
| Distracteurs plausibles mais non trompeurs | Recommandé | Les mauvaises réponses testent une confusion pédagogique identifiable sans jouer sur des ambiguïtés de formulation. |
| Explication après réponse | Indispensable | L'explication est courte, exacte, adaptée et corrige la confusion. |
| Abstention sur source insuffisante | Indispensable | Le système peut refuser de produire huit questions si la photo ne contient pas assez d'informations fiables. |
| Contrôle secondaire indépendant | Recommandé à fort impact | Une étape de vérification distincte examine la source, la réponse et l'explication ; ne pas supposer qu'un second appel IA garantit l'indépendance. |
| Mesure de qualité sur corpus de référence | Indispensable avant ouverture large | Évaluer exactitude, ancrage, niveau, couverture et taux d'abstention sur un corpus synthétique/autorisé annoté. |
| Signalement d'une erreur | Recommandé | Le parent peut signaler une question problématique sans que l'enfant soit chargé d'un processus de modération. |

### 12.6 Proposition de pipeline cible, sans lancer de chantier code

1. **Réception locale** : vérifier type, taille, nombre et dimensions.
2. **Assainissement local** : orientation correcte, réduction raisonnable, nouveau JPEG, vérification de signature et absence de métadonnées ; échec = arrêt.
3. **Analyse de lisibilité** : qualité suffisante, page complète, texte et schémas exploitables ; si incertitude élevée, demander une nouvelle photo.
4. **Extraction structurée** : produire une représentation interne des notions et éléments du cours, avec signaux d'incertitude.
5. **Génération** : créer les questions à partir de cette représentation, pas d'un thème générique.
6. **Vérification** : vérifier chaque question, réponse, distracteur et explication par rapport à la source.
7. **Seuil qualité** : publier uniquement si le nombre et la qualité attendus sont atteints ; sinon expliquer qu'il faut une meilleure photo ou une autre page.
8. **Publication atomique** : créer le quiz seulement après validation ; aucun crédit ne doit être débité pour une photo rejetée ou un échec technique selon P1/B2.
9. **Évaluation continue** : mesurer sur corpus autorisé le taux de rejet, les erreurs de lecture, les réponses non ancrées et les corrections signalées.

Ce pipeline est une cible de conception. Il ne faut pas le présenter comme déjà développé.

### 12.7 Ordre recommandé des améliorations

| Priorité | Amélioration | Justification |
|---|---|---|
| P0 sécurité | Finir et vérifier P9-R2 photo fail-closed | Empêcher l'envoi de l'original et les fuites EXIF/GPS. |
| P0 qualité | Créer un corpus de test synthétique annoté | Sans référence de vérité, impossible de mesurer la qualité des questions. |
| P1 qualité | Ajouter un contrôle d'ancrage source et d'exactitude | Réduire les questions inventées ou contradictoires. |
| P1 UX | Détecter les photos inutilisables et expliquer comment les reprendre | Éviter les quiz absurdes ou incomplets. |
| P1 résilience | Garantir qu'une erreur photo ne consomme aucun crédit et ne laisse aucune génération partielle | Cohérence P1/B2 et confiance utilisateur. |
| P2 couverture | Tester plusieurs photos/page et la continuité d'un cours | Une page isolée ne représente pas toujours une leçon entière. |
| P2 formats | Évaluer l'import PDF côté parent | Gain potentiel, mais après fiabilisation du flux photo. |
| P3 formats | Étudier audio, vidéo et liens | Complexité, coût et exposition de données supplémentaires ; pas justifié aujourd'hui. |

### 12.8 Décision utilisateur non requise

Le benchmark ne justifie pas de demander maintenant à l'utilisateur d'ajouter PDF, OCR séparé ou validation parentale systématique. La recommandation est de **fiabiliser le parcours photo existant avant d'élargir les sources**. La validation interne doit devenir suffisamment robuste pour que l'enfant n'ait pas à relire un rapport technique avant de jouer.


## 13. Veille approfondie — confiance parentale, confidentialité et sécurité des applications enfant (2026-12-29)

### 13.1 Constats récents des autorités

L'audit coordonné GPEN publié par la CNIL le 25 mars 2026 a examiné des sites et applications utilisés par des enfants. Il relève notamment :
- 71 % ne présentaient pas d'informations adaptées aux enfants sur les protections mises en place ou dans leur politique de confidentialité ;
- 36 % ne proposaient pas de moyen facilement accessible pour supprimer un compte ;
- parmi les services présentant des caractéristiques de traitement à risque, seuls 35 % donnaient une information de confidentialité adaptée incitant l'enfant à demander l'autorisation d'un parent.

Source : CNIL, « Vie privée des enfants : les résultats de l’audit du Global Privacy Enforcement Network », 25 mars 2026 : https://www.cnil.fr/fr/vie-privee-des-enfants-les-resultats-de-laudit-du-global-privacy-enforcement-network

Ces résultats renforcent une idée : une politique de confidentialité juridiquement complète mais incompréhensible pour un enfant ne suffit pas. L'information doit être présentée au bon moment, dans un langage adapté, avec un chemin simple vers le parent.

### 13.2 Apple et Google : exigences de plateforme à anticiper

**Apple — Kids Category**
- Les achats, liens externes et distractions destinés aux enfants doivent être placés derrière une parental gate.
- Les apps de la catégorie ne doivent pas transmettre des données personnellement identifiables ou des données appareil à des tiers, sauf consentement parental explicite dans les conditions prévues.
- Les apps de cette catégorie ne doivent pas intégrer de publicité ni d'analytique tierces.
- Apple prévoit des tranches d'âge 5 ans et moins, 6–8 et 9–11 pour la catégorie Kids.

Sources : https://developer.apple.com/app-store/review/guidelines/ ; https://developer.apple.com/kids/

**Google Play — Families**
- La politique couvre les données collectées directement ou par API/SDK.
- Les applications destinées aux enfants ne doivent pas transmettre certains identifiants persistants ou publicitaires ; les applications exclusivement destinées aux enfants ne doivent pas transmettre les identifiants listés par Google.
- Les applications doivent déclarer précisément leurs pratiques et utiliser uniquement des API/SDK compatibles avec les services destinés aux enfants.
- Pour les publics mixtes, Google prévoit des mesures de filtrage d'âge et des exigences spécifiques ; un simple écran d'âge n'autorise pas pour autant l'utilisation d'un SDK inadapté dans le parcours enfant.

Sources : https://support.google.com/googleplay/android-developer/answer/9893335 ; https://support.google.com/googleplay/android-developer/answer/11043825 ; https://support.google.com/googleplay/android-developer/answer/13323374

**Attention :** ces exigences sont celles des programmes et catégories de distribution concernés. Elles ne remplacent pas l'analyse RGPD/CNIL, et il faudra revalider les règles au moment de choisir les stores et le classement d'âge.

### 13.3 Principes CNIL et EDPB à traduire en conception

La recommandation CNIL sur les applications mobiles (version modifiée 2025) rappelle notamment :
- identifier les traitements et leurs finalités dès la conception ;
- limiter les données à ce qui est nécessaire ;
- contrôler les permissions et ne les demander qu'au moment où elles sont utiles ;
- documenter les accès aux données par l'OS, les SDK et les prestataires ;
- informer les utilisateurs de manière intelligible ;
- protéger les sauvegardes et limiter les données exposées dans les notifications.

Sources :
- CNIL, recommandation applications mobiles modifiée 2025 : https://www.cnil.fr/sites/cnil/files/2025-04/recommandation-applications-mobiles-modifiee.pdf
- CNIL, permissions dans les applications mobiles, 14 janvier 2025 : https://www.cnil.fr/fr/permissions-applications-mobiles-recommandations-de-la-cnil-pour-respecter-la-vie-privee

L'EDPB rappelle que les enfants bénéficient d'une protection spécifique et que les informations doivent être claires, faciles à comprendre et adaptées à l'âge ; les mécanismes d'assurance de l'âge doivent eux-mêmes respecter la protection des données : https://www.edpb.europa.eu/topics/key-gdpr-concepts/children_ga

### 13.4 Traduction concrète pour Flam’Quiz

| Domaine | Standard | Niveau | État Flam’Quiz | Point de contrôle |
|---|---|---|---|---|
| Information enfant | Information courte, concrète, au moment utile | Indispensable | À concevoir dans P9 | L'enfant comprend ce qui part en ligne, pourquoi et comment demander de l'aide. |
| Information parent | Vue claire des données, finalités, prestataires et durées | Indispensable | P9 documentaire en cours | Le parent peut comprendre les traitements sans lire une notice technique. |
| Permissions | Caméra/photo uniquement au moment de créer un quiz | Indispensable | À vérifier selon shell et stores | Pas de permission caméra permanente si sélection photo suffit. |
| Données de localisation | Aucune collecte de localisation précise | Indispensable | Non nécessaire au produit | Vérifier qu'aucun SDK ou métadonnée photo ne la transmet. |
| Identifiants appareil | Pas d'identifiant publicitaire ni d'identifiant persistant inutile | Indispensable | Anti-abus P1 utilise des signaux à encadrer | Inventorier chaque signal, finalité, durée, accès et nécessité. |
| SDK tiers | Inventaire et validation de chaque SDK/API | Indispensable | À réaliser avant distribution | Vérifier conditions d'utilisation enfant, données, permissions et sous-traitants. |
| Analytique | Pas de tracking publicitaire/comportemental enfant | Indispensable | Aucun besoin produit identifié | Préférer métriques techniques agrégées et minimisées si nécessaires. |
| Notifications | Pas de données sensibles ou de contenu de cours en clair sur écran verrouillé | Recommandé | Notifications non centrales à ce stade | Notification neutre ; contenu consulté dans l'application. |
| Sauvegardes | Chiffrement et accès strictement limités | Indispensable | À documenter et vérifier sur backend, navigateur et sauvegardes | Tester accès, rotation, restauration et effacement. |
| Suppression | Parcours accessible et confirmation compréhensible | Indispensable | P9 effacement non implémenté | Distinguer suppression du compte, profil, photos, quiz, logs et facturation. |
| Assistance | Canal parent pour signaler un problème ou une question fausse | Recommandé | À concevoir | L'enfant ne doit pas être chargé de fournir des informations personnelles au support. |
| Sécurité enfant | Pas de chat public, partage social ou profil public | Indispensable pour le positionnement actuel | Aucun besoin fonctionnel | Ne pas ajouter de socialisation sans justification forte et analyse de risques. |

### 13.5 Points spécifiques au modèle Flam’Quiz

**L'espace invité enfant**
- L'accès direct décidé par le produit ne signifie pas que les traitements distants sont juridiquement autorisés sans conditions.
- Le gate P9 doit précéder le premier traitement distant concerné, et pas seulement l'appel de bootstrap.
- Il faut distinguer l'usage local de découverte, l'authentification anonyme, l'envoi d'une photo, la génération IA et la création d'un profil persistant : chaque étape peut relever d'une finalité et d'une base juridique différente.
- Ne pas présenter l'authentification anonyme comme une preuve de consentement parental ou de majorité.

**Les photos de cours**
- Les photos peuvent contenir, en marge, un nom, un établissement, une classe, un visage, une adresse ou des annotations identifiantes.
- La minimisation ne se limite pas à EXIF/GPS : il faut éviter de conserver les images brutes, les supprimer rapidement après traitement selon une politique validée, et documenter les flux prestataires.
- Les prompts et journaux techniques ne doivent pas reproduire inutilement le contenu intégral de la photo.
- Les journaux d'incident doivent utiliser des identifiants techniques minimisés, pas le prénom de l'enfant ni le texte de son cours.

**Le diagnostic et les logs**
- Séparer logs de sécurité, métriques de fonctionnement, traces de facturation et données pédagogiques.
- Éviter les événements détaillés qui reconstitueraient le comportement scolaire d'un enfant sans nécessité.
- Définir pour chaque type de log : finalité, champs, personnes autorisées, durée, suppression et éventuelle conservation légale.
- Une métrique agrégée n'est pas automatiquement anonyme : vérifier le risque de réidentification, notamment pour les petits volumes.

### 13.6 Risques à ne pas sous-estimer

1. **SDK indirect** : une bibliothèque intégrée peut collecter des identifiants ou appeler un service non adapté aux enfants, même si Flam’Quiz n'a pas développé cette collecte.
2. **Photo trop riche** : un cours peut révéler davantage que les seules connaissances scolaires que l'enfant veut réviser.
3. **Prompts et journaux** : une photo non conservée dans la table métier peut néanmoins rester dans les logs d'un prestataire ou d'observabilité.
4. **Restauration des sauvegardes** : une suppression exécutée en base active peut être annulée par une restauration si le processus de purge n'est pas conçu.
5. **Espace adulte insuffisamment séparé** : un simple bouton caché n'est pas une authentification parentale ni une preuve d'autorité.
6. **Analytique de progression** : des statistiques très détaillées peuvent devenir un profil scolaire comportemental ; ne collecter que ce qui sert réellement à l'enfant et au parent.
7. **Promesse marketing trop large** : annoncer « aucune donnée conservée » serait faux si des journaux, traces anti-abus ou preuves de consentement subsistent.

### 13.7 Contrôles concrets à ajouter au référentiel de sortie

- Inventaire automatisé des dépendances et SDK, avec propriétaire, version, finalité, données, permissions, sous-traitant, localisation et compatibilité enfant.
- Vérification réseau sur un appareil de test : destinations contactées, identifiants transmis, appels au démarrage, caméra, génération et suppression.
- Vérification des permissions : aucune permission non utilisée, demande contextuelle et possibilité de continuer sans permission lorsque le service le permet.
- Revue des notifications et écrans verrouillés.
- Tests d'effacement couvrant base active, Auth, IndexedDB/localStorage, stockage objet, prestataire IA, logs et cycle de sauvegarde/restauration.
- Tests d'accès : enfant, parent, autre profil de la même famille, autre famille, support et administrateur.
- Revue de la notice enfant et parent par des personnes capables d'évaluer sa compréhension ; pas uniquement une revue juridique du texte.
- Validation de la fiche de confidentialité du store cohérente avec les flux réellement observés.

### 13.8 Conclusion opérationnelle

Les standards des plateformes convergent vers une règle utile : **le développeur est responsable de l'ensemble de la chaîne, y compris les SDK et prestataires qu'il choisit.** Le fait que Flam’Quiz ne fasse pas de publicité et ne propose pas de réseau social réduit certains risques, mais ne dispense pas de contrôler les identifiants, les photos, les journaux, les sauvegardes et les prestataires IA.

Pour Flam’Quiz, la priorité n'est pas d'ajouter un tableau de bord parental plus complexe. C'est de rendre vérifiables les promesses de confidentialité : savoir exactement ce qui sort de l'appareil, où cela va, combien de temps cela reste et comment l'effacer.

Aucune décision produit nouvelle n'est nécessaire pour cette section. Les éléments juridiques de P9 restent à faire valider par le responsable de traitement et, selon le cas, un DPO ou conseil compétent.


## 14. Vérification ciblée du runtime — dépendances et appels externes visibles (lecture du code M170/P9-R1, 2026-12-29)

Cette section est un contrôle documentaire ciblé, pas un audit exhaustif de sécurité ni une capture réseau sur appareil réel.

### 14.1 Éléments effectivement observés

Sur la branche vibe/p9-r1-feasibility-634a74 :
- runtime-app/package.json déclare comme dépendances d'exécution @noble/hashes et @supabase/supabase-js.
- playwright et vite sont déclarés en dépendances de développement.
- runtime/package.json ne déclare pas de dépendance d'exécution additionnelle.
- runtime-app/index.html charge la feuille Nunito depuis Google Fonts (fonts.googleapis.com et fonts.gstatic.com).
- runtime-app/public/legacy/index.html contient également un chargement distant de Nunito depuis Google Fonts.
- Les fichiers examinés runtime-app/src/main.js, runtime/src/supabase-auth.js, runtime/src/config.js et runtime-app/public/legacy/index.html ne contiennent pas de marqueurs évidents des outils d'analytics classiques recherchés (Google Analytics/gtag, Mixpanel, Segment, Amplitude, Hotjar, Clarity).

### 14.2 Interprétation prudente

- La dépendance Supabase est attendue pour l'authentification et le backend, mais elle implique d'inventorier les flux, journaux, régions d'hébergement, sous-traitants et options de conservation réellement configurés.
- Aucun SDK publicitaire ou d'analytics classique n'a été repéré dans ces fichiers ciblés. Cela ne prouve pas l'absence de télémétrie indirecte, de collecte côté hébergeur, de logs serveur, de SDK transitive ou d'appels introduits par une autre partie du runtime.
- Google Fonts constitue au moins un appel réseau tiers depuis le navigateur lors du chargement de la police. Même si la police n'est pas une donnée pédagogique, cet appel peut transmettre des données techniques de connexion (notamment adresse IP et informations de requête) au fournisseur. Pour un produit destiné aux enfants, il est préférable d'héberger Nunito localement après vérification de la licence et des fichiers utilisés.
- Ce chargement distant est une dépendance évitable : les polices peuvent être intégrées aux assets du produit, ce qui réduit les appels tiers et améliore aussi la résilience hors ligne.
- La présence de Playwright en dépendance de développement n'est pas en soi une collecte utilisateur ; elle sert aux tests.

### 14.3 Action recommandée

**Priorité faible à moyenne, indépendante de la mission P9-R2 :** préparer un lot technique séparé pour :
1. télécharger/embarquer les fichiers de police Nunito autorisés dans les assets statiques du projet ;
2. remplacer les imports Google Fonts par des références locales ;
3. ajouter un test de build ou une vérification statique empêchant le retour accidentel de fonts.googleapis.com / fonts.gstatic.com ;
4. vérifier en Chromium que l'interface reste visuellement identique et que le chargement ne nécessite aucun appel à un domaine tiers de police.

Ne pas modifier les fichiers pendant la mission Vibe P9-R2 : ce changement doit être confié à une mission distincte après clôture de R2, ou réalisé sur une branche préparatoire strictement indépendante si cela devient prioritaire.

### 14.4 Limites de cette vérification

Cette lecture n'a pas inspecté toutes les dépendances transitives, tous les fichiers historiques, la configuration réelle du fournisseur Supabase, l'hébergeur, les journaux, les appels réseau en production, ni les SDK injectés par le build. Une revue de lockfile et une capture réseau contrôlée seront nécessaires avant toute validation P9 ou déclaration publique sur l'absence de tiers.


## 15. Accessibilité mobile et cognitive — standards applicables à Flam’Quiz (2026-12-29)

### 15.1 Référentiel de base

Le W3C a publié WCAG 2.2 et développe un guide spécifique à l'application des critères aux applications mobiles. WCAG2Mobile est un document d'accompagnement en cours d'élaboration ; WCAG2ICT explique comment appliquer les critères WCAG aux logiciels et applications non-web. Il faut donc distinguer les critères normatifs applicables au produit de recommandations de conception mobile complémentaires.

Sources :
- WCAG 2.2 : https://www.w3.org/TR/WCAG22/
- Guide WCAG2Mobile : https://www.w3.org/TR/wcag2mobile/
- WCAG2ICT : https://www.w3.org/TR/wcag2ict/
- Accessibilité mobile W3C : https://www.w3.org/WAI/standards-guidelines/mobile/

### 15.2 Standards visuels et tactiles

| Standard | Niveau | Critère de vérification |
|---|---|---|
| Contraste texte normal | Indispensable | Ratio minimal 4,5:1 ; viser davantage pour les petits textes et les environnements lumineux. |
| Contraste texte large | Indispensable | Ratio minimal 3:1. |
| Information non portée par la couleur seule | Indispensable | Un statut utilise aussi un libellé, une icône ou une forme. |
| Zoom et redimensionnement | Indispensable | Le texte reste lisible sans perte d'action ni chevauchement majeur. |
| Reflow mobile | Indispensable | À largeur étroite, pas de défilement horizontal pour lire le contenu courant. |
| Cibles tactiles | Indispensable | Boutons suffisamment grands et espacés ; utiliser 44×44 CSS px comme cible de conception pratique, sans confondre cette recommandation avec tous les seuils normatifs. |
| États pressés et focus | Indispensable | Chaque action est visiblement interactive ; focus clavier clair et non masqué. |
| Orientation | Recommandé | Le parcours principal reste utilisable en portrait ; paysage ne doit pas casser l'interface. |
| Réduction des animations | Indispensable | Respecter prefers-reduced-motion et éviter les animations non essentielles. |
| Clignotements/flash | Indispensable | Aucun contenu clignotant dangereux ; limiter les changements visuels rapides. |
| Lisibilité en extérieur | Recommandé | Contraste, tailles et surfaces d'action restent exploitables avec reflets. |

Le W3C recommande de réduire les distractions, de faire refluer le contenu sur les petits écrans et de rendre les cibles tactiles faciles à activer. WCAG 2.2 fixe notamment le contraste texte de 4,5:1 (texte courant) et 3:1 (texte large), et interdit d'utiliser la couleur comme seul vecteur d'information. Les contenus animés non essentiels doivent pouvoir être arrêtés/masqués dans les conditions définies par le critère correspondant.

Sources : https://www.w3.org/TR/wcag2mobile/ ; https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/EO/wiki/DevIntro/Mobile/GuidanceTechniques

### 15.3 Accessibilité cognitive et apprentissage

Les recommandations COGA/W3C et les guides de conception cognitive convergent vers :
- une navigation stable et prévisible ;
- des libellés cohérents d'un écran à l'autre ;
- une action principale identifiable ;
- des instructions courtes, concrètes et découpées ;
- un retour immédiat après chaque action ;
- des erreurs compréhensibles avec une solution ;
- la possibilité de reprendre sans perdre le travail ;
- l'absence de surcharge décorative qui concurrence le contenu ;
- un rythme non imposé lorsque le temps n'est pas une composante pédagogique essentielle.

Pour Flam’Quiz, cela confirme l'intérêt d'une interface ludique mais pas surchargée. La mascotte Flamme peut guider et encourager, mais elle ne doit pas détourner l'attention de la question, masquer un contrôle ou monopoliser l'écran. Les explications après réponse doivent rester courtes, concrètes et visuellement distinctes de la récompense.

Sources :
- W3C — Cognitive and learning disabilities : https://www.w3.org/WAI/people-use-abilities-barriers/cognitive/
- UK Government — Cognitive accessibility guidelines : https://apply-the-service-standard.education.gov.uk/guides/cognitive-accessibility-guidelines
- MDN — Cognitive accessibility : https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Cognitive_accessibility

### 15.4 Application aux écrans déjà connus

Les captures accueil et résultat examinées précédemment, ainsi que M167, conduisent aux points de contrôle suivants :
- conserver une seule action dominante sur l'accueil ;
- hiérarchiser objectif du jour, création de quiz et révisions ;
- réduire les éléments décoratifs concurrents sans supprimer l'identité magique ;
- ne pas coder les récompenses uniquement par couleur ou halo lumineux ;
- conserver le contraste des boutons et libellés dans tous les états ;
- rendre le résultat (score) plus immédiatement lisible que les effets de célébration ;
- rendre les explications accessibles sans dépendre d'une animation ;
- vérifier que les cinq entrées de navigation restent identifiables sur un petit écran ;
- ne pas réduire les contrôles tactiles pour faire tenir davantage de cartes.

Ces points sont des critères de revue UX, pas une déclaration de conformité des captures existantes.

### 15.5 Tests d'accessibilité à intégrer

1. Contraste automatisé sur tous les états des composants (normal, pressé, désactivé, erreur, succès).
2. Zoom navigateur à 200 % et texte agrandi dans les réglages système lorsque pris en charge.
3. Parcours complet au clavier : ordre logique, focus visible, absence de piège.
4. Lecteur d'écran : noms accessibles, état des boutons, ordre de lecture, annonces de résultat sans répétition excessive.
5. Taille de cibles tactiles et espacement sur téléphone.
6. Préférence prefers-reduced-motion activée : aucune information essentielle perdue.
7. Test en portrait, paysage, écran partagé et fenêtres redimensionnées.
8. Test sur connexion lente et appareil de gamme modeste : l'accessibilité inclut la disponibilité et la réactivité.
9. Relecture de textes par une personne non technique et, avant ouverture réelle, essais encadrés adaptés à l'âge avec autorisations nécessaires.

### 15.6 État et priorités Flam’Quiz

| Domaine | État observé/documenté | Prochaine preuve attendue |
|---|---|---|
| Responsive mobile | M167 a corrigé un débordement de 708 px et validé plusieurs viewports Chromium | Rejouer sur vrais téléphones et tablettes L4. |
| Contraste | M167 inclut un test WCAG AA pour le bouton de session | Couvrir tous les textes, composants, états et écrans. |
| Réduction de mouvement | CSS M167 préserve prefers-reduced-motion ; animations flottantes supprimées | Test automatisé de la préférence et revue des animations restantes. |
| Focus clavier | Style focus visible introduit dans M167 | Parcours intégral clavier et lecteur d'écran à démontrer. |
| Zoom / texte système | Pas de preuve complète dans les rapports consultés | Tests 200 %, tailles de texte et absence de chevauchement. |
| Lecteur d'écran | Non démontré | Audit sémantique et parcours VoiceOver/TalkBack. |
| Cibles tactiles | Non mesuré exhaustivement | Mesure des contrôles prioritaires. |
| Tablettes et écrans larges | M167 documente 1280×800 mais layout centré max-width 34rem | Décider si l'expérience tablette doit rester centrée ou utiliser une mise en page adaptative plus large. |

### 15.7 Recommandation

Ne pas ajouter un « mode dyslexie » ou un « mode TDAH » superficiel sans besoin démontré. Priorité à des fondamentaux universels : texte réglable, lisibilité, cohérence, réduction des distractions, consignes courtes, feedback explicite, navigation prévisible et absence de pression temporelle. Les besoins individuels varient ; proposer quelques réglages simples est préférable à coller des étiquettes aux enfants.

## 16. Tablettes, appareils modestes et support — exigences de qualité de service

### 16.1 Téléphone et tablette ne sont pas un seul viewport

Les guides Android adaptatifs recommandent des interfaces qui exploitent les grands écrans au lieu d'étirer simplement l'interface téléphone. Les mises en page peuvent afficher davantage de contenu sur tablette (par exemple liste et détail côte à côte) et s'adapter aux fenêtres redimensionnables et au multitâche.

Source : Android Developers — Get started with adaptive apps : https://developer.android.com/develop/adaptive-apps/guides/get-started-with-adaptive-apps

Pour Flam’Quiz :
- téléphone : parcours une colonne, action principale évidente ;
- tablette portrait : cartes et navigation plus aérées, sans étirer les lignes de texte ;
- tablette paysage : espace parent et listes peuvent exploiter deux colonnes si cela simplifie réellement ;
- jeu : conserver une largeur de lecture confortable, éviter les lignes trop longues ;
- écran partagé : vérifier les dimensions disponibles, les claviers virtuels et le retour depuis une autre application.

Le layout centré du jeu historique peut rester un choix volontaire : le but n'est pas d'occuper toute la largeur, mais d'utiliser l'espace supplémentaire sans rendre les questions trop longues.

### 16.2 Matrice de compatibilité minimale

| Catégorie | Couverture de validation à viser |
|---|---|
| Android petit écran | 360×640 CSS px, portrait |
| Android courant | 390×844 ou dimensions équivalentes |
| Android grand écran | 412×915 et plus |
| Tablette Android | 800×1280 portrait et 1280×800 paysage |
| iPad/tablette équivalente | portrait et paysage, clavier virtuel |
| Fenêtre redimensionnée | largeur intermédiaire, écran partagé |
| Zoom / texte agrandi | 200 % et réglages système disponibles |
| Réseau | stable, lent, coupure, reprise |
| Performance | appareil d'entrée de gamme, mémoire limitée, reprise après mise en arrière-plan |

Cette matrice est une cible de recette ; les dimensions sont des profils de viewport et non une liste de modèles de matériel à certifier.

### 16.3 Support et diagnostic sans profiler l'enfant

Le support doit permettre de résoudre un problème sans collecter le contenu scolaire ni le comportement détaillé de l'enfant.

Données de diagnostic recommandées :
- version application et build ;
- version runtime et navigateur ;
- type d'appareil et version OS au niveau de granularité nécessaire ;
- catégorie d'erreur et identifiant de corrélation aléatoire ;
- état réseau (en ligne/hors ligne), sans historique détaillé de navigation ;
- étape technique concernée (chargement, photo, génération, publication, synchronisation) ;
- horodatage limité et fuseau si nécessaire.

À exclure par défaut :
- photo de cours ;
- texte OCR, prompt complet ou réponse brute du fournisseur ;
- prénom de l'enfant ;
- nom de l'établissement ;
- historique détaillé des questions/réponses ;
- identifiant publicitaire ;
- localisation précise.

Le support parent peut demander une description libre, mais doit avertir de ne pas y joindre de données personnelles d'enfant ou de photo de cours, sauf procédure explicitement justifiée et sécurisée.

### 16.4 Niveaux de service fonctionnels

| Situation | Comportement attendu |
|---|---|
| Génération longue | Message de progression honnête, pas de faux pourcentage si non mesuré. |
| Génération échouée | Message compréhensible, possibilité de réessayer si l'opération est récupérable, aucun débit injustifié. |
| Réseau perdu pendant un quiz | Réponses conservées localement, statut de synchronisation visible, reprise sans doublon (M169). |
| Session terminée | Pas de résurrection au redémarrage ou sur un autre appareil après synchronisation (M169). |
| Compte invité perdu avec stockage local | Avertissement clair, pas de promesse de récupération (P4). |
| Erreur de synchronisation | Expliquer si les données sont locales, en attente ou confirmées serveur. |
| Incident fournisseur | Ne pas exposer les détails techniques ou secrets ; afficher un message utile et un identifiant support non personnel. |
| Mise à jour | Préserver sessions et progression ; migration vérifiée et retour arrière prévu selon architecture. |

### 16.5 Priorités

1. Terminer P9 et les contrôles de suppression avant tests avec des familles.
2. Ajouter la matrice L4 appareils réels après disponibilité d'un environnement de recette approprié.
3. Mesurer l'accessibilité et le responsive au-delà des trois viewports déjà utilisés.
4. Préparer une collecte de diagnostic minimisée et une page d'aide parent.
5. Éviter les outils d'analytics commerciaux tant qu'une finalité claire, une base juridique et la compatibilité enfant ne sont pas démontrées.
6. Évaluer les performances de génération et de reprise sur réseau mobile réel, sans contenu personnel.

Aucune décision produit nouvelle n'est requise pour ces sections ; ce sont des critères de qualité à intégrer au référentiel et à la recette.



## 17. Mesurer l'apprentissage et organiser les révisions adaptatives (2026-12-29)

Cette section distingue les indicateurs d'activité, les indicateurs de réussite immédiate et les indices de rétention. Un score élevé à la fin d'un quiz ne suffit pas à démontrer qu'une notion est durablement acquise.

### 17.1 Ce que montrent les références pédagogiques

Une méta-analyse publiée en 2026 portant sur 53 études en classe et 7 303 élèves rapporte des effets moyens positifs du rappel actif (g = 0,37), de la pratique espacée (g = 0,20) et de l'entrelacement de notions (g = 0,40). Les auteurs soulignent toutefois que les effets dépendent du type de connaissance, du format d'évaluation, de l'intervalle et du feedback : il n'existe pas de recette universelle à appliquer mécaniquement.

Source : https://link.springer.com/article/10.1007/s10648-026-10225-5

Une méta-analyse 2025 portant sur 22 rapports, 31 tailles d'effet et plus de 3 000 élèves trouve un effet modéré en faveur de la pratique distribuée plutôt que massée (d = 0,54 ; IC 95 % [0,31 ; 0,77]). Cela soutient l'intérêt de répartir les rappels dans le temps, sans imposer une fréquence identique à tous les enfants.

Source : https://pmc.ncbi.nlm.nih.gov/articles/PMC12189222/

### 17.2 Pratiques observées chez les concurrents

- Khan Academy adapte les défis de maîtrise aux compétences déjà travaillées, au niveau de maîtrise observé et au temps écoulé depuis la dernière révision. Ses défis de maîtrise sont courts et réévaluent plusieurs compétences ; les niveaux peuvent évoluer à la hausse ou à la baisse selon les résultats. Sources : https://support.khanacademy.org/hc/en-us/articles/360037127892-What-are-Mastery-Challenges-in-course-Mastery ; https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery
- Duolingo propose un espace de pratique permettant de revoir les erreurs passées et de cibler des compétences, en complément de la pratique intégrée au parcours. Source : https://blog.duolingo.com/guide-to-duolingo-practice-hub/
- Duolingo décrit une règle pédagogique simple : revoir plus tôt les notions difficiles et espacer davantage celles qui sont correctement rappelées, en associant répétition espacée et rappel actif. Source : https://blog.duolingo.com/spaced-repetition-for-learning/

Ces exemples démontrent des choix de conception, pas à eux seuls leur efficacité indépendante.

### 17.3 Indicateurs à distinguer dans Flam'Quiz

| Indicateur | Ce qu'il mesure | Limite |
|---|---|---|
| Quiz terminés | Activité et persévérance | Ne prouve pas l'apprentissage. |
| Score immédiat | Réussite sur les questions de cette session | Sensible à la difficulté, aux indices et au hasard du QCM. |
| Erreurs par leçon/notion | Points à retravailler | Une erreur isolée peut être un accident ou une question ambiguë. |
| Réussite lors d'une nouvelle session | Capacité à retrouver une réponse plus tard | Dépend de la qualité et de la diversité des questions. |
| Réussite après un délai | Indice de rétention | Nécessite des évaluations comparables à distance, pas seulement la répétition de la même question. |
| Transfert à une question différente | Capacité à appliquer une notion dans un autre contexte | Exige des questions variantes validées et une bonne correspondance notion-question. |

### 17.4 Proposition de moteur de révision progressif

Ne pas commencer par un algorithme complexe de type Anki. Une première version explicable peut utiliser quatre signaux :
1. résultat aux questions associées à une leçon ;
2. nombre d'erreurs récentes et répétées ;
3. temps depuis la dernière pratique ;
4. confiance de la correspondance entre question et leçon.

Règles de prudence :
- ne pas déclarer une notion maîtrisée sur une seule réponse correcte ;
- ne pas pénaliser une notion sur une erreur isolée ;
- ne pas confondre score d'un quiz et maîtrise de toutes les notions du chapitre ;
- favoriser une courte révision des notions fragiles, puis les réévaluer plus tard ;
- mélanger des notions proches uniquement lorsque l'enfant a déjà acquis les bases ;
- ne pas créer de retard, de dette ou de série punitive si l'enfant ne revient pas ;
- expliquer simplement pourquoi une notion est proposée : « On revoit cette notion pour mieux la retenir ».

### 17.5 Proposition d'expérience enfant

Une entrée discrète « À revoir » sur l'accueil peut présenter une seule courte session recommandée, tandis que l'onglet Révisions conserve l'accès complet. La recommandation doit rester facultative et ne pas remplacer le bouton principal de création de quiz.

Une session pilote pourrait comporter 3 à 5 questions courtes sur 1 à 3 notions, mais ce nombre est une hypothèse de conception à tester, pas un standard universel. Le parcours doit pouvoir se terminer sans pression ni pénalité.

### 17.6 Ce que l'architecture Flam'Quiz possède déjà et ce qui manque

- Base existante : tentatives et résultats vérifiés côté serveur, catalogue stable de leçons, niveau scolaire autoritaire, progression et historique certifiés.
- Limite : la présence d'un historique et de statistiques par leçon ne signifie pas qu'un moteur choisit déjà la prochaine notion à réviser.
- Point de vigilance majeur : l'association entre une question générée et une leçon doit être fiable. Une question mal classée peut fausser les statistiques et déclencher de mauvaises recommandations.
- Autre limite : si les quiz générés n'ont pas assez de questions différentes sur une même notion, refaire les mêmes items peut mesurer la mémorisation de la réponse plutôt que la compréhension.

### 17.7 Mesures de qualité avant de revendiquer une amélioration pédagogique

Préparer un jeu de tests synthétiques et mesurer :
- cohérence question → leçon ;
- exactitude de la correction et de l'explication ;
- taux de questions réellement nouvelles ;
- répétition excessive des mêmes formulations ;
- stabilité des recommandations lorsqu'une réponse isolée change ;
- capacité à proposer une notion fragile sans surinterpréter un résultat ;
- rétention différée et réussite sur une variante, lorsque des données d'essai adaptées seront disponibles.

Ne pas utiliser le temps passé, les séries quotidiennes, les étoiles ou le nombre de quiz comme indicateurs de maîtrise. Ils peuvent décrire l'engagement, mais doivent rester séparés des indicateurs pédagogiques.

### 17.8 Orientation recommandée

Pour Flam'Quiz, le meilleur compromis est un moteur simple, serveur-calculé et explicable, fondé d'abord sur les résultats certifiés existants. La première amélioration utile serait une file « À revoir » courte et facultative, avec sélection prudente des leçons fragiles et espacement progressif. Les variantes de questions et la mesure de rétention doivent être fiabilisées avant d'afficher des niveaux de maîtrise trop affirmatifs.

Aucune décision produit bloquante n'est requise pour documenter cette orientation. Le choix de l'emplacement exact et du format des révisions pourra être arbitré lorsque la priorité de développement sera fixée.



## 18. Espace parent : comprendre les progrès sans transformer l'enfant en tableau de bord

### 18.1 Références observées

Khan Academy propose aux parents un tableau de bord avec activité, rapports individuels, résultats d'exercices assignés, compétences travaillées et niveaux de maîtrise. Le parent peut aussi accéder aux paramètres de l'enfant et, selon les offres, à des outils complémentaires. Sources officielles :
- https://support.khanacademy.org/hc/en-us/articles/360039664491-What-can-I-do-from-the-Khan-Academy-Parent-Dashboard
- https://support.khanacademy.org/hc/en-us/articles/36120531499789-What-reports-can-I-use-as-a-parent-to-monitor-my-child-s-activity-on-Khan-Academy
- https://support.khanacademy.org/hc/en-us/articles/204795300-How-do-I-view-my-child-s-profile

L'OCDE décrit l'évaluation formative comme un cycle : expliciter les objectifs, observer ce que l'élève comprend, fournir un retour adapté, ajuster la suite et recommencer. Un tableau de bord n'a de valeur que s'il aide à prendre une décision pédagogique utile, pas s'il accumule des chiffres. Source : https://www.oecd.org/en/publications/2025/04/unlocking-high-quality-teaching_808bd876/full-report/using-formative-assessment-and-feedback_189fb6dc.html

### 18.2 Ce que le parent doit pouvoir comprendre

Un espace parent léger devrait répondre à quatre questions :
1. Qu'est-ce que mon enfant a travaillé récemment ?
2. Quelles notions semblent solides, et lesquelles méritent une nouvelle pratique ?
3. Que peut-on faire ensuite, sans obligation ?
4. Sur quelles données cette indication repose-t-elle, et quelles sont ses limites ?

Informations utiles :
- dernière activité et quiz terminés ;
- matières/leçons travaillées ;
- réussites récentes, erreurs récurrentes et recommandations facultatives ;
- progression dans le temps, uniquement si les données sont assez nombreuses et comparables ;
- état de synchronisation et de sauvegarde ;
- gestion des profils, paramètres, données et droits parentaux.

### 18.3 Ce qu'il faut éviter

- une note globale qui prétend résumer le niveau scolaire ;
- un classement entre frères/sœurs, camarades ou utilisateurs ;
- un « niveau de maîtrise » calculé sur un ou deux QCM ;
- une courbe de performance sans expliquer le nombre d'essais et la période ;
- des alertes anxiogènes (« en retard », « en échec », « doit travailler ») ;
- la surveillance détaillée de chaque clic si elle n'aide pas réellement l'enfant ;
- des recommandations qui poussent le parent à augmenter artificiellement le temps d'écran.

### 18.4 Présentation recommandée

Privilégier des formulations nuancées :
- « Notion revue récemment » ;
- « Plusieurs réponses correctes sur les dernières tentatives » ;
- « À revoir : les fractions » ;
- « Nous n'avons pas encore assez de réponses pour estimer cette notion ».

Afficher la période observée et le volume de données lorsque cela change l'interprétation. Distinguer visuellement les faits (quiz terminés, réponses) des estimations (notion probablement fragile). Ne pas assimiler une moyenne de quiz à une note scolaire.

### 18.5 Orientation Flam'Quiz

Garder un espace parent simple, pas un outil de surveillance scolaire. Le parent doit pouvoir soutenir l'enfant et gérer le compte ; l'enfant garde une expérience autonome et non compétitive. Les rapports détaillés et assignations de type enseignant ne sont pas prioritaires pour le positionnement familial actuel.

Aucune décision produit bloquante n'est requise : cette orientation confirme le choix déjà documenté d'un espace parent léger.


## 19. Design respectueux des enfants : motivation, confidentialité et absence de manipulation

### 19.1 Références de conception

Le Children's Code de l'ICO recommande notamment des paramètres de confidentialité élevés par défaut, des explications au moment où les données sont utilisées, des outils accessibles pour exercer les droits, et l'absence de techniques de nudging qui incitent les enfants à divulguer davantage de données ou à réduire leurs protections. Il recommande aussi de désactiver par défaut le profilage non nécessaire. Même si ce code britannique n'est pas le droit applicable à lui seul en France, il constitue une référence de conception utile.
Source : https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/best-interests-self-assessment/step-4-prioritise-actions/recommended-actions-in-the-childrens-code/

L'American Academy of Pediatrics recommande des conceptions centrées sur l'enfant, qui privilégient son bien-être plutôt que les mécanismes d'engagement prolongé, la collecte extensive de données ou la commercialisation. Elle met en avant la confidentialité par défaut et la limitation des fonctionnalités qui prolongent inutilement l'usage.
Source : https://publications.aap.org/pediatrics/article-lookup/doi/10.1542/peds.2025-075320

Les règles App Store d'Apple prévoient notamment que les achats et liens externes dans les applications de la catégorie Enfants soient placés derrière une zone parentale, et encadrent strictement les analytics et publicités tiers. Apple rappelle qu'une barrière parentale n'est pas en elle-même un consentement légal au traitement des données.
Source : https://developer.apple.com/app-store/review/guidelines/

### 19.2 Standards à retenir

- Pas de publicité comportementale destinée aux enfants.
- Pas de compte à rebours, culpabilisation, série punitive ou menace de perte de progression pour forcer le retour.
- Pas d'incitation commerciale dans le parcours enfant ; achats, abonnement et liens externes restent dans l'espace adulte protégé.
- Pas de classement public ou de comparaison sociale par défaut.
- Pas de collecte de données simplement parce qu'une bibliothèque le permet.
- Pas de profilage non nécessaire à l'apprentissage ou à la sécurité.
- Les permissions caméra/photos sont demandées au moment utile, avec explication simple.
- Toute finalité de traitement doit être identifiable et documentée ; ne pas regrouper des finalités différentes dans une autorisation opaque.
- Les choix de confidentialité ne doivent pas être annulés silencieusement lors d'une mise à jour.

### 19.3 Vérifier le comportement réel, pas seulement la politique

Une étude UNSW publiée en 2026 sur près de 200 applications éducatives recommandées en Australie rapporte des écarts importants entre politiques de confidentialité et trafic réellement observé, notamment des transmissions à des tiers dès l'ouverture de certaines applications. Ce résultat porte sur son échantillon et ne doit pas être généralisé à toutes les applications, mais il renforce une exigence de vérification dynamique.
Source : https://www.unsw.edu.au/newsroom/news/2026/04/australian-children-data-at-risk-through-approved-school-apps

Pour Flam'Quiz, la recette doit donc comparer :
- les flux réseau observés ;
- les destinations réellement contactées ;
- les données envoyées à chaque étape ;
- les déclarations de confidentialité ;
- les paramètres de conservation chez les prestataires ;
- le comportement des SDK et dépendances transitives.

### 19.4 Conséquence pour Flam'Quiz

Le modèle produit déjà retenu — pas de publicité, pas de classement public, progression non conditionnée à l'abonnement, espace parent pour les achats — va dans la bonne direction. Mais ces choix ne suffisent pas à prouver la conformité : P9 doit encore qualifier les bases légales, les rôles, les consentements éventuels, les prestataires, les durées, les transferts et les procédures d'effacement.


## 20. Matrice consolidée des standards et preuves Flam'Quiz

Cette matrice est une synthèse de la veille, des décisions utilisateur documentées et des rapports techniques disponibles jusqu'à M170-B2 et P9-R1. « Acquis » décrit le niveau de preuve disponible, pas une certification générale.

| Domaine | Standard | Statut prudent | Prochaine preuve / action |
|---|---|---|---|
| Produit | Parcours enfant simple et autonome | Décision produit acquise ; validation utilisateur non faite | Tests UX encadrés après verrou P9 |
| Produit | Progression indépendante de l'abonnement | Décision acquise ; code invité B1/B2 et persistance navigateur observés | Test longue durée et rattachement complet |
| Pédagogie | Rappel actif et feedback après réponse | Présent | Vérifier exactitude, compréhension et niveau |
| Pédagogie | Mesurer apprentissage plutôt que points | Principe acquis | Séparer métriques pédagogiques et gamification |
| Pédagogie | Répétition espacée et révision des erreurs | À développer | File « À revoir » à partir des tentatives certifiées |
| Pédagogie | Rétention différée et transfert | Non démontré | Corpus de questions variantes et protocole d'évaluation |
| IA | Validation structurelle des quiz | Présente, tests M168 | Maintenir tests de schéma et non-régression |
| IA | Fidélité sémantique à la photo/source | Non démontrée | Corpus synthétique, annotation et mesures de qualité |
| IA | Questions univoques, réponses exactes, explications correctes | Contrôles partiels ; qualité réelle non évaluée | Évaluation sémantique indépendante |
| IA | Photo assainie et échec fermé | Risque identifié par P9-R1 ; R2 non confirmé livré | Attendre rapport et preuve P9-R2 |
| Parent | Progression compréhensible et non anxiogène | Orientation acquise ; UX à concevoir/valider | Espace parent léger, langage nuancé |
| Parent | Accès, rectification, export et suppression | Non démontré bout en bout | Orchestration et tests d'effacement P9 |
| UX | Responsive téléphone | Présent en Chromium M167 | L4 appareils physiques |
| UX | Tablettes et fenêtres adaptatives | Partiel / non démontré | Matrice L4 tablette portrait/paysage |
| Accessibilité | Contraste, focus, réduction animations | Partiellement testé M167 | Couverture globale, zoom et lecteurs d'écran |
| Accessibilité | TalkBack/VoiceOver et clavier intégral | Non démontré | Tests dédiés |
| Fiabilité | Isolation, idempotence, reprise, offline session ouverte | Preuves CI M166-M169 | L4 appareils et shell relançable hors ligne |
| Fiabilité | Diagnostic minimisé et support parent | À formaliser | Identifiant incident sans données scolaires |
| Sécurité | Séparation invité/adulte/famille et PIN | Preuves techniques par lots | Revue finale intégrée et tests appareils |
| Vie privée | Inventaire SDK, réseau, sous-traitants, transferts | Incomplet | Inventaire exhaustif et observation réseau |
| Vie privée | Base légale, information et consentement par finalité | P9 ouvert | Validation responsable/DPO/juriste |
| Vie privée | Conservation et effacement par finalité | Cadrage en cours, exécution non démontrée | Politique et tests bout en bout |
| Commercial | Aucun achat ou pression commerciale dans l'espace enfant | Décision de conception acquise | Contrôle UX et règles stores |
| Commercial | Résiliation simple et progression préservée | Orientation acquise, règles à implémenter | Parcours parent et test de résiliation |
| Plateformes | Conformité App Store / Google Play / web | Non évaluée intégralement | Revue au moment du choix de distribution |

### 20.1 Échelle de preuve utilisée

- **P0 — principe** : décision ou exigence produit validée.
- **P1 — spécifié** : contrat, architecture ou critère écrit.
- **P2 — développé** : code présent sur une branche identifiée.
- **P3 — testé automatisé** : tests L1/L2/L3 réussis, avec portée explicitée.
- **P4 — usage réel** : validation sur appareils physiques et parcours utilisateurs autorisés.

Ne jamais présenter P0/P1 comme une fonction implémentée, ni P3 comme une conformité légale ou une validation auprès d'enfants.


## 21. Conclusion générale et ordre de travail recommandé

### 21.1 Positionnement à préserver

Flam'Quiz doit rester une application de révision familiale centrée sur l'enfant :
- création simple de quiz à partir d'une photo ;
- jeu compréhensible et encourageant ;
- progression conservée ;
- révisions proposées sans pression ;
- espace parent léger ;
- absence de publicité comportementale, de compétition publique et de sollicitations commerciales enfant.

La différenciation ne viendra pas du nombre de formats ou de badges, mais de la fiabilité du passage « cours photographié → questions justes → compréhension → révision utile ».

### 21.2 Ordre recommandé, sans créer de chantier concurrent inutile

1. **Clore P9-R2** : vérifier le prétraitement photo fail-closed et les octets réellement transmis. Ne pas préjuger du rapport Vibe.
2. **Poursuivre P9** : bases légales par finalité, identité/autorité parentale, information enfant/parent, prestataires IA, conservation et effacement. Aucun test famille/public avant validation.
3. **Évaluer la qualité réelle de génération** sur un corpus synthétique, avec critères sémantiques et pédagogiques, sans fournisseur réel ni donnée d'enfant.
4. **Préparer L4 technique** : téléphones/tablettes, zoom, lecteurs d'écran, réseau réel et reprise après mise en arrière-plan.
5. **Après fondations**, concevoir la première file « À revoir » simple, serveur-calculée, facultative et explicable.
6. **Ensuite**, améliorer l'espace parent avec des indicateurs nuancés et des actions utiles, pas un tableau de surveillance.
7. **Enfin**, finaliser le modèle commercial et les exigences des plateformes selon le canal de distribution retenu.

### 21.3 Décisions déjà suffisamment établies

La veille ne révèle aucune raison forte de remettre en cause :
- le démarrage enfant en invité limité ;
- la conservation de la progression indépendante de l'abonnement ;
- les trois générations invitées avec débit après publication réussie ;
- le mono-profil et mono-appareil avant rattachement ;
- l'absence de publicité et de pression commerciale dans le parcours enfant ;
- la priorité à la photo avant l'ajout d'autres formats d'import ;
- le maintien d'un espace parent léger.

### 21.4 Décisions à différer

Ne pas arbitrer maintenant :
- le nombre exact de questions des mini-révisions ;
- l'algorithme définitif d'espacement ;
- l'emplacement final de la file « À revoir » ;
- l'extension PDF ou autres formats ;
- le tarif et les formules d'abonnement ;
- le choix définitif des stores ou du mode de distribution.

Ces choix dépendent des tests de qualité, des retours UX, du coût réel de génération et du cadrage P9.

### 21.5 Limites de l'étude

Cette veille s'appuie principalement sur les documentations officielles, les rapports techniques fournis et les décisions produit consignées. Elle ne constitue pas un test pratique exhaustif des applications concurrentes, une étude statistique du marché, un audit juridique, ni une validation empirique de l'efficacité de Flam'Quiz auprès d'enfants. Les fonctions annoncées par les concurrents peuvent varier selon pays, âge, abonnement et date.

**Verdict :** le socle technique de Flam'Quiz est déjà avancé sur la fiabilité des sessions, l'isolation, la progression certifiée et la génération structurée. Les principaux écarts à traiter ne sont plus une accumulation de fonctionnalités : ce sont la conformité mineurs, la preuve de qualité sémantique des quiz, l'accessibilité sur appareils réels, la révision adaptative et l'effacement réellement démontré.



## 22. Audit de compatibilité entre décisions produit et standards de l'étude (2026-12-29)

### 22.1 Méthode et périmètre

Comparaison des décisions canoniques disponibles dans `project/DECISIONS.md`, des décisions P1-P10 consignées dans les documents P9/M170 et de la veille des sections 1 à 21. Les décisions produit sont distinguées des preuves d'implémentation et des conditions juridiques ou plateformes. Cet audit ne remplace pas une validation juridique.

Statuts :
- **Compatible** : la décision soutient les standards de l'étude.
- **Compatible sous condition** : principe cohérent, mais une condition technique, UX, juridique ou plateforme doit être respectée.
- **Tension à résoudre** : la décision peut produire un résultat contraire au standard si elle est appliquée littéralement ou sans garde-fou.
- **Pas un conflit** : écart d'implémentation, de preuve ou de calendrier plutôt qu'une contradiction de décision.

### 22.2 Résultats principaux

| Décision / famille de décisions | Constat de l'étude | Verdict | Action |
|---|---|---|---|
| Enfant autonome, expérience simple, espace parent distinct (vision, DEC-020 à DEC-024) | Conforme au positionnement familial et à l'approche parent léger | Compatible | Préserver le périmètre simple ; ne pas transformer l'espace parent en console scolaire. |
| Un seul parent responsable par famille (DEC-020) | Cohérent avec un responsable clair de l'abonnement et des droits | Compatible sous condition | Prévoir une procédure de contestation/opposition et ne pas prétendre que l'e-mail prouve à lui seul l'autorité parentale. |
| Navigation libre entre profils de la famille sans PIN, PIN facultatif (DEC-030 à DEC-032) | Simple pour un appareil partagé ; compatible si les frontières techniques sont réelles | Compatible sous condition | Maintenir l'isolation serveur entre profils/familles et l'accès parent séparé ; le PIN n'est pas une preuve d'identité ni une sécurité forte. |
| Invité enfant : un profil, un appareil, trois générations (P1-P3) | Cohérent avec un accès de découverte limité et une maîtrise des coûts | Compatible sous condition | L'accès direct ne doit pas signifier que toute génération photo/IA est autorisée avant le contrôle P9 correspondant. |
| Progression invitée préservée indépendamment de l'abonnement (P4-P6 et décision de conservation) | Aligné avec la protection contre la pression commerciale et la continuité pédagogique | Compatible sous condition | Ne pas mettre en place d'expiration courte liée à l'absence de paiement ; définir néanmoins une durée active proportionnée, une réévaluation d'inactivité et des règles d'effacement par finalité. |
| Trois générations gratuites, débitées après publication réussie (P1) | Cohérent avec transparence et absence de facturation d'un échec | Compatible | Conserver l'atomicité et l'idempotence M168/B2 ; expliquer le quota sans compte à rebours ni pression enfant. |
| Rattachement adulte et conservation des crédits (P5, P6, P10) | Cohérent avec continuité et contrôle parental | Compatible sous condition | E-mail confirmé côté serveur, attestation adulte et autorité parentale distinctes ; un paiement ne prouve ni majorité ni autorité parentale. |
| Refus de vérification systématique de pièce d'identité/biométrie | Aligné avec minimisation des données et proportionnalité | Compatible sous condition | Déclaration simple lorsque suffisante ; si un traitement exige une vérification raisonnable du parent, la déclaration et l'e-mail ne sont pas automatiquement une preuve irréfutable. Prévoir un mécanisme proportionné en cas de doute sérieux, sans collecte systématique de pièces. |
| Pas de publicité dans les quiz, résultats, exercices ou récompenses ; pas de sollicitation directe enfant (décisions économiques historiques) | Aligné avec la protection de l'enfant | Compatible | Conserver cette frontière sans exception commerciale. |
| Publicités discrètes non personnalisées dans menus/accueil, envisagées dans le modèle économique historique | La non-personnalisation ne suffit pas à garantir l'acceptation par les stores. Apple Kids Category limite fortement publicité et analytics tiers ; les exceptions contextuelles exigent notamment des pratiques documentées et une revue humaine. Google Play exige des SDK publicitaires auto-certifiés Families, exclut publicité ciblée/remarketing et interdit les formats manipulateurs ou perturbateurs. | **Tension à résoudre avant choix du canal** | Ne pas considérer les publicités comme acquises. Décider d'abord si Flam'Quiz vise Apple Kids Category, Google Play Families, web ou plusieurs canaux. Pour Apple Kids Category, envisager sérieusement l'absence de publicité tierce ; pour Google Play, ne retenir qu'un SDK certifié et les formats permis. Aucun réseau publicitaire ne doit être choisi avant cette revue. |
| Moyennes de résultats par chapitre et tableau parent (DEC-010, DEC-011, DEC-024) | Une moyenne descriptive peut aider, mais elle ne mesure pas à elle seule une maîtrise durable ; scores de quiz et apprentissage doivent être distingués. | **Tension à résoudre dans la présentation** | Nommer la mesure « moyenne des quiz terminés », afficher période et nombre de quiz, garder le meilleur score séparé, ne pas l'étiqueter « maîtrise » ou « niveau scolaire ». Les notions fragiles doivent reposer sur plusieurs observations et une réévaluation différée. |
| Difficulté adaptative et répétition espacée (décisions pédagogiques historiques) | Conforme aux références pédagogiques ; pas encore un moteur démontré | Pas un conflit : écart d'implémentation | Réutiliser les tentatives certifiées, démarrer par une file facultative « À revoir », éviter une dette ou série punitive. |
| Plusieurs formats d'exercices prévus, QCM actuel | La variété peut être utile mais ne doit pas précéder la qualité sémantique et la validation pédagogique | Pas un conflit : séquencement | Conserver l'ambition, différer les formats jusqu'à ce que le flux photo→questions soit fiable. |
| Catalogue officiel validé humainement, IA assistante mais pas éditrice autonome | Conforme à la prudence sur l'exactitude et la gouvernance pédagogique | Compatible | Préserver validation humaine des leçons officielles ; renforcer l'évaluation sémantique des quiz générés. |
| Collecte minimale, pas d'entraînement IA, photos utilisées pour la génération, prestataires à vérifier | Aligné avec privacy by design, mais dépend de preuves contractuelles et réseau | Compatible sous condition | P9 doit inventorier les SDK, fournisseurs, transferts, journaux, sauvegardes, rétention et effacement ; ne pas communiquer de promesse absolue non démontrée. |
| Export, suppression, purge sauvegardes et durées par finalité (DEC générales et P9) | Conformes aux standards, mais orchestration de bout en bout non démontrée | Compatible sous condition | Tester effacement SQL/Auth/navigateur/stockage objet/prestataire/logs/restauration avant familles. |
| Accessibilité, langues, appareils réels (décisions générales) | Cohérents avec l'étude, mais couverture actuelle partielle | Pas un conflit : écart de preuve | Compléter zoom, lecteur d'écran, clavier, tactile, tablettes et L4 après les verrous P9. |

### 22.3 Deux tensions concrètes à arbitrer ou à verrouiller

**A. Publicité : la décision historique n'est pas universellement compatible avec tous les canaux.**

Le modèle historique autorise des publicités discrètes et non personnalisées dans certains écrans, mais interdit les annonces dans les activités et toute pression commerciale directe sur l'enfant. Cette distinction est bonne pour le produit, mais les politiques de distribution ajoutent des contraintes spécifiques :
- Apple Kids Category interdit généralement les publicités tierces et les analytics tiers, avec des exceptions limitées ; la publicité contextuelle n'est envisageable que sous conditions documentées et de revue humaine.
- Google Play exige, lorsque des publicités sont montrées aux enfants ou aux utilisateurs d'âge inconnu, un SDK publicitaire auto-certifié Families, sans publicité fondée sur les intérêts ni remarketing, et interdit les formats perturbateurs ou manipulateurs.

Il ne s'agit pas d'abandonner maintenant le modèle gratuit. Il faut éviter de promettre simultanément « application pour enfants dans la catégorie Kids » et « n'importe quel réseau publicitaire non personnalisé ». Le choix du canal de distribution conditionnera la faisabilité économique. Sources officielles : https://developer.apple.com/app-store/review/guidelines/ ; https://support.google.com/googleplay/android-developer/answer/9893335

**B. Indicateur de moyenne : la règle mathématique et son interprétation doivent être séparées.**

Les décisions de moyenne par chapitre à poids égal entre quiz différents peuvent être conservées comme résumé descriptif. Le risque apparaît si cette moyenne devient une affirmation de maîtrise, un classement, ou l'unique signal du moteur de révision. Les quiz peuvent couvrir des notions différentes, avoir des difficultés différentes et ne pas mesurer la rétention. Conserver la règle de calcul n'oblige pas à surinterpréter le résultat. Afficher la moyenne, le nombre de quiz et la période ; calculer les recommandations de révision à partir des réponses/compétences certifiées, avec prudence et suffisamment d'observations.

### 22.4 Points qui ne sont pas des conflits

1. **Un profil invité contre plusieurs profils familiaux** : P2 limite l'espace invité à un profil avant rattachement ; les décisions générales autorisent plusieurs profils après rattachement. Les périmètres sont distincts.
2. **Accès enfant direct contre consentement parental** : le choix produit permet l'entrée directe, mais la décision P9 précise que les traitements nécessitant une autorisation ne commencent qu'après le contrôle approprié. L'accès direct ne tranche pas la base légale.
3. **Pas de pièce d'identité contre vérification parentale** : la minimisation est cohérente ; elle ne dispense pas de choisir une méthode proportionnée pour établir l'autorisation parentale lorsque nécessaire.
4. **Pas d'expiration courte contre RGPD** : l'absence de purge après quelques jours ou semaines pour pousser à l'abonnement est cohérente avec le produit ; elle ne signifie pas conservation indéfinie. La matrice P9 prévoit justement des durées par finalité et des droits d'effacement.
5. **QCM fixe contre diversité concurrente** : garder un parcours enfant prévisible est un choix produit légitime. Les formats supplémentaires restent une évolution possible, pas une exigence immédiate.
6. **Progression certifiée contre moteur adaptatif absent** : les données de base existent, mais le moteur de révision est une fonction à développer, non une contradiction de conception.

### 22.5 Vérifications de plateforme mises à jour

- Apple App Review Guidelines, section 1.3 « Kids Category » : parental gate pour les achats/liens externes, limitations des transmissions de données, analytics et publicité tiers, avec exceptions étroites. La barrière parentale de store n'est pas équivalente au consentement requis par les lois sur les données. Source : https://developer.apple.com/app-store/review/guidelines/
- Google Play Families Policy : SDK publicitaires auto-certifiés pour les enfants ou âges inconnus, pas de publicité basée sur intérêts/remarketing, restrictions de formats et de tactiques commerciales. Source : https://support.google.com/googleplay/android-developer/answer/9893335
- CNIL, recommandation 7 : la vérification de l'âge et de l'accord parental doit être proportionnée et respectueuse de la vie privée ; il n'existe pas de solution miracle. Source : https://www.cnil.fr/fr/recommandation-7-verifier-lage-de-lenfant-et-laccord-des-parents-dans-le-respect-de-sa-vie-privee

### 22.6 Verdict de compatibilité

Aucune décision fondamentale du produit ne doit être abandonnée à la lumière de cette étude. L'autonomie enfant, la progression préservée, l'absence de pression commerciale, le parent responsable et le suivi non compétitif sont globalement cohérents.

Deux points méritent une attention particulière :
1. **Publicité future :** la faisabilité dépendra du canal de distribution et de ses règles ; ne pas choisir de réseau avant ce cadrage.
2. **Moyenne par chapitre :** conserver le calcul comme indicateur descriptif, mais ne pas le présenter comme une maîtrise et ne pas l'utiliser seul pour les révisions adaptatives.

Le reste relève surtout d'écarts de réalisation, de preuve ou de séquencement : qualité sémantique IA, moteur de révision, accessibilité L4 et effacement bout en bout.

Aucune modification de décision canonique n'est proposée par cet audit. Les deux tensions ci-dessus sont documentées pour arbitrage ultérieur, sans bloquer P9-R2 ni créer une nouvelle mission Vibe.
