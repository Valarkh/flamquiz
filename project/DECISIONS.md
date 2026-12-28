# Journal des décisions — Flam’Quiz

Les décisions sont datées et conservées. Une décision remplacée n'est pas effacée : elle reçoit un statut « remplacée » avec un lien vers la décision suivante.

| ID | Date | Décision | Statut |
|---|---|---|---|
| DEC-001 | 2026-12-27 | GitHub devient la mémoire opérationnelle partagée du projet : état, décisions, missions, anomalies, preuves et références de versions. | Adoptée |
| DEC-002 | 2026-12-27 | Ne jamais écraser ni réinitialiser le working tree M136/M138 pour récupérer des travaux historiques. | Adoptée |
| DEC-003 | 2026-12-27 | Aucune fusion, publication, déploiement, suppression de données ou dépense sans autorisation explicite. | Adoptée |
| DEC-004 | 2026-12-27 | Une mission Mistral doit être terminée et son rapport final reçu avant d'en préparer une autre, sauf demande explicite de l'utilisateur. | Adoptée |
| DEC-005 | 2026-12-27 | Distinguer preuves statiques, tests simulés, tests navigateur/appareil, tests backend réel et validation production. | Adoptée |
| DEC-006 | 2026-12-27 | La phase familiale privée gratuite précède toute ouverture publique, mais seulement après validation technique et sécurité. | Adoptée |

| DEC-007 | 2026-12-27 | Gel général des opérations locales après M145. | Remplacée par DEC-027 ; les interdictions ciblées sur M145 restent applicables |
| DEC-008 | 2026-12-27 | En cas d'accumulation critique de zombies/ressources, privilégier l'ouverture d'un nouvel environnement Vibe plutôt qu'un nettoyage risqué, uniquement après préservation des travaux locaux et vérification que cela ne perturbe pas l'usage de l'application. Au redémarrage, relire le protocole de reprise GitHub et vérifier l'environnement/workspace. | Adoptée ; appliquée avec DEC-027 |

## Format pour les nouvelles décisions

- ID unique : DEC-NNN.
- Date et demandeur.
- Décision explicite.
- Motif et conséquences.
- Alternatives écartées.
- Statut : proposée, adoptée, remplacée, annulée.
- Liens vers missions, PR, commits et preuves.


## DEC-008 — Renouvellement Vibe en cas d'accumulation critique (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** si les zombies ou ressources atteignent un niveau critique, envisager en priorité un nouvel environnement Vibe plutôt qu'un nettoyage manuel potentiellement dangereux.
- **Conditions :** préserver d'abord les travaux locaux non poussés ; vérifier que le renouvellement ne perturbe pas l'utilisation de l'application ; distinguer l'environnement Vibe du runtime/hébergement applicatif ; après ouverture, vérifier l'identité de l'environnement, les ressources et l'intégrité du workspace.
- **Reprise :** rappeler à Mistral de relire `project/PROTOCOLE-REPRISE-VIBE.md` et les documents centraux GitHub.
- **Limites :** aucune garantie que le workspace ou les fichiers locaux persistent dans le nouvel environnement ; ne pas considérer une baisse du compteur comme preuve que les anciens zombies ont été supprimés ; aucun nettoyage arbitraire, kill ou signal PID 1.
- **Portée :** cette décision ne lève pas le gel DEC-007 et n'autorise pas une reprise technique Mistral/Git tant que ce gel reste en vigueur.
- **Statut :** adoptée.

## DEC-009 — Fin de quiz avec sauvegarde distante en attente (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** adopter le comportement B. Lorsqu'un enfant termine un quiz alors que le serveur est indisponible, l'application doit enregistrer le résultat durablement en local et permettre à l'enfant de considérer le quiz comme terminé. Elle doit afficher clairement que la sauvegarde distante est **en attente**.
- **Transparence obligatoire :** l'interface ne doit jamais présenter une opération locale comme confirmée par le serveur, ni laisser croire que les données sont déjà synchronisées sur les autres appareils.
- **Conséquence technique :** distinguer au minimum l'état local durable, l'état en attente de synchronisation et l'état confirmé par le serveur. La reprise devra être idempotente et ne pas créer de doublons. L'accusé de réception serveur doit être fondé sur une confirmation réelle du backend, pas uniquement sur la résolution d'une promesse cliente.
- **Protection :** si l'enregistrement local durable échoue, l'application ne doit pas afficher un succès de sauvegarde locale ; elle doit signaler l'échec et préserver autant que possible la réponse en cours.
- **À concevoir avant implémentation :** affichage adapté à l'enfant et au parent, reprise après fermeture/crash, gestion des conflits, fin de quiz atomique (résultat, étoiles et progression), et comportement si l'appareil est perdu avant synchronisation.
- **Alternatives écartées :** bloquer systématiquement la fin du quiz jusqu'au retour du serveur ; afficher le quiz comme entièrement synchronisé sans confirmation distante.
- **Statut :** adoptée. Cette décision fixe le comportement produit attendu, pas encore l'architecture ni la solution technique.


## DEC-010 — Agrégation des résultats par chapitre et dédoublonnage des quiz (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** adopter la règle B pour plusieurs quiz différents d'un même chapitre : conserver chaque résultat séparément et calculer une moyenne pour représenter le niveau de l'élève dans ce chapitre. Le meilleur résultat peut également être affiché comme repère valorisant, mais ne remplace pas la moyenne.
- **Distinguer deux cas :**
  1. **Même quiz synchronisé depuis plusieurs appareils :** reconnaître le quiz grâce à un identifiant stable (et non au seul titre). Conserver l'historique des tentatives et retenir le meilleur score comme résultat de référence de ce quiz. Une même tentative reçue deux fois ne doit jamais être comptée deux fois.
  2. **Quiz différents d'un même chapitre :** conserver chacun comme une évaluation distincte et les intégrer à la moyenne du chapitre.
