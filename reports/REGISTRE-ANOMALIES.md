# Registre cumulatif des anomalies et vérifications — Flam’Quiz

> **Statut :** registre de travail vivant — première consolidation publiée le 27 décembre 2026.  
> **Responsable de consolidation :** ChatGPT, avec rapports Mistral/Claude et arbitrages du propriétaire.  
> **Référentiel GitHub :** ce fichier est le point d'entrée durable pour suivre les constats, corrections et validations.  
> **Attention :** la présence d'une correction dans une branche, un rapport ou un commit ne signifie pas qu'elle est intégrée à `main`, testée en conditions réelles ou validée par le propriétaire.

## 1. Règles de tenue du registre

Chaque constat conserve un identifiant stable. Les références historiques (Mxx, PR, commits, rapports) ne sont jamais supprimées lors d'une fusion ou d'un renommage.

### Statuts
- **À vérifier** : constat ancien, hypothèse ou risque dont l'état dans le code courant n'est pas établi.
- **Confirmé (statique)** : le code ou une preuve documentaire confirme le défaut ou l'écart, sans reproduction dynamique nécessairement réalisée.
- **Reproduit** : un test ou une observation reproductible a démontré le problème.
- **Correction annoncée — non vérifiée** : un rapport annonce une correction, mais la preuve ou les tests requis manquent.
- **Corrigé — non testé en réel** : correction visible dans une branche/commit identifié, mais validation réelle incomplète.
- **Testé** : correction vérifiée par des tests adaptés, dont la portée est explicitement décrite.
- **Clos** : correction intégrée à la version de référence, tests pertinents réussis et absence de dépendance bloquante démontrée. La clôture doit être datée et sourcée.

### Priorités
- **P0 — Bloquant** : risque de perte/écrasement de données, accès inter-profils, sécurité ou confidentialité grave ; interdit toute ouverture aux familles/public tant que non levé.
- **P1 — Élevée** : fiabilité essentielle, génération, sauvegarde, fonctionnement hors ligne ou accessibilité avec impact important.
- **P2 — Moyenne** : défaut fonctionnel ou technique circonscrit, contournement possible.
- **P3 — Faible** : dette, amélioration ou anomalie non bloquante.

### Champs conservés
Pour chaque entrée : identifiant, références historiques, domaine, priorité, constat, preuve/emplacement, impact, statut, vérifications manquantes, dépendances et responsable pressenti. Les responsabilités sont indicatives et ne valent pas attribution d'une mission Mistral.

### Discipline de mise à jour
1. Avant chaque mission, vérifier les identifiants concernés et les branches/commits réellement examinés.
2. Ajouter les nouveaux constats ou les rattacher à un identifiant existant sans perdre les références historiques.
3. Ne jamais fermer une anomalie sur la seule base d'une déclaration ou d'un test simulé.
4. Distinguer tests unitaires/simulés, navigateur réel, appareil réel, backend réel et tests de restauration.
5. Pour chaque correction, noter branche, commit/PR, fichiers, tests réussis/échoués/non exécutés et limites.
6. Si l'architecture change, conserver l'ancien constat comme historique et créer/mettre à jour le constat correspondant à la nouvelle architecture.
7. Ne jamais inscrire de photos, données d'enfants, secrets, tokens ou journaux bruts dans ce registre.

## 2. Périmètre et limites de l'historique

- Les constats M57 à M138 ci-dessous sont consolidés à partir des rapports et éléments récupérés dans les échanges et des inspections GitHub mentionnées.
- **M1 à M56 : archives historiques non récupérées à ce jour.** L'audit de cette période reste impossible. Cela ne signifie ni qu'aucune anomalie n'existait, ni que cette période est vierge.
- Le rapport M138 décrit un environnement local dont la branche `vibe/m115-mises-a-jour-transparentes-b6438e` et le commit `c220474b60c64762441b8e0c368f0062a5e4be74` ne sont pas retrouvés dans les branches GitHub actuellement accessibles. Le fichier M136 associé n'a donc pas été inspecté directement ici.
- L'inspection GitHub a identifié trois bases distinctes : `main` (HTML SHA `69966362ca213e763dcd708736890acb3a9fb38c`), `feature/M111-fiabilite-produit` (HTML SHA `e4b26bba1840855d9d8bdb22749816b37871bdc5`) et l'environnement M136/M138 non récupéré. Ne pas les confondre.
- Cette première version est une consolidation de départ, pas une preuve d'exhaustivité de toutes les missions ni un audit complet du HEAD courant.

## 3. Registre des anomalies

### REG-DATA — Données, persistance, synchronisation et profils

