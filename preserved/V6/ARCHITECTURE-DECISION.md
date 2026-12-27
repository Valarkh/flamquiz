# M152 — Comparaison et décision d’architecture

## Décision proposée

**Retenir V6 comme base de conception candidate pour le moteur de synchronisation, sous corrections P0 et récupération d’un arbre source complet. Ne pas l’intégrer en l’état.**

Conserver M136/M138 comme référence produit/interface à identifier formellement, V5 comme référence de modèle familial et M149/M151 comme contrats Identity. Ne réutiliser aucun adaptateur simulé en production.

## 1. Matrice de comparaison

| Composant | Référence à préserver ou examiner | Décision argumentée |
|---|---|---|
| Interface | M136/M138 | Préserver l’expérience et les comportements produit de la référence archivée. Ne pas réutiliser sans correction `store()`, `saveStars()` et les anciens chemins ACK/snapshot. Toute intégration passera par des adaptateurs neutres. |
| Améliorations pédagogiques | M111/M113 | Réexaminer et réutiliser sélectivement validations structurelles, calculs/niveaux et améliorations locales. Les fonctions de synchronisation sensibles déjà comparées sont identiques à M136/M138 : ne pas les présenter comme correctifs P0. |
| Identité et familles | V5 + M149/M151 | Conserver principal dérivé serveur, appartenance famille/profil, séparation adulte/enfant, récupération idempotente et ports Identity. Remplacer le loopback, les sessions stockées en clair et les adaptateurs simulés par un backend de confiance. |
| Synchronisation | V6 | Réutiliser les concepts de journal d’opérations, révisions, conflits persistés, hash recalculé et outbox. Corriger les défauts reproduits avant tout choix définitif. |
| Persistance | V6 / contrats cibles | Conserver l’idée d’un batch D1 pour résultat+progression et d’une outbox durable. Exiger transaction complète, révisions monotones, IndexedDB natif et verrouillage inter-onglets prouvés. |
| Génération de quiz | Contrat QuizGenerator | Définir un adaptateur indépendant du fournisseur, avec validation serveur, quotas et annulation. Aucun fournisseur IA réel n’a été testé dans M152. |

## 2. Réponses aux six questions de cadrage

### 1. V6 peut-elle constituer le moteur de synchronisation après corrections ciblées ?

**Oui comme base de conception, non en l’état.** Les mécanismes L1 de retry idempotent, hash serveur, conflit quiz et conservation des conflits sont réutilisables. Les échecs 12→10, perte multi-onglets, ancienne outbox avant pull, double comptage de tentative, résultat forgé accepté et collision d’opération imposent des corrections structurelles. La source incomplète empêche en outre de rejouer les suites historiques.

### 2. Quels éléments V5 faut-il conserver ?

- principal adulte/enfant dérivé d’une session serveur ;
- contrôle d’appartenance famille/profil sur chaque opération ;
- unicité d’un profil dans une famille ;
- séparation des routes adultes et enfants ;
- récupération avec clé idempotente, hash de requête, CAS et révocation des sessions ;
- idée d’export versionné et de restauration contrôlée.

Ne pas reprendre tels quels le Worker loopback, les cookies HTTP locaux, les jetons de session en clair, les fixtures ou l’absence de synchronisation multi-appareils.

### 3. Comment intégrer M149/M151 sans réutiliser leurs adaptateurs simulés ?

Implémenter dans le backend de confiance les ports réels `EmailPasswordPort`, `OAuthPort`/`OAuthServerGateway`, `PkceProvider`, `SessionPort`, `IdentityRepository`, `FamilyDirectory`, `RecoveryPort` et `ReauthenticationPort`.

Le contexte V6 `auth` devra être dérivé d’une session parent et d’une autorisation explicite sur le profil : `accountId`, `familyId`, `profileId`, `sessionId` et `deviceId`. Le jeton d’appareil V6 ne doit pas devenir un second système d’identité concurrent. Les preuves M151 restent requises pour `linkIdentity`/`unlinkIdentity`, avec consommation atomique globale. Aucune fusion automatique de comptes ou familles et aucun secret OAuth dans le navigateur, le dépôt ou les journaux. Google reste non opérationnel.

### 4. Quelles parties de M136/M138 doivent rester la référence interface ?

L’interface, la pédagogie, les animations et les parcours validés par le propriétaire restent la référence. La persistance devra être derrière `QuizGenerator`, `Repository`, `SyncEngine` et `ReportService`, sans dépendance directe à `window.claude`.

Point bloquant documentaire : le HTML local présent mesure 227 924 octets, SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`, alors que la référence M136/M138 documentée annonce 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. Le propriétaire doit identifier la référence exacte avant tout travail UI. M152 n’a modifié aucun HTML.

### 5. Quels défauts P0 empêchent encore de retenir cette architecture ?

1. snapshots anciens acceptés et cache régressif ;
2. perte d’opérations entre onglets localStorage et absence de preuve IndexedDB multi-onglets ;
3. ancienne outbox envoyée avant récupération serveur ;
4. conflit local supprimé sans parcours de résolution ;
5. claim de révision hors transaction et absence de preuve inter-instances ;
6. identifiant d’opération client provoquant erreur brute et trou de révision ;
7. dédoublonnage par JSON complet et double comptage d’une même tentative ;
8. acceptation de résultats arbitraires et absence des règles de moyenne/tentatives ;
9. atomicité D1 réelle non testée et projection des récompenses par upsert ;
10. arbre source incomplet, suites historiques non rejouables et modèle parent/appareil non aligné sur DEC-025/M149.

### 6. Quel est le premier incrément concret de développement ?

**Increment proposé M153 — “noyau de fin de quiz hors ligne idempotent”, sans interface.**

Condition d’entrée : récupérer depuis une source vérifiée l’arbre V0–V6 complet et le lockfile, ou assumer explicitement un développement contre contrats neutres sans prétendre exécuter V6. Aucune installation de dépendances n’est improvisée à partir de l’archive incomplète.

Périmètre d’une seule tranche verticale avec deux appareils fictifs :

- identifiant d’opération dérivé/validé serveur et `attemptId` stable dédoublonné par identité métier ;
- transaction unique couvrant revendication de révision, opération, résultat, étoiles et progression ;
- snapshots monotones et restauration serveur d’abord, ancienne outbox isolée avant réconciliation ;
- sérialisation inter-onglets ou conflit explicite, avec tests localStorage et IndexedDB natif ;
- tests du retry après réponse perdue, snapshots 12→10, deux onglets et échec entre résultat/progression.

Critères de sortie : d’abord L1, puis vrai D1 local L3 et Chromium L2 si les sources et outils sont récupérés. Aucun HTML, vrai compte, OAuth réel, migration, merge ou déploiement dans cet incrément.

## 3. Décision propriétaire attendue

1. Confirmer que V6 reste la piste candidate sous corrections, sans intégration immédiate.
2. Identifier la référence HTML exacte M136/M138 et arbitrer l’identifiant de quiz global ou par profil.
3. Autoriser ou non la récupération de l’arbre complet V0–V6 depuis une source vérifiée.
4. Valider ensuite le périmètre M153 ; aucune autre mission n’est démarrée par ce rapport.