- **Intégrité :** conserver les détails et dates des tentatives ; ne pas fusionner des quiz différents sur la seule base d'un titre ou d'une matière identique. Les résultats bruts restent consultables.
- **À préciser lors de la conception :** définition exacte d'un quiz identique (identifiant/version/empreinte), formule de moyenne, traitement des quiz avec nombres de questions ou barèmes différents, évolution du contenu d'un quiz, tentatives incomplètes et règles de progression/étoiles.
- **Motif :** préserver les résultats sans décourager l'enfant, éviter les régressions dues à une synchronisation et obtenir une mesure de chapitre plus représentative qu'un simple meilleur score.
- **Statut :** adoptée pour la règle produit ; détails algorithmiques à concevoir et tester.

## DEC-011 — Moyenne par chapitre à poids égal entre quiz (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** chaque quiz distinct d'un chapitre contribue avec le même poids à la moyenne du chapitre, indépendamment de son nombre de questions. Les résultats sont d'abord ramenés à une échelle commune (pourcentage), puis les pourcentages des quiz distincts sont moyennés.
- **Exemple :** un quiz à 6/8 vaut 75 %, un quiz à 15/20 vaut 75 % ; chacun compte comme une évaluation dans la moyenne du chapitre. Un quiz de 20 questions ne pèse pas davantage qu'un quiz de 8 questions.
- **Dédoublonnage :** une même tentative reçue plusieurs fois pendant la synchronisation ne compte qu'une seule fois. Plusieurs tentatives du même quiz ne deviennent pas artificiellement plusieurs quiz distincts ; leur traitement suit DEC-010 (meilleur résultat de référence, historique conservé).
- **Affichage :** la moyenne du chapitre représente le niveau global ; le meilleur score peut être affiché séparément pour valoriser la progression, sans remplacer la moyenne.
- **À préciser avant implémentation :** traitement des quiz incomplets/abandonnés, absence de résultat, révisions majeures du contenu, barèmes non comparables et évolution de la moyenne après une nouvelle tentative.
- **Statut :** adoptée pour la règle de calcul ; cas limites à spécifier et tester.


## DEC-012 — Traitement des tentatives de quiz incomplètes (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** conserver une tentative interrompue ou abandonnée dans l'historique, mais l'exclure de la moyenne du chapitre tant que le quiz n'est pas terminé.
- **Conséquence produit :** distinguer explicitement les états « en cours / interrompu », « terminé localement, synchronisation en attente » (DEC-009) et « terminé et confirmé par le serveur ». Une tentative incomplète ne doit pas être présentée comme une évaluation achevée.
- **Reprise :** si le produit permet de reprendre le quiz, conserver l'état nécessaire à la reprise sans créer une seconde tentative ni compter deux fois les réponses déjà données. Les règles exactes de reprise restent à spécifier.
- **Historique :** conserver la trace de la tentative incomplète pour que l'élève puisse retrouver son travail, sous réserve des règles de conservation à définir.
- **Calcul :** seules les tentatives terminées et valides participent au résultat de référence du quiz et à la moyenne du chapitre définie par DEC-010 et DEC-011. Une tentative incomplète ne doit pas dégrader cette moyenne.
- **À préciser avant implémentation :** seuil/événement qui définit l'abandon, reprise après fermeture ou changement d'appareil, traitement d'une tentative terminée localement mais pas encore synchronisée, et règles de suppression/expiration.
- **Statut :** adoptée pour la règle produit ; détails de reprise et de conservation à concevoir et tester.


## DEC-013 — Préservation des récompenses et de la progression acquises (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** une synchronisation ne doit pas faire régresser silencieusement les étoiles, badges ou éléments de progression déjà légitimement acquis par l'enfant. En cas de réception d'un état ancien, les récompenses acquises sont préservées et la progression est fusionnée selon des règles monotones lorsque cela est pertinent.
- **Motif produit :** éviter de décourager l'enfant en lui retirant une récompense qu'il a déjà obtenue.
- **Limite :** cette règle ne signifie pas que toute valeur doit être fusionnée par maximum. Les données réversibles (par exemple une préférence, un état temporaire ou une correction adulte) nécessitent des règles distinctes. Une correction exceptionnelle d'une récompense erronée ou frauduleuse doit être contrôlée, traçable et ne jamais résulter d'un simple snapshot ancien.
- **Exigences techniques :** distinguer les événements de récompense des projections/calculs d'affichage ; identifier chaque attribution de façon stable et idempotente ; ne jamais compter deux fois une même récompense retransmise ; conserver l'origine et la date de l'attribution ; prévoir une opération de correction autorisée et auditée. Les états reçus hors ordre ne doivent pas faire régresser les récompenses.
- **À préciser avant implémentation :** définition de chaque type d'étoile/badge/progression, caractère cumulatif ou réversible, règles de retrait exceptionnel, recalcul après correction d'un résultat et droits du parent.
- **Statut :** adoptée pour le principe de non-régression des récompenses ; modèle détaillé à concevoir et tester.


## DEC-014 — Atomicité logique de fin de quiz (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** le résultat du quiz, les étoiles attribuées et la mise à jour de progression correspondante forment une seule opération logique. Ils doivent être enregistrés ensemble : aucun de ces éléments ne doit être considéré comme validé si les autres éléments de la même fin de quiz n'ont pas été enregistrés de manière cohérente.
- **Hors ligne :** conformément à DEC-009, l'opération complète doit être persistée durablement en local avant que l'application annonce que le quiz est terminé sur cet appareil. Son état de synchronisation distante reste « en attente » jusqu'à confirmation réelle du serveur.
- **Côté serveur :** la réception et l'application de l'opération doivent être atomiques ou fournir une garantie transactionnelle équivalente. Un échec partiel ne doit pas laisser un résultat sans ses récompenses/progression, ni l'inverse.
- **Reprise et dédoublonnage :** attribuer un identifiant stable à l'opération ; une répétition après timeout, crash ou reconnexion doit retourner le résultat de l'opération déjà appliquée sans créer de doublon. L'accusé de réception doit confirmer l'application cohérente de l'ensemble.
- **Séparation des états :** distinguer la persistance locale durable de l'opération complète, son attente de synchronisation et sa confirmation serveur. Ne jamais présenter l'une comme l'autre.
- **À préciser avant implémentation :** schéma de l'opération, transaction locale IndexedDB, transaction serveur, comportement en cas d'espace disque insuffisant, de corruption locale ou de rejet métier, et stratégie de reprise après crash à chaque étape.
- **Statut :** adoptée pour l'invariant produit et données ; protocole technique à concevoir et tester.


