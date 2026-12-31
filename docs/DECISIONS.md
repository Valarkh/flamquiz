# DECISIONS.md — Registre des décisions Flam’Quiz

> **Statut :** version de travail reconstituée à partir des décisions conservées dans les échanges et des audits disponibles.  
> **Dernière consolidation :** 31 décembre 2026.  
> **Décisionnaire final :** propriétaire du projet.

Ce document centralise les décisions produit, pédagogiques, techniques, économiques et organisationnelles. Il constitue la référence commune des intervenants. Une décision validée n'est pas une preuve d'implémentation ; une fonctionnalité présente dans le code n'est pas nécessairement terminée, fiable ou validée.

## 1. Statuts

- **VALIDÉE** : décision approuvée par le propriétaire, sans présumer de son implémentation.
- **À TESTER** : principe retenu, fonctionnement réel à vérifier.
- **EN ATTENTE** : décision qui reste à prendre.
- **PROPOSÉE** : suggestion non approuvée.
- **REFUSÉE** : solution explicitement écartée.
- **INCONNUE** : information non établie.
- **ABANDONNÉE** : ancienne piste qui n'est plus retenue.

## 2. Vision générale

- **VALIDÉE** — Flam’Quiz doit permettre aux enfants de réviser de manière autonome, ludique et adaptée à leur âge.
- **VALIDÉE** — L'expérience doit ressembler à une application éducative et ludique aboutie, pas à une succession de pages web.
- **VALIDÉE** — L'enfant doit pouvoir utiliser les fonctions pédagogiques sans maîtriser de réglages techniques.
- **VALIDÉE** — Les adultes disposent d'un espace distinct pour les paramètres familiaux, la gestion des profils et les informations importantes.
- **VALIDÉE** — Sécurité, confidentialité, qualité pédagogique et fiabilité ne doivent pas être sacrifiées pour réduire les coûts.

## 3. Profils enfants et comptes adultes

### 3.1 Profils enfants
- **VALIDÉE** — Plusieurs profils enfants doivent pouvoir coexister sur un même appareil.
- **VALIDÉE** — Les données de chaque profil doivent être strictement isolées : quiz, résultats, progression, étoiles, récompenses, historique et préférences.
- **VALIDÉE** — Profil minimal : prénom ou pseudonyme, avatar et classe.
- **VALIDÉE** — Ne pas demander le nom complet, la date de naissance exacte, l'adresse, le téléphone, l'e-mail personnel ou l'établissement scolaire.
- **VALIDÉE** — L'enfant conserve son autonomie pour les usages pédagogiques et ne peut pas modifier arbitrairement les paramètres administratifs ou les données gérées par l'application.

### 3.2 Identification multi-appareils
- **VALIDÉE** — Prévoir une identification par pseudonyme et code personnel secret généré à la création du profil.
- **VALIDÉE** — Le code doit être robuste, simple à saisir par un enfant, non affiché publiquement et renouvelable.
- **VALIDÉE** — Prévoir une récupération sécurisée en cas de perte du code, sans collecte excessive.
- **VALIDÉE** — Avant rattachement à un compte adulte, le profil doit pouvoir fonctionner localement.
- **VALIDÉE** — La synchronisation complète entre appareils intervient après rattachement au compte adulte.
- **À TESTER** — Robustesse du mécanisme, résistance aux tentatives d'accès et procédure de récupération.

### 3.3 Comptes adultes
- **VALIDÉE** — Prévoir un compte adulte avec adresse électronique et mot de passe pour les fonctions familiales, de synchronisation et de gestion.
- **VALIDÉE** — Le compte adulte n'est pas obligatoire pour les usages pédagogiques de base.
- **VALIDÉE** — Trois générations de quiz IA sont offertes avant le rattachement à un compte adulte.
- **VALIDÉE** — Une erreur technique de génération ne consomme pas une tentative gratuite.
- **VALIDÉE** — L'espace adulte gère abonnement, profils familiaux, paramètres et informations de confidentialité.
- **VALIDÉE** — L'adulte ne modifie pas les réponses, résultats ou progressions pédagogiques de l'enfant.
- **VALIDÉE** — La suppression du compte adulte exige une confirmation explicite, avertit des conséquences et propose un export préalable lorsque possible.
- **VALIDÉE** — La suppression traite les profils associés et prévoit la purge des sauvegardes selon un calendrier défini.
- **VALIDÉE** — La déconnexion ne supprime pas les données.

## 4. Pédagogie et contenus

### 4.1 Catalogue scolaire
- **VALIDÉE** — Structurer le catalogue par pays, programme, niveau, classe, matière et chapitre.
- **VALIDÉE** — Couvrir progressivement le programme français, de l'école primaire au lycée.
- **VALIDÉE — validation pédagogique graduée :** la validation humaine systématique de chaque fait vérifiable n'est pas obligatoire. Une validation automatisée est admissible pour les faits simples lorsque plusieurs sources pertinentes, fiables et adaptées au domaine concordent, qu'au moins deux sources sont réellement indépendantes, que réponses et explications sont corroborées, et que contexte, dates et contradictions sont contrôlés. Les références et dates de consultation doivent être conservées.
- **VALIDÉE — recours humain obligatoire :** les contenus sensibles, ambigus, complexes, contradictoires ou insuffisamment corroborés nécessitent une revue humaine. La validation se fait question par question ; les questions en attente sont exclues de la variante autorisée.
- **VALIDÉE — distinction génération/publication :** une génération IA, une empreinte d'intégrité ou une version techniquement publiée ne vaut jamais autorisation pédagogique. Seule une autorisation explicite, traçable et encore valide issue du backend peut rendre un contenu visible dans le catalogue.
- **VALIDÉE** — L'IA peut aider à produire des contenus, mais la génération ne déclenche jamais à elle seule une publication officielle.
- **VALIDÉE** — Versionner les leçons afin de préserver l'historique des résultats ; une mise à jour ne modifie pas rétroactivement les résultats obtenus sur une ancienne version.
- **VALIDÉE** — Les langues de l'interface sont indépendantes des programmes scolaires. Traduire les menus ne rend pas automatiquement disponible le programme d'un autre pays.

### 4.2 Quiz et exercices générés par IA
- **VALIDÉE** — L'IA peut produire des quiz et exercices à partir de leçons approuvées ou de supports fournis par la famille.
- **VALIDÉE** — Les contenus générés subissent des contrôles pédagogiques et de sécurité automatisés avant présentation à l'enfant.
- **VALIDÉE** — Les contrôles automatisés de structure, de sécurité ou de cohérence ne valent pas à eux seuls validation pédagogique. Pour les faits simples, une validation automatisée avec provenance indépendante suffisante est admise selon la règle 4.1 ; sinon, revue humaine obligatoire.
- **VALIDÉE** — Une anomalie corrigeable peut entraîner un nombre limité de nouvelles tentatives de génération.
- **VALIDÉE** — Si le contenu reste incorrect ou douteux, il est refusé avec un message adapté à l'âge.
- **VALIDÉE** — Prévoir plusieurs formats : QCM, réflexion, mémorisation, défis et exercices.
- **VALIDÉE** — Les réponses sont accompagnées d'explications et d'astuces pédagogiques.
- **À TESTER** — Qualité réelle des réponses produites par le service IA en conditions réelles.

