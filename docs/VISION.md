# VISION.md — Vision produit Flam’Quiz

> **Statut :** vision produit cible — décisions validées, réalisation non présumée.
> **Références :** `DECISIONS.md`, `FONCTIONNALITES.md`, `ARCHITECTURE.md`.
> Les statuts suivent les deux axes définis dans `README.md` et `DECISIONS.md`.

## 1. En quelques mots

Flam’Quiz est une application de révision destinée aux enfants. Elle transforme les leçons et supports scolaires en activités interactives, compréhensibles et motivantes. L'enfant peut réviser à son rythme, retrouver ses contenus, comprendre ses erreurs et voir ses progrès.

L'application doit réunir trois qualités indissociables :

- une expérience simple et agréable pour l'enfant ;
- une vraie utilité pédagogique, avec des contenus fiables ;
- un cadre rassurant pour les familles, respectueux de la vie privée.

## 2. Le problème à résoudre

Les révisions peuvent être répétitives, peu motivantes ou difficiles à organiser. Les enfants n'ont pas tous les mêmes besoins : certains doivent mémoriser, d'autres comprendre une notion, s'entraîner ou reprendre confiance sur un point fragile.

Les familles souhaitent pouvoir aider sans devoir construire elles-mêmes chaque exercice ni exposer inutilement les données de leurs enfants.

Flam’Quiz doit donc faciliter le passage d'un support de cours à une séance de révision adaptée, tout en aidant l'enfant à progresser dans la durée.

## 3. Les utilisateurs

### Enfant

L'enfant est l'utilisateur principal de l'expérience pédagogique. Il doit pouvoir :

- choisir son profil et retrouver ses quiz ;
- réviser avec des consignes simples ;
- recevoir une explication après une réponse ;
- reprendre une notion difficile ;
- visualiser ses progrès ;
- gagner des récompenses liées à ses efforts ;
- utiliser les contenus déjà disponibles même si un service externe est momentanément indisponible.

L'enfant ne doit pas être exposé aux réglages techniques, aux outils d'administration, aux achats ou à des sollicitations commerciales.

### Parent ou adulte responsable

L'adulte doit pouvoir :

- créer et gérer les profils familiaux ;
- rattacher les profils à un compte pour la synchronisation multi-appareils ;
- gérer les paramètres et l'abonnement ;
- comprendre les données utilisées et les services externes ;
- demander un export ou une suppression ;
- signaler un problème et suivre sa prise en charge.

L'espace adulte ne doit pas permettre de modifier artificiellement les réponses, résultats ou progressions pédagogiques de l'enfant.

## 4. Principes directeurs

### 4.1 L'enfant reste autonome

L'interface doit guider l'enfant sans lui demander de comprendre le fonctionnement interne du produit. Les actions importantes doivent être explicites et les erreurs expliquées avec des mots adaptés à son âge.

### 4.2 La pédagogie avant la gamification

Les animations, récompenses et éléments visuels servent l'apprentissage. Ils ne doivent jamais prendre le dessus sur les leçons, les questions ou la compréhension.

### 4.3 Comprendre plutôt que simplement noter

Une mauvaise réponse est une occasion d'apprendre. Les explications doivent aider l'enfant à comprendre pourquoi une réponse est incorrecte et comment retrouver la bonne méthode.

### 4.4 Une progression bienveillante

La progression valorise les efforts, la régularité raisonnable et les notions acquises. Pas de classement public, de pénalité d'absence ou de pression à se connecter quotidiennement.

### 4.5 La confiance des familles

Les données collectées doivent être limitées, protégées et expliquées. Les contenus personnels restent privés par défaut. Les parents doivent comprendre ce qui est transmis à des services externes et pourquoi.

### 4.6 La fiabilité est une fonction du produit

Les quiz, résultats et progressions doivent être conservés de manière fiable. Une panne de génération IA ne doit pas empêcher l'enfant de réviser les contenus déjà disponibles.

### 4.7 Simplicité technique et réversibilité

Le projet doit privilégier des solutions compréhensibles, maintenables et remplaçables. Les outils gratuits ou peu coûteux sont privilégiés tant qu'ils répondent aux exigences de sécurité et de fiabilité.

## 5. Expérience pédagogique cible

Le parcours cible validé est le suivant :

