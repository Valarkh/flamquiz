# Conception fonctionnelle — compte familial et profils enfants

> **Statut :** conception de travail — proposition à valider, non implémentée.  
> **Périmètre :** expérience du compte parent, gestion des profils enfants, accès quotidien, appareils et récupération des données.  
> **Hors périmètre :** moteur de fin de quiz M153, intégration à l'interface active, choix définitif du fournisseur backend, migration, déploiement et configuration réelle de Google OAuth.

## 1. Décisions déjà acquises

Cette conception applique les décisions DEC-019 à DEC-026 du journal central :

- Une famille possède un seul compte parent responsable.
- Plusieurs profils enfants peuvent être rattachés à cette famille.
- Chaque profil appartient à une seule famille ; il n'est pas partageable entre familles.
- Les données, résultats, quiz, tentatives, récompenses et progressions sont rattachés au bon profil et restent isolés.
- L'espace enfant reste simple et pédagogique ; il ne donne pas accès à l'administration familiale, aux sauvegardes, à la facturation ou aux réglages parentaux.
- Le parent gère les profils, l'abonnement éventuel, la suppression d'un profil et consulte une vue de suivi informative. Il ne modifie pas les résultats, étoiles ou acquis pédagogiques.
- La protection d'un profil par code enfant (PIN) est facultative. L'enfant peut choisir de l'activer ; le parent peut supprimer le PIN à tout moment. Ce code est une protection d'usage, pas une authentification forte.
- Le compte parent peut être utilisé sur plusieurs appareils du foyer.
- Lors d'une connexion sur un nouvel appareil, les données familiales déjà enregistrées sur le serveur sont récupérées automatiquement. Un état local vide ou ancien ne doit jamais écraser l'état serveur.
- Les droits et l'isolation sont vérifiés côté serveur pour chaque opération ; le filtrage de l'interface ne suffit pas.

Le mode de connexion parent prévu est e-mail + mot de passe, avec possibilité de connexion par compte Google (OAuth). Ces deux méthodes doivent conduire à une identité parentale unique, et non à deux familles distinctes.

## 2. Modèle mental à donner aux familles

L'application doit présenter trois niveaux simples, sans exposer la structure technique :

1. **Le compte parent** : l'accès du responsable familial.
2. **La famille** : l'espace qui regroupe les profils enfants et les données associées.
3. **Les profils enfants** : des espaces personnels avec leurs quiz, résultats, récompenses et progression.

Les appareils ne constituent pas des comptes ou des profils supplémentaires. Ils sont simplement des appareils autorisés à utiliser le compte familial.

Un enfant ne doit jamais avoir à comprendre les notions de famille, d'identité, de synchronisation, de révision ou de sauvegarde pour utiliser l'application.

## 3. Parcours du parent

### 3.1 Première création

1. Le parent choisit « Créer mon compte parent ».
2. Il crée son accès par e-mail et mot de passe, ou choisit Google.
3. L'application vérifie l'identité et crée une seule famille associée au compte parent.
4. Le parent crée le premier profil enfant.
5. Il peut ajouter les autres profils maintenant ou plus tard.
6. Il arrive sur un tableau familial qui permet d'ouvrir l'espace d'un enfant ou de gérer la famille.

Règles :
- Ne pas créer de famille tant que l'identité n'a pas été vérifiée et que la création n'a pas été confirmée côté serveur.
- Une reconnexion avec la même identité retrouve la famille existante ; elle ne crée pas une nouvelle famille.
- Une adresse Google inconnue ne doit pas être silencieusement transformée en compte existant ou liée à un compte sur la seule base d'une adresse déclarée. La création ou l'association doit suivre le parcours d'identité sécurisé.
- Si l'adresse e-mail existe déjà, guider le parent vers la connexion ou la récupération du compte plutôt que créer un doublon.

### 3.2 Connexion habituelle

1. Le parent se connecte avec l'une de ses méthodes déjà associées.
2. Le serveur identifie le compte parent et sa famille.
3. L'application récupère la liste des profils et les données familiales autorisées.
4. Le parent retrouve le tableau familial, sans import manuel ni choix technique de sauvegarde.

