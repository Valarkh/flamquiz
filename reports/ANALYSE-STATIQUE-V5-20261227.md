# Analyse statique du prototype V5 — 27/12/2026

- **Périmètre :** lecture seule de cinq fichiers de la branche `backup/v5-v6-export-20261225`.
- **Aucune exécution de code, aucun test rejoué, aucune modification du prototype.**
- **Conclusion :** V5 est un prototype local utile pour concevoir les contrats d'identité familiale, d'autorisation, de récupération et de transfert. Il n'est ni un backend distant, ni une base de production, ni une solution de synchronisation multi-appareils.

## Sources exactes consultées

Branche : `backup/v5-v6-export-20261225`.

| Fichier | Blob Git |
|---|---|
| `prototype-local/v5/README.md` | `cd9ce5400a9b4938519f868d9983e02002d9a121` |
| `prototype-local/v5/worker.js` | `7e63a451c09c8efc6c64846d2ad2baf129603a76` |
| `prototype-local/v5/families.js` | `d22be60463b24a91cefa39ae580901268b9a5485` |
| `prototype-local/v5/recovery.js` | `1a0f19d4aa5783074df5ffa8509a35e2b549f346` |
| `prototype-local/v5/browser-adapters.cjs` | `d14390b38069a39374e4a0a0cc6d4209d3ae3af1` |

## Ce que le code apporte déjà

### 1. Identité adulte et périmètre familial

Le README décrit des comptes adultes locaux, des sessions distinctes des sessions enfant, des mécanismes de hachage de mot de passe, de verrouillage après échecs, d'expiration et de révocation. Le Worker sépare les routes `/api/v5/adults` et `/api/v5/families`, dérive l'identité adulte depuis un cookie de session et refuse les routes familiales sans session adulte valide.

Le cookie parent est `HttpOnly` et `SameSite=Strict`. Il ne porte pas l'attribut `Secure`, explicitement parce que le prototype est limité à HTTP loopback. Ce réglage ne doit pas être repris tel quel sur un hébergement HTTPS public.

### 2. Autorisation famille/profil

`families.js` vérifie la propriété de la famille côté serveur avant consultation, association ou retrait de profils. La table `v5_family_members` est décrite comme imposant l'unicité de `profile_id`, afin qu'un profil ne soit associé qu'à une famille. Les créations de profils enfants s'appuient sur les services d'authentification V4 et des écritures groupées D1.

C'est une base de conception utile pour remplacer le profil global codé en dur `p1`. Cela ne démontre toutefois pas une isolation validée entre familles en production : le prototype est local, ses données sont fictives et ses tests n'ont pas été rejoués dans cette analyse.

### 3. Récupération contrôlée

`recovery.js` vérifie la propriété de la famille et l'appartenance du profil, impose une clé d'idempotence, conditionne le changement du secret à l'ancien hash/sel et prévoit l'invalidation des sessions enfant. Le code conserve un hash de requête et des métadonnées, pas le nouveau secret.

Cette conception mérite d'être conservée comme référence, mais sa sûreté opérationnelle n'est pas certifiée ici : aucune concurrence ni aucun test n'a été exécuté.

### 4. Adaptateurs navigateur

`browser-adapters.cjs` fournit des adaptateurs pour une application historique et un stockage persistant local IndexedDB, avec des magasins séparés pour documents et outbox, des identifiants incluant le profil et une gestion explicite de transactions IndexedDB. Le fichier contient aussi des modes de repli localStorage ou mémoire selon les capacités disponibles.

Ces mécanismes sont locaux. Ils ne constituent pas une synchronisation serveur, un CAS distant ou une protection multi-appareils. Le code consulté ne chiffre pas les données IndexedDB ni les exports ; le README confirme cette limite.

### 5. Export et restauration

Le README décrit un export versionné limité à une famille et une restauration dans une cible vide, refusant de modifier une cible déjà peuplée. Les secrets d'authentification et cookies ne sont pas inclus dans l'export selon la documentation. Cela fournit un modèle intéressant pour les futurs outils de sauvegarde, mais pas encore une sauvegarde chiffrée ni une restauration testée par cette analyse.

## Limites bloquantes pour une utilisation réelle

