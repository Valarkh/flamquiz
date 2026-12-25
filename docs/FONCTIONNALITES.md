# FONCTIONNALITES.md — Fonctionnalités actuelles et cible

> **Statut :** version de travail consolidée proposée — non publiée.
> **Références :** `DECISIONS.md`, `VISION.md`, `ARCHITECTURE.md`.
> Les statuts suivent les deux axes définis dans `README.md` et `DECISIONS.md`.

Ce document distingue les fonctionnalités observées dans le code, les objectifs approuvés et les éléments qui restent à tester. La présence d'un élément dans le code ne prouve pas qu'il fonctionne dans toutes les situations.

## 1. Légende

- **Axe A — décision :** `VALIDÉE`, `PROPOSÉE`, `EN ATTENTE`, `REFUSÉE`, `ABANDONNÉE`.
- **Axe B — réalisation :** `OBSERVÉ`, `À IMPLÉMENTER`, `À TESTER`, `NON DÉMONTRÉ`, `INCONNU`, `OPÉRATIONNEL VÉRIFIÉ`.

Les deux axes sont indépendants. Une décision validée n'implique pas l'implémentation, et un objectif validé n'implique pas une garantie opérationnelle.

## 2. Application et navigation

### État observé

- Application web de type SPA.
- Interface à cinq onglets.
- Fichier principal `FlamQuiz-vivante.html`, redirigé depuis `index.html`.
- Utilisation de HTML, CSS, JavaScript, SVG, Canvas, WebP et Web Audio.

**Réalisation :** `OBSERVÉ` sur `main@ce83d5f`.

### Cible validée

- Expérience d'application ludique et fluide, pas une succession de pages web.
- Navigation simple, lisible et adaptée à l'âge.
- Priorité à une PWA.
- Compatibilité avec les navigateurs modernes et appareils modestes.
- Applications natives uniquement si un besoin réel est démontré.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À vérifier

- Parcours complets sur Android, iOS et navigateurs représentatifs.
- Résilience aux connexions instables.
- Accessibilité des cinq onglets et de toutes les actions essentielles.

## 3. Profils et comptes

### État observé

- Un identifiant de profil codé en dur (`p1`, `FlamQuiz-vivante.html:1860`) a été repéré.
- Les données multi-profils isolées ne sont pas démontrées.

### Cible validée

- Plusieurs profils enfants sur un même appareil.
- Profil minimal : prénom ou pseudonyme, avatar, classe.
- Isolation stricte des quiz, résultats, progression, récompenses, historique et préférences.
- Identification multi-appareils par pseudonyme et code secret généré, renouvelable et récupérable de manière sécurisée.
- Fonctionnement local avant rattachement à un compte adulte.
- Synchronisation multi-appareils après rattachement.
- Compte adulte distinct pour la gestion familiale, les paramètres et l'abonnement.
- L'adulte ne modifie pas les réponses, résultats ou progressions pédagogiques de l'enfant.
- Déconnexion sans suppression des données.
- Suppression du compte et des profils avec confirmation, export préalable lorsque possible et purge documentée.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À tester / construire

- Modèle de données multi-profils.
- Contrôles d'accès côté serveur.
- Tests d'isolation négatifs entre profils et comptes.
- Récupération du code et rattachement sécurisé.
- Synchronisation entre appareils et gestion des conflits.

## 4. Création de quiz à partir de photos

### État observé

- Acceptation de 1 à 3 photos, avec aperçu, suppression et zoom.
- Redimensionnement à 1600 px maximum sur le plus grand côté, proportions conservées.
- Conversion en JPEG qualité 0,85.
- Envoi des photos et instructions au mécanisme de génération via `sample.json`.
- Une génération à la fois.
- Structure attendue : exactement huit questions.
- `preparer()` exige une question non vide, des choix non vides et uniques, une explication `why` non vide et un index de réponse valide.
- `tip` est demandé dans le prompt mais reste facultatif dans la validation structurelle.
- Validation structurelle du résultat, sans garantie de qualité pédagogique ou de sécurité.
- Les URL d'objets d'aperçu sont révoquées après réussite.
- Aucun test de bout en bout avec une vraie réponse du service IA n'est démontré. Aucun test avec réponse simulée n'est documenté dans les sources disponibles.

### Cible validée