## DEC-015 — Récupération et transfert sécurisé entre appareils (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** prévoir un mécanisme de récupération ou de transfert depuis un ancien appareil, en complément de la synchronisation automatique, uniquement si sa conception permet de maîtriser les conflits et d'éviter les écrasements ou doublons ingérables.
- **Principe de sûreté :** une récupération ne remplace jamais aveuglément les données du serveur ni celles de l'appareil cible. Elle importe des opérations/données identifiées, vérifie leur provenance et leur intégrité, puis les réconcilie avec l'état existant.
- **Réconciliation :** utiliser des identifiants stables d'opération et de tentative, des versions/empreintes et des règles de fusion déjà validées (DEC-010 à DEC-014). Les éléments indépendants sont fusionnés ; les doublons sont dédupliqués ; les contradictions non résolues sont isolées pour arbitrage adulte plutôt que tranchées silencieusement.
- **Contrôle parent :** avant une restauration qui pourrait modifier l'état existant, présenter un aperçu compréhensible des éléments à importer, fusionner, ignorer ou soumettre à arbitrage. Conserver une sauvegarde/possibilité de retour arrière avant toute application destructive.
- **Sécurité :** le transfert doit être authentifié, limité à la famille/profil autorisés, protégé en confidentialité et intégrité, et ne doit pas exposer les données enfant dans un export non protégé. Les clés/secrets ne doivent pas être intégrés en clair dans l'application.
- **Limite de récupération :** aucune solution ne peut garantir la récupération de données qui n'ont été enregistrées ni sur un serveur ni dans une copie encore accessible. L'interface doit expliquer clairement cette limite.
- **Condition de livraison :** si les conflits ne peuvent pas être résolus de façon sûre et explicable, désactiver la restauration automatique et conserver les données en quarantaine jusqu'à arbitrage ; ne jamais sacrifier l'état existant pour forcer une récupération.
- **À concevoir et tester :** format d'export versionné, chiffrement et gestion des clés, authentification/réautorisation, empreintes, import idempotent, aperçu/rollback, conflits multi-appareils, perte de l'ancien appareil et tests de restauration sur environnement isolé.
- **Statut :** adoptée sous condition de faisabilité sûre ; aucun mécanisme n'est encore implémenté ni validé.


## DEC-016 — Résolution simple d'un conflit de récupération (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** lorsqu'un conflit ne peut pas être résolu automatiquement de façon sûre, l'interface ne doit pas présenter au parent une série de choix techniques ni lui demander de fusionner manuellement des champs. Elle lui propose simplement de choisir quelle version il souhaite récupérer.
- **Présentation :** identifier clairement les versions par leur appareil/source et, lorsque disponible, leur date ou période de données. Expliquer brièvement les conséquences du choix en termes compréhensibles.
- **Préservation :** le choix du parent ne doit pas détruire immédiatement la version non retenue. La conserver en sauvegarde/quarantaine récupérable jusqu'à confirmation de la restauration et expiration d'une période de sécurité à définir.
- **Portée :** cette règle concerne les conflits de récupération/restauration non résolus automatiquement. Les données indépendantes restent fusionnables automatiquement lorsqu'il est démontré que cela ne crée ni doublon ni contradiction. Ne pas fusionner des champs contradictoires en demandant au parent de les arbitrer un par un.
- **Sécurité :** avant application, vérifier l'identité de la famille/profil, l'intégrité de la version choisie et la possibilité de retour arrière. Si ces garanties ne sont pas réunies, suspendre la restauration et préserver les deux versions.
- **Statut :** adoptée comme règle UX et de résolution ; détails techniques et période de conservation à définir.


## DEC-017 — Sauvegardes de récupération invisibles par défaut (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** les sauvegardes/version de récupération sont créées et conservées automatiquement en arrière-plan, sans interface d'historique à consulter au quotidien par le parent.
- **Exception :** elles deviennent visibles uniquement lorsqu'un problème de récupération, un conflit non résolu ou une action parentale est nécessaire. L'interface présente alors les choix utiles de manière simple, conformément à DEC-016.
- **Protection :** leur création et leur rotation ne doivent jamais écraser la seule copie récupérable d'une donnée. La durée de conservation, les limites de stockage, le chiffrement et les règles de purge doivent être définis avant implémentation ; aucune suppression ne doit intervenir sans garantie qu'une copie plus récente et vérifiée existe.
- **Statut :** adoptée comme règle UX et de conservation ; politique technique à concevoir et tester.


## DEC-018 — Sauvegardes après opérations importantes et périodiques (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** déclencher une sauvegarde automatiquement après chaque opération importante qui modifie les données de l'enfant, notamment la fin d'un quiz, l'attribution d'une récompense et une modification de progression.
- **Complément :** prévoir également des sauvegardes périodiques de sécurité, afin de disposer de points de récupération même en l'absence d'une nouvelle opération importante.
- **Cohérence :** une sauvegarde de fin de quiz doit respecter l'opération logique complète définie par DEC-014 (résultat, étoiles et progression). Une sauvegarde ne doit être déclarée valide qu'après persistance durable et vérification d'intégrité.
- **Hors ligne :** les opérations importantes doivent d'abord être conservées durablement sur l'appareil ; leur sauvegarde distante reste en attente jusqu'à confirmation réelle du serveur (DEC-009). Une sauvegarde périodique ne remplace pas cette garantie.
- **Protection :** la fréquence, la rétention, les quotas, le chiffrement et la rotation doivent éviter de supprimer la seule copie récupérable. Les sauvegardes automatiques restent invisibles au parent en fonctionnement normal (DEC-017).
- **Statut :** adoptée comme règle de fonctionnement ; calendrier périodique et mécanisme technique à définir et tester.


