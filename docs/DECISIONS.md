# DECISIONS.md — Registre des décisions Flam’Quiz

> **Statut :** version de travail consolidée proposée — non publiée.
> **Décisionnaire final :** propriétaire du projet.
> **Références :** dossier de correction V3-V7, arbitrages confirmés et audits disponibles.

Ce document centralise les décisions produit, pédagogiques, techniques, économiques et organisationnelles. Il constitue la référence commune des intervenants.

## 1. Statuts et règles de lecture

Deux axes de statut indépendants sont utilisés :

- **Axe A — décision :** `VALIDÉE`, `PROPOSÉE`, `EN ATTENTE`, `REFUSÉE`, `ABANDONNÉE`.
- **Axe B — réalisation :** `OBSERVÉ`, `À IMPLÉMENTER`, `À TESTER`, `NON DÉMONTRÉ`, `INCONNU`, `OPÉRATIONNEL VÉRIFIÉ`.

Une décision validée n'est pas une preuve d'implémentation. Un objectif validé n'est pas une garantie opérationnelle. Une fonctionnalité présente dans le code n'est pas nécessairement terminée, fiable ou validée. Une PR fusionnée ne vaut pas validation fonctionnelle.

### 1.1 Registre des arbitrages principaux

| Identifiant | Décision | Statut de décision | État de réalisation | Source/date et preuves restantes |
|---|---|---|---|---|
| `IA-CONTROLES` | Contrôles automatisés pédagogiques et de sécurité avant exposition ; refus du quiz après tentatives si contenu incorrect ou douteux ; pas de mise en attente dans le parcours normal de génération | `VALIDÉE` | `À IMPLÉMENTER` / `À TESTER` | Arbitrage confirmé dans l'historique du projet — référence documentaire à compléter ; implémentation non démontrée |
| `CONTRIBUTIONS` | Évolution future des contributions familiales avec accord de tous les contributeurs concernés, traçabilité et validation humaine | `VALIDÉE` | `À IMPLÉMENTER` | Calendrier à planifier, sans phase ni date inventée ; fonctionnalité future non démontrée |
| `QUOTAS` | Quotas par profil synchronisés côté serveur et non-consommation en cas d'erreur technique | `VALIDÉE` | `À IMPLÉMENTER` / `À TESTER` | Implémentation serveur, synchronisation, isolation et résistance aux abus non démontrées |
| `OFFRES` | Différences de quotas entre offres, valeurs Premium et conditions commerciales définitives | `EN ATTENTE` | `NON DÉMONTRÉ` | Arbitrage du propriétaire après mesure des coûts réels |
| `RPO-RTO` | Objectifs de continuité : RPO 15 minutes pour progression/résultats, RPO 1 heure pour quiz personnels, leçons, comptes et paramètres ; RTO 4 heures courant, 24 heures majeur | `VALIDÉE` comme objectif de conception | `À TESTER` | Sauvegardes, copies indépendantes, restauration et reprise à implémenter/tester ; ce ne sont pas des garanties |
| `ENVIRONNEMENTS` | Trois environnements distincts : développement, test/préproduction et production | `VALIDÉE` comme cible | `INCONNU` pour l'existence effective | Identifier, créer ou séparer les environnements et vérifier leur isolation |
| `URGENCE` | Exception strictement limitée de confinement initial sans autorisation préalable du propriétaire, dans les accès et autorisations techniques existants | `VALIDÉE` | `À TESTER` pour la procédure | V7 prévaut : toute remise en service nécessite une autorisation explicite préalable du propriétaire |
| `MFA` | MFA obligatoire pour le propriétaire et les accès d'administration concernés | `VALIDÉE` | `À IMPLÉMENTER` / `À TESTER` | Ne pas réduire au seul compte du propriétaire ni étendre à tous les utilisateurs |
| `TIP` | Explications et astuces pédagogiques comme objectif produit | `VALIDÉE` | `À IMPLÉMENTER` / `À TESTER` | Repli du code conditionné à une mauvaise réponse observé ; affichage réel à tester |
| `RIG` | Aucune refonte du rig SVG avant bilan complet et décision explicite du propriétaire | `VALIDÉE` | `À TESTER` pour le bilan complet | Audit en lecture seule sans test visuel ne suffit pas |