- Génération adaptée à la classe, à la matière et au chapitre.
- Détection automatique de la matière ; demander une précision uniquement si nécessaire.
- Contrôles pédagogiques et de sécurité automatisés avant présentation à l'enfant — décision `VALIDÉE`, implémentation `NON DÉMONTRÉE`.
- Nombre limité de tentatives de correction d'une génération défectueuse.
- Si le contenu reste incorrect ou douteux après ces tentatives, le quiz est refusé avec un message adapté à l'âge et n'est pas présenté à l'enfant.
- La mise en attente éditoriale concerne les contenus soumis à modération, notamment le catalogue, et ne doit pas être confondue avec le parcours normal de génération.
- Les erreurs techniques ne consomment pas de quota.
- Les photos ne sont utilisées que pour la génération, sans publicité ni entraînement IA.
- Rétention strictement limitée comme exigence produit ; conservation et suppression effectives chez le prestataire `INCONNUES` et `À TESTER` contractuellement et techniquement.

### À tester

- Réponse réelle du runtime IA.
- Exactitude, pertinence et niveau scolaire des questions.
- Gestion des photos illisibles, multiples, orientées ou incomplètes.
- Erreurs réseau, délais, annulation et nouvelle tentative.
- Absence de photos dans les journaux.
- Durée réelle de conservation et suppression chez le prestataire.

## 5. Matières, classes et catalogue

### État observé

Matières repérées : Maths, Français, Sciences, Anglais, Autres, Histoire et Géographie.

Les classes visibles dans le profil incluent 6e et Seconde. Les classes proposées dans le parcours de création sont plus nombreuses que celles dont le contenu complet est établi. La couverture pédagogique est donc partielle.

### Cible validée

- Catalogue par pays, programme, niveau, classe, matière et chapitre.
- Déploiement progressif du programme français, du primaire au lycée.
- Leçons officielles relues et validées humainement avant publication.
- Leçons versionnées ; les mises à jour ne modifient pas les résultats historiques.
- Langue de l'interface indépendante du programme scolaire du pays.
- Chaque pays dispose de ses propres contenus scolaires vérifiés.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À construire / tester

- Inventaire des contenus réellement disponibles.
- Couverture par classe, matière et chapitre.
- Processus éditorial humain et traçabilité.
- Versionnement et retrait des leçons obsolètes sans effacer l'historique.

## 6. Quiz, exercices et réponses

### État observé

- Génération prévue de huit questions.
- Réponses à choix multiples.
- Explication associée aux questions ; `tip` facultatif dans la validation structurelle.
- L'explication intervient dans le parcours de jeu après la réponse — fonctionnement complet `À TESTER`.
- Pas d'écran de relecture préalable de toutes les questions/réponses.
- Le repli d'astuce présent dans le code (`:2016`) est conditionné à une mauvaise réponse ; affichage réel `À TESTER`.

### Cible validée

- QCM, réflexion, mémorisation, défis et exercices variés.
- Explications pédagogiques adaptées à l'âge et astuces pédagogiques comme objectif produit.
- Difficulté adaptative.
- Répétition espacée et retour des notions fragiles.
- Contrôle automatique de qualité et de sécurité avant exposition — décision `VALIDÉE`, implémentation `NON DÉMONTRÉE`.
- Le contenu officiel reste soumis à validation humaine.
- Les quiz existants restent jouables même si la génération IA est indisponible — cible `VALIDÉE`, réalisation `À IMPLÉMENTER` et `À TESTER`.

### À tester

- Cohérence des réponses et explications.
- Absence de réponses ambiguës ou multiples.
- Adaptation effective à la classe.
- Reprise d'une activité interrompue sans doublon ni perte.

## 7. Progression et récompenses

### État observé

Des variables telles que `stars`, `saved`, `combo` et `enAttente` ont été relevées. La persistance de certaines données dépend de l'état de chargement. Le journal d'étoiles est limité en taille.

### Cible validée

- Progression visuelle par matière et chapitre.
- Notions maîtrisées et notions à revoir.
- Répétition espacée et adaptation.
- Récompense de l'effort et de la progression, pas seulement des bonnes réponses.
- Pas de classement public, de pression quotidienne ou de pénalité d'absence.
- Récompenses cosmétiques de Flamme débloquées par l'apprentissage, sans achat intégré destiné à l'enfant.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À tester / construire

- Persistance durable de toutes les données de progression.
- Cohérence après synchronisation et changement d'appareil.
- Règles d'attribution des récompenses et prévention des doublons.
- Tableau de progression compréhensible par un enfant.

## 8. Flamme, graphismes et animations

### État observé

- Mascotte construite avec un rig SVG en couches et un visage vectoriel.
- Plusieurs états d'expression et poses fixes.
- Animations du regard, clignements, réactions, mouvements de bras et effets visuels décrits dans l'audit graphique de Claude du 24 décembre 2026.
- Les PR graphiques #55 à #60 ont été fusionnées.
- L'audit était en lecture seule et ne comportait pas de test visuel réel.

### Décisions validées

