# Architecture préparatoire — droits sur les données familiales, export et suppression

> Proposition de conception non normative. À valider/corriger par Vibe après M163 sur le HEAD réel. Ce document ne constitue pas un avis juridique ni une déclaration de conformité RGPD. Les durées, bases légales, rôles exacts et textes d'information doivent être confirmés avant ouverture publique avec une personne compétente.

## 1. Objectif

Préparer les mécanismes techniques permettant à un parent de comprendre, récupérer et contrôler les données de sa famille dans Flam'Quiz, sans exposer les données d'un autre foyer et sans rendre une suppression irréversible par accident.

Périmètre :
- export des données d'une famille et/ou d'un profil ;
- suppression d'un profil enfant ;
- suppression de l'espace familial et fermeture du compte parent ;
- gestion des données qui subsistent dans les sauvegardes ;
- traçabilité, réauthentification, confirmation et reprise après interruption ;
- minimisation des données et limites de conservation.

Ce chantier complète les architectures de sauvegarde/restauration et identité/appareils. Il ne doit pas créer un second mécanisme d'export/restauration : le format d'export familial doit réutiliser, si possible, le manifeste versionné défini dans `ARCHITECTURES-PREPARATOIRES-M164-M165-OFFLINE.md`, avec un profil de portabilité distinct du format interne de sauvegarde.

## 2. État de départ observé (à revalider)

Sources de la branche `feature/m161-m136-baseline` :
- `backend/src/auth.js`, blob `c5b4201a7816a55df51d007afe45ee48af827f69` ;
- `backend/src/app.js`, blob `4e8bc935c2c2c1e38991fdf9eb16beb1a4235d5c` ;
- `backend/src/snapshots.js`, blob `d2c500b78a83b96d97bf694840a7d295f5ffb8bf`.

Constats :
- l'authentification Supabase identifie le compte parent ; la famille est retrouvée via `owner_account_id` ;
- le backend expose la création d'une famille, la lecture de snapshots familiaux et de profils, les documents et les tentatives ;
- les profils sont toujours recherchés dans le périmètre `family_id` du compte authentifié ;
- aucun endpoint explicite d'export portable, de suppression de profil, de suppression de famille ou de fermeture de compte n'a été identifié dans les fichiers examinés ;
- les snapshots familiaux exposent l'identifiant de famille, les profils et l'état PIN activé/révision ; ils ne sont pas un export complet des données pédagogiques ;
- le modèle actuel semble être une famille détenue par un compte parent (`owner_account_id`), pas une gestion multi-adultes déjà démontrée.

Cette absence d'endpoint dans les fichiers inspectés n'est pas une preuve qu'aucune procédure externe ou console fournisseur n'existe. Vibe devra vérifier toutes les migrations, contraintes FK, politiques RLS, fonctions SQL et réglages Supabase avant de conclure.

## 3. Principes de conception

1. **Autorisation serveur** : le client ne choisit jamais librement un `familyId` à exporter ou supprimer. Le serveur dérive la famille du compte authentifié.
2. **Isolation stricte** : tout export, aperçu, job et suppression est lié au propriétaire authentifié et à la famille attendue ; aucune recherche par ID seul.
3. **Réauthentification** : export complet, suppression de profil et surtout fermeture de compte exigent une réauthentification parentale récente et une confirmation explicite.
4. **Pas de suppression implicite** : changer de nom, désactiver ou retirer un profil n'est pas la même chose qu'effacer ses données.
5. **Idempotence** : répéter une demande après timeout ne doit pas créer plusieurs exports ou exécuter une suppression contradictoire.
6. **Traçabilité minimale** : garder un reçu technique de l'opération et son état sans conserver inutilement les données effacées.
7. **Pas de promesse de purge instantanée** : expliquer le traitement des copies, sauvegardes, journaux et délais de rétention.
8. **Minimisation** : ne jamais exporter mots de passe, PIN brut, hash/vérificateur PIN, tokens de session, refresh tokens, secrets OAuth, pepper ou secrets serveur.
9. **Pas de réactivation silencieuse** : un profil/famille supprimé doit rester tombstoné et ne pas réapparaître depuis un ancien appareil offline ou une sauvegarde antérieure.
10. **Compatibilité avec DEC-013/035** : une ancienne copie ne peut pas ressusciter des récompenses, profils ou états supprimés en contournant les révisions et tombstones.