### 1.2 Références d'origine des arbitrages V3-V7

Les références suivantes identifient les sources disponibles sans inventer de date ni de message source. Les arbitrages du propriétaire sont confirmés dans l'historique du projet ; lorsque la référence documentaire d'origine précise n'est pas disponible, elle reste à compléter.

| Identifiant | Source disponible |
|---|---|
| `IA-CONTROLES` | Dossier V3, section 3.1 ; arbitrage du propriétaire confirmé dans l'historique du projet. |
| `CONTRIBUTIONS` | Dossier V3, section 3.2 ; arbitrage du propriétaire confirmé dans l'historique du projet. |
| `QUOTAS` | Dossier V3, section 3.3 ; arbitrage du propriétaire confirmé dans l'historique du projet. |
| `OFFRES` | Addendum V4, section C ; les différences entre offres restent `EN ATTENTE`. |
| `RPO-RTO` | Dossier V3, section 3.4 ; objectifs validés comme objectifs de conception. |
| `ENVIRONNEMENTS` | Dossier V3, section 3.5 ; cible validée, existence effective `INCONNUE`. |
| `URGENCE` | Dossier V3, section 3.6 ; addenda V6 sections 1 à 3 et V7 sections 2 à 4 ; V7 prévaut pour toute remise en service. |
| `MFA` | Dossier V3, section 3.7 ; arbitrage du propriétaire confirmé dans l'historique du projet. |
| `TIP` | Dossier V3, section 4.1 et addendum V4, section D ; objectif produit distinct du comportement observé. |
| `RIG` | Dossier V3, section 4.7 ; bilan complet et décision explicite du propriétaire requis. |

La consolidation de ces références est suivie dans la PR #61, branche `vibe/docs-revision-complete-v3-v7-236795` ; les versions consolidées ne sont pas encore appliquées à `main`.

## 2. Vision générale

**Statut :** décisions `VALIDÉES` pour les principes ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Flam’Quiz doit permettre aux enfants de réviser de manière autonome, ludique et adaptée à leur âge.
- L'expérience doit ressembler à une application éducative et ludique aboutie, pas à une succession de pages web.
- L'enfant doit pouvoir utiliser les fonctions pédagogiques sans maîtriser de réglages techniques.
- Les adultes disposent d'un espace distinct pour les paramètres familiaux, la gestion des profils et les informations importantes.
- Sécurité, confidentialité, qualité pédagogique et fiabilité ne doivent pas être sacrifiées pour réduire les coûts.

## 3. Profils enfants et comptes adultes

### 3.1 Profils enfants

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Plusieurs profils enfants doivent pouvoir coexister sur un même appareil.
- Les données de chaque profil doivent être strictement isolées : quiz, résultats, progression, étoiles, récompenses, historique et préférences.
- Profil minimal : prénom ou pseudonyme, avatar et classe.
- Ne pas demander le nom complet, la date de naissance exacte, l'adresse, le téléphone, l'e-mail personnel ou l'établissement scolaire.
- L'enfant conserve son autonomie pour les usages pédagogiques et ne peut pas modifier arbitrairement les paramètres administratifs ou les données gérées par l'application.

### 3.2 Identification multi-appareils

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Prévoir une identification par pseudonyme et code personnel secret généré à la création du profil.
- Le code doit être robuste, simple à saisir par un enfant, non affiché publiquement et renouvelable.
- Prévoir une récupération sécurisée en cas de perte du code, sans collecte excessive.
- Avant rattachement à un compte adulte, le profil doit pouvoir fonctionner localement.
- La synchronisation complète entre appareils intervient après rattachement au compte adulte.
- Robustesse du mécanisme, résistance aux tentatives d'accès et procédure de récupération : `À TESTER`.