La connexion ne doit pas demander quel appareil contient la « bonne » version des données lorsque les données serveur sont disponibles.

### 3.3 Ajouter un enfant

Le parent choisit « Ajouter un enfant » et renseigne uniquement les éléments nécessaires à la personnalisation du profil :
- prénom ou pseudonyme affiché ;
- niveau scolaire ;
- avatar et couleur, si ces choix sont conservés dans l'expérience actuelle ;
- protection facultative par PIN.

Le profil reçoit un identifiant stable créé par le serveur. Le nom affiché ne sert jamais d'identifiant : deux enfants peuvent avoir le même prénom.

Le parent peut compléter ou modifier les informations de profil autorisées sans altérer l'historique pédagogique.

### 3.4 Modifier ou supprimer un profil

- La modification des informations descriptives ne doit pas réinitialiser les résultats.
- La modification du niveau scolaire ne doit pas effacer les acquis ni bloquer les activités d'autres niveaux.
- La suppression doit être une action distincte, clairement expliquée et confirmée par le parent.
- Aucune commande ordinaire « remettre à zéro » ne doit permettre de réinitialiser artificiellement les résultats, étoiles, badges ou niveaux acquis.
- La suppression doit suivre une procédure dédiée de traitement des données et des sauvegardes ; elle ne doit pas être simulée par un simple masquage du profil.

Les durées de rétention, les délais de purge et les éventuelles obligations de conservation restent à définir avant implémentation.

## 4. Espace enfant et passage entre profils

### 4.1 Espace enfant

L'enfant arrive directement dans son espace :
- ses quiz et activités ;
- ses matières et chapitres ;
- ses résultats et son historique ;
- ses étoiles, badges et progression ;
- ses réglages d'usage autorisés.

Il ne voit pas les fonctions de gestion du compte parent, les autres données familiales, les sauvegardes, les restaurations, l'abonnement ou les réglages de sécurité.

### 4.2 PIN facultatif choisi par l'enfant

- Chaque enfant peut choisir d'activer ou non un PIN pour protéger l'ouverture de son profil sur l'appareil familial.
- Sans PIN, le sélecteur familial permet de passer librement d'un profil enfant à un autre, sans intervention ni validation du parent. Cela permet à un enfant qui prend la relève devant l'écran d'ouvrir immédiatement son propre profil.
- Avec PIN, l'ouverture du profil concerné demande le code correspondant. Le PIN est une protection d'usage quotidien contre l'accès accidentel ou non souhaité ; il ne constitue pas une authentification forte.
- Le parent peut supprimer le PIN d'un profil à tout moment, notamment si l'enfant l'a oublié. Cette suppression ne doit jamais effacer ni réinitialiser les quiz, résultats, étoiles, badges ou progression.
- La création, la modification et la suppression du PIN doivent être simples et adaptées à l'âge. Les modalités de récupération, de limitation des essais et de stockage sécurisé restent à concevoir.
- Aucun PIN ne doit être stocké en clair, transmis dans les journaux ou utilisé comme unique contrôle d'accès aux données d'une autre famille.

### 4.3 Portée de l'accès et séparation des données

Le choix du profil actif représente l'enfant qui utilise l'application à cet instant, et non une identité enfant authentifiée séparément. Dans une famille qui choisit de ne pas utiliser de PIN, tout enfant utilisant l'appareil familial peut sélectionner un autre profil et accéder à son espace. Lorsqu'un PIN est activé, l'ouverture de ce profil est conditionnée à sa saisie.

Les données restent néanmoins distinctement rattachées à leur profil : une activité faite dans le profil actif est enregistrée dans ce profil, jamais dans celui qui était ouvert précédemment. La séparation des données entre familles reste impérative et contrôlée côté serveur. Les enfants ne peuvent pas accéder aux fonctions parentales, à la gestion de la famille, aux sauvegardes, à la restauration ou à l'abonnement.

Cette règle remplace, pour l'usage familial sur appareil partagé, l'ancienne exigence selon laquelle seul le parent pouvait changer de profil. Elle ne permet jamais de franchir la frontière entre deux familles.