| ID | Réf. historique | Priorité | Constat et preuve disponible | Statut | À faire / dépendances |
|---|---|---:|---|---|---|
| DATA-001 | M57-02, M110, M111, M138 | P0 | Profil codé en dur `PROFIL='p1'` dans la branche `feature/M111-fiabilite-produit` (HTML vers l.1914). Le scope IndexedDB combine `userId` et ce profil, mais l'identité distante observée est `data/users/{userId}`. Multi-profils enfants non démontré. | Confirmé (statique, branche M111) | Définir l'architecture de profils et prouver l'isolation locale ET serveur ; vérifier le code M136/M138 récupéré. |
| DATA-002 | M57-03, M110, M111 | P1 | Ancien risque de succès de sauvegarde annoncé alors que l'écriture échoue. M110/M111 annoncent des corrections ; la branche M111 comporte états d'erreur et messages explicites, mais le parcours complet n'a pas été testé sur backend réel. | Correction annoncée — non vérifiée en réel | Tester panne IndexedDB, quota, erreur distante, rechargement et affichage du statut utilisateur sur navigateur réel. |
| DATA-003 | M57-04, M80-A2, M80-B4, M110, M113, M138 | P0 | Écrasement et conflits entre versions locales/distantes. M111 conserve une file locale et des conflits ; toutefois le flux distant utilise `.set()` sans CAS/révision/transaction serveur prouvée (branche M111, `syncLocalOperationLocked`). | Confirmé (risque statique) | Obtenir contrat runtime/backend ; prouver atomicité, CAS, idempotence, ACK ciblé et arbitrage des conflits sur backend synthétique puis réel autorisé. |
| DATA-004 | M80-B3, M138 | P1 | Cursor de synchronisation historiquement insuffisamment lié au profil/session ; modèle de révision et ordre de snapshots distants non documentés. | À vérifier | Revoir M136/M138, contrats du fournisseur, isolation par utilisateur/profil et tests multi-appareils. |
| DATA-005 | M80-B5, M138 | P1 | Export historique incomplet et non démontré restaurable (journal, conflits, opérations rejetées et progression). | À vérifier | Définir format d'export complet, versionné, vérifiable et restaurable ; test de restauration indépendante. |
| DATA-006 | M57-05, M80-A1, M110 | P0 | Risque historique de troncature destructive du journal `stars.log` et de divergence entre mémoire, disque, snapshots et résultats. | À vérifier | Rechercher dans la base exacte ; tests de coupure pendant écriture, reprise et comparaison avant/après. |
| DATA-007 | M58, M59 | P1 | Des routes qualifiées de lecture pouvaient initialiser/projeter des données ou modifier `last_seen_at`/état/récompenses (`reconcileLegacy`, `projectStars`, `/api/documents`, `/api/v6/sync/pull`, routes V3/V0). | À vérifier | Si ces routes existent encore, démontrer la sémantique strictement read-only et tester l'absence d'effet de bord. |
| DATA-008 | M80-B6, M80-B7, M80-B8, M92-08, M92-09, M110 | P1 | Validation sémantique, `schemaStatus`, canonicalisation, réponses HTTP interrompues, JSON ambigu et intégrité de l'historique ont été jugés incomplets à différents stades. | À vérifier | Réconcilier avec les validateurs actuels ; tests malformés, doublons de clés, payloads tronqués, reprise et migration. |
| DATA-009 | M57-06, M80-B2, M138 | P1 | Migration de schéma et compatibilité des versions non démontrées de bout en bout ; registre des types/documents et migrations initialement incomplet. | À vérifier | Établir matrice de versions et tests de migration/retour arrière sur copies fictives. |
| DATA-010 | M80-A3, M80-A4, M92-04, M110 | P1 | Transitions d'état du registre et filtrage des secrets par nom de clé historiquement incomplets ; M92 a également relevé des risques de fuite stdout/stderr/fichiers. | À vérifier | Auditer implémentation actuelle, règles de redaction et tests négatifs sur clés sensibles ; aucun secret réel dans les tests. |
| DATA-011 | M80-B1, M92-08, M92-11 | P2 | Canonicalisation fragile possible (objets spéciaux, tableaux clairsemés, JSON profond/corrompu, clés dupliquées). | À vérifier | Tests adversariaux de sérialisation/canonicalisation, profondeur, cycles et intégrité de signature. |
| DATA-012 | M57-08, M113, M115, M116, M138 | P1 | Reprise après fermeture/dernier onglet, pagehide, versions mixtes, éviction et synchronisation hors ligne non démontrées sur navigateurs réels. M113 ajoute une file IndexedDB transactionnelle et des simulations de réouverture, mais aucun IndexedDB natif, navigateur, serveur distant, multi-onglets réel ou scénario d'éviction n'a été testé. | Corrigé dans une branche — non validé en réel | Vérifier sur navigateur/appareil réel, fermeture forcée, retour réseau, quota/éviction, Web Locks natif et mise à jour pendant opérations en attente ; conserver l'arbitrage des conflits comme décision adulte. |

### REG-APP — Produit, génération IA, pédagogie, interface et accessibilité

| ID | Réf. historique | Priorité | Constat et preuve disponible | Statut | À faire / dépendances |
|---|---|---:|---|---|---|
| APP-001 | M110, M111, M113 | P1 | Les contrôles structurels des quiz ont été renforcés en M111 (8 questions générées, choix distincts, réponse valide, explication et astuce obligatoires dans la branche inspectée). Ils ne prouvent pas la justesse pédagogique ou factuelle des réponses. | Corrigé structurellement — validation pédagogique incomplète | Préserver ces contrôles ; bâtir jeux d'essai par matière/niveau et évaluation humaine des réponses. |
| APP-002 | M110 | P2 | Risques pédagogiques historiques : moyenne/médiane confondues, exemple de moyenne erroné, doublons en notation scientifique et astuces historiquement facultatives. | À vérifier | Rejouer les cas historiques sur la version courante et intégrer tests de non-régression. |
| APP-003 | M110, M111 | P1 | Catalogue de classes et choix de niveaux historiquement incohérents, avec risque de repli silencieux vers 6e. Corrections annoncées en M111, non exhaustivement testées avec enseignants/familles. | Correction annoncée — non validée en usage réel | Comparer catalogue, classes actives/désactivées et génération IA ; tester chaque niveau disponible. |
| APP-004 | Audit photo M111, M138 | P1 | Dans `feature/M111-fiabilite-produit`, `shrink(file)` (vers l.1888–1894) retourne le fichier original si `createImageBitmap` échoue ou si `toBlob` retourne null ; absence de contrôle strict MIME/taille/dimensions ; contexte canvas non vérifié et ImageBitmap non explicitement fermé. | Confirmé (statique, branche M111) | Corriger après récupération de la base exacte ; tests HEIC, fichier corrompu, volumineux, orientation, métadonnées et échec de conversion sur vrais navigateurs. |
| APP-005 | Audit photo M111 | P2 | La vue de chargement affiche uniquement `files[0]` alors que le flux peut transmettre plusieurs images ; risque de retour visuel incomplet, sans preuve d'envoi incorrect. | Confirmé (statique, branche M111) | Afficher un aperçu cohérent de toutes les photos ou indiquer explicitement le lot envoyé ; test multi-photos. |
| APP-006 | Audit photo M111 | P2 | Dans `create()`, `sauve=true` est fixé avant la fin de `await store(q)`, ce qui peut empêcher l'annulation pendant l'enregistrement. | Confirmé (statique, branche M111) | Définir les états annulation/génération/sauvegarde ; tester annulation avant et après réponse IA et échec de sauvegarde. |
| APP-007 | M110, M111 | P2 | Le cycle de vie des URL objet, chargements, annulations et concurrence après réponse IA doit être vérifié ; les URL de preview/loading sont révoquées dans plusieurs chemins, mais l'exhaustivité n'est pas établie. | À vérifier | Audit complet de tous les chemins de sortie et tests répétitifs sans fuite mémoire. |
| APP-008 | PR #66, M116 | P1 | PR #66 (`fix/a11y-report-dialog`, HEAD `ae405d6`) ajoute focus trap/Escape/restauration du focus, labels ARIA, aria-live, prévention de saisie de données personnelles et arrêt dynamique des animations `prefers-reduced-motion`. Tests simulés et syntaxe rapportés ; aucun lecteur d'écran, navigateur ou appareil réel. PR #66 est ouverte en brouillon et dépend de #63. | Corrigé dans une branche — non validé en réel | Revoir #66 après stabilisation de #63 ; tester clavier, TalkBack/NVDA/VoiceOver selon plateformes, zoom, contraste et changement réel de préférence de mouvement. |
| APP-009 | M57-07, M110, M111 | P1 | Génération IA et photos ont été absentes ou simulées dans plusieurs campagnes de tests ; aucune preuve exhaustive en environnement réel. | À vérifier | Tests réels contrôlés, données synthétiques, gestion des erreurs, quotas et absence de conservation non souhaitée. |
| APP-010 | M112 | P3 | Retour automatique GitHub→Vibe et notification Vibe→ChatGPT non démontrés ; collaboration encore principalement manuelle. | À vérifier | Ne pas dépendre d'automatismes non prouvés ; documenter les transferts manuels et leurs preuves. |

