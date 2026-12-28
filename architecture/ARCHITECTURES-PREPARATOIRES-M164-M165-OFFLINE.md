# Architectures préparatoires — récupération, identité et fonctionnement hors ligne

> Document de travail préparatoire, non normatif. Il ne remplace pas les décisions DEC existantes et ne vaut pas validation d'architecture. À reprendre, corriger et compléter par Vibe après M163. Aucun choix définitif de fournisseur de stockage, d'hébergement, de chiffrement ou de politique de rétention n'est effectué ici.

## Objectif

Préparer les architectures des chantiers qui peuvent avancer en parallèle de M163 sans modifier ses fichiers ni ses branches. Les trois sujets partagent des frontières de sécurité et des contrats, mais doivent rester séparés pour limiter le couplage :

1. sauvegarde, transfert et restauration familiale (DEC-015 à DEC-019) ;
2. identité parentale et gestion des appareils (DEC-020, DEC-032 et arbitrages Identity M149/M151) ;
3. bootstrap et reprise locale hors ligne (DEC-009, DEC-012, DEC-032).

La baseline applicative actuelle est la branche `feature/m161-m136-baseline` au moment de la préparation. M163 peut modifier le packaging et les points d'intégration : Vibe devra revalider les chemins, contrats et hypothèses sur son HEAD réel avant toute implémentation.

---

# A. Architecture candidate — sauvegarde, transfert et restauration (futur M165)

## A1. Séparer les trois fonctions

- **Synchronisation** : transporte les mutations courantes entre appareils et résout les CAS/conflits.
- **Sauvegarde** : conserve une copie durable, cohérente, vérifiable et indépendante de l'état courant.
- **Restauration/transfert** : importe une copie ou un ensemble d'opérations après authentification, inspection, vérification et réconciliation.

Une copie de snapshot calculée à la demande depuis les tables actives n'est pas, à elle seule, une sauvegarde indépendante. Une sauvegarde dans les mêmes tables mutables, soumise aux mêmes suppressions et erreurs, n'offre pas une protection suffisante contre la corruption logique ou la suppression propagée.

## A2. Couches proposées

### 1. Capture cohérente côté backend

Introduire un contrat applicatif de type `BackupCoordinator` qui :
- reçoit un événement métier confirmé (fin de quiz atomique, récompense/progression, modification de profil ou de données) ;
- ne capture qu'après commit de la transaction métier ;
- associe le point de sauvegarde à un identifiant d'événement/transaction et à une révision familiale/profil ;
- rend la capture idempotente ;
- déclenche une sauvegarde périodique même en l'absence de mutation importante ;
- ne bloque pas la confirmation d'une opération pédagogique si la sauvegarde asynchrone échoue, mais expose l'échec à la supervision et retente selon une politique bornée.

La sauvegarde d'une fin de quiz doit correspondre à l'état atomique résultat + récompense + projection (DEC-014/018), jamais à un état intermédiaire.

### 2. Sérialisation canonique et manifeste

Produire un paquet versionné contenant :
- version de format et version de schéma ;
- identifiant de famille et périmètre (famille entière ou profil) ;
- révisions des agrégats inclus ;
- date de création serveur et identifiant de capture ;
- inventaire des objets inclus avec taille et empreinte cryptographique ;
- provenance et référence à l'événement/point de capture ;
- empreinte globale du manifeste.

La sérialisation doit être déterministe pour un même contenu logique. Les identifiants de famille/profil ne doivent pas être considérés comme preuve d'autorisation : l'autorisation est vérifiée séparément côté serveur.

### 3. Stockage indépendant et catalogue

Définir un port `BackupObjectStore` et un adaptateur fournisseur configurable. Le stockage de sauvegarde doit être privé, non listable publiquement, protégé contre l'écrasement et la suppression accidentelle, et disposer d'une séparation d'accès par rapport aux tables opérationnelles.

Conserver un catalogue minimal côté base opérationnelle : identifiant de capture, famille, portée, révisions, état (pending/verified/failed/expired), emplacement opaque, taille, empreinte, dates et statut de rétention. Le catalogue ne doit pas contenir le contenu pédagogique en clair.