## 4. Export de données

### 4.1 Parcours parent

1. Parent authentifié ouvre « Mes données ».
2. Choisit export complet de la famille ou export d'un profil précis.
3. Le serveur vérifie le droit et exige une réauthentification récente.
4. Le serveur crée un job d'export asynchrone ou synchrone borné selon volume.
5. Un aperçu indique le périmètre : profils, quiz, tentatives confirmées, historique legacy, progression, paramètres, dates et éléments exclus.
6. L'export est généré dans un format documenté, portable et versionné (par exemple JSON structuré avec manifest, README et sommes de contrôle ; archive ZIP si les tailles le justifient).
7. Le parent récupère l'archive via une URL courte durée, liée au compte, à usage limité ; aucune URL publique permanente.
8. Le job et l'objet temporaire expirent selon une politique documentée. Le reçu d'export peut subsister sans conserver le contenu.

### 4.2 Contenu et provenance

Le paquet distingue explicitement :
- données de profil et paramètres ;
- quiz publiés et versions immuables ;
- tentatives confirmées par le serveur ;
- opérations offline en attente (si elles peuvent être exportées sans les présenter comme confirmées) ;
- logs historiques non vérifiés ;
- projections calculées (fournies à titre indicatif et recalculables) ;
- éléments non exportés et raison (secrets d'authentification, vérificateurs PIN, sessions, données techniques non portables).

Chaque catégorie inclut une provenance/statut. Ne pas transformer un log legacy en tentative confirmée ni une projection en événement de récompense.

### 4.3 Format de portabilité

Le format doit :
- porter `formatVersion`, `schemaVersion`, portée, date serveur, compte producteur et manifeste ;
- utiliser des identifiants stables et préserver les liens quiz/version/tentative/profil ;
- contenir les sommes de contrôle par objet et pour le manifeste ;
- rester importable dans une autre instance de Flam'Quiz selon procédure authentifiée ;
- ne pas contenir d'URL signée active, token ou secret ;
- permettre un dry-run avant import et être idempotent par identifiant de paquet et identifiants d'objets.

L'export n'est pas automatiquement une sauvegarde : un export utilisateur peut être incomplet par rapport à la base technique et ne doit pas être utilisé comme unique copie de reprise.

## 5. Suppression d'un profil enfant

### 5.1 Parcours

- Afficher clairement le nom du profil et les conséquences : suppression des données pédagogiques liées, quiz, tentatives, progression, récompenses, sessions locales associées lors de la prochaine connexion.
- Proposer d'abord un export facultatif, sans forcer une étape confuse.
- Exiger confirmation explicite et réauthentification parentale.
- Créer une demande de suppression avec identifiant idempotent et état.
- Bloquer immédiatement les nouvelles écritures sur le profil et marquer le profil `deletion_pending` ou tombstoné.
- Révoquer les sessions/appareils ou contextes locaux liés selon les capacités disponibles.
- Exécuter la purge transactionnelle ou un job contrôlé, avec gestion des tables liées et vérification de complétude.
- Confirmer au parent lorsque la suppression active est terminée ; expliquer séparément le délai de purge des sauvegardes et journaux soumis à rétention.

### 5.2 Protection contre les appareils offline

Un appareil hors ligne peut conserver un snapshot ancien. Il ne doit jamais pouvoir recréer le profil supprimé ou repousser ses opérations après suppression confirmée.

- conserver un tombstone serveur versionné par famille/profil ;
- rejeter toute écriture dont le profil est tombstoné ;
- à la reconnexion, propager la suppression et purger les caches locaux concernés ;
- mettre en quarantaine les opérations offline non synchronisées pour ce profil, avec politique d'export/récupération décidée avant suppression ;
- le tombstone reste consultable par les services de sync même après purge des données pédagogiques.

Le tombstone ne doit pas contenir de contenu pédagogique ; seulement l'identifiant opaque, le scope, la révision, l'état et les métadonnées minimales nécessaires à empêcher la résurrection.

## 6. Suppression de la famille et fermeture du compte parent

La fermeture du compte parent et la suppression de la famille sont liées mais pas identiques au niveau fournisseur d'identité.

Parcours proposé :
1. Parent demande fermeture depuis espace parental.
2. Réauthentification forte/récente.
3. Aperçu des profils et données qui seront supprimés.
4. Option d'export avant confirmation.
5. Confirmation explicite (saisie de phrase ou confirmation équivalente, à concevoir pour rester simple et accessible).
6. Création d'un job idempotent et blocage immédiat de nouvelles mutations.
7. Révocation de tous les appareils/sessions et invalidation des liens d'export.
8. Tombstone de famille empêchant la recréation à partir d'anciens snapshots.
9. Purge ordonnée des données applicatives : profils, quiz, tentatives, récompenses, documents, PIN, opérations, reçus, appareils et métadonnées non requises.
10. Suppression/désactivation du compte chez le fournisseur d'authentification selon procédure supportée et ordre sûr.
11. Vérification qu'aucune donnée applicative active ne subsiste ; retour d'un reçu de fermeture.

Attention : supprimer d'abord l'identité Supabase peut faire perdre le moyen d'autoriser ou de suivre la purge applicative. Le job de suppression doit donc avoir une autorité de service strictement limitée et une traçabilité sans secret, indépendante de la session qui sera révoquée.

Si plusieurs adultes/identités sont ajoutés ultérieurement, la politique devra traiter le transfert de propriété, les adultes co-responsables et les comptes liés. Ce modèle n'est pas considéré comme déjà implémenté.

## 7. Sauvegardes, rétention et suppression différée

La suppression active de la base et la disparition de toutes les copies ne sont pas forcément simultanées. Il faut une politique explicite :

- tombstone appliqué immédiatement à toutes les restaurations ;
- les sauvegardes anciennes contenant les données supprimées ne doivent pas pouvoir les faire réapparaître ;
- soit réécriture/expiration des sauvegardes selon la capacité réelle du stockage, soit restauration avec replay du registre de tombstones ;
- les copies de sauvegarde expirent selon une durée définie, documentée et techniquement appliquée ;
- journaux de sécurité/facturation éventuels sont séparés des données pédagogiques et leur conservation doit être justifiée ;
- la purge finale ne s'exécute qu'après vérification des copies et dépendances ; le job est reprenable après crash ;
- aucun contenu pédagogique n'est conservé dans le journal d'audit de suppression.

Ne pas promettre « tout est effacé immédiatement » si des sauvegardes immuables ou répliquées existent. Expliquer précisément les délais et exceptions dans les informations parentales.

## 8. Modèle conceptuel des jobs et tombstones

Noms indicatifs à aligner sur le schéma réel :
- `data_rights_jobs` : id, famille, portée, type (export/profile_delete/family_delete), acteur, état, dates, idempotency key, résultat non sensible ;
- `data_export_objects` : job, objet opaque, taille, hash, expiration, état ;
- `family_tombstones` : famille, révision, date serveur, état de purge ;
- `profile_tombstones` : famille, profil, révision, date serveur, état de purge ;
- `deletion_audit_events` : identifiant d'opération, acteur, type, transition d'état, résultat, sans contenu effacé.

États possibles d'un job :
`requested` → `reauth_required` → `preview_ready` → `confirmed` → `processing` → `verified` → `completed`, avec `failed_retryable` ou `failed_manual_review`.
Les états doivent être simplifiés pour l'interface parentale ; la complexité reste interne.

## 9. Contrats API conceptuels

- `POST /family/data-export` : demande un export de la famille après réauthentification.
- `POST /profiles/:id/data-export` : demande export d'un profil.
- `GET /data-rights/jobs/:id` : état d'un job, uniquement propriétaire.
- `POST /data-rights/jobs/:id/confirm` : confirme une action sensible avec preuve de réauth.
- `POST /profiles/:id/deletion` : demande suppression profil.
- `POST /family/deletion` : demande fermeture/suppression famille et compte.
- `GET /data-rights/jobs/:id/download` : URL courte durée ou flux autorisé, sans URL publique durable.

Routes indicatives : réutiliser les conventions d'auth/API existantes ; ne pas créer de route qui accepte un familyId arbitraire sans contrôle propriétaire.

## 10. Tests d'acceptation

### Export
- parent peut exporter sa famille ;
- compte sans famille / compte étranger / ID famille deviné : refus ;
- profil exporté ne contient aucune donnée d'un frère/sœur si export individuel ;
- export conserve provenance et statuts confirmed/pending/legacy ;
- absence de PIN, hash PIN, tokens, cookies, secrets ;
- manifeste et hashes vérifiés ;
- lien expiré/invalide/non réutilisable ;
- export répété idempotent et cohérent pendant mutations concurrentes.

### Suppression profil
- suppression confirmée bloque immédiatement nouvelle mutation ;
- ancien appareil offline ne peut pas ressusciter profil ;
- opérations offline en attente traitées selon politique, jamais perdues silencieusement ;
- toutes les tables liées sont purgées ou conservées selon règle explicitement justifiée ;
- tombstone bloque restauration d'un ancien snapshot ;
- suppression du profil ne touche pas les frères/sœurs.

### Fermeture famille/compte
- sessions et appareils révoqués ;
- suppression idempotente et reprenable après crash ;
- famille étrangère inaccessible ;
- compte auth supprimé au bon moment, sans job orphelin ;
- aucune donnée active de la famille ne subsiste après état completed ;
- restauration ancienne ne recrée pas la famille ;
- journaux conservés minimisés et sans contenu pédagogique.

### Sauvegardes
- restauration d'une sauvegarde précédant suppression réapplique les tombstones ;
- copies expirées/purgées selon politique ;
- échec stockage ou base ne produit pas un statut « supprimé » mensonger.

## 11. Questions à trancher avant implémentation

Ne demander au propriétaire que les points réellement produits/juridiques non déductibles :
- durée de rétention des sauvegardes après suppression, selon exigences légales et capacités fournisseur ;
- export individuel profil : format compréhensible pour un parent et export complet machine-readable ;
- suppression d'un profil : délai de grâce/annulation ou suppression immédiate après confirmation ;
- traitement des tentatives offline non synchronisées lors d'une demande de suppression ;
- éventuelle conservation légale limitée de données techniques (si applicable).

Vibe peut préparer des options avec impacts et recommandations, mais ne doit pas inventer les durées ni annoncer une conformité juridique.

## 12. Consignes de reprise Vibe

- Revalider les routes, tables, contraintes FK, triggers, RLS et fonctions SQL sur le HEAD courant après M163.
- Vérifier les procédures du fournisseur d'authentification pour suppression de compte, révoquer les sessions et les limites de l'API admin.
- Examiner l'interaction avec M160 PIN, appareils, M165 backups, DEC-009/013/014/019/031/032/035.
- Garder le fichier source historique M136/M138 intact.
- Ne pas commencer cette mission en parallèle de M163 ; elle peut être planifiée après packaging.
- Tout code sur branche dédiée et tests L1/L2/L3 avec base synthétique ; pas de merge, déploiement, service payant ou donnée réelle sans autorisation explicite.