### REG-INFRA — Runtime, backend, identité, sécurité, hébergement et confidentialité

| ID | Réf. historique | Priorité | Constat et preuve disponible | Statut | À faire / dépendances |
|---|---|---:|---|---|---|
| INFRA-001 | M57-10, M57-11, M92 | P0 | Ancien risque de jeton appareil en localStorage et boucle HTTP locale ; exigences HTTPS/production non démontrées à l'époque. | À vérifier | Rechercher ces mécanismes dans le code M136 récupéré et l'infrastructure active ; vérifier cookies/tokens, HTTPS et stockage sûr. |
| INFRA-002 | M138 | P0 | Dépendance à `window.claude` observée dans le code M136 (utilisation de `sample`, `db`, `user`) ; injection, version, contrat, capacités et disponibilité hors Claude.ai non démontrés. | Confirmé (dépendance statique ; runtime inconnu) | Obtenir environnement/contrat non secret, documentation officielle et preuve d'exécution côté utilisateurs. Ne pas choisir une migration sur une simple probabilité. |
| INFRA-003 | M138 | P0 | Fournisseur exact de stockage, base de données, région, sous-traitants, règles d'accès, transactions, CAS, limites et quotas non établis. | À vérifier / bloqueur architecture | Clarification du fournisseur et de ses garanties par Claude/plateforme ; aucune donnée familiale réelle pour les essais. |
| INFRA-004 | M138, décisions confidentialité | P0 | Rétention, traitement, cache, suppression et éventuel usage des photos par le fournisseur IA ne sont pas prouvés techniquement et contractuellement. `cache:false` seul ne démontre pas la suppression. | À vérifier / bloqueur ouverture | Vérifier contrat, documentation, paramètres et preuves de suppression ; confirmer absence d'entraînement et d'exploitation commerciale des données personnelles. |
| INFRA-005 | PR #65, `main`, branche M111 | P1 | `_headers` sur `main` et la base M111 ne contient que `Cache-Control: no-cache`. PR #65 ajoute `X-Content-Type-Options: nosniff` et `Referrer-Policy: strict-origin-when-cross-origin`, mais reste ouverte en brouillon ; application effective par l'hébergeur réellement retenu et présence sur les réponses HTTP non prouvées. | Correction proposée dans PR — non validée | Identifier l'hébergeur actif (Netlify étant annoncé déconnecté, Cloudflare restant à clarifier), vérifier les en-têtes HTTP de prévisualisation puis de l'environnement retenu avant toute fusion. |
| INFRA-006 | M57-09, M115, M116 | P1 | Service worker : précache limité au HTML, navigation network-first/fallback ; suppression des anciens caches `flamquiz-*`. Hors ligne complet, éviction, mises à jour et compatibilité des versions non démontrés. | Confirmé (statique, branche M111) | Revoir stratégie cache et risques de suppression ; tests réels hors ligne, mise à jour, ressources et données. |
| INFRA-007 | M138 | P0 | Isolation serveur par profil enfant, règles d'accès, relation entre `user.id()` et les profils et possibilité d'accès croisé non établies. | À vérifier / bloqueur ouverture | Preuves de règles serveur et tests négatifs entre utilisateurs/profils avec données fictives. |
| INFRA-008 | M57-12, M110, décisions architecture | P1 | Espace parent, sauvegardes indépendantes, restauration et RPO/RTO : objectifs documentés mais réalisation effective non démontrée. | À vérifier | Inventaire infrastructure, preuve de sauvegardes indépendantes et exercice de restauration. |
| INFRA-009 | M92-01, M92-02, M92-03, M92-05, M92-07, M92-08, M92-09, M92-10, M92-11, M92-12, M92-13 | P1 | Audit du pilote a relevé risques de validation de chemins/racines, autorisations forgeables, symlinks/races, fuites, gestion processus, rapports ambigus, récupération de fichiers temporaires, contamination concurrente et exceptions. Audit surtout statique ; corrections partielles ultérieures non toutes validées. | À vérifier | Réconcilier le pilote et les correctifs ; tests de sécurité dédiés avant toute exécution de missions sensibles. |
| INFRA-010 | M92-14, M112, M113, M116, Mistral/Vibe | P2 | Gestion des zombies : M112 rapporte 7→71 zombies (+64) après une énumération Git large dans un clone `blob:none` (timeout 60 s ; lien temporel établi, causalité exacte non prouvée). M113 rapporte ensuite 72→73 autour d'une édition puis 73→74 autour d'un commit. Les seuils PID/mémoire sont restés bas ; aucun kill ni signal. | À surveiller en continu — incident documenté | Éviter `git rev-list --all --objects` et les inventaires globaux sur clone partiel ; préférer API GitHub et lectures ciblées. Surveiller zombies et `pids.current/pids.max` avant/après opérations ; seuils 70/80/90/95 %, suspendre les suites lourdes à 95 %, ne pas perturber PID 1. |