### 3.3 Comptes adultes

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Prévoir un compte adulte avec adresse électronique et mot de passe pour les fonctions familiales, de synchronisation et de gestion.
- Le compte adulte n'est pas obligatoire pour les usages pédagogiques de base.
- Trois générations de quiz IA sont offertes avant le rattachement à un compte adulte.
- Une erreur technique de génération ne consomme pas une tentative gratuite.
- L'espace adulte gère abonnement, profils familiaux, paramètres et informations de confidentialité.
- L'adulte ne modifie pas les réponses, résultats ou progressions pédagogiques de l'enfant.
- La suppression du compte adulte exige une confirmation explicite, avertit des conséquences et propose un export préalable lorsque possible.
- La suppression traite les profils associés et prévoit la purge des sauvegardes selon un calendrier défini.
- La déconnexion ne supprime pas les données.

## 4. Pédagogie et contenus

### 4.1 Catalogue scolaire

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Structurer le catalogue par pays, programme, niveau, classe, matière et chapitre.
- Couvrir progressivement le programme français, de l'école primaire au lycée.
- Les leçons officielles sont contrôlées et validées humainement avant leur mise à disposition.
- L'IA peut aider à produire des contenus, mais ne publie jamais automatiquement une nouvelle leçon officielle.
- Versionner les leçons afin de préserver l'historique des résultats ; une mise à jour ne modifie pas rétroactivement les résultats obtenus sur une ancienne version.
- Les langues de l'interface sont indépendantes des programmes scolaires. Traduire les menus ne rend pas automatiquement disponible le programme d'un autre pays.

### 4.2 Quiz et exercices générés par IA

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- L'IA peut produire des quiz et exercices à partir de leçons approuvées ou de supports fournis par la famille.
- Les contenus générés subissent des contrôles pédagogiques et de sécurité automatisés avant présentation à l'enfant.
- Les contrôles automatisés ne remplacent pas la validation humaine des leçons officielles.
- Une anomalie corrigeable peut entraîner un nombre limité de nouvelles tentatives de génération.
- Si le contenu reste incorrect ou douteux après ces tentatives, le quiz est refusé avec un message adapté à l'âge et n'est pas présenté à l'enfant.
- La mise en attente éditoriale concerne les contenus soumis à modération, notamment ceux du catalogue, et ne doit pas être confondue avec le parcours normal de génération d'un quiz.
- Prévoir plusieurs formats : QCM, réflexion, mémorisation, défis et exercices.
- Les réponses sont accompagnées d'explications et d'astuces pédagogiques comme **objectif produit**, à distinguer de la validation structurelle actuelle du champ `tip`.
- Qualité réelle des réponses produites par le service IA en conditions réelles : `À TESTER`.
- Implémentation des contrôles automatisés pédagogiques et de sécurité : `NON DÉMONTRÉE` ; les contrôles structurels présents dans le code ne suffisent pas à la prouver.

### 4.3 Progression

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Prévoir difficulté adaptative et répétition espacée ; les notions fragiles doivent revenir dans les révisions.
- L'enfant peut identifier les matières maîtrisées et celles à revoir.
- Le tableau de progression reste visuel, compréhensible et sans statistiques complexes imposées.
- Les résultats servent à adapter les révisions, pas à classer publiquement les enfants.
- Les quiz déjà réalisés restent accessibles en cas d'indisponibilité du service IA.

## 5. Contributions des familles

**Statut :** décision `VALIDÉE` comme évolution future du produit ; réalisation `À IMPLÉMENTER`, calendrier `À PLANIFIER` sans phase ni date inventée.

- Les contenus personnels des familles restent privés par défaut et ne sont jamais intégrés automatiquement au catalogue commun.
- Une famille peut proposer volontairement un contenu à la communauté.
- Une contribution au catalogue collectif nécessite un accord explicite préalable de **tous les contributeurs concernés**.
- Une autorisation explicite, préalable et distincte est nécessaire avant toute publication.
- Le contributeur conserve ses droits et peut retirer son autorisation selon des modalités à définir.
- Toute publication fait l'objet d'un contrôle humain et d'une traçabilité.
- Les droits, l'origine, les autorisations, les corrections et les décisions éditoriales sont traçables.
- Les statuts minimaux de traçabilité sont : candidat, vérifié, autorisé, suspendu et révoqué.
- Aucun contributeur ne publie seul dans le catalogue officiel.
- Les contenus dont l'origine, les droits ou les autorisations sont incertains ne sont pas exploités.
- La traçabilité conserve auteurs, dates, autorisations, contrôles, corrections et décision finale.
- Aucune donnée personnelle d'enfant ne doit accompagner un contenu publié.
- La fonctionnalité est future et non démontrée comme implémentée.