### 4.3 Progression
- **VALIDÉE** — Prévoir difficulté adaptative et répétition espacée ; les notions fragiles doivent revenir dans les révisions.
- **VALIDÉE** — L'enfant peut identifier les matières maîtrisées et celles à revoir.
- **VALIDÉE** — Le tableau de progression reste visuel, compréhensible et sans statistiques complexes imposées.
- **VALIDÉE** — Les résultats servent à adapter les révisions, pas à classer publiquement les enfants.
- **VALIDÉE** — Les quiz déjà réalisés restent accessibles en cas d'indisponibilité du service IA.

## 5. Contributions des familles
- **VALIDÉE** — Les contenus personnels des familles restent privés par défaut et ne sont jamais intégrés automatiquement au catalogue commun.
- **VALIDÉE** — Une famille peut proposer volontairement un contenu à la communauté.
- **VALIDÉE** — Une autorisation explicite, préalable et distincte est nécessaire avant toute publication.
- **VALIDÉE** — Le contributeur conserve ses droits et peut retirer son autorisation.
- **VALIDÉE** — Toute contribution communautaire exige un contrôle humain de l'origine, des droits et des autorisations, ainsi qu'une traçabilité. La validation pédagogique de chaque question suit la règle graduée de la section 4.1 ; le contrôle des droits et consentements ne peut pas être remplacé par une simple corroboration factuelle.
- **VALIDÉE** — Les contributions collectives nécessitent l'accord explicite de tous les contributeurs concernés.
- **VALIDÉE** — Statuts minimaux : candidat, vérifié, autorisé, suspendu et révoqué.
- **VALIDÉE** — Aucun contributeur ne publie seul dans le catalogue officiel.
- **VALIDÉE** — Les contenus dont l'origine, les droits ou les autorisations sont incertains ne sont pas exploités.
- **VALIDÉE** — La traçabilité conserve auteurs, dates, autorisations, contrôles, corrections et décision finale.

## 6. Gamification et mascotte Flamme
- **VALIDÉE** — Récompenser l'effort, la progression et la persévérance, pas uniquement les bonnes réponses.
- **VALIDÉE** — Pas de classement public, de pénalité liée à une absence ou de pression à se connecter chaque jour.
- **VALIDÉE** — Objectifs raisonnables et personnalisables.
- **VALIDÉE** — Les éléments cosmétiques de Flamme sont débloqués par l'apprentissage ; pas d'achat intégré poussant l'enfant à acheter des cosmétiques.
- **VALIDÉE** — Flamme réagit avec bienveillance et de manière adaptée à l'âge.
- **VALIDÉE** — Animations naturelles, fluides et expressives, mais maîtrisées et non distrayantes.
- **VALIDÉE** — Messages écrits courts et adaptés à l'âge ; pas de voix pour le moment.
- **VALIDÉE** — Identité et comportement cohérents dans toute l'application.
- **VALIDÉE** — Ne pas refondre le rig de la mascotte avant exploitation de l'analyse graphique de Claude.
- **À TESTER** — Rendu réel des animations, performances mobiles, accessibilité et réduction des animations.

## 7. Accessibilité et langues
- **VALIDÉE** — Concevoir l'accessibilité dès le départ : lisibilité, contraste, instructions simples, boutons suffisamment grands et navigation compréhensible.
- **VALIDÉE** — Ne pas transmettre une information uniquement par la couleur.
- **VALIDÉE** — Prévoir alternatives textuelles, lecteurs d'écran, réduction des animations et tailles d'affichage adaptables.
- **VALIDÉE** — Prévoir une architecture multilingue dès la conception ; lancement initial en français.
- **VALIDÉE** — Chaque pays dispose de son propre catalogue scolaire contrôlé.

## 8. Modèle économique et publicité
- **VALIDÉE** — Modèle envisagé : version gratuite avec publicités discrètes et non personnalisées, et abonnement Premium familial sans publicité.
- **VALIDÉE** — Aucune publicité dans les quiz, questions, réponses, résultats, exercices ou récompenses.
- **VALIDÉE** — Emplacements limités aux menus et à l'accueil ; publicités clairement identifiées et adaptées à un public familial.
- **VALIDÉE** — Aucune sollicitation commerciale directe de l'enfant pour pousser un parent à acheter.
- **VALIDÉE** — Les données pédagogiques ne sont jamais transmises aux annonceurs.
- **VALIDÉE** — Les protections pédagogiques et des données sont identiques en gratuit et Premium.
- **VALIDÉE** — Achats et abonnements réservés aux adultes.
- **VALIDÉE** — Les quotas concernent uniquement les nouvelles générations IA. Quiz existants, révisions, résultats, exercices et leçons restent accessibles sans quota de génération.
- **VALIDÉE** — Quotas par profil et synchronisés côté serveur ; trois générations gratuites avant rattachement à un compte adulte.
- **VALIDÉE** — Une panne ou erreur technique ne consomme pas le quota.
- **EN ATTENTE** — Prix, quotas Premium et modalités définitives.
- **EN ATTENTE** — Choix du réseau publicitaire et du prestataire de paiement.
- **VALIDÉE** — Architecture publicitaire indépendante et remplaçable.

## 9. Données personnelles et confidentialité
- **VALIDÉE** — Collecter uniquement les données nécessaires.
- **VALIDÉE** — Les photos fournies pour générer un quiz sont utilisées uniquement à cette fin ; pas de publicité ni d'entraînement IA.
- **VALIDÉE** — Limiter strictement la durée de conservation des photos et la documenter.
- **À TESTER** — Vérifier techniquement et contractuellement la conservation et la suppression réelles chez chaque prestataire.
- **VALIDÉE** — L'IA ne reçoit que les photos, la classe, la matière, le chapitre et les instructions nécessaires.
- **VALIDÉE** — Ne jamais transmettre à l'IA pseudonyme, code secret, historique, résultats ou données de profil.
- **VALIDÉE** — Statistiques produit anonymisées ou suffisamment agrégées ; pas de suivi individuel des enfants à des fins commerciales ou publicitaires. Une donnée pseudonymisée reste une donnée personnelle au sens du RGPD.
- **VALIDÉE** — Rubrique de transparence destinée aux parents : données collectées, finalités, stockage, durées, services externes, suppression, publicités et statistiques.
- **VALIDÉE** — Prévoir un export des profils, quiz, leçons, résultats, progression, récompenses et historique utile.
- **VALIDÉE** — Pas de vente de données, pas d'entraînement IA sur les contenus personnels, pas d'exploitation commerciale des quiz personnels.
- **VALIDÉE** — Préférer un hébergement dans l'Union européenne. Un prestataire hors UE exige une vérification des garanties, transferts et conditions applicables.
- **VALIDÉE** — Les notifications de demande d'avis sont facultatives, désactivables et positives ; aucune notification commerciale aux enfants.
- **VALIDÉE** — Documenter les procédures de suppression des comptes et profils, y compris la purge des sauvegardes selon un calendrier.
- **EN ATTENTE** — Durées exactes de conservation par catégorie, à fixer après inventaire technique et juridique.

