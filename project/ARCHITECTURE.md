# Architecture Flam’Quiz — état des connaissances

## Principe

Distinguer systématiquement :
- **Architecture observée** : prouvée par le code ou la configuration consultés.
- **Architecture prototype** : démontrée uniquement dans les prototypes locaux V0–V6.
- **Architecture cible** : proposition non encore implémentée.
- **Inconnu** : information à vérifier, jamais à présenter comme garantie.

## Composants identifiés dans les prototypes

Les prototypes V0–V6 documentent progressivement :
- Worker et D1 locaux avec fixtures fictives.
- Adaptateurs legacy et tests Chromium locaux.
- Idempotence, quotas et outbox locale.
- IndexedDB, cache hors ligne et projections de compatibilité.
- Profils enfants et sessions locales (V4).
- Comptes adultes et familles locales (V5).
- Travail V6 non commité : authentification/appareil, synchronisation, révisions et conflits, avec Worker, migrations SQL et tests déclarés.

Ces prototypes ne prouvent pas que ces composants sont intégrés dans le fichier principal M136/M138 ni déployés en production.

## Garanties à établir avant ouverture

### Identité et isolation
- Authentification réelle et autorité serveur.
- Association adulte/famille/profil enfant.
- Autorisation vérifiée côté serveur pour chaque lecture et écriture.
- Absence de fuite entre comptes, familles et profils.

### Persistance et synchronisation
- Révisions serveur monotones.
- Contrôle de concurrence (CAS ou mécanisme transactionnel équivalent).
- Idempotence vérifiée côté serveur.
- Outbox locale durable et reprise après interruption.
- Gestion explicite des conflits, sans écrasement silencieux.
- Accusés de réception et erreurs visibles.

### Photos et données
- Contrôle MIME réel, taille, nombre et dimensions.
- Aucun fallback silencieux qui contourne les validations.
- Politique de rétention, transmission et suppression documentée.
- Données minimales et protection adaptée à un public enfant.

### Runtime et infrastructure
- Dépendance `window.claude` et environnement d'exécution à identifier.
- Fournisseur de persistance, quotas et limites à documenter.
- En-têtes HTTP et configuration d'hébergement à vérifier sur l'environnement réellement servi.

## Interdiction de déduire une garantie d'un prototype

Un test local, une simulation, un mock, un README ou une déclaration de test ne prouve pas une intégration réelle. Chaque garantie doit citer le code concerné et un test adapté à son niveau.


## Sortie de Claude — architecture cible indépendante (27/12/2026)

Le plan détaillé est conservé dans [PLAN-SORTIE-CLAUDE.md](PLAN-SORTIE-CLAUDE.md). L'audit Claude source est archivé dans [AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md](../reports/AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md).

L'architecture cible doit isoler l'interface de cinq contrats : Identity, QuizGenerator, Repository, SyncEngine et ReportService. Les SDK et services Claude ne doivent être appelés que derrière des adaptateurs temporaires, puis supprimés après migration et tests. L'API serveur devient l'autorité sur identité, autorisation, quotas, révisions et écritures ; le navigateur ne détient aucun secret privilégié.

Les exigences P0 comprennent CAS/révision serveur, idempotence côté serveur, conservation des conflits, fin de partie atomique, isolation famille/profil et tests multi-comptes. AUD-01/AUD-02 sont des scénarios simulés rapportés par Claude et doivent devenir des tests bloquants, sans être considérés comme validation backend réelle.


## Précisions tirées du code M136/M138 archivé

- L'outbox IndexedDB est locale au navigateur et indexée par `userId + profil`. Elle utilise des révisions locales, mais ces révisions ne sont pas vérifiées par le serveur.
- Le chemin distant fait un `set` de document complet sans CAS. La détection de conflit n'est pas appliquée à une opération encore pending ; l'ACK peut supprimer des opérations antérieures du même document. Ce mécanisme ne doit pas être repris tel quel.
- Web Locks est facultatif et le fallback n'offre pas de verrou inter-onglets. Le cycle `pagehide` ne prouve pas que l'écriture asynchrone a terminé avant fermeture.
- Le service worker présent dans l'arbre Git précache seulement le HTML. Son enregistrement par l'application M136/M138 n'est pas démontré ; le script `update-client.js` référencé est introuvable dans les arbres consultés.
- Les photos ne sont pas validées réellement par le filtre HTML `accept` ; si la conversion échoue, le fichier original peut être transmis.