### REG-DEV — Processus de développement, branches, tests et traçabilité

| ID | Réf. historique | Priorité | Constat et preuve disponible | Statut | À faire / dépendances |
|---|---|---:|---|---|---|
| DEV-001 | M1–M56 | P1 | Archives historiques M1–M56 non récupérées ; l'historique des anomalies de cette période ne peut pas être certifié. | Bloqué par archives manquantes | Récupérer anciens rapports/conversations/export ; intégrer sans inventer ni déclarer la période vierge. |
| DEV-002 | M57-01, M80, M110–M138 | P1 | Écarts entre versions et branches : tests V6 sur copie V1 ; main ancien ; branche M111 améliorée mais non fusionnée ; branche locale M136/M138 non retrouvée dans GitHub. | Confirmé (écart de référentiel) | Récupérer l'environnement M136/M138, identifier source de vérité et comparer les changements avant toute correction. |
| DEV-003 | M80.1–M80.4, M92, M111, M113, M115, M116, M138 | P1 | De nombreux résultats de tests sont simulés ou locaux ; tests backend réel, navigateurs/appareils réels, multi-appareils et production non démontrés. | Confirmé (limite de preuve) | Étiqueter systématiquement la nature des tests ; définir matrice de validation et ne pas assimiler simulation à validation réelle. |
| DEV-004 | M112, M111, M113, PR #61–#66 | P1 | Au 27/12/2026, PR #61 (docs V3–V7), #62 (boîte aux lettres M96), #63 (code M111 + M113), #64 (rapport M112), #65 (en-têtes) et #66 (accessibilité) sont toutes ouvertes en brouillon et non fusionnées. #66 dépend de #63. La branche M111/M113 est divergente de `main` (6 commits en avance, 7 en retard) ; M136/M138 reste une base locale distincte non récupérée sur GitHub. | Confirmé (état GitHub consulté) | Ne fusionner ni substituer une branche sans décision explicite ; récupérer et comparer la base M136/M138 exacte avant toute correction. Vérifier les têtes et dépendances au moment de la reprise. |
| DEV-005 | M116, M138 | P1 | Rapports détaillés M116/M138 absents de la branche consultée ; rapport M138 présent localement mais non publié selon le rapport Mistral. | Confirmé (traçabilité incomplète sur GitHub) | Récupérer et publier les rapports non sensibles autorisés ; conserver hashes, branche, commit, tests et limites. |
| DEV-006 | Gouvernance projet | P1 | Risque de chevauchement de missions et de perte de contexte entre intervenants. Règle en place : ne pas lancer une nouvelle mission Mistral avant rapport final de la précédente, sauf demande explicite. | Mesure organisationnelle en vigueur — à appliquer | Chaque mission doit avoir identifiant, propriétaire, branche, fichiers, exclusions, critères et rapport final synthétique. |

## 4. Constats historiques à préserver

Les identifiants ci-dessus absorbent les constats redondants sans effacer les références Mxx. Les familles historiques suivantes restent traçables :

- **M57** : V1/V6, profil fixe, erreurs de sauvegarde masquées, doubles écritures/conflits, journal étoiles, migration, photos/IA simulées, offline, service worker, token localStorage/HTTP, HTTPS/production, espace parent/R2.
- **M58–M59** : effets de bord de routes de lecture, réconciliation/projection/initialisation d'état.
- **M80** : cohérence mémoire/disque, snapshots, transitions du registre, filtrage secrets, canonicalisation, types/migrations, curseurs, conflits, export, validation sémantique, lecture HTTP.
- **M92** : audit du pilote et des processus, chemins/racines, autorisations, fuites, symlinks, timeouts, JSON/rapports, récupération, concurrence, exceptions, politiques, couverture, zombies.
- **M110–M113** : persistance, pédagogie, catalogue de classes, validation des quiz, tests IndexedDB simulée et serveur simulé ; pas de preuve backend réel.
- **M115–M116** : tests simulés, service worker, fermeture/dernier onglet, versions mixtes, en-têtes, navigateurs réels non testés.
- **M138** : runtime propriétaire et backend inconnus, CAS/transactions/idempotence, identité et profils, photos et confidentialité, migration et portabilité.

## 5. État de référence au 27 décembre 2026

### Branches et versions examinées
- Dépôt : `Valarkh/flamquiz`, branche par défaut `main`.
- `main` HTML blob : `69966362ca213e763dcd708736890acb3a9fb38c`.
- `feature/M111-fiabilite-produit` HTML blob : `e4b26bba1840855d9d8bdb22749816b37871bdc5` (2 912 lignes).
- `feature/M111-fiabilite-produit` service worker blob : `bd0be3b34917c30f24d476e75772a263bd926290`.
- `feature/M111-fiabilite-produit` `_headers` blob : `293a7f2fc38b8f3e207a2214ab60e0293e0a031a`.
- Branche locale M138 `vibe/m115-mises-a-jour-transparentes-b6438e`, commit `c220474b60c64762441b8e0c368f0062a5e4be74` : non retrouvés parmi les branches GitHub accessibles au moment de la consolidation.

### Différences importantes
- `main` ne contient pas les améliorations de persistance locale M111/M113 observées dans la branche feature ; il conserve une implémentation plus simple.
- La branche M111 ajoute IndexedDB/outbox et reprise locale, mais n'apporte pas de preuve de CAS/transactions serveur ni de profils enfants isolés côté serveur.
- Le code M136/M138 exact reste à récupérer ; aucune correction ne doit être appliquée en supposant que la branche M111 est la version active.