1. L'enfant choisit son profil.
2. Il retrouve ses quiz, matières et chapitres.
3. Il sélectionne une activité ou crée un quiz à partir d'un support autorisé.
4. Il répond aux questions à son rythme.
5. Il reçoit une explication et, lorsque celle-ci est prévue par le parcours, une astuce pédagogique adaptée — **objectif produit validé, affichage réel à tester**.
6. Il visualise le résultat et les notions à retravailler.
7. L'application lui propose progressivement des révisions adaptées.

Le parcours ne doit pas imposer une relecture préalable de toutes les questions et réponses générées. L'explication intervient au moment pédagogique utile, après la réponse de l'enfant.

**Distinction `tip` :**

- **Objectif produit — décision validée, réalisation à implémenter/tester :** fournir des explications et des astuces pédagogiques adaptées.
- **État du code observé :** le repli d'astuce présent dans le code est conditionné à une mauvaise réponse (`wrongNow`, `FlamQuiz-vivante.html:2016`). Son affichage réel reste `À TESTER`.
- Il ne faut pas affirmer que l'astuce est actuellement affichée après chaque réponse.

## 6. Les contenus

Flam’Quiz doit proposer deux familles de contenus clairement distinguées.

### 6.1 Catalogue pédagogique officiel

Le catalogue est organisé selon le pays, le programme, le niveau, la classe, la matière et le chapitre. Les leçons officielles sont relues et validées humainement avant publication. Elles sont versionnées pour préserver la cohérence des historiques.

Le lancement commence par le programme français, avec une couverture progressive. Une interface traduite ne suffit pas à rendre disponible le programme scolaire d'un autre pays.

**Statut :** décision `VALIDÉE` pour ces principes ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### 6.2 Contenus générés ou personnels

L'IA peut créer des quiz et exercices à partir de leçons approuvées ou de supports fournis par la famille.

**Contrôles IA — décision validée, réalisation à implémenter/tester :**

- les quiz et exercices générés par IA doivent subir des contrôles pédagogiques et de sécurité automatisés avant d'être présentés à l'enfant ;
- les défauts corrigeables peuvent faire l'objet d'un nombre limité de tentatives de correction ;
- si le contenu reste incorrect ou douteux après ces tentatives, le quiz est refusé avec un message adapté à l'âge et n'est pas présenté à l'enfant ;
- la mise en attente éditoriale concerne les contenus soumis à modération, notamment ceux du catalogue, et ne doit pas être confondue avec le parcours normal de génération d'un quiz ;
- les leçons officielles du catalogue sont validées humainement avant publication ;
- l'IA ne publie jamais automatiquement de nouvelles leçons officielles.

L'implémentation des contrôles automatisés pédagogiques et de sécurité n'est pas démontrée par l'audit actuel ; les contrôles structurels présents dans le code ne suffisent pas à les prouver.

**Contributions des familles — évolution validée, fonctionnalité future :**

- les contenus personnels restent privés par défaut ;
- une contribution au catalogue collectif nécessite un accord explicite préalable de **tous les contributeurs concernés** ;
- les droits, l'origine, les autorisations, les corrections et les décisions éditoriales sont traçables ;
- aucun contributeur ne publie directement dans le catalogue officiel ;
- une validation humaine est obligatoire ;
- les droits des auteurs sont conservés et les modalités de retrait de l'autorisation doivent être définies ;
- aucune donnée personnelle d'enfant ne doit accompagner un contenu publié.

Le calendrier de cette évolution est **à planifier**, sans phase ni date de lancement inventée. La fonctionnalité n'est pas démontrée comme implémentée.

## 7. Progression et motivation

L'application doit aider l'enfant à comprendre :

- ce qu'il maîtrise ;
- ce qu'il doit encore travailler ;
- les progrès accomplis ;
- les notions qui méritent une nouvelle révision.

La difficulté peut s'adapter aux résultats. Les notions fragiles peuvent revenir au moyen de répétitions espacées. Les indicateurs restent visuels et accessibles, sans transformer l'expérience en bulletin de notes complexe.

Flamme accompagne l'enfant avec des réactions cohérentes, positives et adaptées à son âge. Les récompenses cosmétiques se débloquent par l'apprentissage, sans achat intégré destiné à l'enfant.

**Statut :** principes `VALIDÉS` comme cible produit ; réalisation `À IMPLÉMENTER` et `À TESTER`.