## 5. Tableau de bord parent

Le tableau parent est informatif, non compétitif et non intrusif.

Il présente chaque enfant séparément, sans classement entre frères et sœurs :
- temps et fréquence d'utilisation ;
- matières travaillées ;
- quiz terminés ;
- moyenne par chapitre selon DEC-010 et DEC-011 ;
- meilleur score affiché séparément ;
- évolution dans le temps, avec période clairement indiquée.

Les tentatives incomplètes sont visibles comme telles mais exclues des moyennes (DEC-012). Les résultats en attente de synchronisation doivent être identifiés comme locaux/en attente, et non comme confirmés par le serveur.

Le parent ne peut pas modifier les résultats, les étoiles, les récompenses, le niveau acquis ou la progression. La vue ne doit pas produire de jugement automatique, de classement familial ou d'alerte culpabilisante.

## 6. Plusieurs appareils et récupération automatique

### 6.1 Nouvel appareil

Parcours cible :
1. Installer/ouvrir Flam'Quiz sur le nouvel appareil.
2. Se connecter avec le compte parent existant.
3. Le serveur retrouve l'identité, la famille et les profils autorisés.
4. L'application charge les données serveur et les versions nécessaires.
5. L'enfant retrouve son espace sans transfert manuel.

Un nouvel appareil ne crée pas de nouveau profil et ne devient pas autorisé par la simple connaissance d'un identifiant de profil.

### 6.2 Appareil déjà utilisé et données locales

- Les données serveur constituent la référence pour la récupération d'une famille sur un nouvel appareil.
- Les opérations locales non encore synchronisées doivent être conservées et réconciliées selon les règles d'idempotence et de conflits ; elles ne doivent pas être envoyées aveuglément avant la récupération de l'état serveur.
- Si l'ancien appareil est perdu et que certaines données n'ont jamais été enregistrées sur le serveur ni dans une copie accessible, l'application doit expliquer qu'elles ne peuvent pas être récupérées.
- Une déconnexion ne doit pas être confondue avec une suppression du compte ou des données familiales.

### 6.3 Appareils et sessions