### Conditions bloquant les tests familiaux
Ne pas ouvrir à la famille ou au public tant que ne sont pas prouvés : runtime et backend identifiés, isolation serveur des profils, absence d'écrasement/perte de données, synchronisation fiable, sauvegardes/restauration, confidentialité/rétention des photos, sécurité, parcours réels sur appareils et validation pédagogique/accessibilité.

## 6. Journal des mises à jour

| Date | Mise à jour | Sources / limites |
|---|---|---|
| 2026-12-27 | Première consolidation cumulative ; 38 entrées normalisées dans quatre domaines ; M1–M56 explicitement marquées comme archives manquantes. | Échanges et rapports M57–M138 disponibles ; inspection GitHub de `main` et `feature/M111-fiabilite-produit` ; M136/M138 exact non récupéré. Aucun test fonctionnel réel effectué par cette consolidation. |
| 2026-12-27 | Revue ciblée des branches/PR #61–#66, M112, M111/M113 et des contrôles CI ; précisions sur les dépendances, limites de validation, échecs Workers Builds et traces Netlify. | API GitHub en lecture seule ; rapports M111/M113/M112 ; aucun test ou changement applicatif exécuté. |

## 7. Modèle de clôture d'une anomalie

Avant de passer un statut à **Clos**, ajouter dans la ligne ou dans une entrée de suivi :
- date de vérification ;
- branche et commit exacts ;
- fichier/fonction et preuve de correction ;
- tests exécutés et résultats ;
- environnements et appareils réellement couverts ;
- tests non exécutés et limites résiduelles ;
- dépendances résolues ;
- confirmation que la correction est dans la version de référence retenue.

**Règle absolue :** une anomalie corrigée dans une branche non fusionnée reste ouverte dans le registre principal ; une PR fusionnée sans tests adaptés reste non validée ; un test simulé ne prouve pas le comportement du backend réel.


## 8. Complément de récupération d'archives — 27 décembre 2026

### 8.1 Fragments de conversations retrouvés : M123, M130 et M131

Une recherche ciblée dans l'historique des conversations a fait remonter les éléments suivants. Ils constituent des **fragments de contexte**, pas des rapports finaux de mission.

| Mission | Fragment retrouvé | Ce qui reste inconnu | Statut documentaire |
|---|---|---|---|
| M123 — « Sécurité familiale » | Objectif : traduire la confidentialité et la séparation des familles en exigences et tests concrets. Une préparation mentionnait le multi-profils, l'espace adulte, les photos et le modèle de données. Principe explicite : un enfant ne doit accéder ni aux données d'une autre famille ni aux paramètres réservés aux adultes. | Rapport final, périmètre réellement exécuté, anomalies, corrections, branche, commit, tests et résultats. | Fragment retrouvé ; exécution et clôture non démontrées. |
| M130 — « Test privé » | Objectif rapporté : protocole de test privé, preuves attendues, incidents imposant l'arrêt et critères objectifs de décision. | Rapport final, familles/appareils concernés, tests réellement exécutés, incidents, corrections, commit et décision de gate. | Fragment retrouvé ; exécution et clôture non démontrées. |
| M131 — « Non-régression » | Principe rapporté : distinguer tests automatisés, tests sur navigateur réel et validations humaines ; les simulations seules sont insuffisantes. | Rapport final, matrice de tests, résultats, anomalies, corrections, branche et commit. | Fragment retrouvé ; exécution et clôture non démontrées. |
| M132–M134 | Aucune information exploitable retrouvée dans les conversations recherchées. | Existence, intitulés, rapports et résultats. | Non documentées ; recherche à poursuivre. |

**Précision chronologique :** des échanges du 27 décembre indiquaient d'abord M123 et M130 comme étapes prévues, avec autorisation limitée à M121/M122 en lecture seule. Un échange ultérieur mentionne une préparation puis un engagement de M123. En l'absence du rapport final, ne pas conclure que M123 a été achevée ni que les tests ont été exécutés.

### 8.2 Inventaire M136/M138 reçu le 27 décembre

Un inventaire détaillé communiqué par l'utilisateur établit les références exactes suivantes pour l'environnement de travail local M136/M138 :

- Dépôt local : `/workspace/github__Valarkh__flamquiz`.
- Branche locale : `vibe/m115-mises-a-jour-transparentes-b6438e`.
- HEAD : `c220474b60c64762441b8e0c368f0062a5e4be74`.
- Fichier applicatif de référence : `FlamQuiz-vivante.html`, 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Ce fichier est une modification non committée du working tree, partie du HTML HEAD `e94f85117d97b1f19266946f049fabe515f79ac31bc055b745998b528b9cad8a`. M137-SYNC et M138 n'ont pas modifié ce HTML.
- Quatre fichiers suivis modifiés et non stagés ; 388 chemins non suivis, 9 879 014 octets au total. Empreinte de collection annoncée : `9bf7e07e7f5bb0bf57b0b58760ddb5d87dbbd9973c9f062c61668806d9d58b00`.
- Rapports disponibles localement : M116, M117, M118, M119, M120, M121, M122, M135-01, M135-02, M136, M137-SYNC et M138, plus M138-RUNTIME. Rapports M123–M134 absents de cet environnement local ; cela ne prouve pas leur inexistence ailleurs.
- Les archives ZIP M118/M119 sont identiques (2 769 179 octets, SHA-256 `29b1097e31e78604b58abecd7654e05282c0130880005ee0684a5f150e8d659d`) et contiennent V1/V2/V3, pas le HTML M136/M138.
- Aucun test applicatif exécuté dans cette mission d'inventaire. Aucun commit, staging, push, merge, déploiement, nettoyage ou reset.
- Les ressources observées sont passées de 9 à 11 zombies pendant les comparaisons Git ; commandes Git arrêtées ensuite, aucun kill/signal.

**Consigne de préservation :** ne pas reset, nettoyer, synchroniser ou modifier le working tree M136/M138. Ne pas traiter la branche GitHub `feature/M111-fiabilite-produit`, `main`, HEAD M115 ou les ZIP V1/V2/V3 comme substituts du working tree M136/M138. Une copie exacte vérifiée doit précéder toute reprise ou modification.