## 6. Gamification et mascotte Flamme

**Statut :** décisions `VALIDÉES` pour les principes ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Récompenser l’effort, la progression et la persévérance, pas uniquement les bonnes réponses.
- Pas de classement public, de pénalité liée à une absence ou de pression à se connecter chaque jour.
- Objectifs raisonnables et personnalisables.
- Les éléments cosmétiques de Flamme sont débloqués par l'apprentissage ; pas d'achat intégré poussant l'enfant à acheter des cosmétiques.
- Flamme réagit avec bienveillance et de manière adaptée à l'âge.
- Animations naturelles, fluides et expressives, mais maîtrisées et non distrayantes.
- Messages écrits courts et adaptés à l'âge ; pas de voix pour le moment.
- Identité et comportement cohérents dans toute l'application.
- **Ne pas refondre le rig SVG avant le bilan complet**, comprenant :
  - bilan complet de l'architecture graphique ;
  - tests visuels sur appareils représentatifs ;
  - vérification des superpositions et des zones de contenu ;
  - contrôle des performances sur appareils modestes ;
  - vérification de la réduction des animations ;
  - bilan des états et transitions ;
  - décision explicite du propriétaire.
- Un audit en lecture seule sans test visuel ne lève pas cette exigence. Une demande de travail ne remplace pas la décision du propriétaire.
- Rendu réel des animations, performances mobiles, accessibilité et réduction des animations : `À TESTER`.

## 7. Accessibilité et langues

**Statut :** décisions `VALIDÉES` pour les principes ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Concevoir l'accessibilité dès le départ : lisibilité, contraste, instructions simples, boutons suffisamment grands et navigation compréhensible.
- Ne pas transmettre une information uniquement par la couleur.
- Prévoir alternatives textuelles, lecteurs d'écran, réduction des animations et tailles d'affichage adaptables.
- Prévoir une architecture multilingue dès la conception ; lancement initial en français.
- Chaque pays dispose de son propre catalogue scolaire contrôlé.

## 8. Modèle économique et publicité

**Statut :** principes `VALIDÉS` ; réalisation `À IMPLÉMENTER` et `À TESTER`. Les conditions commerciales définies restent `EN ATTENTE`.

- Modèle envisagé : version gratuite avec publicités discrètes et non personnalisées, et abonnement Premium familial sans publicité.
- Aucune publicité dans les quiz, questions, réponses, résultats, exercices ou récompenses.
- Emplacements limités aux menus et à l'accueil ; publicités clairement identifiées et adaptées à un public familial.
- Aucune sollicitation commerciale directe de l'enfant pour pousser un parent à acheter.
- Les données pédagogiques ne sont jamais transmises aux annonceurs.
- Les protections pédagogiques et des données sont identiques en gratuit et Premium.
- Achats et abonnements réservés aux adultes.
- Les quotas concernent uniquement les nouvelles générations IA. Quiz existants, révisions, résultats, exercices et leçons restent accessibles sans quota de génération.
- Quotas par profil et synchronisés côté serveur ; trois générations gratuites avant rattachement à un compte adulte.
- Une panne ou erreur technique ne consomme pas le quota.
- **EN ATTENTE :** différences de quotas entre offres, valeurs Premium et conditions commerciales définitives, à arbitrer après mesure des coûts réels.
- **EN ATTENTE :** choix du réseau publicitaire et du prestataire de paiement.
- Architecture publicitaire indépendante et remplaçable : décision `VALIDÉE` comme principe, réalisation `À IMPLÉMENTER`.

## 9. Données personnelles et confidentialité

**Statut :** exigences `VALIDÉES` ; réalisation `À IMPLÉMENTER` et `À TESTER`, sauf indication contraire.