Le parent doit pouvoir, dans une future gestion de sécurité, consulter les appareils/sessions autorisés et révoquer un appareil perdu. Les modalités précises (noms d'appareil, date de dernière activité, révocation, expiration et nombre de sessions simultanées) restent à spécifier.

La révocation doit empêcher les opérations futures de l'appareil concerné côté serveur ; masquer localement l'appareil ne suffit pas.

## 7. Modèle conceptuel à respecter

Ce modèle exprime les relations métier, pas encore un schéma SQL définitif :

- **ParentAccount** : identité parentale unique ; peut disposer de plusieurs méthodes de connexion vérifiées.
- **Family** : espace familial détenu par un seul compte parent responsable.
- **ChildProfile** : appartient à une seule famille ; identifiant stable ; informations de profil ; paramètres de protection.
- **DeviceSession** : session authentifiée du parent sur un appareil ; révocable ; liée au compte et à la famille.
- **ChildData** : quiz, tentatives, résultats, récompenses, progression, préférences et historique ; chaque élément est rattaché à un profil et à une famille.
- **IdentityCredential** : méthode de connexion (e-mail/mot de passe ou Google) liée à l'identité parentale, avec preuve de vérification et règles sécurisées d'association/dissociation.

Contraintes :
- Un compte parent responsable par famille.
- Plusieurs profils enfants possibles par famille.
- Un profil enfant appartient à une seule famille.
- Un profil ne peut être déplacé ou partagé entre familles par une simple modification d'identifiant.
- Toute lecture/écriture vérifie côté serveur le compte, la famille, le profil, la session et l'action autorisée.
- Toute opération de quiz/synchronisation porte des identifiants stables et son rattachement familial/profil ; les règles M153 de fin de quiz restent dans leur périmètre propre.

## 8. Sécurité et erreurs visibles

L'interface doit rester simple, mais les refus et les états doivent être explicites :
- session expirée : demander au parent de se reconnecter ;
- appareil révoqué : arrêter les synchronisations et expliquer que l'appareil doit être reconnecté ;
- profil inconnu ou non autorisé : refuser sans basculer vers un profil par défaut ;
- famille introuvable après authentification : signaler une anomalie de compte et ne pas créer une nouvelle famille silencieusement ;
- serveur indisponible : conserver l'état local sûr et afficher l'état de synchronisation réel ;
- conflit de récupération : préserver les versions et présenter au parent un choix compréhensible, sans lui demander de fusionner des champs techniques ;
- suppression demandée : afficher l'état réel du processus, sans annoncer que les données sont purgées avant vérification.

Aucun secret, jeton, mot de passe ou preuve d'authentification ne doit être exposé dans les journaux ou les messages d'erreur.

## 9. Critères d'acceptation fonctionnels

La conception sera considérée suffisamment stabilisée lorsque les scénarios suivants auront une réponse précise :

1. Un parent crée une famille et un premier profil ; une reconnexion ne crée aucun doublon.
2. Le même parent ajoute plusieurs enfants ; chacun possède un identifiant stable et une progression distincte.
3. Deux profils portant le même prénom restent correctement différenciés.
4. Un enfant ne voit pas les informations de gestion parentale.
5. Chaque enfant peut choisir d'activer ou non un PIN sur son profil ; le parent peut supprimer ce PIN à tout moment, y compris en cas d'oubli, sans perte de données.
6. Sans PIN, le sélecteur permet à tout enfant utilisant l'appareil familial d'ouvrir librement un autre profil ; avec PIN, l'ouverture du profil protégé demande ce code.
7. Le parent peut consulter les indicateurs individuels sans classement familial ni modification des acquis.
8. Le parent se connecte sur un nouvel appareil et retrouve les profils et les données serveur sans transfert manuel.
9. Un appareil révoqué ne peut plus lire ni écrire les données familiales côté serveur.
10. Une famille ne peut jamais accéder aux données d'une autre famille, même en modifiant les identifiants côté client.
11. Les données locales en attente ne sont ni perdues ni envoyées avant la réconciliation requise.
12. La suppression d'un profil et la suppression complète d'une famille sont deux parcours distincts, explicites et vérifiables.

Les scénarios 8 à 10 exigent à terme des tests sur un vrai backend et plusieurs comptes/appareils. Une simulation locale ne suffira pas à les déclarer validés.

## 10. Points restant à décider

1. **PIN :** longueur, modalités de création/modification par l'enfant, limitation des essais, récupération parentale et stockage sécurisé.
2. **Création des profils :** champs obligatoires exacts et possibilité de créer plusieurs profils dès l'inscription ou plus tard.
3. **PIN :** confirmer si chaque profil dispose d'un PIN indépendant (recommandé), sa longueur et son comportement après plusieurs erreurs.
4. **Appareils :** politique de révocation, durée des sessions et affichage de la liste des appareils.
5. **Vue parentale :** périodes proposées et définition exacte des durées/fréquences d'utilisation.
6. **Suppression :** confirmation, délai de grâce éventuel, rétention des sauvegardes et preuve de purge.
7. **Identités :** parcours précis de liaison/déliaison Google et e-mail, récupération et changement d'adresse.

Ces points seront traités un par un, uniquement lorsqu'ils bloquent la conception ou le développement. Les choix déjà adoptés ne sont pas remis en discussion.

## 11. Limites de preuve et prochaines étapes

- Cette spécification est une conception fonctionnelle, pas une implémentation.
- Les prototypes M149/M151 montrent des contrats simulés d'identité et de réauthentification ; ils ne prouvent pas le fonctionnement d'un fournisseur d'authentification ou d'un backend réel.
- M152 a identifié des défauts P0 dans V6 ; cette conception ne les corrige pas et ne réutilise pas le moteur V6 tel quel.
- M153 conserve son périmètre indépendant : noyau de fin de quiz hors ligne idempotent, sans interface familiale ni intégration à l'application.
- Étape suivante recommandée : traduire cette conception en contrats de services et scénarios de tests ciblés, puis réaliser un prototype familial isolé, sans toucher au HTML actif ni au travail M153.