## 10. Sécurité et exploitation
- **VALIDÉE** — Chiffrement des échanges et protection des données sensibles au repos.
- **VALIDÉE** — Limitation des tentatives et protection contre les abus.
- **VALIDÉE** — Codes secrets jamais stockés en clair.
- **VALIDÉE** — Isolation des profils côté serveur, pas seulement dans l'interface.
- **VALIDÉE** — Sauvegardes automatiques, copie indépendante chiffrée et tests de restauration.
- **VALIDÉE** — Journaux administratifs pour les actions sensibles ; journaux techniques sans photos, codes secrets ni données personnelles inutiles.
- **VALIDÉE** — Gestion des incidents et notification au propriétaire.
- **VALIDÉE** — Le propriétaire est administrateur principal et garde le contrôle des services, comptes et accès.
- **VALIDÉE** — MFA obligatoire pour l'administration ; comptes nominatifs, permissions limitées, révocables et journalisées.
- **VALIDÉE** — Aucun secret dans le code ou les conversations.
- **VALIDÉE** — Portabilité des données et possibilité de changer de prestataire sans dépendance excessive.
- **VALIDÉE** — Surveillance des indisponibilités, synchronisations, erreurs, générations IA et ressources, sans suivi individuel des enfants.

### 10.1 Environnements
- **VALIDÉE** — Prévoir trois environnements distincts : développement, test/préproduction et production.
- **VALIDÉE** — Données fictives en développement et en test ; pas d'expérimentation sur les données de production.
- **INCONNUE** — La séparation effective de ces environnements dans l'infrastructure actuelle n'est pas démontrée.

### 10.2 Continuité et sauvegardes
- **VALIDÉE** — Les quiz existants restent utilisables lors d'une panne du service IA.
- **VALIDÉE** — Prévoir fonctionnement local et synchronisation ultérieure, sans doublons, écrasements ou pertes de progression.
- **VALIDÉE** — Mises à jour progressives, compatibilité des données et retour arrière.
- **VALIDÉE** — Les suppressions sont répercutées dans les sauvegardes selon une politique de purge documentée.

### 10.3 Objectifs initiaux RPO/RTO
Ces valeurs sont des objectifs à tester, pas des garanties déjà démontrées.

| Catégorie | RPO cible |
|---|---:|
| Progression et résultats | 15 minutes |
| Quiz et leçons personnels | 1 heure |
| Comptes et paramètres | 1 heure |

| Situation | RTO cible |
|---|---:|
| Incident courant | 4 heures |
| Incident majeur | 24 heures |

- **VALIDÉE** — Conserver ces objectifs initiaux comme références de conception ; vérifier leur faisabilité par des tests de sauvegarde et de restauration.

### 10.4 Vulnérabilités critiques
- **VALIDÉE** — Une fonction présentant une vulnérabilité critique peut être temporairement désactivée ou isolée pour contenir le risque.
- **VALIDÉE** — Le propriétaire est averti immédiatement et l'action est tracée.
- **VALIDÉE** — La correction durable doit être testée.
- **VALIDÉE** — Aucune modification durable de la production ni aucun déploiement sans autorisation explicite du propriétaire.

## 11. Gouvernance et collaboration
- **VALIDÉE** — Le propriétaire est le décisionnaire final.
- **VALIDÉE** — Mistral est l'intervenant principal pour le développement, la maintenance, les corrections et les tests.
- **VALIDÉE** — Claude intervient ponctuellement, notamment sur les travaux graphiques, la mascotte et les animations.
- **VALIDÉE** — GPT assure coordination, analyse, cohérence documentaire et arbitrage de propositions.
- **VALIDÉE** — Les IA se tiennent informées des interventions des autres pour éviter les conflits.
- **VALIDÉE** — Chaque mission précise périmètre, fichiers autorisés, interdictions, tests attendus et compte rendu.
- **VALIDÉE** — Une demande d'audit est en lecture seule.
- **VALIDÉE** — Aucune IA ne modifie code, fichiers ou documentation dans GitHub, ne crée de commit, ne pousse, ne fusionne ni ne déploie sans demande explicite du propriétaire.
- **VALIDÉE** — Approbation du contenu d'un document et autorisation de le publier/remplacer sur GitHub sont deux validations distinctes.
- **VALIDÉE** — La fusion d'une PR ne vaut pas validation fonctionnelle par le propriétaire.
- **VALIDÉE** — Toute intervention sur un fichier est coordonnée ; les modifications concurrentes sont évitées.
- **VALIDÉE** — Le travail est documenté et transmis aux autres intervenants.

## 12. Tests, validation et lancement
- **VALIDÉE** — Tester les parcours essentiels avant chaque mise en production.
- **VALIDÉE** — Prévoir des tests automatisés de génération, validation structurelle, sauvegarde, synchronisation, hors ligne, isolation des profils, quotas et compatibilité.
- **VALIDÉE** — Exécuter les tests en préproduction avec des données fictives.
- **VALIDÉE** — Mises à jour progressives, contrôlées et réversibles.
- **VALIDÉE** — Toute mise en production nécessite un rapport de changements, risques et régressions, les tests requis et l'accord du propriétaire.
- **VALIDÉE** — Organiser des tests familiaux réels avant l'ouverture publique.
- **VALIDÉE** — Recueillir des retours sur ergonomie, pédagogie, explications, accessibilité et bugs, sans collecte excessive.
- **VALIDÉE** — Signalement simple pour les enfants, sans messagerie avec des inconnus ; suivi administratif des signalements.
- **VALIDÉE** — Lancement public conditionné aux audits techniques, pédagogiques, juridiques, sécurité et conformité, puis à l'accord final du propriétaire.

## 13. Conformité et propriété intellectuelle
- **VALIDÉE** — Vérifier les obligations applicables au RGPD, à la CNIL, au DSA, aux plateformes de distribution et à la publicité destinée aux enfants.
- **VALIDÉE** — Réaliser les analyses nécessaires, dont une éventuelle AIPD/DPIA si le traitement le justifie.
- **VALIDÉE** — Vérifier contrats, sous-traitants, transferts de données et durées de conservation.
- **VALIDÉE** — Tenir un registre des droits et licences des éléments utilisés.
- **VALIDÉE** — Vérifier les droits sur les contenus externes, créations de l'équipe, contributions et productions assistées par IA.
- **VALIDÉE** — Ne pas exploiter de contenu dont les droits commerciaux sont incertains.
- **VALIDÉE** — Conserver preuves de création et autorisations nécessaires.
- **VALIDÉE** — Vérifier l'antériorité de la marque Flam’Quiz, le nom de domaine, les droits du logo et les conditions d'un dépôt INPI.

## 14. Stratégie technique et coûts
- **VALIDÉE** — Privilégier une PWA dans un premier temps.
- **VALIDÉE** — Ne développer des applications natives Android/iOS que si un besoin réel est démontré.
- **VALIDÉE** — Viser les navigateurs modernes et les appareils modestes.
- **VALIDÉE** — Documenter les interfaces avec les services externes et les rendre remplaçables.
- **VALIDÉE** — Centraliser la gestion des coûts IA, comparer modèles et prestataires selon les tâches, surveiller les dépenses et prévoir des limites.
- **VALIDÉE** — Privilégier les solutions gratuites ou peu coûteuses tant qu'elles respectent les exigences de sécurité, fiabilité et réversibilité.
- **VALIDÉE** — Ne payer que lorsqu'un besoin réel est démontré ou qu'une limite gratuite devient bloquante.