- Collecter uniquement les données nécessaires.
- Les photos fournies pour générer un quiz sont utilisées uniquement à cette fin ; pas de publicité ni d'entraînement IA.
- Limiter strictement la durée de conservation des photos et la documenter.
- Vérifier techniquement et contractuellement la conservation et la suppression réelles chez chaque prestataire : `À TESTER` ; état actuel `INCONNU`.
- L'IA ne reçoit que les photos, la classe, la matière, le chapitre et les instructions nécessaires.
- Ne jamais transmettre à l'IA pseudonyme, code secret, historique, résultats ou données de profil.
- Statistiques produit anonymisées ou suffisamment agrégées ; pas de suivi individuel des enfants à des fins commerciales ou publicitaires. Une donnée pseudonymisée reste une donnée personnelle au sens du RGPD.
- Rubrique de transparence destinée aux parents : données collectées, finalités, stockage, durées, services externes, suppression, publicités et statistiques.
- Prévoir un export des profils, quiz, leçons, résultats, progression, récompenses et historique utile.
- Pas de vente de données, pas d'entraînement IA sur les contenus personnels, pas d'exploitation commerciale des quiz personnels.
- Préférer un hébergement dans l'Union européenne. Un prestataire hors UE exige une vérification des garanties, transferts et conditions applicables.
- Les notifications de demande d'avis sont facultatives, désactivables et positives ; aucune notification commerciale aux enfants.
- Documenter les procédures de suppression des comptes et profils, y compris la purge des sauvegardes selon un calendrier.
- **EN ATTENTE :** durées exactes de conservation par catégorie, à fixer après inventaire technique et juridique.

## 10. Sécurité et exploitation

**Statut :** exigences `VALIDÉES` ; réalisation `À IMPLÉMENTER` et `À TESTER`, sauf indication contraire.

- Chiffrement des échanges et protection des données sensibles au repos.
- Limitation des tentatives et protection contre les abus.
- Codes secrets jamais stockés en clair.
- Isolation des profils côté serveur, pas seulement dans l'interface.
- Sauvegardes automatiques, copie indépendante chiffrée et tests de restauration.
- Journaux administratifs pour les actions sensibles ; journaux techniques sans photos, codes secrets ni données personnelles inutiles.
- Gestion des incidents et notification au propriétaire.
- Le propriétaire est administrateur principal et garde le contrôle des services, comptes et accès.
- MFA obligatoire pour le propriétaire et les accès d'administration concernés ; comptes nominatifs, permissions limitées, révocables et journalisées.
- Ne pas réduire cette exigence au seul compte du propriétaire ni l'étendre indistinctement à tous les utilisateurs de l'application.
- Aucun secret dans le code ou les conversations.
- Portabilité des données et possibilité de changer de prestataire sans dépendance excessive.
- Surveillance des indisponibilités, synchronisations, erreurs, générations IA et ressources, sans suivi individuel des enfants.

### 10.1 Environnements

**Statut :** cible `VALIDÉE` ; existence effective `INCONNUE`.

- Prévoir trois environnements distincts : développement, test/préproduction et production.
- Données fictives en développement et en test ; pas d'expérimentation sur les données de production.
- La séparation effective de ces environnements dans l'infrastructure actuelle n'est pas démontrée.
- Aucune mise en production sans tests, vérification en préproduction, rapport de risques et autorisation explicite du propriétaire.

### 10.2 Continuité et sauvegardes

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Les quiz existants restent utilisables lors d'une panne du service IA.
- Prévoir fonctionnement local et synchronisation ultérieure, sans doublons, écrasements ou pertes de progression.
- Mises à jour progressives, compatibilité des données et retour arrière.
- Les suppressions sont répercutées dans les sauvegardes selon une politique de purge documentée.

### 10.3 Objectifs initiaux RPO/RTO

**Statut :** objectifs `VALIDÉS` comme références de conception ; réalisation `À TESTER`. Ce ne sont pas des garanties opérationnelles.

| Catégorie | RPO cible |
|---|---:|
| Progression et résultats | 15 minutes |
| Quiz personnels, leçons, comptes et paramètres | 1 heure |

| Situation | RTO cible |
|---|---:|
| Incident courant | 4 heures |
| Incident majeur | 24 heures |

Sauvegardes, copies indépendantes, restauration et procédures de reprise doivent être implémentées et testées avant de prétendre atteindre ces objectifs.

### 10.4 Vulnérabilités critiques

**Statut :** exception `VALIDÉE` dans un périmètre strict ; procédure `À TESTER`.