## DEC-019 — Isolation stricte des données entre familles (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** les données d'un enfant ne sont accessibles qu'aux membres explicitement autorisés de sa famille. Aucune famille ne doit pouvoir consulter, modifier, exporter ou récupérer les données d'une autre famille.
- **Contrôle obligatoire côté serveur :** l'autorisation doit être vérifiée pour chaque lecture, écriture, synchronisation, abonnement temps réel, export, restauration et signalement. Masquer des éléments dans l'interface ou filtrer uniquement côté client ne constitue pas une protection suffisante.
- **Isolation des opérations :** chaque opération, tentative, récompense, sauvegarde et pièce de récupération doit être rattachée à une famille et à un profil autorisés. Une identité ou un profil absent, invalide ou non autorisé entraîne un refus sûr, jamais un repli vers un profil par défaut partagé.
- **Échecs et conflits :** une erreur de synchronisation, un identifiant manipulé, une requête concurrente ou un import ne doit pas permettre de franchir la frontière familiale. En cas de doute sur l'autorisation, refuser l'opération sans divulguer l'existence ni le contenu des données d'une autre famille.
- **Validation avant ouverture :** exécuter des tests d'accès croisés avec plusieurs familles et profils, sur le vrai backend et ses règles d'autorisation, couvrant lectures, écritures, abonnements, exports, restaurations, conflits et accès directs par identifiants. Les tests simulés seuls ne suffisent pas.
- **Statut :** exigence produit et sécurité adoptée ; isolation serveur réelle non encore démontrée ni validée.


## DEC-020 — Un seul compte parent par famille (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** conserver un seul compte parent responsable pour chaque famille dans Flam'Quiz. Ce compte porte la gestion de la famille et, si une offre payante est proposée, l'abonnement et les droits associés.
- **Conséquence :** ne pas créer de comptes adultes secondaires disposant de droits parentaux indépendants ou permettant de piloter séparément les fonctionnalités liées à l'abonnement. L'application doit éviter qu'un second compte puisse exercer des contrôles ou utiliser des fonctions payantes sans être autorisé par le compte titulaire.
- **Profils enfants :** plusieurs profils enfants peuvent être rattachés au compte parent, tout en restant isolés les uns des autres dans leurs données et leur progression.
- **Sécurité et facturation :** l'identité du compte parent et les droits d'abonnement doivent être vérifiés côté serveur. Les droits payants ne doivent jamais dépendre d'un simple état d'interface ou d'une valeur modifiable côté client.
- **Statut :** règle produit adoptée ; modèle de compte, récupération du compte parent et vérification des droits d'abonnement à concevoir.


## DEC-021 — Espace enfant simple et strictement isolé (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** l'espace enfant doit rester simple, limité aux fonctions nécessaires à l'utilisation pédagogique et ludique de Flam'Quiz. Il ne constitue pas un espace d'administration.
- **Fonctions exclues :** l'enfant ne peut pas gérer les comptes, les profils, les paramètres familiaux, les sauvegardes/restaurations, les droits ou l'abonnement. Il ne peut pas modifier les données d'un autre enfant.
- **Isolation entre enfants :** chaque enfant ne peut consulter que son propre espace, ses quiz, ses résultats et sa progression. Il ne peut ni consulter, ni modifier, ni supprimer les données d'un autre profil de la famille, même en manipulant l'interface ou les identifiants.
- **Changement de profil :** le passage d'un profil enfant à un autre est contrôlé par le compte parent ; aucun sélecteur libre ne doit permettre à un enfant d'ouvrir l'espace d'un frère ou d'une sœur.
- **Contrôle :** les autorisations sont imposées côté serveur et vérifiées pour chaque opération. Masquer les commandes dans l'interface ne suffit pas. Les tentatives d'accès non autorisées doivent être refusées sans divulguer les données visées.
- **Validation :** avant ouverture, tester sur le vrai backend l'isolation entre profils d'une même famille, y compris lectures, écritures, synchronisation, sauvegardes, restaurations et accès directs par identifiants. Les tests simulés seuls ne suffisent pas.
- **Statut :** règle produit et sécurité adoptée ; implémentation et validation réelle non démontrées.


## DEC-022 — Autonomie enfant et protection facultative du profil (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Autonomie :** chaque enfant doit pouvoir utiliser son espace de façon autonome pour réviser, faire des exercices et des quiz, puis consulter ses propres résultats et sa progression, sans intervention parentale à chaque session.
- **Protection facultative :** lorsque plusieurs profils enfants sont rattachés au compte parent, celui-ci peut activer pour un profil un code d'accès enfant simplifié (type PIN) afin d'éviter qu'un frère ou une sœur ouvre ou modifie son espace par inadvertance.
- **Accès libre :** cette protection n'est jamais obligatoire. Si le parent ne l'active pas, les enfants peuvent naviguer librement entre les profils selon l'organisation choisie par la famille, sans code supplémentaire.
- **Configuration :** l'activation, la désactivation et la réinitialisation du code relèvent du compte parent. Le mécanisme doit rester simple et adapté à l'usage enfant ; ne pas le présenter comme une authentification forte.
- **Limite de sécurité :** le code facultatif sert à protéger l'accès courant au profil contre les changements accidentels ou les intrusions entre enfants dans l'usage quotidien. Il ne remplace jamais l'isolation réelle des données côté serveur exigée par DEC-019 et DEC-021. Chaque enfant reste techniquement limité à ses propres données, que le code soit activé ou non.
- **Statut :** règle produit adoptée ; expérience, règles de code, récupération et protections contre les essais abusifs à concevoir et tester.