## 8. Famille, confidentialité et sécurité

Le profil enfant utilise un minimum d'informations. Plusieurs profils doivent être isolés sur un même appareil. Un mécanisme de pseudonyme et de code secret doit permettre de retrouver un profil sur plusieurs appareils, avec une récupération sécurisée.

Le rattachement à un compte adulte permet la synchronisation familiale. Il ne doit pas être une condition à l'utilisation pédagogique de base.

Les photos fournies pour générer un quiz sont utilisées uniquement à cette fin. Elles ne servent ni à la publicité ni à l'entraînement des modèles. Les données pédagogiques ne sont jamais transmises aux annonceurs.

La rétention strictement limitée des photos est une exigence produit validée. La durée réelle de conservation, la suppression, les sauvegardes et les éventuelles utilisations chez le prestataire restent `INCONNUES` et `À TESTER` contractuellement et techniquement.

Une rubrique de transparence explique les données collectées, leur finalité, leur durée de conservation, les services externes utilisés, les publicités et les modalités de suppression.

## 9. Modèle économique envisagé

Le modèle retenu comme orientation est :

- une version gratuite financée par des publicités discrètes, non personnalisées et adaptées à un public familial ;
- une formule Premium familiale sans publicité.

Aucune publicité ne doit apparaître pendant les quiz, questions, réponses, résultats, exercices ou récompenses. Les achats et abonnements sont réservés aux adultes.

Les quotas portent uniquement sur les nouvelles générations IA. Les quiz existants, les révisions, les résultats, les exercices et les leçons restent accessibles sans consommation de nouvelle génération.

Les quotas par profil synchronisés côté serveur et la non-consommation en cas d'erreur technique sont des décisions `VALIDÉES`, mais leur implémentation reste `À IMPLÉMENTER` et `À TESTER`.

Les trois premières générations gratuites avant liaison à un compte adulte sont prévues.

Les différences de quotas entre offres, les valeurs Premium et les conditions commerciales définitives restent `EN ATTENTE` tant que le propriétaire ne les a pas arbitrées après mesure des coûts réels.

## 10. Accessibilité et ouverture

L'application doit être utilisable sur les appareils modestes et les navigateurs modernes. L'accessibilité est intégrée dès la conception : lisibilité, contraste, commandes suffisamment grandes, alternatives textuelles, lecteurs d'écran et réduction des animations.

Le produit est conçu pour pouvoir évoluer vers plusieurs langues et pays. Chaque pays doit disposer de son propre catalogue scolaire validé.

Une PWA est privilégiée au départ. Des applications natives ne seront envisagées que si un besoin réel est démontré.

## 11. Ce que Flam’Quiz ne doit pas devenir

- Un réseau social pour enfants.
- Une messagerie ouverte ou un espace de contact avec des inconnus.
- Une plateforme de classement public ou de compétition imposée.
- Un outil qui pénalise les absences ou pousse à une connexion quotidienne.
- Un support publicitaire intrusif.
- Un service qui revend les données ou exploite les contenus personnels.
- Un générateur qui publie automatiquement des leçons officielles sans contrôle humain.
- Une application dépendante d'un seul fournisseur impossible à remplacer.
- Un produit dont les coûts ou la complexité technique dépassent les besoins réels.

## 12. Déploiement progressif

Le lancement doit se faire par étapes :

1. usage privé et validation familiale ;
2. bêta fermée avec un groupe limité de familles ;
3. corrections et audits ;
4. ouverture publique uniquement lorsque les conditions techniques, pédagogiques, juridiques, de sécurité et de conformité sont remplies.

La cible validée prévoit trois environnements distincts : développement, test/préproduction et production. Leur existence effective reste `INCONNUE`. Aucune mise en production sans tests, vérification en préproduction, rapport de risques et autorisation explicite du propriétaire.

La fusion d'une modification dans le dépôt ne vaut pas validation fonctionnelle. Le propriétaire conserve l'accord final pour toute ouverture publique.

## 13. Critère de réussite

Flam’Quiz réussit si un enfant peut réviser de façon autonome, comprendre ses erreurs, progresser sans pression et retrouver ses contenus en confiance, tandis que sa famille comprend et maîtrise l'utilisation de ses données.

La qualité pédagogique, la sécurité, la fiabilité et la simplicité doivent rester prioritaires à chaque évolution.
