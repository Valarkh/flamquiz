# P9-R6 — Architecture des contrôles avant authentification et avant traitement

**Nature :** préparation d'architecture indépendante, pas une mission d'implémentation.  
**Branche :** `prep/p9-r6-pre-auth-architecture-20261229`.  
**Base documentaire :** P9-R4 final `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Dépendance d'intégration :** reprendre cette conception sur la branche finale de P9-R5 après livraison et revue de ses changements. Ne pas développer R6 en parallèle sur les mêmes fichiers que R5.  
**Autorisation :** travaux techniques ordinaires autorisés par le propriétaire dans le périmètre déjà étudié.  
**Limite majeure :** aucune base légale, obligation de consentement, qualité d'acteur ou durée de conservation n'est déterminée par ce document.

## 1. Constats R4 à corriger

La campagne P9-R4 a établi sur sa baseline :

- la découverte initiale ne crée pas d'identité distante ni de donnée métier, mais charge `/runtime-config.json` et tente de charger Google Fonts ;
- le clic « Découvrir sans compte » déclenche `POST /auth/v1/signup` avant la création du profil enfant ;
- une session Auth persistée peut être restaurée au démarrage sans contrôle P9 supplémentaire ;
- il n'existe pas de registre des finalités, notices, états d'autorisation ou retraits ;
- un appel backend direct peut lancer une génération IA simulée et débiter le quota sans preuve de finalité ;
- les contrôles Auth, appareil, famille/profil et rôle existants continuent de refuser les accès techniquement non autorisés, mais ne constituent pas une preuve P9 ;
- le fonctionnement hors ligne permet la complétion locale et la reconnexion envoie deux POST idempotents pour une tentative ;
- les parcours de refus, retrait et ancienne version de règle ne sont pas exécutables sur cette baseline.

Ces constats ne prouvent ni conformité ni non-conformité juridique d'un traitement pris isolément. Ils prouvent l'absence des contrôles applicatifs observés.

## 2. Objectif architectural

Mettre en place un mécanisme cohérent qui :

1. distingue la découverte locale des traitements distants ;
2. identifie chaque traitement et sa finalité avant son exécution ;
3. vérifie les conditions applicables avant création d'identité, restauration de session, génération IA, synchronisation ou autre traitement distant ;
4. impose la décision côté serveur, sans faire confiance à un simple indicateur client ;
5. réévalue les règles lors de chaque reprise de session et avant chaque opération protégée ;
6. gère explicitement refus, retrait, expiration/version obsolète et indisponibilité du service de règles ;
7. préserve la progression locale hors ligne sans envoyer de traitement distant tant que les conditions requises ne sont pas satisfaites ;
8. s'intègre à l'effacement R5 sans confondre retrait d'une finalité, révocation d'accès, effacement des données et conservation éventuelle de preuves.

## 3. Ne pas confondre les catégories de traitements

L'architecture doit inventorier et classifier au minimum les opérations suivantes, sans présumer de leur base légale :

| Catégorie | Exemples Flam'Quiz | Exigence d'architecture |
|---|---|---|
| Ressources nécessaires à l'affichage | configuration runtime, ressources statiques | inventaire des données, destinataires, journaux et transferts ; éviter les traceurs non nécessaires |
| Ressources tierces facultatives | Google Fonts ou autre CDN | prévoir une solution locale/système et mesurer les requêtes réellement émises |
| Identité invitée | création/restauration Supabase anonyme | gate avant tout appel Auth ; pas de création anticipée |
| Données pédagogiques distantes | profil, progression, résultats | autorisation liée à la finalité correspondante et vérifiée côté serveur |
| Génération IA | photo, prompt, appel fournisseur, quota | contrôle avant upload, stockage, appel provider et débit quota |
| Synchronisation | outbox, reprise, projection | revalidation à la reconnexion et au moment de traiter chaque lot |
| Mesure d'audience/diagnostic | analytics, télémétrie, crash reporting | aucun ajout implicite ; inventaire explicite des événements, SDK et destinataires |

Un traitement essentiel au fonctionnement ne devient pas automatiquement « exempt » parce qu'il est techniquement nécessaire. Sa qualification juridique doit être fournie par le responsable compétent. De même, ne pas appeler « consentement » un simple clic de continuation si les conditions juridiques du consentement ne sont pas établies.

## 4. Registre de finalités versionné — modèle à concevoir

Prévoir un registre central versionné, dont les valeurs sont alimentées après arbitrage juridique et produit. Le registre ne doit pas contenir de valeurs inventées pour débloquer le développement.

Champs conceptuels :

- identifiant stable de finalité ;
- version immuable de la définition ;
- description compréhensible pour l'utilisateur ;
- traitements et opérations techniques couverts ;
- catégories de données et destinataires ;
- statut : brouillon, approuvé, actif, retiré, remplacé ;
- conditions requises et acteur habilité à les satisfaire ;
- date d'effet et version minimale applicable ;
- références de la décision juridique/produit qui l'approuve ;
- règle de transition pour les sessions et opérations déjà commencées.

Les versions publiées sont immuables. Une correction produit crée une nouvelle version ; elle ne réécrit pas silencieusement les preuves historiques.

Ne pas figer maintenant les intitulés définitifs, les bases légales, les durées, les textes de notice ou les mécanismes de consentement. Les laisser explicitement non configurés tant que les validations nécessaires ne sont pas obtenues.

## 5. Parcours cible

### A. Découverte avant identité distante

- L'application peut présenter une découverte locale sans appeler Supabase Auth, enrôler d'appareil ou créer de donnée métier distante.
- Inventorier et limiter les requêtes automatiques au démarrage : runtime config, polices, CDN, analytics, crash reporting, préchargements et autres SDK.
- Préférer les ressources locales ou systèmes lorsque cela évite un transfert tiers non nécessaire.
- La découverte locale ne doit pas écrire de preuve d'autorisation fictive.
- Si une ressource distante est indispensable, sa qualification et son contrôle doivent être définis avant de l'activer.

### B. Avant création d'un espace invité

- Présenter les informations et conditions applicables à l'opération exacte, selon les décisions validées.
- Vérifier que les prérequis applicables sont satisfaits avant `signInAnonymously()`.
- Ne pas créer de JWT, identité, device enrollment ou ligne métier avant le passage des contrôles requis.
- En cas de refus, rester dans l'expérience locale autorisée et expliquer simplement ce qui n'est pas disponible.

### C. Session existante / refresh / nouvel onglet

- Ne jamais considérer un JWT valide comme une autorisation P9.
- Au démarrage, au retour au premier plan, après refresh, changement de compte et avant opération protégée, obtenir la version active du registre et réévaluer les états requis.
- Une session techniquement valide mais dont l'état de finalité est absent, retiré, inconnu ou obsolète ne peut pas exécuter les traitements concernés.
- Le comportement de dégradation doit être fail-closed pour le traitement distant protégé, tout en préservant les fonctions locales qui restent permises.
- Éviter les boucles de refresh ou la perte de données locales lorsque le service de contrôle est indisponible.

### D. Contrôle serveur avant chaque traitement

- Le backend est l'autorité ; le client ne transmet qu'un identifiant de finalité/version et une preuve/référence opaque vérifiable.
- Chaque endpoint protégé vérifie le sujet authentifié, l'identité invitée ou familiale, le statut de conversion, le périmètre des données, la version de règle et les conditions applicables.
- Ne pas accepter un booléen client du type `consent=true` comme preuve.
- Le contrôle précède toute mutation, upload, appel fournisseur, consommation de quota ou émission de données à un tiers.
- Le contrôle doit être transactionnel ou atomique avec le débit de quota et l'enregistrement de la génération, afin d'éviter une course entre retrait et traitement.
- Les erreurs doivent être explicites et non révélatrices : règle manquante, version obsolète, retrait, session révoquée ou service de contrôle indisponible.

### E. Retrait / changement de règle

- Un retrait empêche les nouveaux traitements couverts dès qu'il devient effectif selon la règle approuvée.
- Les opérations en vol doivent avoir une politique explicite : annulation lorsque possible, sinon statut final contrôlé et documenté ; ne pas supposer qu'un appel fournisseur déjà parti peut être rappelé.
- Les tâches en file et outbox doivent être revalidées au moment de leur exécution, pas seulement au moment de leur création.
- Un changement de version doit déclencher une réévaluation ou une nouvelle information selon la décision approuvée.
- Ne jamais transformer automatiquement une ancienne preuve en acceptation de la nouvelle version.

## 6. Offline, outbox et idempotence

- La progression locale reste enregistrable hors ligne selon les décisions produit déjà validées.
- Une opération locale en attente ne constitue pas une autorisation de traitement distant.
- À la reconnexion, chaque opération outbox est revalidée avec la version de finalité active avant tout POST, upload, appel IA ou débit quota.
- Si les conditions ne sont plus réunies, garder l'opération dans un état bloqué explicite ou la neutraliser selon la politique approuvée ; ne pas la rejouer en boucle.
- Conserver l'idempotence existante des tentatives et générations : une même opération ne doit ni doubler les résultats ni consommer deux fois le quota.
- Ne pas effacer automatiquement la progression locale au seul motif qu'un traitement distant est bloqué.
- Les tests doivent couvrir le retrait entre création locale et synchronisation, ainsi que le changement de version entre deux tentatives.

## 7. Intégration avec R5 — effacement invité

R5 et R6 répondent à des objectifs différents :

- retrait d'une finalité : empêche un ou plusieurs traitements futurs ;
- révocation de session : interdit l'accès avec un ancien token ;
- effacement : supprime les données dans le périmètre approuvé ;
- conservation : peut concerner certaines preuves ou obligations, à déterminer juridiquement.

Prévoir des points d'intégration pour que :
- l'identité effacée ne puisse plus satisfaire un contrôle de traitement ;
- les preuves/références éventuellement conservées ne réactivent jamais un accès ni une identité ;
- la purge R5 traite les nouvelles tables de règles/preuves selon une politique approuvée, non supposée ;
- l'effacement local après confirmation serveur retire les caches et états d'autorisation appartenant à l'identité cible ;
- une session restaurée ou une outbox ancienne ne puisse pas recréer une identité ou ressusciter des données après purge.

Aucune politique de conservation n'est décidée dans ce document.

## 8. Matrice de tests exigée pour l'implémentation future

| Scénario | Résultat attendu |
|---|---|
| Première visite, découverte locale | aucune identité ni donnée métier distante créée |
| Requête de police tierce/config | requête identifiée et conforme à la politique validée ; solution de repli testée |
| Création invité sans prérequis requis | aucun appel Auth ni enrôlement appareil |
| Création invité après prérequis valides | identité créée une seule fois |
| JWT valide mais état de finalité absent | endpoints protégés refusés |
| Session restaurée avec version obsolète | aucun traitement protégé avant réévaluation |
| Appel direct IA sans preuve valide | aucun provider, upload ou débit quota |
| Retrait avant appel IA | opération refusée avant effet externe |
| Retrait pendant opération en vol | comportement selon politique explicite et testée |
| Retrait entre création outbox et reconnexion | aucun rejeu distant non autorisé |
| Service de règles indisponible | blocage distant protégé, fonctions locales conservées |
| Tentative répétée / concurrence | idempotence, pas de double résultat ni double débit |
| Compte témoin / autre famille | isolation inchangée |
| Identité déjà convertie en adulte | règles d'acteur adaptées, aucune assimilation à un invité |
| Identité purgée par R5 | ancien token, outbox et session ne ressuscitent rien |
| Nouvelle version de règle | aucune acceptation silencieuse de la nouvelle version |

Les tests doivent utiliser Supabase local jetable, données synthétiques, Chromium et provider simulé. Aucun test de conformité juridique ne peut être remplacé par un test technique.

## 9. Séquence de travail recommandée

1. Terminer P9-R5 et examiner son rapport final.
2. Rebaser la conception R6 sur le HEAD réel R5, sans écraser ses changements.
3. Produire un inventaire exhaustif des appels réseau et traitements au démarrage, dans Auth, génération IA, synchronisation et télémétrie.
4. Définir les contrats de registre et de contrôle avec des états non configurés tant que les décisions juridiques ne sont pas disponibles.
5. Implémenter les gates client et serveur, sans activer de finalité non approuvée.
6. Ajouter les contrôles de reprise de session, refresh, outbox et concurrence.
7. Rejouer les tests R2/R3/R4/R5/M170 et L1/L2/L3.
8. Préparer L4 et la revue spécialisée de conformité avant tout test famille.

Ne pas faire travailler Vibe sur les mêmes fichiers que R5 tant que R5 n'est pas livré. Ce document est une préparation indépendante, pas une demande de démarrer deux missions simultanément.

## 10. Critères d'acceptation de R6

- Aucun chemin de création/restauration d'identité ne contourne les contrôles requis.
- Aucun endpoint métier/IA ne fait confiance au seul client.
- Aucun traitement protégé ne passe avec une preuve absente, retirée ou obsolète.
- La vérification est atomique avec les mutations sensibles et le quota.
- Offline et outbox ne contournent pas les contrôles à la reconnexion.
- Les sessions existantes sont réévaluées.
- Les requêtes tierces automatiques sont inventoriées et leur politique est explicitement documentée.
- R5 reste fonctionnel et aucune donnée n'est ressuscitée.
- Tous les résultats sont prouvés par tests L1/L2/L3 ; L4 reste séparé.
- Aucun statut de conformité n'est déclaré sans revue juridique et opérationnelle appropriée.

**Conclusion :** R6 doit devenir une couche transversale d'autorisation des traitements, et non un simple écran d'information placé avant le formulaire enfant. Les bases légales, notices, acteurs habilités et durées restent des décisions externes à renseigner avant activation réelle.

## 11. Constat complémentaire — route IA et réception des photos

L'inventaire statique complémentaire de `backend/src/app.js` révèle que la route `POST /profiles/:id/ai/quiz` lit et parse actuellement le corps JSON (limite 18 MiB) avant d'appeler `authenticator.authorize()`. L'autorisation précède l'orchestration IA et le fournisseur, mais pas la réception/lecture du corps photo par le serveur.

La future implémentation R6 devra :
- vérifier identité et état de finalité avant lecture/traitement du corps volumineux lorsque le protocole le permet ;
- côté client, ne jamais envoyer une photo avant le contrôle préalable ;
- côté serveur, ne jamais stocker/journaliser le corps non autorisé, et rejeter au plus tôt ;
- distinguer les octets reçus par le serveur du transfert effectif au fournisseur IA ;
- tester absence d'upload fournisseur, stockage temporaire persistant, génération et débit quota quand la finalité est absente, retirée ou obsolète.

Ce point est une exigence technique supplémentaire issue de la lecture du routeur, pas une conclusion juridique. Il ne remet pas en cause le traitement photo fail-closed R2, qui couvre une autre étape de la chaîne.

## 12. Persistance locale et prévention des résurrections

L'application moderne et son iframe legacy utilisent plusieurs espaces de stockage distincts. La future implémentation doit traiter les éléments suivants sans nettoyage global du navigateur :

- IndexedDB legacy `flamquiz-sync-<scope>`, scope construit à partir de `[userId, profileId]`, avec object stores `operations` et `meta`. Les opérations en attente sont rejouées sur `online`, `pageshow` et `visibilitychange`.
- `localStorage` : device ID, intention de conversion, session de quiz par profil, génération IA en attente par profil, projection certifiée par profil et cache PIN par profil.
- Session Supabase Auth persistée : clé effective à relever depuis le SDK à l'exécution, sans supposer son nom.
- Cache Storage et Service Worker : `sw.js` existe dans le dépôt, mais le runtime moderne et l'iframe examinés ne l'enregistrent pas. Le scope déployé doit néanmoins être vérifié pour les anciennes installations.

### Règles d'effacement

1. Ne jamais utiliser `localStorage.clear()`, supprimer toutes les bases IndexedDB ou purger tous les caches d'origine.
2. Calculer le scope exact de l'identité invitée et de son profil, puis supprimer seulement ses opérations et données locales.
3. Fermer les connexions IndexedDB avant `deleteDatabase`, vérifier le résultat et gérer les événements `blocked`/onglets concurrents.
4. Empêcher les listeners `online`, `pageshow`, `visibilitychange` et l'iframe de rejouer une opération pendant/après l'effacement.
5. N'effacer la session Auth qu'après confirmation serveur, et seulement si la session courante est toujours celle de l'identité cible.
6. Si un autre compte/invité prend la place dans le navigateur pendant l'effacement, préserver son token, son device ID, ses bases, ses clés et son cache.
7. Réouvrir un nouvel invité après effacement doit créer un scope propre, sans importer les anciennes opérations.

### Tests complémentaires obligatoires

- suppression des stores `operations` et `meta` dans la base exacte du scope ;
- présence d'une seconde base IndexedDB pour un autre profil : elle reste intacte ;
- changement de session Auth pendant l'opération : le nouvel utilisateur reste connecté ;
- événement `online`/retour de page pendant purge : aucun replay de l'identité supprimée ;
- onglet concurrent gardant la base ouverte : échec/attente contrôlé, pas de fausse confirmation d'effacement ;
- ancienne registration Service Worker ou Cache Storage : inventaire et nettoyage strictement scoped, si présents.

La durabilité M169 des opérations locales ne signifie pas que le shell redémarre complètement hors ligne : son E2E constate l'absence de service worker et documente l'échec du reload offline. Conserver cette limite dans les critères de livraison.

### Deuxième famille IndexedDB : M153 complétion

L'architecture doit également prendre en compte le store `IndexedDBLocalStore` importé par `runtime/src/claude-compat.js` :

- base `flamquiz-m153-l2:<installationId>:<familyId>:<profileId>` ;
- stores `meta`, `outbox`, `receipts`, `cacheSnapshot`, `conflicts`, `quarantine` ;
- scope par installation, famille et profil.

Cette base est distincte de la base legacy `flamquiz-sync-<userId/profileId>` (stores `operations`, `meta`). Les deux peuvent contenir des données en attente de rejeu.

L'effacement doit traiter les deux familles, leurs connexions ouvertes, leurs scopes et leurs listeners de synchronisation. Les tests doivent prouver l'absence des opérations, reçus, snapshots, conflits et quarantaines de l'identité supprimée, tout en conservant intégralement les bases d'un compte témoin.

## 14. Configuration locale et production : ne pas extrapoler

La configuration Supabase locale active Auth (inscription anonyme et confirmation e-mail), mais désactive Google OAuth, Storage, Realtime, Edge Runtime et Analytics ; l'e-mail est routé vers SMTP local.

Les tests locaux ne prouvent donc pas l'absence de transferts vers ces services dans un futur environnement hébergé. Avant l'ouverture réelle, établir un inventaire de la configuration de déploiement effective : fournisseurs Auth, SMTP, buckets et policies Storage, fonctions, logs/observabilité, analytics et fournisseurs IA. L'analyse doit porter sur les domaines, politiques et comportements, jamais sur les secrets.