## 15. État technique connu — décembre 2026

Ces éléments sont des constats d'audit, pas des décisions produit.

### 15.1 Application
- Application principalement construite en HTML, CSS et JavaScript, sous forme de SPA.
- Fichier principal observé : `FlamQuiz-vivante.html` ; `index.html` redirige vers celui-ci.
- Interface à cinq onglets.
- Un profil codé en dur (`p1`) a été observé ; le multi-profil n'est pas démontré.
- Classes visibles dans le profil : 6e et Seconde. Le catalogue et les parcours restent incomplets.

### 15.2 Génération de quiz
- Le code accepte de 1 à 3 photos.
- Les images sont redimensionnées à 1600 px maximum sur le plus grand côté, proportions conservées, puis converties en JPEG qualité 0,85.
- La génération attend 1 à 8 questions avec choix, index de réponse correcte, explication et astuce, sans complétion artificielle pour atteindre huit.
- Les contrôles observés vérifient principalement la structure, pas la qualité pédagogique.
- **INCONNUE** — Une réponse réelle du service IA en conditions de production n'a pas été démontrée par les tests disponibles.

### 15.3 Runtime et services externes
- Le code utilise `window.claude.use('sample'|'db'|'user')` et `sample.json(prompt, options)`.
- **INCONNUE** — Le runtime exact, son fournisseur, le modèle utilisé, les endpoints, l'authentification et son mécanisme d'injection ne sont pas établis.
- Le nom `window.claude` ne prouve pas à lui seul que le fournisseur est Anthropic ou que le modèle utilisé est Claude.
- **INCONNUE** — La rétention réelle des photos par les prestataires n'est pas établie.

### 15.4 Persistance et hors ligne
- Le code utilise `col.doc(q.id).set(q)` et `onSnapshot`.
- Des erreurs de persistance semblent pouvoir être silencieuses.
- Les variables de progression incluent notamment `stars`, `saved`, `combo` et `enAttente`.
- Le service worker intercepte les navigations (`event.request.mode === 'navigate'`) et met en cache le HTML principal.
- Les illustrations ne sont pas toutes précachées.
- Le fonctionnement hors ligne est limité et n'a pas été validé sur appareil physique.
- **INCONNUE** — Restauration complète, export, synchronisation fiable et sauvegardes indépendantes non démontrés.
- Aucun incident de perte de données n'est affirmé : les audits ont relevé des risques, pas une perte avérée.

### 15.5 Infrastructure
- Le dépôt `Valarkh/flamquiz` comporte notamment `FlamQuiz-vivante.html`, `index.html`, `sw.js`, `_headers` et `illustrations/`.
- Le site `flamquiz.valarkh.workers.dev` répond, mais le type exact de service et son rôle dans le runtime restent à déterminer.
- GitHub Pages et Netlify ont également été observés ; leurs rôles respectifs dans les environnements de développement, test et production ne sont pas établis.
- Aucun environnement de préproduction clairement identifié n'a été démontré lors des audits.

## 16. Historique graphique connu

| PR | Commit | Évolution |
|---|---|---|
| #55 | `2f5b410` | Extraction de 69 images au format WebP |
| #56 | `fd33e6c` | Inversion des conteneurs gauche et droite |
| #57 | `70235af` | Remontée des mains de 40 px |
| #58 | `8b65f0f` | Espacement et variation des lucioles |
| #59 | `46b3e75` | Ajout d'accessoires au premier plan, sans animation |
| #60 | `ef2e7c0` | Repositionnement des accessoires après chargement et redimensionnement |

État de validation :
- **VALIDÉE** — Alignement des mains de la PR #57 approuvé par le propriétaire.
- **VALIDÉE** — Sens des mains après la PR #56 accepté.
- **VALIDÉE** — Présence des accessoires de la PR #59 acceptée.
- **À TESTER** — Position finale des accessoires après la PR #60 : validation visuelle non établie.
- **REFUSÉE** — Petites étincelles décoratives sur l'accueil qui produisaient un petit point noir.
- Les 69 images correspondent à l'extraction de la PR #55, pas à l'inventaire final observé d'environ 74 fichiers WebP.

## 17. Points à éclaircir en priorité
1. Identifier le runtime `window.claude`, son fournisseur, le modèle, les endpoints et l'authentification.
2. Identifier le service réellement utilisé en production et les rôles de Cloudflare, Netlify et GitHub Pages.
3. Vérifier la séparation effective des environnements développement, test et production.
4. Vérifier la conservation et la suppression des photos transmises à l'IA.
5. Vérifier l'isolation réelle des données par profil côté serveur.
6. Vérifier persistance, synchronisation, sauvegardes et restauration.
7. Tester le mode hors ligne sur des appareils réels.
8. Valider visuellement les modifications graphiques, notamment la PR #60.
9. Vérifier réduction des animations et performances mobiles.
10. Établir une suite de tests automatisés et des parcours de tests familiaux.

## 18. Mise à jour du registre
Toute évolution d'une décision précise la décision précédente, la nouvelle décision, le motif, la date, les conséquences sur les autres documents et les fonctionnalités ou fichiers concernés. Aucune décision ne doit être modifiée implicitement par une IA, un commit ou une évolution du code. Le propriétaire conserve le dernier mot.


## 19. Arbitrage PIN hors ligne et intégrité des générations IA

- **VALIDÉE — Continuité pédagogique hors ligne :** une panne Internet ne doit pas empêcher un enfant de poursuivre les activités pédagogiques déjà disponibles sur son appareil.
- **VALIDÉE — PIN hybride conservé :** un appareil autorisé peut utiliser le dernier vérificateur PIN synchronisé pour un déverrouillage hors ligne. Une révocation ou rotation plus récente invalide immédiatement ce vérificateur dès réception de la nouvelle révision.
- **RISQUE TECHNIQUE ACCEPTÉ ET DOCUMENTÉ — Révocation non persistée :** si la réception d'une nouvelle révision PIN est suivie d'un échec simultané de suppression et d'écriture du stockage local, puis d'un redémarrage avant toute nouvelle synchronisation, un nouvel environnement hors ligne peut retrouver l'ancien vérificateur persistant. Ce cas ne doit pas conduire à bloquer globalement l'apprentissage hors ligne. Le client courant reste verrouillé après l'échec ; le même snapshot doit pouvoir être rejoué à la reconnexion. La révocation distante ne peut être connue d'un appareil qui n'a reçu aucune synchronisation.
- **VALIDÉE — Intégrité des quiz IA :** lors d'une sauvegarde de progression legacy, seul le champ mutable `best` peut différer du document IA terminé. Le client et le serveur doivent comparer le reste du document à l'empreinte immuable enregistrée au moment de la publication.
- **VALIDÉE — Compatibilité historique des quiz :** les anciens quiz bare (sans enveloppe de génération moderne) restent acceptés selon leur protocole historique. En revanche, une enveloppe `completed` moderne doit contenir un `quiz.generationId` identique au `generation.generationId`.
- **VALIDÉE — Anciennes générations sans empreinte immuable :** aucune empreinte ne doit être reconstruite automatiquement à partir d'un document historique potentiellement modifié. Si aucune source fiable ne permet de vérifier le contenu, la récupération reste fail-closed et doit signaler le résultat indisponible plutôt que de certifier un contenu non vérifié.