## DEC-023 — Rôle limité du parent et liberté pédagogique de l'enfant (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Rôle parent :** le compte parent sert principalement à gérer l'abonnement, supprimer un profil enfant et consulter une vue de l'utilisation et des résultats des enfants. Il encadre l'usage sans administrer la pédagogie au quotidien.
- **Pas d'interférence sur les acquis :** le parent ne dispose pas de commande permettant de modifier, corriger artificiellement ou remettre à zéro les résultats, étoiles, récompenses, niveaux acquis ou progression pédagogique de l'enfant. Une suppression de profil est une opération distincte, clairement avertie et protégée contre les erreurs ; elle ne doit pas servir de réinitialisation ordinaire.
- **Liberté de révision :** l'enfant peut choisir librement des cours, exercices et quiz de niveaux inférieurs pour revoir les bases, ou de niveaux supérieurs pour prendre de l'avance, sans être bloqué par son niveau scolaire déclaré ni par ses résultats précédents.
- **Séparation des notions :** le niveau scolaire/profil, le niveau de difficulté choisi pour une activité et la progression/résultats acquis sont des notions distinctes. Choisir un contenu d'un autre niveau ne modifie pas automatiquement le niveau scolaire du profil ni les résultats historiques.
- **Intégrité de l'historique :** les résultats et événements de progression sont conservés selon les règles de traçabilité et de synchronisation ; aucune remise à zéro parentale ou enfantine ordinaire ne doit effacer l'historique. Toute suppression de profil doit suivre une procédure dédiée, explicite et sécurisée, avec information claire sur ses conséquences.
- **Statut :** règle produit adoptée ; périmètre exact de la vue parentale, création initiale des profils et procédure de suppression/rétention à préciser avant implémentation.


## DEC-024 — Vue parentale informative et non compétitive (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** la vue parentale est un tableau de suivi informatif destiné à aider le parent à accompagner l'enfant, sans administrer sa pédagogie ni exercer de pression sur ses performances.
- **Indicateurs envisagés :** temps/fréquence d'utilisation, matières travaillées, quiz réalisés, résultats moyens et évolution dans le temps. Les indicateurs doivent être compréhensibles, contextualisés et présentés sans jugement automatique.
- **Pas de compétition familiale :** ne pas classer les frères et sœurs, comparer leurs performances entre eux, attribuer de rang ou produire des alertes culpabilisantes. Chaque enfant est suivi individuellement par rapport à son propre parcours.
- **Pas de commandes pédagogiques :** la vue parentale reste consultative et ne permet pas de modifier les résultats, niveaux, étoiles, récompenses ou progression, conformément à DEC-023.
- **Prudence des indicateurs :** distinguer moyenne des quiz, meilleur score, nombre de quiz et temps d'utilisation ; ne pas présenter une mesure partielle comme une évaluation globale de l'enfant. Respecter les règles de calcul de DEC-010 et DEC-011, et exclure les tentatives incomplètes de la moyenne conformément à DEC-012.
- **Statut :** principe UX adopté ; choix précis des indicateurs, périodes, définitions et présentation restent à concevoir et tester avec des parents.


## DEC-025 — Un profil enfant appartient à une seule famille, utilisable sur plusieurs appareils (27/12/2026)

Chaque profil enfant appartient à une seule famille. Il ne peut pas être rattaché simultanément à plusieurs familles ni partagé entre plusieurs comptes familiaux.

Le compte parent de cette famille peut être utilisé sur plusieurs appareils du foyer. L'enfant doit ainsi retrouver son propre espace et sa progression sur les appareils autorisés de la famille, avec une synchronisation cohérente entre ces appareils.

La multiplication des appareils ne crée ni nouvelle famille, ni nouveau profil, ni nouvelle identité enfant. Les autorisations restent liées au compte parent, à la famille et au profil concerné ; chaque appareil doit établir une session autorisée. Un appareil ne devient pas autorisé du seul fait qu'il connaît un identifiant de profil.

Les règles techniques d'enrôlement/révocation des appareils, de sessions simultanées, de déconnexion et de récupération restent à concevoir. La synchronisation multi-appareils doit respecter les décisions DEC-009 à DEC-019, notamment l'idempotence, les révisions, la conservation des conflits et l'isolation stricte.


## DEC-026 — Récupération automatique des données à la connexion du parent (27/12/2026)

Lorsqu'un parent se connecte avec ses identifiants sur un nouvel appareil, il retrouve les données de sa famille et les profils enfants associés à son compte, sans devoir disposer de l'ancien appareil ni effectuer un transfert manuel. Les données sauvegardées côté serveur sont rechargées et la synchronisation reprend selon les règles déjà définies.

Cette récupération reste possible tant que le parent n'a pas demandé la suppression complète des données concernées. Une demande de suppression complète doit déclencher le processus de suppression prévu ; après son achèvement et sa vérification, les données supprimées ne sont plus récupérables par une simple reconnexion. Les obligations éventuelles de conservation limitée doivent être distinguées des données restaurables par l'utilisateur.

La connexion sur un nouvel appareil ne doit jamais écraser les données du serveur avec un état local ancien ou vide. Les éventuelles données locales non synchronisées sur l'ancien appareil constituent un cas distinct : elles ne peuvent être récupérées que si elles ont été préalablement sauvegardées ou restent accessibles sur cet appareil.

Les modalités de suppression complète, délais d'exécution, sauvegardes de sécurité, rétention légale éventuelle et preuve de purge restent à spécifier. Aucune suppression ne doit être déclarée achevée tant que son périmètre et les copies concernées n'ont pas été vérifiés.