Ces constats sont statiques, archivés dans [le rapport d'audit](../reports/AUDIT-STATIQUE-M136-M138-20261227.md). Ils ne prouvent pas le comportement du runtime Claude, du navigateur ou du backend. Les contrats cibles doivent fournir CAS serveur, idempotence, ACK ciblé, conservation des conflits, stockage local maîtrisé et stratégie hors ligne explicitement testée.


## Prototype indépendant V5 — référence, pas production

La branche `backup/v5-v6-export-20261225` contient un prototype V5 local avec Worker/D1, adaptateurs de compatibilité `sample/db/user`, comptes adultes, familles/profils, autorisations, export/restauration et récupération idempotente. Le Worker refuse les hôtes non loopback et toutes les données sont fictives. Le prototype ne comprend pas de synchronisation distante multi-appareils ni de résolution de conflits ; IndexedDB et exports ne sont pas chiffrés. Le cookie parent est configuré pour HTTP loopback et ne doit pas être repris tel quel en HTTPS.

V5 fournit des exemples de contrats et de tests locaux utiles à la sortie de Claude, mais aucune garantie de production. Le contenu V6 n'a pas encore été inspecté dans cette passe. Ne pas sélectionner V5 comme base finale avant comparaison V6 et M136/M138.


## Contrats cibles et critères d'acceptation — brouillon

Un document de travail formalise les responsabilités Identity, QuizGenerator, Repository, SyncEngine et ReportService, les invariants de persistance/synchronisation/isolation et les tests P0 : [CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md](CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md). Il s'agit d'une proposition non implémentée ; aucun fournisseur ou modèle de données définitif n'est choisi.


## Complément V5 — modèle de données et couverture de tests

La migration V5 impose `UNIQUE(profile_id)` dans `v5_family_members` et `v5_families` porte un seul `owner_adult_id`. Le prototype ne représente donc ni plusieurs responsables d'une même famille ni un profil partagé entre familles. À valider comme choix métier, pas à supposer.

Les cinq fichiers de tests V5 contiennent 12 cas nommés autour des sessions, familles, récupération, export/restauration et un parcours Chromium local. Aucun n'a été exécuté dans l'audit actuel. Ils ne couvrent pas le CAS/sync multi-appareils, AUD-01/AUD-02, la fin de partie atomique, le signalement accessible au parent, ni un backend distant. Voir [analyse V5](../reports/ANALYSE-STATIQUE-V5-20261227.md).


## Complément V5 — authentification adulte et restauration

Le module V5 propose PBKDF2, verrouillage des tentatives et sessions parent, mais le prototype est strictement loopback. La création de compte adulte est exposée sans session préalable et aucune vérification e-mail, invitation ou récupération de compte adulte n'a été identifiée dans les fichiers consultés. Le cookie parent est HttpOnly/SameSite=Strict mais sans Secure pour HTTP local. L'export/restauration n'apporte pas de chiffrement ni de signature cryptographique démontrée. Ces points sont documentés dans [l'analyse V5](../reports/ANALYSE-STATIQUE-V5-20261227.md) et doivent être traités avant un service public.


## V6 — moteur de synchronisation multi-appareils à reprendre en priorité

Les travaux V6 antérieurs ne se limitent pas à un simple essai : ils rapportent un moteur en couches V6→V5→V4→V3→V2→V1→V0, avec appareils, révisions, opérations, conflits, idempotence, synchronisation quiz/documents, outbox IndexedDB et reprise/résilience. Les tests annoncés couvrent navigateur, conflits, résilience et sync. Cependant, le code exact n'a pas encore été relu dans cette session et les tests n'ont pas été rejoués. L'intégration à l'interface réelle `FlamQuiz-vivante.html` utilisant `window.claude` restait incomplète ; UI de conflit, espace parent, IA photo réelle, R2 et migration restaient à faire. Les routes de lecture V6 pouvaient écrire/projeter l'état : aucune consultation de données réelles ne doit être tentée.

Voir le [dossier de reprise V6](../reports/DOSSIER-REPRISE-V6-20261227.md). V6 est désormais la piste prioritaire à récupérer et auditer, en conservant V5 comme référence famille/profil et M136/M138 comme référence produit.