## 20. Invariant technique de chapitre pour les quiz — 30 décembre 2026

- **À VALIDER PAR LE PROPRIÉTAIRE — règle technique appliquée provisoirement :** un même `quizId` conserve le même `chapterId` à travers toutes ses versions publiées. Toute nouvelle version qui tente de déplacer ce `quizId` vers un autre chapitre est refusée avec `QUIZ_CHAPTER_IMMUTABLE`.
- **Motif :** une ancienne version peut rester présente dans le cache d'un appareil hors ligne et être terminée après la publication d'une version plus récente. Autoriser un changement de chapitre sous le même `quizId` pourrait donc mélanger deux chapitres dans l'historique et provoquer `PROJECTION_CONFLICT`, même si aucune tentative n'existait au moment du déplacement.
- **Conséquence :** déplacer une activité vers un autre chapitre exige une nouvelle identité `quizId`. Les mises à jour de titre et de contenu restent possibles si le chapitre est conservé.
- **Compatibilité legacy :** si un ancien document ne contient pas de chapitre explicite, le client ne doit pas déduire un nouveau chapitre depuis la matière lors d'une mise à jour. Le serveur conserve le `chapter_id` de la version source. Une première publication sans chapitre explicite peut conserver le mécanisme historique de repli.
- **Preuves :** tests unitaires compatibility layer et L3 PostgreSQL couvrant déplacement refusé après tentative, déplacement refusé avant tentative, nouvelle identité autorisée et sauvegarde legacy sans chapitre explicite.


## 21. Projection de progression hors ligne — comportement technique

- Un snapshot de profil fraîchement reçu ne devient une projection serveur utilisable qu'après vérification de son enveloppe M153, du scope famille/profil externe et interne, du digest SHA-256 et de l'intégralité du schéma de progression v1.
- Le serveur DEC-035 vérifie également que data.familyId et data.profileId correspondent au scope attendu. Un digest recalculé sur des données internes étrangères ne suffit pas à rendre le snapshot acceptable.
- Si le réseau est indisponible, la dernière progression conservée sur l'appareil peut rester visible comme **copie locale**. Elle n'est pas revalidée hors ligne et ne doit pas être présentée comme une projection certifiée ni servir de décision côté serveur.
- Cette distinction ne bloque jamais les quiz ou leçons déjà disponibles hors ligne. À la reconnexion, le snapshot serveur vérifié remplace la copie locale.
- Preuves : tests unitaires du validateur M153, tests L2 du libellé de copie locale, L3 PostgreSQL d'un snapshot réel et d'un payload DEC-035 à scope interne altéré avec digest recalculé.


## 22. Sessions de quiz — propriété et arbitrage de fraîcheur

- Le store vérifie le propriétaire du state reçu avant de lui attribuer le profil du store. Un state explicitement associé à un autre profil est rejeté ; il ne peut pas être réétiqueté puis sauvegardé.
- Lors d'un effacement, une session distante strictement plus récente est préservée dès la première lecture, sans attendre un conflit CAS. Une intention d'effacement plus récente peut effacer une session distante plus ancienne.
- La comparaison s'appuie sur les horodatages du protocole de session et sur la révision CAS du document ; les tests L1 et PostgreSQL L3 couvrent les deux directions.
- Ce choix remplace l'ancien arbitrage implicite « cleared gagne toujours » : la fraîcheur d'une session active plus récente prévaut afin qu'un appareil en retard ne supprime pas le travail courant d'un autre appareil.
- Preuves : tests `runtime/test/quiz-session.test.js` et `tests/l3/m164.test.js`, CI HOME-NATIVE run `52754914169`.


## 11. Révocation des appareils — décision D01

- **VALIDÉE — 30 décembre 2026** — Toute requête adressée au serveur doit vérifier que l'appareil présenté est toujours actif dans le registre applicatif. Un JWT Supabase encore valide ne suffit pas à autoriser un appareil révoqué.
- **VALIDÉE** — Cette règle s'applique également à `GET /account/conversion/status` : la consultation de l'état de conversion requiert un appareil actif.
- **VALIDÉE** — La révocation bloque les services en ligne et la synchronisation depuis l'appareil concerné, jusqu'à sa réautorisation. Elle ne bloque pas l'apprentissage hors ligne ni l'accès aux données locales déjà disponibles.
- **IMPLÉMENTÉ — 30 décembre 2026, commit `e007815f3018`** — `GET /account/conversion/status` exige un identifiant d'appareil et vérifie côté serveur que le couple session/appareil est actif. Le runtime transmet l'identifiant d'appareil attendu.
- **RENFORCÉ — 30 décembre 2026, commit `80f6753d3d71`** — Le statut exige désormais que la session présentée soit la session d'origine, une session portant une preuve OTP/e-mail réelle de callback, ou la session de preuve finalisée. Le verrou de compte précède le verrou de l'intention, pour harmoniser l'ordre avec le démarrage/renvoi de conversion.
- **VALIDATION CI — 30 décembre 2026** — HOME-NATIVE `52802131953` et Progression/runtime `52802132319` réussis sur le HEAD `02edae6992c7`. HOME inclut `tests/l3/m170b1.test.js` : le contrôle d'appareil actif, l'association session/appareil, le callback OTP et la révocation concurrente sont exercés en PostgreSQL réel.
- **VALIDÉE — ancien callback après renvoi, arbitrage propriétaire du 30 décembre 2026** — Un callback OTP antérieur au dernier renvoi reste accepté tant que sa preuve fournisseur demeure valide et qu'il correspond au même compte, à la même intention, au même e-mail et au même appareil actif. L'ancien lien n'est pas invalidé implicitement par le renvoi. Le test L3 M170-B1 vérifie le statut après renvoi, la finalisation par l'ancien callback et la relecture idempotente.
- **OUVERT — clôture technique D01** — L'arbitrage produit et son scénario L3 sont validés ; la clôture technique globale reste suspendue à la contre-vérification indépendante du contrôle d'appareil/session sur le HEAD courant.


## 23. Identité invitée — décisions D03 validées le 30 décembre 2026