## DEC-027 — Reprise conditionnelle du travail dans Vibe et fin du gel général (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** remplacer le gel général DEC-007 par une reprise conditionnelle dans un environnement Vibe indépendant. Le développement ne doit pas rester bloqué lorsque les conditions dangereuses propres à l'ancien environnement ne sont plus présentes.
- **Ancien environnement M145 :** interdit de le réutiliser pour des opérations Git, de le réparer ou de manipuler ses six packs et ses processus. Ne pas intervenir sur PID 1 ni tenter de nettoyer arbitrairement les zombies. M144 et son worktree restent préservés, hors périmètre de reprise automatique.
- **Nouvel environnement :** Mistral peut reprendre après un contrôle initial non destructif : confirmer l'identité de l'environnement (hostname, boot_id, namespace PID si accessibles), l'espace de travail, la branche et le HEAD ; relever zombies, pids.current/pids.max et mémoire ; vérifier les modifications locales, fichiers non suivis et commits non poussés avant toute synchronisation ou opération susceptible de les écraser.
- **Préservation :** ne jamais abandonner un environnement contenant des travaux locaux utiles tant qu'ils ne sont pas sauvegardés ou préservés par une méthode vérifiée. Le nouvel environnement doit être construit à partir de références GitHub/archives vérifiées, sans réutiliser le clone partiel M145.
- **Règles de travail adaptatives :** les seuils de ressources sont des garde-fous gradués. En situation normale, les tâches documentaires, audits ciblés et développement non lourd sont autorisés. En cas de hausse des zombies ou de pression sur les ressources, réduire le parallélisme et la charge ; suspendre uniquement les opérations lourdes lorsque les seuils l'exigent. À 95 % de saturation PID, aucun nouveau travail lourd. Une hausse inexpliquée ou persistante des zombies déclenche une pause des opérations susceptibles d'aggraver le phénomène et un diagnostic non destructif.
- **Gouvernance inchangée :** une seule mission Mistral active à la fois ; attendre son rapport final avant d'en préparer une autre ; une mission doit avoir une fiche et des critères d'arrêt. Toute modification de code doit se faire sur une branche dédiée et être sauvegardée/relue sur GitHub. Pas de merge, publication, déploiement, suppression de données, changement d'hébergement ou dépense sans autorisation explicite.
- **V6 :** son extraction depuis l'archive vérifiée peut être proposée comme mission distincte dans le nouvel environnement, après les contrôles de reprise et préservation ; elle n'est pas automatiquement exécutée par cette décision.
- **Portée :** cette décision lève le gel général des nouvelles opérations dans un environnement indépendant ; elle ne lève aucune interdiction ciblée ci-dessus et n'autorise pas de reprise dans M145/M144.
- **Motif :** conserver les protections utiles sans transformer un incident localisé et non élucidé en blocage permanent de tout le projet.
- **Statut :** adoptée.


## DEC-028 — Connexion parent par e-mail/mot de passe et compte Google (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** proposer au compte parent deux méthodes : adresse e-mail et mot de passe ; connexion avec un compte Google via OAuth 2.0 / OpenID Connect.
- **Identité unique :** les deux méthodes doivent conduire au même compte parent et à la même famille lorsqu'elles sont explicitement associées et vérifiées. Aucune création ou fusion silencieuse de comptes/familles sur la seule égalité d'une adresse déclarée.
- **Récupération :** quelle que soit la méthode, la reconnexion sur un nouvel appareil recharge automatiquement les données serveur et les profils de la famille conformément à DEC-020/025/026. Google n'est pas un compte familial séparé.
- **Architecture :** couche Identity indépendante du fournisseur, capable de gérer plusieurs méthodes, sessions multi-appareils, déconnexion/révocation et récupération de compte ; autorisations familiales vérifiées côté serveur (DEC-019).
- **Déploiement progressif :** commencer l'implantation des interfaces, adaptateurs et tests locaux/simulés OAuth Google. Configuration réelle du client OAuth (console Google, identifiants, URI de redirection, domaines autorisés, secrets éventuels) et tests avec vrais comptes reportés à une phase ultérieure de tests réels.
- **Sécurité :** ne jamais intégrer de secret client dans le navigateur ; prévoir Authorization Code + PKCE lorsque adapté, validation serveur des jetons/claims (signature, issuer, audience, expiration, nonce/state et e-mail vérifié), protections CSRF/rejeu et absence de jetons/secrets dans les journaux et Git.
- **Limites :** ne choisit pas encore le fournisseur d'identité/backend, ne valide aucune configuration Google réelle et ne prouve aucune authentification opérationnelle. Aucun secret, compte réel, déploiement ou dépense autorisé.
- **Statut :** adoptée pour le produit et l'orientation d'architecture ; intégration et validation à réaliser.


## DEC-029 — Continuité de l'environnement Vibe et livraison sans Git local fragile (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** ne pas renouveler l'environnement Vibe à chaque incident, mission bloquée ou difficulté Git. Conserver l'environnement courant et débloquer le travail par des méthodes adaptées tant que son état et ses ressources le permettent.
- **Renouvellement comme dernier recours :** envisager un nouvel environnement uniquement lorsque les ressources, la stabilité ou le risque rendent réellement la poursuite du travail déraisonnable, après préservation vérifiée des travaux locaux. Les seuils adaptatifs de DEC-027 restent applicables ; une hausse de zombies impose d'abord de réduire les opérations qui en créent et de diagnostiquer sans action destructive, pas un renouvellement automatique.
- **Contournement des opérations Git locales :** dans un clone partiel où fetch/checkout échouent sur des objets promisor et où les opérations semblent corrélées à une hausse des zombies, ne pas répéter aveuglément ces commandes. Préférer une méthode de livraison qui évite les opérations Git locales, après vérification de son intégrité et de sa traçabilité.
- **Piste API GitHub :** évaluer une chaîne de livraison via GitHub API (blobs, trees, commits, refs ou Contents API) avec contrôle du SHA de départ, branche dédiée, écritures séquentielles ou commit atomique, mise à jour de référence avec contrôle de concurrence, relecture des fichiers et vérification des SHA. Ne jamais forcer une référence ni écraser un changement concurrent. Le flux API doit être qualifié avant d'être adopté comme procédure permanente.
- **Travail local :** préserver le workspace actuel ; privilégier des prototypes isolés et réversibles, sans checkout/fetch/pull/push local tant que la voie de livraison n'est pas qualifiée. Les fichiers utiles doivent être transférés et sauvegardés avec preuves vérifiables.
- **Gouvernance :** aucune fusion, publication, déploiement, suppression de données, modification d'hébergement ou dépense sans autorisation explicite. Une seule mission Mistral active à la fois.
- **Portée :** cette décision ne prétend pas résoudre INFRA-010 ni identifier la cause racine des zombies. Elle ne certifie pas encore la chaîne API GitHub ; elle ordonne de la qualifier pour débloquer le développement sans renouveler inutilement l'environnement.
- **Statut :** adoptée.