## Politique produit validée — fin de quiz hors ligne (DEC-009, 27/12/2026)

Lorsqu'un quiz est terminé sans serveur disponible :

- l'application doit persister durablement le résultat en local avant de présenter la fin comme acquise ;
- le quiz peut être considéré comme terminé sur cet appareil ;
- l'état doit être explicitement affiché comme « sauvegarde distante en attente » ;
- aucun écran ne doit assimiler l'état local à une confirmation serveur ou à une synchronisation sur les autres appareils ;
- après reconnexion, l'opération doit être reprise sans doublon et ne devenir « confirmée » qu'après un accusé réel du backend ;
- un échec de persistance locale ne doit pas être présenté comme un succès.

Cette règle produit ne choisit pas encore le mécanisme de stockage ni le protocole réseau. La conception doit traiter ensemble résultat, étoiles et progression, ainsi que les conflits et la perte éventuelle de l'appareil avant synchronisation. Voir [DEC-009](DECISIONS.md#dec-009--fin-de-quiz-avec-sauvegarde-distante-en-attente-27122026).


## Politique produit validée — résolution des résultats et niveau par chapitre (DEC-010, 27/12/2026)

La synchronisation doit distinguer l'identité d'un quiz de la matière ou du chapitre auquel il appartient.

- **Même quiz sur plusieurs appareils :** dédupliquer à partir d'un identifiant stable et de sa version/empreinte, pas du titre seul. Conserver l'historique des tentatives et retenir le meilleur score comme résultat de référence pour ce quiz. Une même tentative retransmise ne compte qu'une fois.
- **Quiz différents du même chapitre :** conserver chaque évaluation séparément et calculer une moyenne au niveau du chapitre. Le meilleur score peut être affiché en complément pour valoriser les progrès, sans remplacer la moyenne.
- **Données indépendantes :** les fusionner sans arbitrage lorsqu'elles ne se contredisent pas.
- **Vraie contradiction sur une même donnée :** appliquer la règle produit de version la plus récente, sous réserve d'un ordre fiable établi par le serveur ; ne pas se fier aveuglément à l'horloge de l'appareil. Conserver une trace récupérable des versions écartées lorsque c'est pertinent.