Ne pas figer le fournisseur à ce stade. Vibe devra comparer les garanties réellement disponibles (versioning/immutability, chiffrement, durabilité, suppression, coûts, restauration) et expliciter si le stockage est dans le même domaine de panne que la base principale.

### 4. Confidentialité et clés

- Chiffrement en transit et au repos obligatoire.
- Ne jamais intégrer de clé maître, secret service-role ou clé de chiffrement dans le client.
- Définir une stratégie de gestion/rotation/récupération des clés avant de promettre une restauration.
- Examiner séparément le chiffrement applicatif des objets et le chiffrement fourni par le stockage.
- Ne pas exporter de PIN brut, mot de passe, jeton de session, refresh token, secret OAuth ou credential d'appareil.
- Les données sensibles de vérification PIN ne doivent être restaurées que selon une décision de sécurité explicite ; option conservatrice à étudier : exiger une réinitialisation du PIN après restauration plutôt que transférer un vérificateur sans maîtrise de ses clés.
- Les identités d'authentification, sessions et appareils actifs sont des données de contrôle de sécurité, pas des données pédagogiques à restaurer aveuglément. Après restauration, les sessions doivent être révoquées/renouvelées et les appareils réautorisés selon une procédure explicite.

### 5. Rétention et rotation

La politique de rétention doit être définie avant toute purge. Elle doit combiner :
- conservation des derniers points de sauvegarde vérifiés ;
- points périodiques plus espacés ;
- points pré-opérationnels avant restauration ou migration ;
- protection contre la suppression de la dernière copie vérifiée ;
- quotas et alertes de capacité ;
- purge traçable, idempotente et autorisée seulement après contrôle qu'une copie plus récente est durable et vérifiée.

La fréquence, les quotas, la durée de conservation et les coûts restent à arbitrer après mesure de la taille réelle des données et comparaison des fournisseurs.

## A3. Parcours de restauration/transfert

1. Authentifier le compte parent et réautoriser l'action sensible.
2. Vérifier l'appartenance de la famille et le périmètre demandé côté serveur.
3. Charger le manifeste et vérifier format, intégrité, provenance et compatibilité de schéma.
4. Construire un aperçu sans écriture : éléments nouveaux, identiques, contradictoires, ignorés et non pris en charge.
5. Réconcilier automatiquement uniquement les éléments dont l'identité et l'idempotence sont démontrées (DEC-010 à DEC-014).
6. Pour les contradictions non résolues, appliquer DEC-016 : choix simple de la version/source par le parent ; ne pas lui demander de fusionner champ par champ.
7. Avant application, capturer et vérifier un point de retour arrière de l'état courant.
8. Appliquer dans une transaction ou une procédure par lots avec journal de reprise, sans exposition d'état partiel comme état final.
9. Vérifier les invariants après restauration : isolation famille/profil, révisions monotones, références quiz/version, tentatives/récompenses cohérentes, projection reconstruite.
10. Confirmer l'opération et conserver l'ancienne version en quarantaine pendant la période de sécurité.

En cas d'échec à une étape, ne pas forcer l'application : préserver les deux versions et présenter une erreur compréhensible.

## A4. Modèle de données conceptuel (à valider avec le schéma réel)

- `backup_captures` : métadonnées des captures, état et portée.
- `backup_objects` : objets/segments d'une capture, ordre, taille, empreinte et référence opaque au stockage.
- `backup_restore_jobs` : demande de restauration, acteur, réauthentification, source, aperçu, état et résultat.
- `backup_restore_items` : décisions de réconciliation par identifiant stable, sans recopier inutilement les contenus.
- `backup_retention_events` : journal d'expiration/purge et preuve que la règle de conservation est respectée.

Noms indicatifs seulement. Éviter de créer une table par profil si un modèle d'agrégat versionné peut être conservé. Chaque ligne doit porter une famille propriétaire et être protégée par contrôle serveur explicite et/ou RLS correctement testé.

## A5. Tests d'acceptation indispensables

