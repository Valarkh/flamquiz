# Arbitrage préparatoire des composants — M136/M138, M111/M113, V5 et V6

- **Date :** 27/12/2026.
- **Nature :** cartographie documentaire et statique, sans exécution.
- **Aucune modification de code applicatif, branche applicative, PR, configuration ou déploiement.**
- **But :** préparer une discussion commune sur les cas critiques, sans choisir prématurément une base technique.

## 1. Conclusion courte

Aucune des versions examinées ne constitue seule une base complète et validée pour la suite :

- **M136/M138** est la référence d'interface et de comportement produit à préserver, mais sa persistance distante repose sur des écritures complètes sans CAS serveur démontré.
- **M111/M113** ajoute une outbox IndexedDB, des contrôles structurels de quiz et des améliorations locales. Les fonctions de synchronisation sensibles comparées à M136/M138 sont identiques ; les tests déclarés sont principalement Node/simulés.
- **V5** apporte les meilleurs éléments inspectés pour l'identité adulte, les familles/profils, les autorisations serveur locales, la récupération et l'export/restauration. Il est loopback-only, avec données fictives, et sans synchronisation distante multi-appareils.
- **V6** est rapporté comme le prototype le plus avancé pour devices, révisions, opérations, idempotence, outbox, récupération et conflits. Toutefois son code source n'a pas encore été extrait et relu dans cette session : son niveau réel d'achèvement, ses contrats et ses tests restent à confirmer.

**Décision à ne pas prendre à ce stade :** sélectionner une branche entière comme base à fusionner ou annoncer que V6 résout déjà les défauts de synchronisation.

## 2. Cartographie des composants

| Besoin | M136/M138 | M111/M113 | V5 | V6 |
|---|---|---|---|---|
| Interface et expérience Flam'Quiz | Référence HTML conservée | Évolutions de fiabilité intégrées à une branche candidate | N'apporte pas de nouvelle interface | Intégration UI non confirmée |
| Quiz / validation pédagogique | Fonctionnel historique, audit à poursuivre | Validation structurelle renforcée ; tests Node déclarés | Hérite des services V4 | Non évalué directement |
| Persistance locale | IndexedDB/outbox | Outbox et file locale renforcées | Adaptateurs IndexedDB et stockage local | Outbox/recovery rapportées |
| Synchronisation distante | `.set()` complet sans CAS serveur démontré | Même chemin critique que M136/M138 | Non implémentée | Révisions/operations rapportées, code non inspecté ici |
| Identité enfant / profils | Profil global `p1` codé en dur | Pas de séparation serveur famille/profil démontrée | Profils distincts et sessions locales V4 | Auth/profils rapportés, modèle exact à vérifier |
| Comptes adultes / familles | Non démontrés | Non démontrés | Comptes adultes et familles locales, autorisations côté Worker | Auth/familles mentionnées dans l'historique, détails à vérifier |
| Résolution de conflits | Incomplète | Détection partielle, pas de CAS serveur ni UX complète démontrée | Non implémentée pour multi-appareils | Gestion de conflits rapportée, preuves de code/test manquantes |
| Idempotence | Non démontrée côté serveur | Clé/opération locale ; idempotence distante non démontrée | Opérations de récupération idempotentes ; pas sync multi-device | Idempotence rapportée, sémantique serveur à vérifier |
| Export / restauration | Non démontrés comme parcours complet | Non démontrés | Export famille versionné et restauration cible vide | À confirmer sur code source |
| Tests | Tests réels runtime/backend non établis | Suites Node/simulations déclarées | Tests présents dans le dépôt, non rejoués dans cette analyse | Quatre suites rapportées ; statut et portée à relire |

## 3. Éléments à préserver ou réutiliser comme références

### M136/M138
- Préserver l'HTML exact archivé (264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`).
- Préserver l'interface et les comportements pédagogiques validés par le propriétaire du produit.
- Ne pas réutiliser sans correction les chemins de synchronisation `store()`, `syncLocalOperationLocked()`, `acknowledgeSnapshot()`, `readSnapshot()` et `saveStars()`.

### M111/M113
- Réutiliser comme matière d'étude les validations structurelles de quiz, les corrections de calcul/niveaux et les mécanismes de file locale.
- Conserver les tests et rapports comme preuves historiques, mais les qualifier explicitement de tests Node/simulés lorsqu'ils le sont.
- Ne pas considérer M111/M113 comme correction des risques P0 de synchronisation : les fonctions critiques comparées à M136/M138 sont identiques.