En cas de vulnérabilité critique présentant un risque immédiat, une personne déjà autorisée à accéder au système concerné peut, sans attendre une autorisation préalable du propriétaire, prendre uniquement les mesures temporaires de confinement strictement nécessaires, dans la limite de ses accès et autorisations techniques existants.

Cette intervention ne confère aucun droit d'accès supplémentaire. Le propriétaire doit être averti immédiatement. L'intervention doit être documentée : motif, périmètre, date et heure, durée et effets.

Toute correction durable, modification plus large, refonte, remise en service ou évolution ultérieure nécessite l'autorisation explicite préalable du propriétaire.

Si la personne ne dispose pas des accès ou autorisations nécessaires, elle doit alerter le propriétaire et lui proposer les mesures appropriées, sans prétendre pouvoir l'exécuter.

Cette exception ne constitue pas une autorisation générale d'intervention sur les services externes ou la production et ne crée aucune autre exception implicite.

## 11. Gouvernance et collaboration

**Statut :** règles `VALIDÉES` ; mises en œuvre `À IMPLÉMENTER` et `À TESTER` selon les cas.

- Le propriétaire est le décisionnaire final.
- Mistral est l'intervenant principal pour le développement, la maintenance, les corrections et les tests.
- Claude intervient ponctuellement, notamment sur les travaux graphiques, la mascotte et les animations.
- GPT assure coordination, analyse, cohérence documentaire et arbitrage de propositions.
- Les IA se tiennent informées des interventions des autres pour éviter les conflits.
- Chaque mission précise périmètre, fichiers autorisés, interdictions, tests attendus et compte rendu.
- Une demande d'audit est en lecture seule.
- Aucune IA ne modifie code, fichiers ou documentation dans GitHub, ne crée de commit, ne pousse, ne fusionne ni ne déploie sans demande explicite du propriétaire.
- Approbation du contenu d'un document et autorisation de le publier/remplacer sur GitHub sont deux validations distinctes.
- La fusion d'une PR ne vaut pas validation fonctionnelle par le propriétaire.
- Toute intervention sur un fichier est coordonnée ; les modifications concurrentes sont évitées.
- Le travail est documenté et transmis aux autres intervenants.

**Exception strictement limitée d'urgence :** en cas de vulnérabilité critique avec risque immédiat, la personne déjà autorisée à accéder au système peut effectuer le confinement temporaire strictement nécessaire sans attendre une autorisation préalable du propriétaire, dans ses accès et autorisations techniques existants. Cette exception ne confère aucun droit supplémentaire et ne dispense pas des obligations de notification, de traçabilité et d'autorisation préalable du propriétaire pour toute correction durable, modification plus large, refonte, remise en service ou évolution ultérieure. Elle renvoie à la procédure détaillée de `COORDINATION.md` section 8 et `DECISIONS.md` section 10.4. Aucune autre exception implicite n'est créée.

## 12. Tests, validation et lancement

**Statut :** règles `VALIDÉES` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Tester les parcours essentiels avant chaque mise en production.
- Prévoir des tests automatisés de génération, validation structurelle, sauvegarde, synchronisation, hors ligne, isolation des profils, quotas et compatibilité.
- Exécuter les tests en préproduction avec des données fictives.
- Mises à jour progressives, contrôlées et réversibles.
- Toute mise en production nécessite un rapport de changements, risques et régressions, les tests requis et l'accord du propriétaire.
- Organiser des tests familiaux réels avant l'ouverture publique.
- Recueillir des retours sur ergonomie, pédagogie, explications, accessibilité et bugs, sans collecte excessive.
- Signalement simple pour les enfants, sans messagerie avec des inconnus ; suivi administratif des signalements.
- Lancement public conditionné aux audits techniques, pédagogiques, juridiques, sécurité et conformité, puis à l'accord final du propriétaire.

## 13. Conformité et propriété intellectuelle