## DEC-030 — Navigation libre entre profils sans PIN et suppression parentale du PIN (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** en l'absence de PIN, les enfants peuvent librement passer d'un profil enfant à un autre au sein de leur famille. Ce parcours doit permettre à un enfant qui prend la relève devant le même écran d'ouvrir facilement son propre profil, sans intervention parentale.
- **PIN facultatif :** chaque enfant peut choisir de protéger l'ouverture de son profil par un PIN ou de ne pas en utiliser. Le PIN est une protection d'usage, pas une authentification forte.
- **Contrôle parental :** le parent peut supprimer à tout moment le PIN d'un profil depuis son espace authentifié, y compris si l'enfant a oublié son code. Cette suppression ne modifie ni ne réinitialise les données, résultats ou progressions du profil.
- **Comportement avec PIN :** lorsqu'un PIN est actif, il est demandé pour ouvrir le profil concerné. Sans PIN, le profil s'ouvre directement depuis le sélecteur familial.
- **Sécurité technique :** cette liberté d'accès entre profils de la même famille ne permet jamais d'accéder aux fonctions parentales ni aux données d'une autre famille. Les opérations restent explicitement rattachées au profil actif et les contrôles d'appartenance/autorisation sont imposés côté serveur. Le PIN ne remplace jamais ces contrôles.
- **Portée :** DEC-030 clarifie et remplace les passages contradictoires de DEC-021/DEC-022 sur le contrôle du changement de profil et l'accès aux données d'un autre enfant. Les autres exigences de sécurité et d'isolation entre familles restent applicables.
- **À préciser avant développement :** longueur du PIN, activation/modification par l'enfant, limitation des essais et récupération.
- **Statut :** adoptée ; conception et implémentation à réaliser, aucune validation technique revendiquée.


## DEC-031 — Changement libre de profil enfant et PIN facultatif (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** sur un appareil familial partagé, les enfants peuvent librement passer d'un profil enfant à un autre sans intervention du parent lorsque le profil cible n'est pas protégé par PIN. L'objectif est qu'un enfant qui prend la relève devant l'écran puisse ouvrir facilement son propre profil.
- **PIN facultatif :** chaque enfant est libre de choisir d'activer ou non un PIN pour son profil. Si un PIN est actif, son ouverture demande ce code. Le PIN est une protection d'usage quotidien, pas une authentification forte.
- **Contrôle parental :** le parent peut supprimer le PIN d'un profil à tout moment, y compris en cas d'oubli. La suppression du PIN ne supprime, ne réinitialise et ne modifie aucune donnée pédagogique.
- **Séparation des données :** le profil sélectionné détermine à quel enfant sont attribuées les nouvelles activités, résultats, récompenses et progressions. Les données restent rattachées à des profils distincts. La frontière de sécurité entre familles reste stricte et imposée côté serveur. Les fonctions de gestion familiale et parentale restent réservées au parent.
- **Arbitrage des textes antérieurs :** DEC-031 remplace les dispositions contradictoires de DEC-021 qui réservaient au parent tout changement de profil et interdisaient à un enfant d'ouvrir le profil d'un frère ou d'une sœur. DEC-021 reste applicable pour l'interdiction d'accès aux fonctions parentales, la non-modification des données d'un autre profil hors sélection explicite du profil et l'isolation des familles. DEC-022 est précisée : la navigation sans PIN est libre sur l'appareil familial ; le PIN est facultatif et le parent peut le supprimer.
- **Conséquence UX :** le sélecteur de profils doit être accessible depuis l'espace enfant, présenter clairement les profils de la famille et permettre un changement immédiat si aucun PIN n'est requis. Il ne doit pas exposer les réglages parentaux.
- **Conséquence technique :** la sélection d'un profil change le contexte d'attribution des opérations ; elle ne doit pas changer l'identité parentale ni la famille de la session. Les opérations restent liées à un identifiant de profil stable et validées côté serveur dans le périmètre familial autorisé. Les mécanismes de PIN, limitation des essais et récupération restent à concevoir et tester.
- **Statut :** décision produit adoptée ; conception technique détaillée, implémentation et validation non réalisées.


## DEC-032 — Arbitrages techniques sélection du profil et PIN (27/12/2026)

- **Demandeur :** propriétaire du projet.
- **Décision :** adopter les cinq arbitrages détaillés dans [la spécification technique sélection du profil et PIN](SPEC-TECHNIQUE-SELECTION-PROFIL-PIN.md) : vérification hybride (serveur de référence et vérification locale hors ligne sur appareils familiaux autorisés) ; PIN numérique de 4 à 6 chiffres avec confirmation, blocage de 30 secondes après cinq erreurs puis délais progressifs ; synchronisation automatique versionnée où le serveur prévaut et où un appareil hors ligne conserve le dernier état synchronisé ; suppression parentale depuis une session parentale connectée, avec confirmation et réauthentification si nécessaire, mutation confirmée par le serveur ; pause durable et reprise automatique d'un quiz lors d'un changement de profil, sans changer son attribution.
- **Conséquences :** aucune donnée pédagogique n'est supprimée lors du retrait du PIN. Un appareil hors ligne peut temporairement accepter un ancien PIN jusqu'à sa reconnexion. La session de quiz interrompue doit survivre à la fermeture/redémarrage. Les mécanismes cryptographiques, la persistance/coordination des limites d'essais et les contrats de reprise restent à concevoir et tester.
- **Limites de preuve :** décision produit/architecture documentée uniquement ; aucune fonctionnalité n'est déclarée implémentée, aucun test d'intégration, backend réel ou test multi-appareils n'est revendiqué.
- **Statut :** adoptée.