- **D03-A — VALIDÉE : auto-révocation invitée.** Tout principal authentifié, y compris un invité non bootstrappé, bootstrappé ou en conversion, peut révoquer ses propres accès via `POST /sessions/logout`, `POST /sessions/revoke-all` et `POST /devices/:id/revoke`, à condition de présenter une session et un appareil courants actifs. Les opérations restent strictement limitées au `account_id` authentifié. `logout` révoque la session courante ; `revoke-all` révoque toutes les sessions et tous les appareils actifs du compte ; la révocation ciblée révoque un appareil du même compte et ses associations de session. Ces opérations ne donnent aucun droit parental et n'effacent aucune donnée pédagogique. La révocation globale ne doit pas être confondue avec la simple déconnexion dans l'interface.
- **D03-B — VALIDÉE : provisioning adulte atomique par `POST /family`.** Un `adult_candidate` non invité, sans famille, peut être finalisé dans la transaction de création de famille si son identité Supabase est non anonyme, son e-mail confirmé et son JWT porte un AMR `password` ou `otp`. Le provisioning (`parent_accounts` et `account_identities adult/adult_finalized`) et la création de la famille/agrégat sont atomiques. `POST /account/adult/provision` reste une alternative de provisioning sans création de famille ; les autres routes parentales exigent ensuite `authorizeAdult()`.
- **Limite explicite de preuve :** ce provisioning technique ne démontre ni majorité, ni autorité parentale, ni consentement. Aucune de ces preuves ne doit être inférée de la confirmation d'e-mail ou de l'AMR. Toute exigence juridique/produit supplémentaire devra faire l'objet d'un contrat et d'un parcours distincts.
- **Tests exécutés — 30 décembre 2026** : le test L3 M170-B1 d'auto-révocation invitée (logout, revoke-all, révocation ciblée et isolation cross-account) a réussi dans HOME-NATIVE `52796554165`. Le parcours normal de provisioning/famille est également couvert.
- **Test restant** : preuve explicite du rollback atomique de `POST /family` en cas d'échec de création de famille après provisioning.


## 24. Validation pédagogique graduée et autorisation du catalogue — 30 décembre 2026

- **DÉCISION VALIDÉE — validation question par question.** Les faits simples et vérifiables peuvent être validés automatiquement si plusieurs sources pertinentes et adaptées au domaine concordent, avec au moins deux sources réellement indépendantes. Les réponses et explications doivent être corroborées ; contexte, actualité, ambiguïtés et contradictions doivent être contrôlés. Les URLs, éditeurs, dates de consultation et éléments de provenance sont conservés.
- **DÉCISION VALIDÉE — sources.** Priorité aux sources institutionnelles, éducatives, scientifiques et professionnelles pertinentes. Wikipédia peut orienter ou compléter une recherche, mais ne compte pas comme source indépendante dans le seuil de corroboration. Plusieurs sites qui recopient la même source ne constituent pas plusieurs confirmations indépendantes.
- **DÉCISION VALIDÉE — revue humaine obligatoire.** Toute question sensible, complexe, ambiguë, contradictoire ou insuffisamment corroborée reste en attente d'une revue humaine. Une question en attente ou révoquée n'entre pas dans la variante autorisée. Une validation partielle ne publie que les questions approuvées.
- **DÉCISION VALIDÉE — séparation des états.** Quiz personnel, version techniquement publiée et contenu autorisé pour le catalogue sont trois états distincts. Les documents personnels, `ai_generations.status = completed` et les empreintes IA ne prouvent pas une approbation pédagogique.
- **IMPLÉMENTÉ — M172, commit `b506e9e963be40778c37d72f0cb2230d994d2d92`.** Tables serveur `catalogue_quiz_authorizations` et `catalogue_question_validations`, variante immuable limitée aux questions approuvées, révocation/expiration et endpoint de lecture profil-scopé. Le runtime ne retient pas les autorisations catalogue en cache et ne se replie pas sur les quiz personnels. CI HOME-NATIVE `52819613706` et Progression/runtime `52819613726` réussies sur le SHA exact.
- **LIMITES M172 — non résolues.** Les tables sont vides ; aucun contenu n'est approuvé par défaut. Le serveur contrôle la forme et la cohérence des preuves déclarées, mais ne consulte pas lui-même les sources et ne prouve ni leur véracité ni leur indépendance réelle. Il n'existe pas encore d'interface curateur ni de processus opérationnel complet d'identification/habilitation des registrateurs. Les autorisations sont famille/profil-scopées et indisponibles hors ligne. Une bibliothèque partagée nécessitera une décision distincte.


## 25. Catalogue officiel partagé et quiz personnels privés — 30 décembre 2026

- **DÉCISION VALIDÉE — séparation des périmètres.** Le catalogue pédagogique officiel est commun à toutes les familles : une leçon et ses quiz officiellement autorisés ne sont pas dupliqués ni cloisonnés par famille ou profil. Tous les profils éligibles consultent le même corpus officiel selon leur niveau/programme.
- **DÉCISION VALIDÉE — données personnelles séparées.** Les quiz créés ou générés pour un profil, leurs documents, brouillons, résultats et historiques restent privés dans leur périmètre famille/profil. Leur présence, leur publication technique ou leur validation personnelle ne les rend jamais visibles dans le catalogue commun.
- **DÉCISION VALIDÉE — autorisation éditoriale globale.** L'autorisation pédagogique d'une version destinée au catalogue porte sur un contenu canonique partagé, avec provenance, version, validations par question, statut, révocation et audit. Elle ne doit pas être attachée à la famille qui a éventuellement contribué ou initié le contenu ; l'origine et les droits des contributeurs restent tracés séparément.
- **À IMPLÉMENTER — évolution M172.** Le modèle actuel `catalogue_quiz_authorizations` et `catalogue_question_validations` est famille/profil-scopé. Il doit être migré vers un registre éditorial partagé avant d'alimenter le catalogue commun. Ne pas simplement supprimer les colonnes de portée : définir les identités canoniques, les droits des registrateurs, l'isolation des contributions privées, la révocation globale et les règles de migration sans promouvoir automatiquement les données existantes.
- **CONTRAINTE DE MIGRATION.** Les tables M172 sont actuellement vides ; aucune donnée existante n'est à convertir en contenu approuvé. La migration doit préserver les quiz personnels et leurs caches, sessions, résultats et historiques. Aucun accès inter-familles aux documents privés ne doit être introduit.
- **STATUT.** Cette décision fixe la cible produit et l'architecture attendue ; elle ne déclare pas le catalogue partagé déjà implémenté. Le M172 actuel reste un palier technique intermédiaire, profil/famille-scopé.

## 26. M178 — industrialisation de la production pédagogique — 31 décembre 2026

**Statut : implémenté techniquement sur le SHA `4f5b5b5137b8fce52e5349be5507051aa4dde2ad`. Les règles ci-dessous décrivent les contrats livrés ; elles ne constituent pas une validation pédagogique ou juridique des contenus.**