- Flamme doit être bienveillante, expressive, cohérente et adaptée à l'âge.
- Animations naturelles, fluides, maîtrisées et non distrayantes.
- Messages écrits courts ; pas de voix pour le moment.
- **Ne pas refondre le rig SVG avant le bilan complet** — architecture graphique, tests visuels sur appareils représentatifs, superpositions et zones de contenu, performances sur appareils modestes, réduction des animations, états et transitions — **puis décision explicite du propriétaire**.
- Réduction des animations et accessibilité à prendre en compte.

### À tester

- Validation visuelle réelle des états et animations.
- Position des accessoires après la PR #60.
- Retour à l'état normal après erreur et comportement du clignement.
- Réduction des animations.
- Performances sur appareils modestes.
- Superpositions, interactions tactiles et lisibilité des contenus.

## 9. Données, sauvegarde et synchronisation

### État observé

- Écriture de quiz avec `col.doc(q.id).set(q)`.
- Écoute avec `onSnapshot`.
- Erreurs de persistance susceptibles d'être silencieuses.
- Pas de preuve d'une stratégie complète de sauvegarde/restauration ou d'export/import.

### Cible validée

- Enregistrement fiable et retours d'erreur explicites.
- Synchronisation différée en cas de coupure réseau.
- Prévention des doublons, écrasements et conflits.
- Sauvegardes automatiques, copie indépendante chiffrée et tests de restauration.
- Export des profils, quiz, leçons, résultats, progression, récompenses et historique utile.
- Suppression et purge documentées.
- **Objectifs RPO/RTO validés comme objectifs de conception, pas comme garanties :** RPO 15 minutes pour progression/résultats, RPO 1 heure pour quiz personnels, leçons, comptes et paramètres ; RTO 4 heures incident courant, 24 heures incident majeur.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À tester

- Coupure réseau pendant écriture.
- Reprise et synchronisation sur plusieurs appareils.
- Conflits de modification.
- Restauration réelle d'une sauvegarde.
- Export puis réimport.
- Suppression active et purge des sauvegardes.

## 10. Mode hors ligne

### État observé

- Service worker interceptant les navigations.
- HTML principal mis en cache avec mécanisme de repli.
- `sw.js` ne précache pas les illustrations ; le cache HTTP du navigateur est distinct.
- Pas de preuve d'une synchronisation différée complète.
- Création IA dépendante du réseau.

### Cible validée

- Quiz et contenus déjà téléchargés accessibles hors ligne.
- Fonctionnement local des activités compatibles.
- Synchronisation ultérieure contrôlée.
- Reprise sans perte, doublon ou écrasement.
- Message clair lorsque la génération IA nécessite une connexion.

**Statut :** décision `VALIDÉE` comme cible ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À tester

- Mode avion sur appareils réels.
- Cache des ressources nécessaires.
- Mise à jour du cache et retour arrière.
- Conflits après reconnexion.
- Reprise après fermeture ou redémarrage de l'application.

## 11. Contributions des familles et signalements

### Cible validée — évolution future

- Contenus familiaux privés par défaut.
- Proposition volontaire de contribution.
- Accord explicite préalable de **tous les contributeurs concernés** pour une contribution au catalogue collectif.
- Autorisation explicite préalable et distincte avant publication.
- Vérification des droits et contrôle humain.
- Traçabilité des auteurs, autorisations, contrôles, corrections et décisions.
- Statuts de contribution : candidat, vérifié, autorisé, suspendu, révoqué.
- Aucun contributeur ne publie directement dans le catalogue officiel.
- Validation humaine obligatoire.
- Droits des auteurs conservés ; modalités de retrait de l'autorisation à définir.
- Aucune donnée personnelle d'enfant avec un contenu publié.
- Calendrier **à planifier**, sans phase ni date de lancement inventée.
- Fonctionnalité future non démontrée comme implémentée.

### Signalement

Un mécanisme de signalement est présent partiellement dans le code ; le circuit complet n'est pas démontré.

Cible validée :

- signalement accessible en permanence ;
- message adapté à l'enfant ;
- accusé de réception ;
- examen humain ;
- correction, validation, retrait ou mise en attente ;
- historique et traçabilité ;
- support via parents ou espace adulte, sans chat ouvert enfant.

### À construire

- Parcours de contribution et retrait d'autorisation.
- Interface de modération et historique.
- Gestion des signalements et statuts de traitement.

## 12. Publicité, abonnement et quotas

### Cible validée