## DEC-033 — Baseline produit candidate M136/M138 et préservation de `main` (28/12/2026)

- **Demandeur :** propriétaire du projet, à la suite des arbitrages M155.
- **Décision :** M136/M138 devient la **baseline candidate de développement**. `main` reste préservée comme référence legacy.
- **Préservation :** aucun écrasement, remplacement global ou fusion automatique n'est autorisé par cette décision. Les fonctionnalités existantes doivent être conservées, corrigées et complétées progressivement ; les apports de chaque version sont examinés sans effacer ceux de l'autre.
- **Packaging préalable :** la baseline candidate doit être reconstituée dans un packaging cohérent avant toute intégration ou tout déploiement. Le fichier archivé sous `preserved/M136-M138/core/FlamQuiz-vivante.html` n'est pas, à lui seul, une application directement servable : ses ressources relatives doivent notamment être résolues et vérifiées.
- **État de preuve :** arbitrage produit/documentaire adopté. Aucun HTML n'a été modifié par DEC-033, aucun packaging complet n'est encore validé et aucun déploiement n'est autorisé.
- **Statut :** adoptée.


## DEC-034 — Récupération prioritaire du runtime de mise à jour M115 (28/12/2026)

- **Demandeur :** propriétaire du projet, à la suite des arbitrages M155.
- **Décision :** donner la priorité à la récupération des sources originales M115, notamment `update-client.js`, `sw.template.js` et le générateur de service worker associé.
- **Interdiction :** aucun remplacement silencieux et aucune reconstruction improvisée à partir des petits `sw.js` existants ou du mécanisme inline M111.
- **Si les sources sont définitivement indisponibles :** un remplacement maîtrisé nécessitera une décision explicite et distincte du propriétaire, avec périmètre, contraintes et preuves attendues.
- **Limite de la recherche M156 :** les sources n'ont pas été retrouvées dans les emplacements inspectés, mais cette recherche ne démontre pas leur disparition définitive. Une archive ou un workspace détenu par le propriétaire reste possible.
- **Statut :** adoptée ; runtime actuel inchangé et sources originales non récupérées à la clôture de M156.


## DEC-035 — Contrat commun de révision et de snapshot (28/12/2026)

- **Demandeur :** propriétaire du projet, à la suite des arbitrages M155.
- **Type :** `revision` est un `number`, entier sûr et non négatif. Son attribution est exclusivement serveur. Aucune conversion silencieuse entre chaînes et nombres n'est permise.
- **Ordre et portée :** la monotonie est stricte par agrégat et les comparaisons sont numériques, jamais lexicographiques. Les portées explicites sont l'agrégat famille `(familyId)` et l'agrégat profil `(familyId, profileId)`. `installationId` est une donnée locale et ne définit pas une portée de révision serveur.
- **Incrémentation :** la valeur initiale est `0`. Une lecture, une restauration ou un replay idempotent n'incrémente pas la révision. Une mutation durable visible, ou un conflit/rejet persisté selon le contrat, entraîne exactement un incrément dans son agrégat.
- **Atomicité serveur :** le CAS transactionnel, les contraintes d'unicité et l'écriture du reçu doivent appartenir à une même transaction atomique. Cette exigence n'est pas démontrée par les prototypes ou simulations existantes.
- **Snapshot :** il comprend explicitement `scope`, `revision`, les données canoniques et `payloadHash`.
- **Application des snapshots :** une révision inférieure est ignorée ; à même révision et même hash, il n'y a aucun changement ; à même révision mais hash différent, l'état est placé en quarantaine ; une révision supérieure valide est appliquée. Un cache local plus récent que le serveur bloque l'envoi afin d'éviter une régression.
- **Harmonisation :** cette règle arbitre l'incompatibilité entre `revision: number` dans M153 et `ServerSnapshot.revision: string` dans M149/M151 pour les contrats cibles. L'acceptation historique d'une chaîne non vide ou d'un entier par le service simulé M151 n'est pas le contrat cible. Les prototypes historiques ne sont pas modifiés rétroactivement par cette décision documentaire.
- **Portée :** DEC-031 et DEC-032 restent inchangées. DEC-035 ne tranche pas les questions métier ouvertes et ne valide ni backend réel, ni CAS distribué, ni synchronisation multi-appareils.
- **Statut :** adoptée comme contrat commun cible ; implémentation et validation réelle à réaliser.


## DEC-036 — Autorisation du chantier M153 L2 IndexedDB natif (28/12/2026)

- **Demandeur :** propriétaire du projet, à la suite des arbitrages M155.
- **Décision :** autoriser le développement d'un adaptateur IndexedDB natif et de son harness de tests dans un navigateur réel.
- **Base :** commit M153 initial restauré `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, sur une branche dédiée créée au démarrage du chantier.
- **Exclusions :** aucun raccordement HTML, backend réel, migration, OAuth, PIN ou déploiement dans cette mission L2. Le serveur scriptable simulé ne devient pas une preuve backend réel du seul fait que les tests s'exécutent dans un navigateur.
- **Séparation des preuves :** le harness L2 doit être distinct des tests L1 existants sans affaiblir leurs invariants statiques. Les 53 tests L1 historiques doivent rester verts et les nouveaux scénarios L2 doivent être réellement exécutés, sans skip.
- **État à la clôture de M156 :** autorisation adoptée, préparation des prérequis documentée, mais aucun développement L2, aucune branche L2 et aucun test applicatif L2 commencés dans M156.
- **Statut :** adoptée ; réalisation autorisée dans une mission L2 distincte, sous réserve de lever les prérequis matériels documentés dans le rapport M156.

Les questions métier suivantes restent ouvertes et ne sont pas tranchées par DEC-033 à DEC-036 : plusieurs adultes autorisés, partage des quiz, seuils de récompenses et arbitrage UX des conflits. Concernant les adultes, toute discussion doit distinguer le partage d'un même compte parent, régi par DEC-020, de l'hypothèse de plusieurs comptes adultes ; aucune de ces hypothèses n'est validée ici.