- **SIMPLE par défaut.** Le contrat additif `contentProductionVersion: 1` classe chaque nouvelle question en `SIMPLE`, `VISUEL` ou `INTERACTIF`, avec une justification. Le format SIMPLE reste le choix par défaut ; un média ou une interaction n'est retenu que si un bénéfice pédagogique est explicité.
- **Une seule passe IA.** La classification et les enrichissements sont demandés dans la génération principale. Aucun second appel IA ni appel média supplémentaire n'est ajouté pour compléter une question. Une réponse ancienne sans classification reçoit le défaut SIMPLE, sans requalification rétroactive de son contenu historique.
- **VISUEL / INTERACTIF bornés.** VISUEL exige un média utile conforme au contrat média M177 et lié à la question/version. INTERACTIF est limité à une manipulation physique guidée, avec instruction et bénéfice explicites ; aucun moteur d'animation logicielle n'est livré.
- **Intégrité et versions.** Classification, interaction et empreintes média traversent les contrats techniques et les versions immuables. Une correction curatoriale crée une nouvelle contribution et une nouvelle `quizVersion`, avec revue indépendante ; les attestations de droits ne sont jamais pré-cochées et l'ancienne version n'est pas mutée.
- **Révision technique.** `revisionOf` relit actuellement un document personnel dans le périmètre famille/profil, vérifie son identité, sa version et son empreinte, puis demande une nouvelle production SIMPLE sans image. Le contrôle automatique rejette les énoncés identiques après normalisation, mais ne détecte pas toutes les paraphrases sémantiques. Une révision terminée reste récupérable après suppression de la source, sans nouvel appel fournisseur.
- **Raccordement encore ouvert.** L'API et le runtime savent lancer une génération de révision, mais M178 ne livre pas encore le parcours enfant automatique/visible de révision différée ni son intégration à la certification de maîtrise par notion. La source officielle du catalogue partagé n'est pas encore démontrée comme source de `revisionOf` : le code relit actuellement `profile_documents` dans le scope privé famille/profil. Ne pas présenter cette capacité comme un moteur complet de révisions.
- **Mesures scopées.** `GET /profiles/:id/ai/metrics` expose les mesures au profil authentifié. Les lignes legacy sans version de mesure restent exclues. Il n'existe pas encore de tableau de bord ; le coût monétaire reste non mesuré tant que tarifs et facturation fournisseur ne sont pas configurés.
- **Limite de preuve.** Les mesures M178 proviennent d'une stack locale jetable et d'un fournisseur HTTP simulé. Elles ne démontrent ni latence ni coût d'un fournisseur externe. Les contrôles de classification, de structure et de hash ne valident pas l'exactitude pédagogique, la qualité des sources, leur indépendance réelle ou les droits.
- **Contenus réels.** Aucun contenu réel n'a été validé, autorisé ou publié par M178. Le candidat M177 « Solides et volumes » demeure en attente des validations humaines et juridiques M174 ; ses statuts ne doivent pas être modifiés implicitement.
- **Preuves CI sur le SHA exact.** HOME-NATIVE [52950819574](https://github.com/Valarkh/flamquiz/actions/runs/52950819574) et Progression/runtime [52950819584](https://github.com/Valarkh/flamquiz/actions/runs/52950819584) réussis. Ces succès attestent les suites exécutées, pas la conformité globale P9.

## 27. M179 — révisions raccordées au parcours enfant — 31 décembre 2026

**Statut : implémenté techniquement sur `4dc10a1bd195cb3defe5b1e50ac6d58074634c2f`. Cette section historise M179 ; M180 remplace la génération à la demande dans le nouveau parcours enfant.**

- **Sources vérifiées.** Une révision peut partir d'un quiz personnel du profil courant ou d'une version officielle autorisée. L'identité canonique, la version, l'autorisation et la révocation sont relues côté serveur pour une source officielle. Les documents privés d'une autre famille ou d'un autre profil sont refusés.
- **Activité distincte.** La révision conserve `revisionOf`, ne modifie pas le résultat initial, ne compte pas comme nouvelle réussite de la leçon et n'attribue ni maîtrise certifiée, ni étoile, ni record. L'enfant peut ignorer la proposition sans pénalité.
- **Génération historique M179.** Après acceptation, M179 utilisait `sample.json(..., revisionOf)` et une passe IA produisant des questions SIMPLE sans image. Les doublons textuels exacts normalisés sont refusés, sans prétendre détecter toutes les paraphrases sémantiques. Cette génération à la demande n'est plus le mécanisme du parcours enfant M180.
- **Reprise et révocation.** Les intentions et résultats incertains sont réconciliés sans double appel aveugle. Une révocation bloque une nouvelle génération sans réécrire l'historique. Les limites du shell parent hors ligne demeurent celles de M169.
- **Preuves.** Rapport `reports/m179/RAPPORT-FINAL.md`. CI HOME-NATIVE [52954902633](https://github.com/Valarkh/flamquiz/actions/runs/52954902633) et Progression/runtime [52954902629](https://github.com/Valarkh/flamquiz/actions/runs/52954902629) réussies sur le SHA exact. Aucun contenu réel M177 n'a été validé ou publié.

## 28. M180 — révisions préproduites et sans IA à la demande — 31 décembre 2026

**Statut : contrats techniques implémentés sur la base M179, avec preuves locales consignées dans `reports/m180/RAPPORT-FINAL.md`. Le SHA final et les CI sont rapportés dans la livraison Git. Aucune validation pédagogique ou juridique n'est déduite de ce statut technique.**

- **Ressource préproduite obligatoire.** Le contrat additif `revisionResourceContractVersion: 1` relie la question source, sa version, une notion, une compétence, une explication et une ressource versionnée. Une source officielle ne référence que des ressources officielles ; une source personnelle reste dans son périmètre ou utilise une ressource officielle. Les liens entrent dans les versions et hashes M174.
- **Aucun fallback génératif.** `POST /profiles/:id/revision-resources/resolve` ne dépend ni du fournisseur, ni des quotas, ni de `ai-generations.js`. Sans ressource adaptée, le statut est explicitement `unavailable` : aucune génération, aucun `ai-pending`, aucun faux succès et aucun changement du résultat initial. Le chemin enfant n'appelle ni `generateQuiz(..., revisionOf)` ni `POST /profiles/:id/ai/quiz`.
- **Matérialisation privée.** Une ressource autorisée produit de manière idempotente un quiz `revision` déterministe, privé au profil, avec `lessonId: null` et provenance complète. Médias, feedback ciblé et transfert M177 sont conservés. Les documents M180 sont immuables hors `best`. L'ancienne API IA M179 reste hors du parcours enfant pour compatibilité, sans y être rappelée.
- **Hors ligne signé, pas simple cache.** Un grant Ed25519 lie profil, source/question/version/hash, ressource/version/questions/empreintes, quiz matérialisé, `keyId`, émission et expiration. La durée maximale est 24 h. Cache seul, grant expiré, mauvais profil, altération de version/hash ou signature invalide sont refusés. La clé privée reste serveur ; seule la clé publique est configurée dans le client.
- **Révocation et historique.** Une révocation ou erreur serveur reçue en ligne n'utilise pas le cache et le purge. Les tentatives et progressions historiques sont conservées. Un appareil ne peut pas connaître une révocation postérieure à sa dernière synchronisation : cette fenêtre résiduelle est bornée par la durée du grant et la révocation serveur redevient prioritaire à la reconnexion.
- **Parcours enfant borné.** Les stockages pending/cache sont profil-scopés. Les quiz M180 sont exclus de « Mes quiz » et ne s'ouvrent qu'après résolution fraîche ou grant valide, y compris lors d'une reprise. Le service worker statique est enregistré seulement à l'entrée dans l'espace enfant configuré M180, avec scope `/legacy/` ; il ne cache ni shell parent, ni API, ni données familles, ni fournisseur.
- **Pédagogie et récompenses.** La première réponse incorrecte reste incorrecte, la bonne réponse et le feedback ciblé sont expliqués, et la correction du transfert n'est pas exposée avant évaluation. Une révision ne modifie ni la maîtrise source, ni les étoiles, ni les records, ni les acquis M176.
- **Preuves et limites.** Backend L1 197/197, Runtime Home 167/167, Runtime second workflow 149/149, Application 56/56, Chromium L2 applicable 88/88, L3 HOME 124 réussites/0 échec/1 skip préexistant, intégrations 56/56 dont M180 11/11, frontières 40/40. Les anciens tests photo/P9 non verts, l'absence de test sur appareil physique, la rotation opérationnelle des clés et la limite du shell parent hors ligne sont explicités dans le rapport. Seules des fixtures `TEST SYNTHÉTIQUE M180 — STACK JETABLE` ont été utilisées ; aucun contenu réel n'a été soumis, approuvé ou publié.

## 29. M181 — rotation et révocation des clés hors ligne M180 — 31 décembre 2026

**Statut : contrat technique additif implémenté sur la base M180 `9f9c0af4249cdea4cf561452e1a52b70fafc1609`, sans migration SQL. Les preuves locales et les limites sont consignées dans `reports/m181/`. Ce statut ne déclare ni rotation production ni arbitrage propriétaire d’une grâce par défaut.**

- **Contrat versionné.** `revisionKeyringContractVersion: 1` conserve le `keyId` SHA-256 des octets DER SPKI et distingue `active`, `previous`, `retired` et `revoked`. Exactement une clé active signe. `activatedAt`, `retiredAt`, `acceptUntil` et `revokedAt` sont explicites ; les identifiants et clés publiques sont uniques et recalculés lors de la validation.
- **Grâce sans décision implicite.** `previous` ne signe plus mais peut vérifier les grants émis avant `retiredAt` jusqu’à `acceptUntil` et à leur expiration. La grâce est obligatoire, strictement positive et bornée à 24 h. `retired` et `revoked` refusent toute vérification ; `revoked` est prioritaire dès réception du trousseau. Aucun `keyId` inconnu n’est accepté.
- **Distribution publique séparée.** `REVISION_OFFLINE_KEYRING` reste serveur et ne contient une clé privée que pour l’entrée active. `GET /revision-keyring` dérive une vue publique `no-store`, sans champ privé. `REVISION_OFFLINE_PUBLIC_KEYRING` permet un build public-only ; le générateur refuse les entrées privées et la CI recherche une canarie privée dans la configuration et le bundle. Les variables legacy M180 restent supportées sans mélanger les deux modes.
- **Fraîcheur et caches.** Le client accepte une version supérieure, une version égale seulement si elle est identique, et ne recule jamais sur une version inférieure. Un conflit, un trousseau frais invalide ou une disparition authoritative désactive les autorisations et purge les caches. Un tombstone persistant empêche une ancienne configuration de réactiver une clé après redémarrage ; seule une version fraîche strictement supérieure peut le lever. Les caches valides des autres profils sont préservés lors d’une purge sélective.
- **Limites acceptées et opérations restantes.** Un appareil hors ligne ne peut pas apprendre une révocation avant synchronisation ; une copie déjà émise peut rester utilisable jusqu’à son expiration, sans dépasser la limite M180 de 24 h. Le trousseau n’est pas un journal transparent signé et le stockage local n’est pas une frontière contre un attaquant contrôlant déjà l’origine. Les procédures de rotation normale et de compromission dans `reports/m181/CONTRAT-ROTATION.md` demandent un administrateur et des secrets réels n’ont pas été testés.
- **Préservation.** Aucune règle pédagogique, tentative, progression, récompense, politique hors ligne ou contenu M177 n’a été modifié. Aucun appel IA ni publication de contenu n’a été ajouté. Les preuves locales ne valent pas validation de l’exploitation réelle ; le SHA final et les deux workflows sont rapportés dans la livraison Git.

## 30. M182 — import éditorial préproduit vers M174/M180 — 31 décembre 2026

**Statut : choix techniques additifs implémentés sur la base M181 `f2650a75f591c446c41d2e911cbef7efe4e1fea7`, avec preuves locales consignées dans `reports/m182/`. Le SHA final et les deux workflows sont rapportés dans la livraison Git. Ces choix techniques ne constituent ni un arbitrage pédagogique ni une validation juridique du propriétaire.**

- **Format versionné et fail-closed.** `editorialImportContractVersion: 1` représente l’identité pays/programme, les objectifs, attendus officiels, prérequis, notions, compétences, le cours progressif, les questions, sources, droits, statuts et versions. Les champs inconnus, doublons, références absentes, réponses multiples ou absentes, versions incohérentes et portées privées sont refusés avec `contentId` et `field`.
- **Outil sans publication.** `backend/scripts/import-editorial.mjs` valide et compile localement un lot sans réseau, IA, soumission ou publication. Un candidat bloqué n’a pas d’enveloppe sérialisée. Les enveloppes de plus de 65 536 octets sont refusées sans troncature ni relèvement silencieux de la limite HTTP.
- **Binding en deux temps.** Tant que la ressource corrective n’a pas d’identité M174 réellement publiée, la source porte `RESOURCE_BINDING_REQUIRED`. Après revue et publication manuelles M174 de la ressource, ses identités réelles sont injectées ; la source suit ensuite son propre processus M174 indépendant. L’outil ne vérifie pas le binding en ligne et M180 revérifie tout à la résolution.
- **Additions préservées.** `editorialContent` et les champs notion/compétence/difficulté/statut/sources traversent submission, détail curateur, normalisation et publication, et participent aux hashes de version. Les anciens payloads sans additions restent compatibles. M174 contrôle l’enveloppe additive sans remplacer la validation complète du lot ni la revue humaine.
- **SIMPLE et statuts.** Le défaut SIMPLE est justifié et journalisé ; aucun média n’est généré. Les statuts éditoriaux, attestations de droits, sources et classifications sont des déclarations à examiner, jamais des validations humaines ou juridiques automatiques. Une correction de classification passe par une nouvelle version et la curation existante.
- **Versions et historique.** L’identité stable et l’`editorialKey` sont conservés, toute question modifiée exige une nouvelle `questionVersion`, et une même version ne peut pas changer de contenu. Le test réel démontre le même `quizId` avec une nouvelle `quizVersion`, sans réécriture des anciennes lignes `attempts` ni de leur historique.
- **Révisions et hors ligne.** Les liens M180 et le trousseau M181 sont réutilisés sans second moteur ni changement de cache, rotation ou durée de grant. Aucun fallback IA n’est ajouté. Une révocation bloque les nouvelles résolutions sans effacer l’historique ; un grant déjà signé suit ses règles existantes d’expiration et de clé, avec la fenêtre de synchronisation résiduelle.
- **Limites explicites.** Aucun contenu réel de 5e n’est fourni et aucune leçon canonique de 5e n’existe actuellement. Le cours complet est conservé pour la revue, mais aucun nouveau lecteur de cours enfant n’est livré. La détection de doublons exacts ne couvre pas toutes les paraphrases sémantiques. La version 1 accepte seulement `single-choice` et les ressources n’ont pas de lien correctif sortant.
- **Preuves locales et contenu.** Backend 206/206, Runtime HOME 187/187, Runtime second workflow 169/169, Application 64/64, Chromium L2 88/88, L3 136 réussites/0 échec/1 skip préexistant, intégrations 56/56 et frontières 40/40. Seules des fixtures `TEST SYNTHÉTIQUE M182 — NE PAS PUBLIER` ont été publiées dans la stack loopback jetable, ensuite détruite. Aucun contenu réel n’a été validé, soumis, approuvé ou publié.