**Statut :** exigences `VALIDÉES` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Vérifier les obligations applicables au RGPD, à la CNIL, au DSA, aux plateformes de distribution et à la publicité destinée aux enfants.
- Réaliser les analyses nécessaires, dont une éventuelle AIPD/DPIA si le traitement le justifie.
- Vérifier contrats, sous-traitants, transferts de données et durées de conservation.
- Tenir un registre des droits et licences des éléments utilisés.
- Vérifier les droits sur les contenus externes, créations de l'équipe, contributions et productions assistées par IA.
- Ne pas exploiter de contenu dont les droits commerciaux sont incertains.
- Conserver preuves de création et autorisations nécessaires.
- Vérifier l'antériorité de la marque Flam’Quiz, le nom de domaine, les droits du logo et les conditions d'un dépôt INPI.

## 14. Stratégie technique et coûts

**Statut :** principes `VALIDÉS` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

- Privilégier une PWA dans un premier temps.
- Ne développer des applications natives Android/iOS que si un besoin réel est démontré.
- Viser les navigateurs modernes et les appareils modestes.
- Documenter les interfaces avec les services externes et les rendre remplaçables.
- Centraliser la gestion des coûts IA, comparer modèles et prestataires selon les tâches, surveiller les dépenses et prévoir des limites.
- Privilégier les solutions gratuites ou peu coûteuses tant qu'elles respectent les exigences de sécurité, fiabilité et réversibilité.
- Ne payer que lorsqu'un besoin réel est démontré ou qu'une limite gratuite devient bloquante.

## 15. État technique connu — décembre 2026

Ces éléments sont des constats d'audit, pas des décisions produit.

**Référence technique :** `main@ce83d5f795a03c71b1c9d62538581467a7f79135` — commit du 24 décembre 2026 à 23:29:38 UTC. Le HTML examiné est identique à celui de `ef2e7c0` pour les fichiers concernés ; le delta ne contient que de la documentation.

### 15.1 Application

- Application principalement construite en HTML, CSS et JavaScript, sous forme de SPA.
- Fichier principal observé : `FlamQuiz-vivante.html` ; `index.html` redirige vers celui-ci.
- Interface à cinq onglets.
- Un profil codé en dur (`p1`, `FlamQuiz-vivante.html:1860`) a été observé ; le multi-profil n'est pas démontré.
- Classes visibles dans le profil : 6e et Seconde. Le catalogue et les parcours restent incomplets.

### 15.2 Génération de quiz

- Le code accepte de 1 à 3 photos.
- Les images sont redimensionnées à 1600 px maximum sur le plus grand côté, proportions conservées, puis converties en JPEG qualité 0,85.
- La génération attend exactement huit questions.
- `preparer()` (`FlamQuiz-vivante.html:1864-1875`) exige une question non vide, des choix non vides et uniques après normalisation des espaces, une explication `why` non vide et un index de réponse valide.
- `tip` est demandé dans le prompt (`:1914`) mais reste facultatif dans la validation structurelle.
- Les contrôles observés vérifient principalement la structure, pas la qualité pédagogique ou la sécurité.
- **INCONNUE** — Une réponse réelle du service IA en conditions de production n'a pas été démontrée par les tests disponibles.
- Aucun test avec réponse simulée n'est documenté dans les sources disponibles.

### 15.3 Runtime et services externes

- Le code utilise `window.claude.use('sample'|'db'|'user')` et `sample.json(prompt, options)`.
- **INCONNUE** — Le runtime exact, son fournisseur, le modèle utilisé, les endpoints, l'authentification et son mécanisme d'injection ne sont pas établis.
- Le nom `window.claude` ne prouve pas à lui seul que le fournisseur est Anthropic ou que le modèle utilisé est Claude.
- **INCONNUE** — La rétention réelle des photos par les prestataires n'est pas établie.

### 15.4 Persistance et hors ligne

- Le code utilise `col.doc(q.id).set(q)` et `onSnapshot` (`FlamQuiz-vivante.html:2442-2446`).
- Des erreurs de persistance peuvent être silencieuses.
- Les variables de progression incluent notamment `stars`, `saved`, `combo` et `enAttente`.
- Le service worker intercepte les navigations (`event.request.mode === 'navigate'`) et met en cache le HTML principal.
- `sw.js` ne précache pas les illustrations. Le cache HTTP du navigateur est distinct et ne doit pas être nié.
- Le fonctionnement hors ligne est limité et n'a pas été validé sur appareil physique.
- **INCONNUE** — Restauration complète, export, synchronisation fiable et sauvegardes indépendantes non démontrés.
- Aucun incident de perte de données n'est affirmé : les audits ont relevé des risques, pas une perte avérée.