- sauvegarde créée uniquement après commit métier ;
- répétition du même événement sans doublon ;
- crash avant/après écriture objet et avant/après mise à jour catalogue ;
- objet tronqué, empreinte incorrecte, manifeste malformé ;
- restauration sur base isolée et comparaison de l'état logique ;
- restauration interrompue puis reprise idempotente ;
- conflits multi-appareils et révisions obsolètes ;
- refus d'accès croisé famille/profil, y compris par identifiant deviné ;
- purge impossible si elle supprime la seule copie récupérable ;
- secrets et jetons absents du paquet ;
- simulation d'indisponibilité du stockage et capacité/quota atteint.

Niveaux : L1 logique, L2 navigateur si parcours UI, L3 backend local réel, et test de restauration isolée avec données synthétiques. Ne pas annoncer une sauvegarde de production avant test réel du fournisseur retenu.

---

# B. Architecture candidate — identité parentale et appareils (futur M164)

## B1. Source d'identité unique

Le compte parent reste l'identité responsable de la famille (DEC-020). Les fournisseurs de connexion (e-mail/mot de passe, Google OAuth) sont des méthodes d'authentification rattachées à cette identité, pas des familles distinctes.

Réutiliser les abstractions M149/M151 lorsqu'elles sont adaptées, mais vérifier leur intégration réelle au runtime Supabase actuel. Ne pas supposer que le prototype M149 est déjà branché.

## B2. Parcours Google OAuth

- Utiliser le flux OAuth/OIDC PKCE du fournisseur d'authentification, avec callback contrôlé et validation du retour.
- Pour une connexion Google initiale, résoudre l'identité fournisseur vers le compte parent existant sans créer silencieusement une seconde famille.
- Pour lier Google depuis une session parentale existante, exiger une session active et une réauthentification appropriée ; vérifier explicitement les contraintes de linking du fournisseur.
- Ne jamais fusionner deux comptes/familles sur la seule égalité d'adresse e-mail.
- Prévoir collisions, fournisseur déjà lié à un autre compte, annulation, callback invalide, replay et déliaison.
- Ne jamais laisser le compte sans méthode de connexion récupérable (règle de dernière identité M149).
- Configuration fournisseur, redirect URI et secrets restent hors du dépôt ; vrais tests Google reportés jusqu'à configuration autorisée.

## B3. Registre des appareils

Contrat backend à compléter :
- lister les appareils du compte parent authentifié ;
- retourner identifiant opaque, libellé, état, date de dernière activité serveur et indicateur appareil courant ;
- révoquer un appareil et toutes ses sessions dans une transaction ;
- révoquer toutes les sessions/appareils ;
- ne jamais exposer les appareils d'un autre compte ;
- journaliser l'acteur, la cible et l'issue de la révocation sans stocker de secrets.

Interface parentale « Mes appareils » : liste courte, révocation avec confirmation, explication claire qu'un appareil déconnecté ne reçoit la révocation qu'à sa prochaine connexion.

## B4. Appareil hors ligne révoqué

Un serveur ne peut pas pousser une révocation à un appareil déconnecté. Il faut donc distinguer :
- révocation enregistrée côté serveur immédiatement ;
- blocage obligatoire au prochain contact réseau ;
- capacité locale hors ligne résiduelle, limitée par une politique de durée/autorisation préalablement définie.

Ne pas prétendre à une révocation instantanée hors ligne. Faire arbitrer la fenêtre maximale d'utilisation offline après révocation et les actions sensibles autorisées localement.

## B5. Tests

- même compte parent via e-mail puis Google : même famille ;
- Google déjà lié à un autre compte : refus sûr, aucune fusion implicite ;
- collision d'adresse e-mail ;
- linking/unlinking et protection de la dernière identité ;
- callback OAuth altéré/rejoué ;
- listing et révocation appareil individuel/global ;
- appareil courant et sessions multiples ;
- appareil révoqué reconnecté ; appareil révoqué resté offline ;
- isolation entre deux comptes/familles sur backend réel.

---

# C. Architecture candidate — bootstrap et reprise hors ligne (chantier dédié)

## C1. Problème à résoudre

Le mode hors ligne ne dépend pas seulement du stockage local du PIN ou de la session de quiz. Au démarrage, l'application doit pouvoir retrouver un contexte familial déjà autorisé sans exiger immédiatement un aller-retour serveur. Si le bootstrap échoue avant l'écran de sélection de profil, le PIN local et la reprise de quiz restent inaccessibles.

## C2. Bootstrap en deux phases