1. **Loopback uniquement :** le Worker vérifie `FLAMQUIZ_LOCAL_ONLY === 'true'` et refuse tout hostname autre que localhost, 127.0.0.1 ou ::1. Ce n'est pas un serveur distant prêt à héberger l'application.
2. **Pas de synchronisation distante :** le README indique que l'enrôlement des appareils, la révocation globale, la résolution des conflits et la synchronisation multi-appareils restent à définir.
3. **Pas de chiffrement local :** IndexedDB et les exports ne sont pas chiffrés par le prototype.
4. **Authentification de production absente :** les comptes sont locaux ; inscription/invitation, preuve d'identité et récupération externe ne sont pas implémentées.
5. **Cookies de développement :** l'absence de `Secure` est justifiée uniquement par HTTP loopback.
6. **Tests non vérifiés :** le README fournit les commandes et décrit les scénarios, dont un parcours Chromium local, mais aucun test n'a été lancé ou rejoué dans cette passe.
7. **Données fictives :** le README interdit explicitement de considérer V5 comme prêt à accueillir de vraies familles ou de vrais enfants.

## Position par rapport aux autres sources

- **M136/M138 :** conserver comme référence de l'interface et du comportement produit à auditer, pas comme architecture serveur cible en raison des défauts de synchronisation et de persistance déjà documentés.
- **V5 :** conserver comme bibliothèque de prototypes et d'idées de contrats pour identité/familles, autorisations, récupération et export/restauration. Ne pas le promouvoir directement en base applicative.
- **V6 :** toujours non inspecté dans cette passe, car le contenu reste dans une archive binaire non extraite ici. Aucun choix de base ne peut être arrêté avant son inspection et la comparaison des contrats.
- **M111/M113 :** travaux distincts ; les suites Node/simulées ne prouvent pas le fonctionnement d'un backend réel.

## Suite recommandée sans Claude

1. Obtenir l'extraction vérifiable de l'archive V5/V6 par un environnement local autorisé, sans modifier l'archive originale.
2. Examiner V6 en lecture seule : manifeste, arborescence, migrations, Worker, authentification, synchronisation, tests et limites.
3. Établir une matrice de contrats V5/V6/M136-M138/M111-M113, avec preuves de code et statut de test.
4. Définir les interfaces neutres (Identity, Repository, SyncEngine, QuizGenerator, ReportService) sans choisir de fournisseur.
5. N'évaluer une base candidate qu'après inspection V6 et définition des tests P0 AUD-01/AUD-02 sur backend de test.

**Aucune décision de fournisseur, de base de code, de migration, de fusion ou de déploiement n'est prise par ce rapport.**


## Approfondissement : schéma SQL, routes et tests déclarés (lecture statique)

### Schéma de données V5

La migration `prototype-local/v5/migrations/0001_init.sql` (blob `39e41e603bd3948f8877d8ebd320a7d29844780c`) ajoute notamment :

- `v5_adults`, `v5_adult_security`, `v5_adult_sessions`, `v5_adult_attempts` pour comptes, secrets, sessions et verrouillage adulte ;
- `v5_families` avec un seul `owner_adult_id` ;
- `v5_family_members` avec clé primaire `(family_id, profile_id)` et contrainte `UNIQUE(profile_id)`, donc un profil ne peut être membre que d'une seule famille ;
- `v5_recovery_operations` avec `UNIQUE(adult_id, operation_key)`, hash de requête et indicateur de secret généré ;
- les tables métier héritées (quiz, résultats, progression, récompenses, quotas, demandes de génération et opérations de documents) restent scindées par `profile_id`.

Conséquences métier à arbitrer avant conception cible : le modèle ne représente pas encore plusieurs adultes responsables d'une même famille ; il ne représente pas non plus le partage d'un enfant entre deux familles. La contrainte unique garantit un lien familial unique, mais le modèle de copropriété parentale reste absent. Ce n'est pas nécessairement un défaut si le produit souhaite volontairement un seul responsable, mais ce choix doit être explicite.

### Routes serveur V5 observées

Le Worker `prototype-local/v5/worker.js` (blob `7e63a451c09c8efc6c64846d2ad2baf129603a76`) expose les familles de routes suivantes :