- Gratuit avec publicités discrètes et non personnalisées ; Premium familial sans publicité.
- Publicités uniquement dans les menus et l'accueil, jamais dans les activités pédagogiques.
- Publicités identifiées et adaptées à un public familial.
- Aucun ciblage publicitaire individuel des enfants.
- Données pédagogiques jamais transmises aux annonceurs.
- Achats et abonnements réservés aux adultes.
- Quotas limités aux nouvelles générations IA.
- Quiz existants, révisions, résultats, exercices et leçons restent accessibles sans consommation de nouvelle génération.
- Trois générations gratuites avant rattachement à un compte adulte.
- Quotas par profil et synchronisés côté serveur.
- Les erreurs techniques ne consomment pas de quota.
- Prix et quotas définitifs déterminés après mesure des coûts.

**Statut :** principes `VALIDÉS` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

**EN ATTENTE :** différences de quotas entre offres, valeurs Premium et conditions commerciales définitives, à arbitrer après mesure des coûts réels.

### À construire / tester

- Gestion serveur des quotas et prévention des abus.
- Parcours de souscription et de résiliation.
- Séparation technique du réseau publicitaire et des données pédagogiques.
- Mesure des coûts par modèle et génération.
- Alertes et plafonds de dépenses.

## 13. Transparence, confidentialité et sécurité

### Cible validée

- Collecte minimale.
- Pas de vente de données ni d'entraînement IA sur les contenus personnels.
- Photos utilisées uniquement pour la génération et conservation limitée.
- Transmission à l'IA limitée aux photos, classe, matière, chapitre et instructions nécessaires.
- Pas de pseudonyme, code secret, résultats, historique ou données de profil transmis au modèle.
- Statistiques anonymisées ou suffisamment agrégées.
- Rubrique parentale de transparence.
- Chiffrement des échanges et protection des données sensibles au repos.
- Codes secrets protégés, jamais en clair.
- MFA obligatoire pour le propriétaire et les accès d'administration concernés, sans l'étendre à tous les utilisateurs.
- Comptes nominatifs, permissions limitées, révocables et journalisées.
- Journaux administratifs des actions sensibles ; logs techniques sans photos ni secrets.
- Support, signalement, gestion des incidents et procédure de suppression.

**Statut :** exigences `VALIDÉES` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À vérifier

- Runtime, prestataires et sous-traitants réels.
- Contrats et transferts de données.
- Conservation et suppression des photos.
- Règles de sécurité des bases et accès serveur.
- Conformité applicable, dont RGPD/CNIL, DSA et exigences des plateformes.

## 14. Langues et pays

### Cible validée

- Architecture multilingue dès la conception.
- Interface française au lancement.
- Langue de l'interface indépendante du programme scolaire.
- Catalogues pédagogiques distincts par pays, contrôlés selon les programmes locaux.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À construire

- Fichiers de traduction et gestion des variantes.
- Catalogue et versionnement par pays.
- Contrôle éditorial des contenus dans chaque langue et programme.

## 15. Support, administration et supervision

### Cible validée

- Espace de gestion réservé aux adultes et à l'administration.
- Support pour bugs, comptes, synchronisation et erreurs IA.
- Signalements suivis avec statut et historique.
- Supervision des volumes, erreurs, temps de génération, coûts, disponibilité et synchronisation.
- Statistiques anonymisées ou agrégées, sans suivi individuel des enfants.
- Administration protégée par MFA pour le propriétaire et les accès d'administration concernés, comptes nominatifs et permissions limitées.

**Statut :** décision `VALIDÉE` ; réalisation `À IMPLÉMENTER` et `À TESTER`.

### À construire / tester

- Tableau d'administration.
- Alertes utiles et non intrusives.
- Procédures de support et d'incident.
- Journal d'audit et révocation des accès.

## 16. Tests et critères de qualité

Avant lancement, les tests doivent couvrir au minimum :

- génération IA réelle et erreurs ;
- structure et qualité pédagogique ;
- sauvegarde et restauration ;
- synchronisation et conflits ;
- fonctionnement hors ligne ;
- isolation entre profils ;
- quotas et erreurs non facturées ;
- suppression et purge ;
- compatibilité et accessibilité ;
- performances mobiles ;
- sécurité et droits d'accès.

Les tests doivent être reproductibles, documentés et effectués en préproduction avec des données fictives lorsque possible. Les tests familiaux réels interviennent avant l'ouverture publique.

**Distinction des examens :** les contrôles structurels du code ne sont pas un test IA réel. Aucun test avec réponse simulée n'est documenté dans les sources disponibles. Aucun test de bout en bout avec le service IA réel n'est démontré. L'audit graphique de Claude était en lecture seule sans test visuel réel.

## 17. Règle de mise à jour

Lorsqu'une fonctionnalité évolue, mettre à jour son état avec une preuve : commit, PR, test, capture ou rapport. Ne pas remplacer « à tester » par « terminé » sur la seule base de l'existence du code. Les décisions produit restent référencées dans `DECISIONS.md`, avec les deux axes de statut.