1. **Bootstrap local sûr** : lire un dernier snapshot familial signé/validé et son marqueur d'appareil autorisé, puis présenter uniquement le contexte local déjà synchronisé et non expiré selon la politique retenue.
2. **Réconciliation réseau** : dès que le réseau est disponible, vérifier session, état de l'appareil, révocation, révision serveur et PIN ; appliquer les mises à jour serveur avant toute mutation locale concurrente.

Le snapshot local ne devient jamais une autorité pour créer une famille, réactiver un appareil révoqué ou écraser une révision serveur plus récente.

## C3. État local minimal

À étudier :
- identifiant opaque d'installation/appareil ;
- famille/profils synchronisés et leur dernière révision connue ;
- dernier état PIN synchronisé, versionné et protégé ;
- état durable d'une session de quiz en cours (profil, quiz/version, réponses déjà validées, opération stable) ;
- outbox des opérations en attente et reçus confirmés ;
- marqueur de dernière validation serveur et politique d'expiration.

Ne pas conserver localement les mots de passe, tokens OAuth ou secrets serveur. Les jetons de session suivent les mécanismes sécurisés du fournisseur et doivent être invalidés à la révocation.

## C4. Règles de conflit

- serveur prévaut pour PIN, révocation, statut de profil et version de famille dès reconnexion ;
- appareil offline conserve uniquement le dernier état serveur connu et ses opérations locales durables ;
- opérations offline identifiées de façon stable, synchronisées idempotemment ;
- ne pas faire confiance à l'horloge client pour attribuer une date récompense ; conserver la règle de crédit au jour de réception serveur tant qu'un protocole offline vérifiable n'a pas été adopté ;
- une révocation ou suppression parentale confirmée côté serveur ne peut pas être écrasée par une ancienne copie locale.

## C5. Scénario d'acceptation de bout en bout

1. Connexion parentale et synchronisation complète.
2. Ouvrir un profil enfant, déverrouiller le PIN et commencer un quiz.
3. Couper le réseau, fermer complètement le navigateur/app.
4. Relancer hors ligne : retrouver le contexte familial et reprendre le quiz sur le bon profil.
5. Terminer un quiz offline : conserver l'opération dans l'outbox sans récompense serveur prétendue.
6. Rétablir le réseau : synchroniser une seule fois, récupérer le reçu serveur et mettre à jour le snapshot.
7. Répéter avec changement de PIN, suppression parentale, appareil révoqué et état familial plus récent côté serveur.

Le test doit distinguer appareil connu, appareil inconnu et appareil révoqué. La durée maximale d'accès offline et le comportement si la dernière validation serveur est trop ancienne restent à arbitrer.

---

# D. Ordre de dépendance proposé

1. **M163** : terminer packaging et intégration M136/M138 ; revalider les points d'entrée et les contrats réels.
2. **M164 identité/appareils** : peut avancer indépendamment après vérification des API et du modèle compte/famille ; nécessaire pour sécuriser les opérations de restauration.
3. **M165 sauvegarde/transfert/restauration** : dépend des identifiants stables, des agrégats et des règles d'autorisation ; commencer par le contrat et le prototype stockage, puis intégration.
4. **Bootstrap offline** : dépend de la politique de session/appareil/PIN et des contrats de synchronisation ; tester après stabilisation M164 et du packaging.
5. **Mises à jour/cache et récupération M115** : chantier distinct, ne pas copier l'ancien service worker sans valider le packaging courant.

## Règles de reprise par Vibe

- Ce document est une proposition de travail, pas une décision utilisateur nouvelle.
- Relire les décisions DEC citées et les sources de la branche runtime à jour avant développement.
- Vérifier les schémas SQL, RLS, transactions, contrats API et tests existants ; corriger toute hypothèse de ce document qui ne correspond pas au code.
- Ne pas lancer deux missions Vibe en parallèle ; M163 reste prioritaire tant que son rapport final n'est pas reçu.
- Ne pas modifier la baseline M136/M138 préservée ni la branche `main`.
- Toute modification applicative doit être faite ensuite sur une branche dédiée, avec tests et rapport.
- Aucun merge, déploiement, choix fournisseur définitif, secret réel, dépense ou suppression de données n'est autorisé par ce document.