### V5
- Réutiliser comme références de conception : principal adulte dérivé d'une session serveur, contrôle de propriété familiale côté Worker, séparation des routes adulte/enfant, liens famille/profil, récupération avec contrôle d'appartenance et clé d'idempotence, export famille versionné et restauration dans une cible vide.
- Ne pas reprendre le Worker tel quel : il refuse les hôtes non loopback, s'appuie sur D1 local et des données fictives.
- Ne pas reprendre le cookie parent sans adaptation : il n'a pas `Secure` parce que le prototype est en HTTP loopback.
- Le modèle V5 impose un seul adulte propriétaire par famille et un profil membre d'une seule famille ; la copropriété parentale n'est pas modélisée.
- IndexedDB et exports ne sont pas chiffrés ; les comptes adultes de production, l'invitation et la récupération externe ne sont pas implémentés.

### V6
- Ne pas jeter ni réécrire avant récupération et lecture du code source.
- Les éléments rapportés (devices, revisions, operations, idempotency, conflits, outbox/recovery, projection étoiles/résultats) constituent une piste de réutilisation, pas une garantie.
- Le transfert M145 est BLOCKED : l'archive `backups/flamquiz-v5-v6-export-bndotz.tar.gz` est identifiée et son SHA-256 a été rapporté concordant (`ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`), mais elle n'a pas été extraite dans la mémoire centrale.
- Ne pas lancer d'extraction dans le clone partiel/workspace M145. DEC-007 et le gel opérationnel restent en vigueur.

## 4. Architecture neutre à évaluer, pas encore adoptée

Les contrats à examiner ensemble sont :

1. **Identity** — identité adulte, famille, profil enfant, session et autorisations.
2. **QuizGenerator** — génération photo, validation de réponse, quotas et fournisseur remplaçable.
3. **Repository** — lecture/écriture des quiz, résultats, étoiles et progression, avec schéma versionné.
4. **SyncEngine** — outbox durable, revisions serveur, CAS, idempotence, ACK ciblé, conflits et reprise.
5. **ReportService** — signalements accessibles à un responsable autorisé, sans exposer les données d'autres familles.

Le serveur doit être l'autorité pour l'identité, les autorisations, les révisions, les quotas et l'application des opérations. Le navigateur doit rester capable de fonctionner localement selon une politique hors ligne explicite, sans prétendre qu'une écriture locale est confirmée à distance.

Cette architecture est une grille de comparaison ; elle ne désigne ni fournisseur, ni base, ni technologie finale.

## 5. Questions techniques à réserver à notre discussion sur les cas critiques

- Que doit-il se passer si deux appareils modifient le même quiz ou la progression hors ligne ?
- Quelles données sont fusionnables automatiquement, et lesquelles nécessitent une décision adulte ?
- Comment garantir qu'une fin de quiz enregistre ensemble résultat, étoiles et progression ?
- Quel modèle familial voulons-nous : un responsable unique ou plusieurs adultes autorisés ?
- Que signifie exactement « sauvegardé » pour l'enfant : local durable, accepté par le serveur, ou répliqué sur un autre appareil ?
- Quelle politique de restauration protège contre une sauvegarde ancienne qui écraserait des données récentes ?

Aucune de ces politiques métier n'est décidée dans ce document.

## 6. Démarches simples terminées et prérequis restant

- [x] Cartographie statique M136/M138 et M111/M113 déjà archivée.
- [x] Revue documentaire V5 et lecture de son Worker, modèle familial, récupération et migration SQL.
- [x] Limites loopback/locales de V5 explicitement consignées.
- [x] État de récupération V6 et blocage M145 consignés.
- [x] Rapport d'audit des PR #61 à #66 centralisé.
- [ ] Récupérer V6 depuis l'archive dans un environnement isolé autorisé, après arbitrage de l'incident M145 et nouvelle autorisation.
- [ ] Lire les 16 sources V6 et leurs trois patches à partir du manifeste exact ; vérifier leurs SHA individuellement.
- [ ] Comparer V6 aux contrats M136/M138 et V5, puis distinguer tests unitaires, navigateur local, simulation multi-appareils et backend réel.
- [ ] Décider ensemble des cas critiques et des règles métier avant d'écrire une correction.

## 7. Périmètre et limites

- Analyse documentaire et lecture statique uniquement.
- Aucun test n'a été exécuté ou rejoué dans cette passe.
- Aucune restauration, extraction V6, migration, modification de code, changement de branche applicative, PR, fusion ou déploiement.
- Le gel DEC-007 reste en vigueur. Toute reprise locale Mistral/Git nécessite l'arbitrage environnement et une autorisation distincte.