### 15.5 Infrastructure

- Le dépôt `Valarkh/flamquiz` comporte notamment `FlamQuiz-vivante.html`, `index.html`, `sw.js`, `_headers` et `illustrations/`.
- Observation historique prudente : l'URL `flamquiz.valarkh.workers.dev` a été observée derrière Cloudflare, sans déterminer si le service exact est Pages, Workers ou une configuration personnalisée.
- GitHub Pages et Netlify ont également été observés ; leurs rôles respectifs dans les environnements de développement, test et production ne sont pas établis.
- Aucun environnement de préproduction clairement identifié n'a été démontré lors des audits.
- Les observations d'hébergement antérieures ne sont pas une vérification actuelle de la production ; leur date exacte n'est pas établie dans les sources disponibles.

## 16. Historique graphique connu

| PR | Commit | Évolution | État de validation connu |
|---|---|---|---|
| #55 | `2f5b410` | Extraction initiale de 69 images au format WebP | Fusionnée ; ce nombre ne représente pas l'inventaire final |
| #56 | `fd33e6c` | Restauration des positions d'origine des conteneurs et échange des images gauche/droite | Sens des images accepté ; les conteneurs ne sont pas inversés |
| #57 | `70235af` | Remontée des mains de 40 px | Alignement des pouces explicitement approuvé pour l'ajustement présenté uniquement |
| #58 | `8b65f0f` | Espacement et variation des lucioles | Fusionnée ; validation visuelle globale non établie |
| #59 | `46b3e75` | Ajout d'accessoires au premier plan, sans animation | Présence acceptée ; position et comportement à vérifier selon les écrans |
| #60 | `ef2e7c0` | Repositionnement des accessoires après chargement et redimensionnement | Code fusionné ; validation visuelle finale non établie |

- L'inventaire confirmé sur `main@ce83d5f` comprend exactement **74 fichiers WebP** ; les 69 images de PR #55 correspondent à l'étape d'extraction initiale.
- Les petites étincelles décoratives sur l'accueil produisant un petit point noir sont `REFUSÉES`.
- L'audit graphique de Claude du 24 décembre 2026 a examiné le commit `ef2e7c0` en lecture seule, sans test visuel réel.
- Le rig SVG de Flamme ne doit pas être refondu avant le bilan complet et la décision explicite du propriétaire.

## 17. Points à éclaircir en priorité

1. Identifier le runtime `window.claude`, son fournisseur, le modèle, les endpoints et l'authentification.
2. Identifier le service réellement utilisé en production et les rôles de Cloudflare, Netlify et GitHub Pages.
3. Vérifier la séparation effective des environnements développement, test/préproduction et production.
4. Vérifier la conservation et la suppression des photos transmises à l'IA.
5. Vérifier l'isolation réelle des données par profil côté serveur.
6. Vérifier persistance, synchronisation, sauvegardes et restauration.
7. Tester le mode hors ligne sur des appareils réels.
8. Valider visuellement les modifications graphiques, notamment la PR #60, et réaliser le bilan complet du rig avant toute refonte.
9. Vérifier la réduction des animations et les performances mobiles.
10. Établir une suite de tests automatisés et des parcours de tests familiaux.
11. Implémenter et tester les contrôles automatisés pédagogiques et de sécurité des quiz IA.
12. Implémenter et tester les quotas par profil synchronisés côté serveur ; laisser les différences entre offres et conditions commerciales en attente.

## 18. Mise à jour du registre

Toute évolution d'une décision précise la décision précédente, la nouvelle décision, le motif, la date si elle est connue, la source de validation si elle existe, les conséquences sur les autres documents et les fonctionnalités ou fichiers concernés.

Le registre distingue obligatoirement :

- le statut de la décision ;
- l'état de réalisation ;
- la source ou référence de validation ;
- la date connue ;
- les documents concernés ;
- les tests et preuves encore nécessaires.

Aucune décision ne doit être modifiée implicitement par une IA, un commit ou une évolution du code. Aucune date ou source manquante ne doit être inventée. Le propriétaire conserve le dernier mot.