La formule de moyenne, la pondération, les quiz incomplets, les versions de contenu et les effets sur étoiles/niveaux restent à spécifier avant implémentation. Voir [DEC-010](DECISIONS.md#dec-010--agrégation-des-résultats-par-chapitre-et-dédoublonnage-des-quiz-27122026).

### Règle de moyenne à poids égal entre quiz (DEC-011)

Pour le niveau d'un chapitre, chaque quiz distinct contribue avec le même poids, quel que soit son nombre de questions. Chaque résultat est converti en pourcentage (score obtenu / score maximal applicable), puis la moyenne arithmétique des pourcentages des quiz distincts est calculée. Ainsi, un quiz de 8 questions ne pèse pas moins qu'un quiz de 20 questions.

Cette agrégation s'effectue après dédoublonnage des événements/tentatives synchronisés. Une retransmission idempotente ne crée jamais une évaluation supplémentaire. Plusieurs tentatives d'un même quiz sont traitées selon DEC-010 : historique conservé et meilleur résultat de référence pour ce quiz ; elles ne sont pas assimilées à plusieurs quiz distincts dans la moyenne du chapitre. Le meilleur score peut être affiché séparément de la moyenne.

Les quiz incomplets, abandonnés, les changements majeurs de contenu, les barèmes non comparables et l'évolution du score de référence après une nouvelle tentative doivent être définis dans les critères d'acceptation avant implémentation.


## Politique produit validée — tentatives incomplètes (DEC-012, 27/12/2026)

Une tentative interrompue ou abandonnée reste consultable dans l'historique, mais ne participe pas à la moyenne du chapitre tant que le quiz n'est pas terminé. Elle doit être distinguée d'un quiz terminé localement dont la synchronisation distante est en attente (DEC-009). Seules les tentatives terminées et valides contribuent au résultat de référence du quiz et à la moyenne à poids égal définie par DEC-010/DEC-011.

Si la reprise est proposée, elle doit continuer la même tentative sans dupliquer les réponses déjà enregistrées ni créer artificiellement une nouvelle évaluation. Les règles précises de reprise, d'abandon, d'expiration et de conservation restent à concevoir. La persistance locale d'une tentative incomplète ne doit jamais être confondue avec une validation distante.

Voir [DEC-012](DECISIONS.md#dec-012--traitement-des-tentatives-de-quiz-incomplètes-27122026).


## Politique produit validée — préservation des récompenses (DEC-013, 27/12/2026)

Les étoiles, badges et récompenses légitimement acquis par l'enfant ne doivent pas disparaître à la suite de la réception d'un snapshot ancien ou d'une synchronisation hors ordre. Le modèle cible doit préserver les attributions par événements stables et idempotents, conserver leur provenance et empêcher qu'une retransmission crée une récompense en double. Les projections d'affichage peuvent être recalculées, mais une donnée ancienne ne peut pas annuler silencieusement une attribution acquise.

Cette règle n'autorise pas à fusionner aveuglément toutes les valeurs par maximum : préférences, états temporaires, corrections adultes et autres données réversibles doivent avoir leurs propres règles. Toute correction exceptionnelle d'une attribution erronée doit être autorisée, traçable et distincte d'une synchronisation ordinaire.

Voir [DEC-013](DECISIONS.md#dec-013--préservation-des-récompenses-et-de-la-progression-acquises-27122026).


## Politique produit validée — atomicité de fin de quiz (DEC-014, 27/12/2026)

Le résultat, les étoiles attribuées et la progression issue d'une fin de quiz constituent une seule opération logique. En local, l'opération complète doit être persistée durablement avant d'annoncer que le quiz est terminé sur l'appareil. Hors ligne, elle reste explicitement en attente de synchronisation (DEC-009). Côté serveur, son application doit être atomique ou offrir une garantie transactionnelle équivalente : aucun état partiel ne doit être validé.

Chaque opération doit avoir un identifiant stable et être idempotente. Une reprise après timeout, crash ou reconnexion ne doit pas appliquer deux fois les récompenses ni créer plusieurs résultats. L'accusé de réception distant ne peut confirmer que l'opération complète a été appliquée de façon cohérente. Les détails de transaction IndexedDB, transaction serveur et reprise après crash restent à concevoir et à tester.

Voir [DEC-014](DECISIONS.md#dec-014--atomicité-logique-de-fin-de-quiz-27122026).


## Politique produit validée — récupération sécurisée entre appareils (DEC-015, 27/12/2026)

Un mécanisme de récupération/transfert depuis un ancien appareil peut compléter la synchronisation automatique, mais seulement s'il ne remplace jamais aveuglément l'état du serveur ou de l'appareil cible. L'import doit être versionné, authentifié, vérifié en intégrité et idempotent ; les opérations/tentatives sont identifiées de façon stable et réconciliées selon DEC-010 à DEC-014. Les données indépendantes sont fusionnées, les doublons dédupliqués et les contradictions non résolues mises en attente d'arbitrage adulte. Avant une opération potentiellement destructive, le parent doit disposer d'un aperçu et d'une possibilité de retour arrière.

Les données enfant exportées doivent être protégées en confidentialité et intégrité. Si la réconciliation sûre n'est pas possible, l'import automatique est suspendu et les éléments sont isolés : aucune donnée existante ne doit être écrasée pour forcer la récupération. Il faut expliquer qu'une donnée qui n'a été sauvegardée nulle part et dont aucune copie n'est accessible ne peut pas être récupérée.

Cette capacité est une exigence conditionnelle, non une fonction implémentée. Le format, le chiffrement, la gestion des clés, l'authentification, l'aperçu, le rollback et les scénarios de conflit doivent être conçus et testés sur environnement isolé avant toute activation.

Voir [DEC-015](DECISIONS.md#dec-015--récupération-et-transfert-sécurisé-entre-appareils-27122026).


## Résolution simple des conflits de récupération (DEC-016, 27/12/2026)

Si un conflit ne peut pas être résolu automatiquement de façon sûre, ne pas demander au parent de fusionner manuellement des champs ou de choisir parmi de nombreuses options techniques. Lui proposer simplement de choisir la version qu'il souhaite récupérer, avec une identification claire de la source/appareil et de la période concernée. Expliquer brièvement les conséquences.

La version non retenue doit rester préservée dans une sauvegarde/quarantaine récupérable ; le choix ne doit pas la détruire immédiatement. Les données indépendantes peuvent être fusionnées automatiquement uniquement lorsque leur indépendance et l'absence de doublon/contradiction sont établies. Si identité, intégrité ou retour arrière ne peuvent pas être garantis, suspendre la restauration et conserver les deux versions.

Voir [DEC-016](DECISIONS.md#dec-016--résolution-simple-dun-conflit-de-récupération-27122026).


## Sauvegardes de récupération invisibles par défaut (DEC-017, 27/12/2026)

Les versions/sauvegardes de récupération sont créées et conservées automatiquement en arrière-plan. Le parent n'a pas à consulter un historique au quotidien. Elles ne deviennent visibles que lorsqu'un conflit, un échec de récupération ou une action parentale est nécessaire ; l'interface reste alors simple et suit DEC-016.

La rotation et la purge ne doivent jamais supprimer la seule copie récupérable. Durée de conservation, quotas, chiffrement et critères de purge restent à définir et à tester avant implémentation. Une sauvegarde ne peut être considérée comme récupérable qu'après vérification de son intégrité.

Voir [DEC-017](DECISIONS.md#dec-017--sauvegardes-de-récupération-invisibles-par-défaut-27122026).


## Sauvegardes après opérations importantes et périodiques (DEC-018, 27/12/2026)

Déclencher une sauvegarde automatique après chaque opération importante modifiant les données de l'enfant, notamment fin de quiz, attribution de récompense et modification de progression. Ajouter des sauvegardes périodiques de sécurité pour créer des points de récupération même lorsqu'aucune opération importante récente n'a eu lieu.

La sauvegarde d'une fin de quiz doit porter sur l'ensemble cohérent résultat + étoiles + progression (DEC-014). Une sauvegarde n'est valide qu'après persistance durable et vérification d'intégrité. Hors ligne, la copie locale durable précède la synchronisation distante ; l'état distant reste en attente jusqu'à confirmation serveur (DEC-009). Les sauvegardes automatiques restent invisibles en fonctionnement normal (DEC-017), et leur rotation ne doit jamais supprimer la seule copie récupérable.

Le calendrier périodique, la rétention, les quotas, le chiffrement et les mécanismes de vérification restent à concevoir et tester.

Voir [DEC-018](DECISIONS.md#dec-018--sauvegardes-après-opérations-importantes-et-périodiques-27122026).


## Isolation stricte des données entre familles (DEC-019, 27/12/2026)

Les données d'un enfant ne sont accessibles qu'aux membres explicitement autorisés de sa famille. Aucune famille ne doit pouvoir lire, modifier, exporter ou récupérer les données d'une autre. Cette frontière est imposée et vérifiée côté serveur pour chaque lecture, écriture, synchronisation, abonnement temps réel, export, restauration et signalement ; un simple filtrage d'interface ou côté client est insuffisant.

Toutes les opérations et sauvegardes sont liées à une famille et à un profil autorisés. Une identité/profil invalide ou non autorisé provoque un refus sûr, sans repli vers un profil par défaut partagé. Les erreurs, accès directs par identifiants, imports et conflits ne doivent jamais divulguer les données d'une autre famille.

Avant ouverture à d'autres familles, des tests d'accès croisés doivent être exécutés sur le vrai backend, couvrant toutes les opérations et les chemins directs. Les simulations seules ne constituent pas une validation. À ce jour, cette exigence est adoptée mais l'isolation serveur réelle n'est pas démontrée.

Voir [DEC-019](DECISIONS.md#dec-019--isolation-stricte-des-données-entre-familles-27122026).


## Un seul compte parent par famille (DEC-020, 27/12/2026)

Chaque famille dispose d'un seul compte parent responsable. Si un abonnement payant existe, il est rattaché à ce compte et les droits correspondants sont vérifiés côté serveur. Aucun compte adulte secondaire ne dispose de droits parentaux indépendants permettant de piloter séparément les fonctions liées à l'abonnement. Plusieurs profils enfants peuvent être rattachés au compte parent, avec séparation stricte de leurs données et progressions.

La récupération du compte parent et la vérification des droits d'abonnement restent à concevoir. Les droits payants ne doivent jamais reposer uniquement sur l'interface ou une valeur contrôlable côté client.

Voir [DEC-020](DECISIONS.md#dec-020--un-seul-compte-parent-par-famille-27122026).


## Espace enfant simple et isolé (DEC-021, 27/12/2026)

L'espace enfant est une interface d'utilisation pédagogique et ludique, pas un espace d'administration. Il expose uniquement les fonctions nécessaires pour jouer, apprendre et consulter sa propre progression. La gestion des comptes, profils, paramètres familiaux, sauvegardes/restaurations, droits et abonnement reste réservée au compte parent.

Chaque profil enfant est isolé : un enfant ne peut ni consulter, ni modifier, ni supprimer les quiz, résultats ou progressions d'un autre enfant de la même famille. Le changement de profil est contrôlé par le parent ; un enfant ne dispose pas d'un sélecteur libre lui permettant d'ouvrir l'espace d'un frère ou d'une sœur.

Cette séparation doit être imposée côté serveur sur chaque lecture, écriture, synchronisation, sauvegarde et restauration. Masquer des éléments dans l'interface n'est pas une mesure de sécurité suffisante. Toute identité/profil invalide ou non autorisé entraîne un refus sûr. Avant ouverture, des tests réels sur le backend doivent tenter les accès croisés entre profils d'une même famille, y compris par identifiants directs ; les simulations seules ne suffisent pas.

Voir [DEC-021](DECISIONS.md#dec-021--espace-enfant-simple-et-strictement-isolé-27122026).


## Autonomie enfant et protection facultative du profil (DEC-022, 27/12/2026)

L'enfant doit pouvoir réviser, faire ses exercices et quiz, puis consulter ses résultats et sa progression de manière autonome, sans intervention du parent à chaque utilisation.

Pour les familles ayant plusieurs profils enfants, le parent peut activer individuellement un code simplifié (type PIN) sur un profil afin de limiter les ouvertures ou modifications accidentelles par un frère ou une sœur. Ce code est facultatif : lorsqu'il n'est pas activé, la navigation entre profils peut rester libre, sans étape de saisie supplémentaire.

Le parent contrôle l'activation, la désactivation et la réinitialisation. Le code est une protection d'usage quotidienne, pas une authentification forte ni une frontière de sécurité. L'isolation des données entre profils doit toujours être garantie côté serveur, indépendamment du réglage du code (DEC-019 et DEC-021). L'interface enfant ne doit pas exposer les fonctions d'administration parentale.

Voir [DEC-022](DECISIONS.md#dec-022--autonomie-enfant-et-protection-facultative-du-profil-27122026).


## Rôle limité du parent et liberté pédagogique de l'enfant (DEC-023, 27/12/2026)

L'espace parent est volontairement limité à la gestion de l'abonnement, à la suppression de profils enfants et à une vue de leur utilisation et de leurs résultats. Le parent encadre l'usage, mais n'administre pas les résultats ou les niveaux pédagogiques de l'enfant au quotidien.

Aucune commande parentale ordinaire ne permet de remettre à zéro, modifier ou réécrire les résultats, étoiles, récompenses, niveaux acquis ou progression. La suppression d'un profil est une action distincte, explicitement confirmée et protégée ; elle ne constitue pas un outil de remise à zéro. Les règles de conservation et les conséquences de suppression doivent être définies clairement avant implémentation.

L'enfant choisit librement les contenus à travailler : niveaux inférieurs pour réviser les bases ou niveaux supérieurs pour s'avancer. Le niveau scolaire déclaré, le niveau de difficulté choisi pour une activité et les résultats/progrès acquis sont des données distinctes. Choisir un contenu plus facile ou plus avancé ne doit pas réécrire le profil ni effacer/modifier l'historique des résultats.

La vue parentale est consultative : elle permet de suivre l'utilisation et les résultats, sans donner de commandes d'intervention pédagogique. Le périmètre précis des indicateurs affichés reste à définir.

Voir [DEC-023](DECISIONS.md#dec-023--rôle-limité-du-parent-et-liberté-pédagogique-de-lenfant-27122026).


## Vue parentale informative et non compétitive (DEC-024, 27/12/2026)

La vue parentale présente des informations utiles à l'accompagnement, sans outil d'intervention pédagogique : temps/fréquence d'utilisation, matières travaillées, quiz réalisés, résultats moyens et évolution dans le temps. Les indicateurs doivent être contextualisés et ne pas émettre de jugement automatique sur l'enfant.

Ne pas classer les frères et sœurs, comparer leurs performances entre eux ni attribuer de rang. Chaque enfant est présenté individuellement selon son propre parcours. Cette vue reste consultative et ne permet pas de modifier les résultats, niveaux, étoiles, récompenses ou progression (DEC-023).

Les mesures doivent être clairement distinguées : nombre de quiz, résultats moyens, meilleur score et temps d'utilisation ne représentent pas la même chose. La moyenne suit DEC-010 et DEC-011 (chaque quiz distinct du chapitre a le même poids après conversion en pourcentage) ; les tentatives incomplètes sont exclues conformément à DEC-012. Les périodes, définitions et indicateurs précis restent à concevoir et à valider avec des parents.

Voir [DEC-024](DECISIONS.md#dec-024--vue-parentale-informative-et-non-compétitive-27122026).


## Politique produit validée — un profil par famille, plusieurs appareils du foyer (DEC-025)

Un profil enfant appartient à une seule famille. Il n'est pas partagé entre plusieurs familles. En revanche, le compte parent de cette famille peut être utilisé sur plusieurs appareils du foyer : l'enfant doit retrouver son profil et sa progression sur chacun des appareils autorisés.

Un appareil supplémentaire ne crée pas une nouvelle famille ou un nouveau profil. L'accès dépend d'une session autorisée rattachée au compte parent, à la famille et au profil ; la connaissance d'un identifiant de profil ne suffit jamais à obtenir l'accès.

La conception technique doit prévoir les sessions simultanées, l'enrôlement et la révocation d'un appareil, la déconnexion, ainsi que la synchronisation multi-appareils conforme aux règles de révision, d'idempotence, de conflit et d'isolation déjà définies. Ces mécanismes ne sont pas déclarés implémentés par cette décision.


## Politique produit validée — récupération des données par reconnexion du parent (DEC-026)

Sur un nouvel appareil, le parent se connecte avec ses identifiants et retrouve les données de sa famille et les profils enfants associés, sans transfert manuel ni accès à l'ancien appareil. Le serveur constitue la source de récupération ; le nouvel appareil ne doit jamais remplacer son état par un cache local vide ou ancien. Après authentification et autorisation, il recharge l'état distant puis reprend la synchronisation selon les contrats Repository et SyncEngine.

Cette récupération reste disponible tant qu'une demande de suppression complète n'a pas été exécutée. Une suppression complète achevée rend les données supprimées non récupérables par simple reconnexion. Les copies de sauvegarde, délais de purge et éventuelles obligations légales de conservation doivent être traités explicitement et ne doivent pas être présentés comme des données restaurables par le parent.

Les données non synchronisées qui n'existent que sur l'ancien appareil ne peuvent pas être garanties récupérables par une connexion sur un nouvel appareil. Elles doivent être signalées comme un état distinct et ne peuvent être récupérées que si une copie accessible existe.

Cette décision ne choisit pas encore la procédure technique de suppression ni les durées de rétention ; elle ne vaut pas preuve d'implémentation.


## Contrat commun de révision — DEC-035 (28/12/2026)

DEC-035 fixe désormais la règle cible commune aux prototypes et aux futurs adaptateurs : `revision` est un `number`, entier sûr et non négatif, attribué seulement par le serveur. La monotonie stricte et la comparaison numérique sont définies par agrégat famille `(familyId)` ou profil `(familyId, profileId)` ; `installationId` reste local. Un snapshot porte `scope`, `revision`, les données canoniques et `payloadHash`.

Le CAS, les contraintes d'unicité et le reçu doivent être atomiques côté serveur. Les lectures, restaurations et replays idempotents n'incrémentent pas ; une mutation durable visible ou un conflit/rejet persisté entraîne exactement un incrément. Les snapshots inférieurs sont ignorés, les égalités de révision sont distinguées par `payloadHash` et un cache local plus récent bloque l'envoi. Aucune conversion silencieuse entre chaînes et nombres n'est acceptée.

Cette section ne crée pas un contrat concurrent : elle renvoie à [DEC-035](DECISIONS.md#dec-035--contrat-commun-de-révision-et-de-snapshot-28122026) et au complément opérationnel des [contrats cibles](CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md#règle-commune-de-révision-et-de-snapshot--dec-035). Il s'agit d'une décision de conception, pas d'une preuve de CAS distribué, de backend réel ou de synchronisation multi-appareils. DEC-031 et DEC-032 sont inchangées.

