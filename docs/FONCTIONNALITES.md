# FONCTIONNALITES.md — Fonctionnalités actuelles et cible

> **Statut :** version de travail reconstituée à partir des audits et décisions conservés.  
> **Dernière consolidation :** 25 décembre 2026.  
> **Références :** `DECISIONS.md`, `VISION.md`, `ARCHITECTURE.md`.

Ce document distingue les fonctionnalités observées dans le code, les objectifs approuvés et les éléments qui restent à tester. La présence d'un élément dans le code ne prouve pas qu'il fonctionne dans toutes les situations.

## 1. Légende
- **OBSERVÉ** : élément repéré dans le code ou un audit.
- **VALIDÉ — CIBLE** : fonctionnalité ou principe approuvé, pas nécessairement développé.
- **À TESTER** : présence ou fonctionnement réel à vérifier.
- **INCONNU** : information non établie.
- **NON DÉMONTRÉ** : aucune preuve suffisante disponible.

## 2. Application et navigation

### État observé
- Application web de type SPA.
- Interface à cinq onglets.
- Fichier principal `FlamQuiz-vivante.html`, redirigé depuis `index.html`.
- Utilisation de HTML, CSS, JavaScript, SVG, Canvas, WebP et Web Audio.

### Cible validée
- Expérience d'application ludique et fluide, pas une succession de pages web.
- Navigation simple, lisible et adaptée à l'âge.
- Priorité à une PWA.
- Compatibilité avec les navigateurs modernes et appareils modestes.
- Applications natives uniquement si un besoin réel est démontré.

### À vérifier
- Parcours complets sur Android, iOS et navigateurs représentatifs.
- Résilience aux connexions instables.
- Accessibilité des cinq onglets et de toutes les actions essentielles.

## 3. Profils et comptes

### État observé
- Un identifiant de profil codé en dur (`p1`) a été repéré.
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

### À tester / construire
- Modèle de données multi-profils.
- Contrôles d'accès côté serveur.
- Tests d'isolation négatifs entre profils et comptes.
- Récupération du code et rattachement sécurisé.
- Synchronisation entre appareils et gestion des conflits.

## 4. Création de quiz à partir de photos

### État observé
- Acceptation de 1 à 3 photos.
- Aperçu des photos, suppression et zoom.
- Redimensionnement à 1600 px maximum sur le plus grand côté, proportions conservées.
- Conversion en JPEG qualité 0,85.
- Envoi des photos et instructions au mécanisme de génération.
- Une génération à la fois.
- Structure attendue : 1 à 8 questions selon le contenu réellement exploitable, sans complétion artificielle pour atteindre huit.
- Chaque question comporte des choix, un index de réponse correcte, une explication et une astuce.
- Validation structurelle du résultat.
- Les URL d'objets d'aperçu sont révoquées après réussite.
- Le code de génération existe, mais un test avec réponse simulée ne prouve pas le fonctionnement complet avec le service IA réel.

### Cible validée
- Génération adaptée à la classe, à la matière et au chapitre.
- Détection automatique de la matière ; demander une précision uniquement si nécessaire.
- Contrôles pédagogiques et de sécurité automatisés avant présentation à l'enfant.
- Nombre limité de tentatives de correction d'une génération défectueuse.
- Refus clair si le contenu reste douteux.
- Les erreurs techniques ne consomment pas le quota.
- Les photos ne sont utilisées que pour la génération, sans publicité ni entraînement IA.
- Rétention côté prestataire limitée et vérifiée.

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

### À construire / tester
- Inventaire des contenus réellement disponibles.
- Couverture par classe, matière et chapitre.
- Processus éditorial humain et traçabilité.
- Versionnement et retrait des leçons obsolètes sans effacer l'historique.

## 6. Quiz, exercices et réponses

### État observé
- Génération de 1 à 8 questions selon la quantité de contenu exploitable et la qualité des questions possibles.
- Réponses à choix multiples.
- Explication et astuce associées aux questions.
- L'explication intervient dans le parcours de jeu après la réponse.
- Pas d'écran de relecture préalable de toutes les questions/réponses.

### Cible validée
- QCM, réflexion, mémorisation, défis et exercices variés.
- Explications pédagogiques adaptées à l'âge.
- Difficulté adaptative.
- Répétition espacée et retour des notions fragiles.
- Contrôle automatique de qualité et de sécurité avant exposition.
- Le contenu officiel reste soumis à validation humaine.
- Les quiz existants restent jouables même si la génération IA est indisponible.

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

### Décisions validées
- Flamme doit être bienveillante, expressive, cohérente et adaptée à l'âge.
- Animations naturelles, fluides, maîtrisées et non distrayantes.
- Messages écrits courts ; pas de voix pour le moment.
- Ne pas refondre le rig avant examen de l'analyse graphique.
- Réduction des animations et accessibilité à prendre en compte.

### À tester
- Validation visuelle réelle des états et animations.
- Position des accessoires après la PR #60.
- Retour à l'état normal après erreur et comportement du clignement.
- Réduction des animations.
- Performances sur appareils modestes.
- Superpositions, interactions tactiles et lisibilité des contenus.
- L'audit Claude était en lecture seule et ne comportait pas de test visuel.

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
- Objectifs initiaux : RPO 15 minutes pour progression/résultats, 1 heure pour quiz/leçons personnels et comptes/paramètres ; RTO 4 heures incident courant, 24 heures incident majeur. Ce sont des objectifs à tester, pas des garanties.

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
- HTML principal mis en cache.
- Illustrations non toutes précachées.
- Pas de preuve d'une synchronisation différée complète.
- Création IA dépendante du réseau.

### Cible validée
- Quiz et contenus déjà téléchargés accessibles hors ligne.
- Fonctionnement local des activités compatibles.
- Synchronisation ultérieure contrôlée.
- Reprise sans perte, doublon ou écrasement.
- Message clair lorsque la génération IA nécessite une connexion.

### À tester
- Mode avion sur appareils réels.
- Cache des ressources nécessaires.
- Mise à jour du cache et retour arrière.
- Conflits après reconnexion.
- Reprise après fermeture ou redémarrage de l'application.

## 11. Contributions des familles et signalements

### Cible validée
- Contenus familiaux privés par défaut.
- Proposition volontaire de contribution.
- Autorisation explicite préalable et distincte avant publication.
- Vérification des droits et contrôle humain.
- Traçabilité des auteurs, autorisations, contrôles et décisions.
- Statuts de contribution : candidat, vérifié, autorisé, suspendu, révoqué.
- Signalement disponible ; accusé de réception et suivi administratif.
- Pas de messagerie ouverte ni de contact avec des inconnus.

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
- Trois générations gratuites avant rattachement à un compte adulte.
- Quotas par profil et synchronisés côté serveur.
- Les erreurs techniques ne consomment pas de quota.
- Prix et quotas définitifs déterminés après mesure des coûts.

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
- MFA pour l'administration, comptes nominatifs et accès limités.
- Journaux administratifs des actions sensibles ; logs techniques sans photos ni secrets.
- Support, signalement, gestion des incidents et procédure de suppression.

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
- Administration protégée par MFA, comptes nominatifs et permissions limitées.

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

## 17. Règle de mise à jour

Lorsqu'une fonctionnalité évolue, mettre à jour son état avec une preuve : commit, PR, test, capture ou rapport. Ne pas remplacer « à tester » par « terminé » sur la seule base de l'existence du code. Les décisions produit restent référencées dans `DECISIONS.md`.