### 8.3 Mise à jour de la carte des archives

| Période | État après recherche complémentaire |
|---|---|
| M1–M30 | Aucun rapport/conversation exploitable retrouvé à ce stade. |
| M31 | Référence d'archive signalée dans un échange antérieur, mais contenu non récupéré ; empreinte partielle seulement. |
| M32 | Non documentée. |
| M33–M37 | Fragments de conversations retrouvés : processus zombies, arrêt d'essais, pistes de sandbox et test minimal proposé ; rapports complets et exécution exacte non établis. |
| M38–M56 | Aucun rapport/conversation exploitable retrouvé à ce stade. |
| M57–M59 | Informations historiques récupérées et conservées dans les sections précédentes. |
| M60 | Conception uniquement selon l'historique disponible ; exécution non établie. |
| M61–M122 | Informations et rapports disponibles de façon inégale ; les limites de preuve restent celles décrites dans les entrées précédentes. |
| M123 | Fragment de mission « Sécurité familiale » retrouvé ; rapport final absent. |
| M124–M129 | Aucun rapport détaillé retrouvé dans cette recherche. |
| M130 | Fragment de mission « Test privé » retrouvé ; rapport final absent. |
| M131 | Fragment de mission « Non-régression » retrouvé ; rapport final absent. |
| M132–M134 | Aucun rapport détaillé retrouvé dans cette recherche. |
| M135–M138 | Rapports retrouvés dans le working tree M136/M138 selon inventaire utilisateur ; copies exactes non présentes sur les branches GitHub consultées. |

Cette carte décrit uniquement l'état de la recherche au 27 décembre 2026. « Non retrouvé » ne signifie pas « n'a pas existé ».

### 8.4 Prochaine recherche documentaire

1. Rechercher les anciens fils de conversation autour des missions M1–M56, en ciblant les rapports finaux, les prompts Mistral et les décisions utilisateur.
2. Chercher la source exacte de l'archive M31 et récupérer son contenu sans modifier l'ancien environnement.
3. Rechercher les rapports M123–M134 dans les conversations, les archives locales et les anciens transferts.
4. Pour chaque mission retrouvée, séparer objectifs prévus, travaux réellement exécutés, changements de code, tests, corrections et décisions.
5. Mettre à jour les anomalies du registre seulement quand une preuve permet de rattacher le constat à un élément existant ou d'en créer un nouveau.


### 8.5 Autre reconstruction historique retrouvée — V0 à V6 (25 décembre 2026)

Les conversations du 25 décembre contiennent une reconstruction distincte des anciennes versions applicatives V0–V6. **Cette reconstruction n'est pas l'archive M31 et ne remplace pas les rapports de missions M1–M56.**

Éléments récupérés :
- Dépôt reconstruit : `/home/appuser/flamquiz-reconstructed`.
- Répertoire de travail d'archive : `/home/appuser/flamquiz-reconstruct-work`.
- Branche : `vibe/sync-v6-236795`.
- Base Git : `50444af1…`.
- Archive reconstruite signalée avec SHA-256 `ff591b…3229a`.
- Historique V0–V5 partiellement listé : V0 `7bd5551`, V1 `6961227` / `fbf49cf` / `28c5843`, V2 `cadb8ad`, V3 `f71fafe`, V4 `34409f1`, V5 `d1920a6`. Le main de cette reconstruction était indiqué `ce83d5f…`.
- 16 fichiers restaurés, comprenant V6 et un correctif V5.
- V6 uniquement a été exécuté : 8/8 tests réussis, durée rapportée 78,784 s. V0–V5 n'ont pas été lancés.
- Journaux rapportés : `v6-test-output-20261225T124436Z.txt` et `v6-resources-20261225T124436Z.jsonl`.
- L'exécution V6 a ajouté 36 zombies (4 à 40 selon le relevé utilisateur) ; aucun code applicatif, commit ou push n'a été modifié dans cette opération.
- Le diagnostic ultérieur évoquait le réapage des descendants orphelins vers PID 1 comme cause probable ; la source sandbox v0.0.24 ne démontrait pas de réapage générique. Tini `-s -w` avait été proposé comme piste, pas comme correction validée.

**Conséquence pour la recherche d'archives :** V0–V6 est une piste historique exploitable pour retrouver les premières versions du code et les écarts entre générations. Elle ne permet pas, à elle seule, de reconstituer les missions M1–M56 ni leurs anomalies. L'archive M31 `/workspace/flamquiz-mission31-reference.tar.gz` reste non retrouvée ; son empreinte connue est partielle (`9e12e16d…2789c9`). Ne pas confondre cette archive avec la reconstruction V0–V6 (`ff591b…3229a`).

### 8.6 Piste de récupération M1–M56 — état confirmé après recherche complémentaire

Une nouvelle recherche dans les conversations du 25 au 27 décembre n'a pas fait remonter de rapport exploitable M1–M30 ou M37–M56, ni le contenu de l'archive M31. Les résumés retrouvés confirment explicitement que ces éléments n'avaient pas été récupérés à ces dates. Cela constitue une preuve de l'état de la recherche, pas une preuve d'inexistence des archives.

Pour toute récupération ultérieure, prioriser :
1. l'accès à l'ancien chemin `/workspace/flamquiz-mission31-reference.tar.gz` ou à un export qui le contient ;
2. les rapports/prompt Mistral associés à la reconstruction V0–V6 ;
3. les anciens fils ChatGPT et transferts de rapports M1–M56 ;
4. les commits de l'historique reconstruit comme sources de code, en gardant séparées les missions, versions et corrections.


### 8.7 Archive V5/V6 retrouvée dans GitHub — correspondance de l'empreinte confirmée

La branche `backup/v5-v6-export-20261225` a été découverte et inspectée en lecture seule.