- comptes adultes : création, connexion, lecture de session, déconnexion et changement de mot de passe ;
- familles : liste/création, lecture des membres, association/retrait d'un profil ;
- enfants : création d'un profil enfant rattaché à une famille ;
- récupération : renouvellement du secret d'un enfant ;
- sauvegarde : export et restauration d'une famille ;
- routes enfant : déléguées au Worker V4 historique.

Le Worker impose `FLAMQUIZ_LOCAL_ONLY=true` et un hostname loopback avant tout traitement. La session adulte bloque l'accès aux routes enfant et le cookie parent est séparé du cookie enfant. Le cookie n'a pas `Secure`, explicitement en raison du HTTP local. Ces choix confirment qu'il s'agit d'un banc local, pas d'un Worker public prêt à déployer.

### Inventaire des tests présents dans le dépôt

Les fichiers de test V5 listent 12 cas nommés :

- `v5-auth.test.js` : 3 cas (compte/session/changement de mot de passe, verrouillage/expiration/révocation, séparation des cookies) ;
- `v5-families.test.js` : 3 cas (gestion familles/enfants, concurrence et unicité d'association, refus des routes enfant au parent) ;
- `v5-recovery.test.js` : 3 cas (récupération et invalidation, secret généré une seule fois, accès frauduleux et idempotence concurrente) ;
- `v5-transfer.test.js` : 2 cas (export/restauration scoppée et préservation historique, persistance après redémarrage du Worker) ;
- `v5-browser.test.js` : 1 cas Chromium (séparation des sessions parent/enfant et blocage des requêtes externes).

Ces fichiers sont des tests automatisés présents dans le dépôt. Leur présence et leurs assertions ont été lues, mais **aucun des 12 tests n'a été exécuté dans cette analyse**. Le parcours Chromium décrit est local et headless ; il ne valide pas les appareils réels, le réseau public, un service distant ou le déploiement.

### Lacunes par rapport aux critères P0

| Domaine | Couverture observée dans V5 | Ce qui manque encore |
|---|---|---|
| Comptes et sessions | Tests locaux de création, verrouillage, expiration, révocation et cookies distincts | Inscription/invitation adulte réelle, récupération adulte, sécurité HTTPS publique et audit externe |
| Familles/profils | Tests locaux de propriété, refus d'accès étranger et unicité de profil | Plusieurs responsables par famille ; arbitrage sur garde partagée ; tests de permissions sur un backend distant |
| Données | Tables métier liées à `profile_id`, export filtré | Pas de CAS serveur général ni de protocole de synchronisation multi-appareils démontré |
| Conflits hors ligne | Aucun moteur de synchronisation distante V5 identifié | AUD-01/AUD-02, ACK ciblé, snapshots hors ordre, reprise réseau et double onglet restent à tester ailleurs |
| Atomicité fin de partie | Tables résultats/progression existent | Aucune preuve dans V5 que quiz et progression sont commis atomiquement par une seule opération métier |
| Photos/IA | Routes héritées V4 et quotas dans le schéma historique | Aucun flux de génération IA public, aucun stockage/rétention photo réel ni contrôle fournisseur validé |
| Export/restauration | Tests locaux d'export scoppé, validation de format, cible non vide refusée | Chiffrement, stockage hors site, intégrité cryptographique du paquet, restauration interrompue et reprise/rollback |
| Signalements | Pas de nouveau service adulte de signalement identifié dans V5 | Accès adulte aux signalements, modération et rétention restent à concevoir |
| Exploitation | Loopback local et tests avec réseau externe bloqué | Secrets de production, observabilité, sauvegardes, quotas réels, déploiement et réponse aux incidents |

### Conclusion affinée

V5 est le prototype le plus explicite consulté jusqu'ici pour le modèle local adulte/famille/enfant et la récupération/export. Son périmètre est cependant principalement **identité locale, autorisation familiale locale et transfert de données local**. Il ne traite pas les risques P0 de synchronisation distante qui affectent M136/M138. Il ne faut donc pas considérer ses tests famille comme une preuve de résolution de DATA-003 ou d'AUD-01/AUD-02.

La comparaison V5/V6 reste indispensable : V6 pourrait compléter ou remplacer certains mécanismes, mais son contenu n'a pas encore été extrait de l'archive binaire. Aucun choix de base n'est justifié à ce stade.