Références vérifiées :
- Branche : `backup/v5-v6-export-20261225`.
- HEAD de la branche : `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`.
- Commit parent : `1708bf88ba6bf8a995c5212ac42bfb34aa9daeb5`, message `chore: add V5/V6 backup archive`.
- Commit HEAD : `fix: correct backup checksum filename`.
- Archive : `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, 126 408 octets, blob Git `bce115c2565424d8ae1b8d5caed4fefa44535709`.
- Fichier checksum : `backups/flamquiz-v5-v6-export-bndotz.sha256`, blob Git `d95e2182c12fb2851332295f869a554bbea5af6e`.
- SHA-256 déclaré dans le fichier compagnon : `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`.

**Correspondance importante :** cette empreinte complète est identique à celle rapportée précédemment pour l'archive de reconstruction V0–V6 du 25 décembre. La branche GitHub est donc une source traçable de cette archive, et non une simple piste de nom similaire.

**Limite actuelle :** l'objet binaire est présent et son fichier checksum est lisible, mais son contenu n'a pas encore été extrait ni vérifié octet par octet dans l'environnement de travail. La valeur SHA-256 est donc, à ce stade, le checksum déclaré par le dépôt, pas une vérification indépendante du binaire téléchargé. La présence de cette archive ne récupère pas les rapports de missions M1–M56 et ne prouve pas qu'elle contient ces rapports.

**Précaution :** branche et archive consultées uniquement en lecture. Aucun téléchargement/extraction local finalisé, aucune modification de branche, aucun commit ni déploiement.

Liens de référence :
- Branche : https://github.com/Valarkh/flamquiz/tree/backup/v5-v6-export-20261225
- Commit ajoutant l'archive : https://github.com/Valarkh/flamquiz/commit/1708bf88ba6bf8a995c5212ac42bfb34aa9daeb5
- Commit corrigeant le nom du fichier checksum : https://github.com/Valarkh/flamquiz/commit/7d46a48361c7ec2d8c7ef393c0bff9f443b4110d


### 8.8 Inventaire documentaire de la branche d'archive V5/V6 — lecture statique

Branche examinée : `backup/v5-v6-export-20261225`, HEAD `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`, arbre Git `f3fe4195487f577148eb165e05f47eec977bc571`.

L'arbre contient 177 fichiers suivis. Inventaire constaté :
- `prototype-local/` : prototype autonome V0, puis couches V1 à V5.
- V1 : adaptateurs legacy, Worker, D1 local, tests d'intégration, navigateur Chromium, concurrence et redémarrage.
- V2 : idempotence, réservation/consommation des quotas, outbox locale, récupération après interruption, export/restauration.
- V3 : état structuré, IndexedDB, cache hors ligne, outbox et compatibilité legacy.
- V4 : profils enfants, pseudonyme/code secret, sessions serveur, export/restauration par profil.
- V5 : comptes adultes, familles, association des profils enfants, récupération de code, export/restauration familiale.
- Configurations Wrangler locales et tests dédiés aux versions V1–V5.
- Documentation `docs/` : vision, décisions, coordination, architecture, fonctionnalités, feuille de route et changelog.

**Limites explicitement documentées par les README :**
- Les prototypes V0–V5 sont locaux et utilisent des fixtures fictives ; pas de données familiales réelles.
- Les appels IA et photos sont simulés ; aucune intégration IA réelle démontrée.
- Les tests navigateur décrits utilisent Chromium local ; Safari, appareils mobiles réels et usage familial non validés.
- Pas de migration des données de production, pas de déploiement, pas de synchronisation distante de production.
- V4/V5 ne sont pas déclarés prêts pour de vraies familles ou de vrais enfants.
- La synchronisation multi-appareils et plusieurs garanties de sécurité/continuité restent à construire.

**Absence constatée dans l'arbre Git examiné :**
- aucun dossier ou fichier de prototype V6 ;
- aucun test nommé V6 ;
- aucun rapport de mission M1–M56 ou rapport d'audit identifié par son chemin ;
- l'archive `backups/flamquiz-v5-v6-export-bndotz.tar.gz` et son checksum sont présents, mais son contenu n'a pas été extrait. Il reste donc possible que des éléments V6 ou des rapports soient à l'intérieur de l'archive.

Cette absence dans l'arbre décompressé de la branche ne prouve pas l'absence de V6 dans l'archive binaire ni dans un autre historique ou environnement. Aucun test n'a été exécuté pendant cet inventaire : constats exclusivement statiques.

**Interprétation :** V0–V5 représentent une piste de prototypes locaux progressifs pour traiter les problèmes d'architecture, de données, de profils et d'espace familial. Ils ne doivent pas être confondus avec des versions publiées de l'application, ni avec des missions M numérotées. Ne pas importer ces prototypes dans l'application active sans décision et audit séparés.

Liens :
- Branche : https://github.com/Valarkh/flamquiz/tree/backup/v5-v6-export-20261225
- Documentation prototype V0 : https://github.com/Valarkh/flamquiz/blob/backup/v5-v6-export-20261225/prototype-local/README.md
- Documentation V5 : https://github.com/Valarkh/flamquiz/blob/backup/v5-v6-export-20261225/prototype-local/v5/README.md


### 8.9 Chronologie Git de la reconstruction V0–V5

La liste des commits de la branche `backup/v5-v6-export-20261225` a été consultée via l'API GitHub, en lecture seule. La séquence confirme les jalons suivants le 25 décembre 2026 (UTC) :

- V0 : `7bd5551ec73e` — prototype local initial.
- V1 : `6961227bfc7b` — intégration locale, puis `fbf49cf0c85b` durcissement annulation/concurrence et `28c5843accbd` test de redémarrage Chromium complet.
- V2 : `cadb8adc53a2` — protections de fiabilité des données.
- V3 : `f71fafe8e1cf` — stockage local durable.
- V4 : `34409f1e676d` — profils enfants et authentification locale.
- V5 : `d1920a6434dd` — espace parent local et gestion familiale.
- Correctif postérieur : `50444af1f4a3` — invalidation des snapshots V3 obsolètes après génération.
- Archive ajoutée : `1708bf88ba6b`.
- Nom du checksum corrigé : `7d46a48361c7`.

La chronologie Git visible ne montre pas de commit de code nommé V6. V6 n'est représentée à ce stade que dans le nom de l'archive et dans les traces de reconstruction déjà retrouvées ailleurs. Il faut donc inspecter l'archive elle-même avant de conclure sur ce qu'elle contient.

Les jalons V0–V5 sont des commits de prototypes locaux, pas des numéros de missions M. Les messages Git et README ne remplacent pas les rapports de mission originaux ni les preuves d'exécution indépendantes.

Source : https://github.com/Valarkh/flamquiz/commits/backup/v5-v6-export-20261225


### 8.10 Revue complémentaire des branches et solutions M111–M113 — 27 décembre 2026

Inspection en lecture seule des branches et PR GitHub. Aucun code, aucune branche et aucune PR n'ont été modifiés.

#### État des PR

| PR | Sujet | État observé | Conséquence |
|---|---|---|---|
| #61 | Révision documentaire V3–V7 | Ouverte, brouillon, vers `main` | Documentation proposée, non approuvée ni publiée sur `main`. |
| #62 | Protocole de collaboration M96 | Ouverte, brouillon, vers `main` | Les fichiers MISSION/RESULTAT/DECISIONS indiquent explicitement `authorization_granted: false` et `NON_EXÉCUTÉ`. Aucun échange Vibe réel n'est prouvé. |
| #63 | Fiabilisation M111 + persistance M113 | Ouverte, brouillon, vers `main` | Code et tests disponibles sur branche ; non intégrés à `main`. HEAD consulté : `6bcb1797ae7357b35c727a35d36566f27ec28508`. |
| #64 | Rapport M112 environnement Vibe | Ouverte, brouillon, vers `main` | Rapport documentaire uniquement ; aucun test applicatif nouveau. |
| #65 | En-têtes HTTP | Ouverte, brouillon, vers `main` | Ajoute `nosniff` et `Referrer-Policy` dans `_headers` ; application par l'hébergeur réel non vérifiée. |
| #66 | Accessibilité et réduction des animations | Ouverte, brouillon, vers la branche M111 | Dépend de #63 ; focus dialog, ARIA, confidentialité du formulaire et arrêt dynamique des animations. Pas de validation navigateur/lecteur d'écran réel. |

#### Solutions techniques trouvées

- **M111 — sauvegardes :** résultats d'écriture propagés, sérialisation par document, déduplication, snapshots qui préservent les versions locales et conflits visibles ; 13/13 tests Node.
- **M111 — quiz :** validateurs distincts pour génération et historique, refus des documents malformés et des choix équivalents ; 11/11 tests Node.
- **M111 — pédagogie :** correction moyenne/médiane et notation scientifique, filtres de classes exacts ; 7/7 et 8/8 tests Node. Pas de validation humaine exhaustive.
- **M113 — reprise durable :** IndexedDB transactionnel, versionné et séparé par utilisateur/profil, file d'opérations, SHA-256 canonique, reprise après réouverture simulée, Web Locks si disponible, conflits non écrasés ; 21/21 tests M113 et 39/39 régressions M111. Aucun navigateur, IndexedDB natif, backend, appareil ou multi-onglets réel testé ; éviction IndexedDB non testée. L'arbitrage des conflits et une sauvegarde indépendante restent à décider.
- **PR #66 — accessibilité :** focus trap/Escape/restauration focus, labels ARIA, aria-live, avertissement de ne pas saisir de données personnelles, réduction dynamique des animations. Tests simulés uniquement ; pas de TalkBack/NVDA/VoiceOver ni de navigateur/appareil réel.
- **PR #65 — en-têtes :** ajout de deux en-têtes simples, mais la configuration réellement active et les réponses HTTP restent à vérifier.

#### CI et hébergement — constats de statut

- Le contrôle `Workers Builds: flamquiz` est en échec sur les commits examinés de #63, #64, #65 et #66 ; des échecs sont aussi rapportés sur le commit de base M110. Les contrôles GitHub ne fournissent pas la cause racine ; les logs Cloudflare sont nécessaires. Aucun déploiement n'est rapporté. Ne pas attribuer ces échecs aux changements de chaque PR sans logs.
- Des contrôles Netlify apparaissent encore dans les statuts de PR #64 (Header rules succès, Pages changed/Redirect rules neutres) et sont rapportés pour #63. Cela peut être un résidu historique ou une intégration encore active ; l'état réel après la déconnexion annoncée par le propriétaire doit être vérifié avant toute opération de nettoyage.
- La PR #65 est une modification de configuration statique uniquement ; elle ne prouve pas que l'hébergeur la lit.

#### Collaboration et archives

- M112 confirme le mode opératoire manuel : mission autorisée par humain, session Vibe démarrée/reprise par humain, branche/PR et rapport ; aucun déclenchement GitHub→Vibe ou notification automatique Vibe→ChatGPT démontré.
- M96 est un protocole préparatoire non exécuté. Le compte Pro navigateur ne prouve pas l'identité ni la source d'identifiants du CLI local ; vérifier `/whoami` localement avant toute invocation. Aucun appel payant ne doit être lancé.
- Les rapports M90–M95 et M97–M108 et le code d'orchestrateur M90–M109 restent introuvables dans les sources consultées. M1–M56 et l'archive M31 restent incomplets. La branche d'archive V5/V6 n'a toujours pas été extraite ; V6 n'est pas confirmée dans l'arbre Git.

#### Référence de version

- `main` au moment de la revue : `bf7b2a7b0b3c5e9a0bbea0a70a229bb558802471`.
- Branche M111/M113 : `feature/M111-fiabilite-produit`, HEAD `6bcb1797ae7357b35c727a35d36566f27ec28508`.
- Branche PR #66 : `fix/a11y-report-dialog`, HEAD `ae405d6dbd0bc584702e9dcfafccc313d4c3e9d2`.
- Branche PR #65 : `chore/security-headers-baseline`, HEAD `e6d55e3cb484f3817b444657e292f4b9f4966484`.

Cette revue ne valide aucune correction dans la version de référence et ne lève aucun blocage d'ouverture familiale. La prochaine phase devra d'abord récupérer et comparer le working tree M136/M138 exact avant de choisir les corrections à porter.
