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
| DATA-001 | M57-02, M110, M111, M138, audit M136/M138 | P0 | Profil `PROFIL='p1'` codé en dur dans M136/M138 et M111. IndexedDB est scindé par `userId+profil`, mais la collection distante est uniquement `data/users/{userId}`, sans `profileId`. Le test M137-SYNC p1/p2 avec même user montre que deux scopes locaux distincts peuvent écrire le même document distant (notamment `etoiles`) et s'écraser. | Confirmé statiquement + simulation du chemin ; règles serveur réelles inconnues | Définir famille/adulte/profil enfant, chemins et autorisations serveur distincts ; test négatif multi-profils et multi-comptes B avant toute ouverture. |
| DATA-002 | M57-03, M110, M111, audit M137-SYNC | P1 | Le client M136/M138/M111 marque `remoteConfirmed=true` dès que la promesse `.set()` se résout. Le faux backend M137 peut résoudre sans appliquer d'écriture ni émettre de snapshot, et le client affiche alors une confirmation. La sémantique du `.set()` réel Claude n'est pas connue ; une fausse confirmation en production n'est donc pas établie. | Risque client confirmé en simulation ; contrat fournisseur inconnu | Obtenir le contrat réel de résolution de `.set()` ; exiger un reçu serveur explicite (`accepted/duplicate`) et distinguer commit local, acceptation serveur et snapshot appliqué. Test B obligatoire. |
| DATA-003 | M57-04, M80-A2, M80-B4, M110, M113, M137, M138, audit M136/M138 | P0 | Écrasement et conflits entre versions locales/distantes. M136/M138 et M111/F utilisent une outbox locale, mais le flux distant utilise `.set()` sans CAS/révision serveur. M136/M138 envoie le snapshot sans relire le distant ; le conflit n'est marqué que si l'opération est déjà `remoteConfirmed` ; l'ACK supprime toutes les opérations de révision inférieure ou égale, potentiellement un conflit antérieur. M137 rapporte 19/19 vérifications locales dont 18 simulations ; M138 propose une architecture CAS/idempotence non implémentée. | Confirmé statiquement sur M136/M138 ; scénarios AUD-01/AUD-02 V-sim rapportés, pas testés backend réel | P0 bloquant : implémenter révision serveur/CAS atomique, `operationId`, hash payload, ACK idempotent ciblé par opération, conservation des conflits et arbitrage adulte. Tests déterministes puis navigateur/backend multi-appareils. |
| DATA-004 | M80-B3, M138, audit M137-SYNC | P1 | M136/M138 n'applique aucune révision monotone ni garde `lastSeenRevision` avant `Object.assign(stars, snapshot)`. Les simulations M137 montrent une régression de progression (snapshot total 10 puis ancien total 5) et un faux conflit si V1 arrive après V2. L'ordre réel de `onSnapshot` reste inconnu. | Défaut de garde client confirmé statiquement ; scénario d'ordre ancien simulé ; contrat fournisseur inconnu | Obtenir la garantie d'ordre du fournisseur ; intégrer une révision serveur par document et ignorer les snapshots anciens/trous ; tests B/N sur événements réordonnés. |
| DATA-005 | M80-B5, M138 | P1 | Export historique incomplet et non démontré restaurable (journal, conflits, opérations rejetées et progression). | À vérifier | Définir format d'export complet, versionné, vérifiable et restaurable ; test de restauration indépendante. |
| DATA-006 | M57-05, M80-A1, M110 | P0 | Risque historique de troncature destructive du journal `stars.log` et de divergence entre mémoire, disque, snapshots et résultats. | À vérifier | Rechercher dans la base exacte ; tests de coupure pendant écriture, reprise et comparaison avant/après. |
| DATA-007 | M58, M59 | P1 | Des routes qualifiées de lecture pouvaient initialiser/projeter des données ou modifier `last_seen_at`/état/récompenses (`reconcileLegacy`, `projectStars`, `/api/documents`, `/api/v6/sync/pull`, routes V3/V0). | À vérifier | Si ces routes existent encore, démontrer la sémantique strictement read-only et tester l'absence d'effet de bord. |
| DATA-008 | M80-B6, M80-B7, M80-B8, M92-08, M92-09, M110 | P1 | Validation sémantique, `schemaStatus`, canonicalisation, réponses HTTP interrompues, JSON ambigu et intégrité de l'historique ont été jugés incomplets à différents stades. | À vérifier | Réconcilier avec les validateurs actuels ; tests malformés, doublons de clés, payloads tronqués, reprise et migration. |
| DATA-009 | M57-06, M80-B2, M138 | P1 | Migration de schéma et compatibilité des versions non démontrées de bout en bout ; registre des types/documents et migrations initialement incomplet. | À vérifier | Établir matrice de versions et tests de migration/retour arrière sur copies fictives. |
| DATA-010 | M80-A3, M80-A4, M92-04, M110 | P1 | Transitions d'état du registre et filtrage des secrets par nom de clé historiquement incomplets ; M92 a également relevé des risques de fuite stdout/stderr/fichiers. | À vérifier | Auditer implémentation actuelle, règles de redaction et tests négatifs sur clés sensibles ; aucun secret réel dans les tests. |
| DATA-011 | M80-B1, M92-08, M92-11 | P2 | Canonicalisation fragile possible (objets spéciaux, tableaux clairsemés, JSON profond/corrompu, clés dupliquées). | À vérifier | Tests adversariaux de sérialisation/canonicalisation, profondeur, cycles et intégrité de signature. |
| DATA-012 | M57-08, M113, M115, M116, M138, audit M136/M138 | P1 | Reprise après fermeture/dernier onglet, versions mixtes, pagehide, éviction et synchronisation hors ligne non démontrées sur navigateurs réels. M136/M138 utilise IndexedDB et relance le flush sur `online`/`pageshow`, mais Web Locks est facultatif (fallback sans verrou) et `pagehide` lance une préservation asynchrone sans attendre sa fin. Le service worker n'est pas prouvé enregistré. | Partiellement implémenté dans une branche — non validé en réel ; risque candidat de fermeture pendant écriture | Tests navigateur/appareil réels : deux onglets, absence Web Locks, fermeture immédiate, quota/éviction, retour réseau et mise à jour avec opérations en attente. Aucun conflit ne doit être effacé par un ACK global. |

### REG-APP — Produit, génération IA, pédagogie, interface et accessibilité

| ID | Réf. historique | Priorité | Constat et preuve disponible | Statut | À faire / dépendances |
|---|---|---:|---|---|---|
| APP-001 | M110, M111, M113 | P1 | Les contrôles structurels des quiz ont été renforcés en M111 (8 questions générées, choix distincts, réponse valide, explication et astuce obligatoires dans la branche inspectée). Ils ne prouvent pas la justesse pédagogique ou factuelle des réponses. | Corrigé structurellement — validation pédagogique incomplète | Préserver ces contrôles ; bâtir jeux d'essai par matière/niveau et évaluation humaine des réponses. |
| APP-002 | M110 | P2 | Risques pédagogiques historiques : moyenne/médiane confondues, exemple de moyenne erroné, doublons en notation scientifique et astuces historiquement facultatives. | À vérifier | Rejouer les cas historiques sur la version courante et intégrer tests de non-régression. |
| APP-003 | M110, M111 | P1 | Catalogue de classes et choix de niveaux historiquement incohérents, avec risque de repli silencieux vers 6e. Corrections annoncées en M111, non exhaustivement testées avec enseignants/familles. | Correction annoncée — non validée en usage réel | Comparer catalogue, classes actives/désactivées et génération IA ; tester chaque niveau disponible. |
| APP-004 | Audit photo M111, M135, M138, audit statique M136/M138 | P1 | Absence de validation MIME/taille réellement visible dans le flux photo M136/M138 : `accept=image/*` est seulement un filtre d'interface ; `shrink()` réduit à 1 600 px mais retourne le fichier original si `createImageBitmap` ou la conversion échoue. La limite de trois photos est côté interface. | Confirmé statiquement sur M136/M138 (aucun test navigateur) | Valider type réel, taille octets, dimensions, décodage, orientation et métadonnées avant transmission ; supprimer le fallback original non validé ; tests négatifs sur navigateurs réels. |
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
| INFRA-002 | M138, M138-RUNTIME | P0 | Dépendance à `window.claude` observée dans le code M136 (utilisation de `sample`, `db`, `user`). Le rapport M138-RUNTIME juge le runtime Claude.ai Artifacts probable, mais cette identification n'est pas confirmée ; injection, version, contrat, capacités et disponibilité hors Claude.ai non démontrés. | Confirmé (dépendance statique ; runtime probable mais non confirmé) | Obtenir environnement/contrat non secret, documentation officielle et preuve d'exécution côté utilisateurs. Ne pas transformer la probabilité Artifacts en certitude. |
| INFRA-003 | M138 | P0 | Fournisseur exact de stockage, base de données, région, sous-traitants, règles d'accès, transactions, CAS, limites et quotas non établis. | À vérifier / bloqueur architecture | Clarification du fournisseur et de ses garanties par Claude/plateforme ; aucune donnée familiale réelle pour les essais. |
| INFRA-004 | M138, décisions confidentialité | P0 | Rétention, traitement, cache, suppression et éventuel usage des photos par le fournisseur IA ne sont pas prouvés techniquement et contractuellement. `cache:false` seul ne démontre pas la suppression. | À vérifier / bloqueur ouverture | Vérifier contrat, documentation, paramètres et preuves de suppression ; confirmer absence d'entraînement et d'exploitation commerciale des données personnelles. |
| INFRA-005 | PR #65, `main`, branche M111 | P1 | `_headers` sur `main` et la base M111 ne contient que `Cache-Control: no-cache`. PR #65 ajoute `X-Content-Type-Options: nosniff` et `Referrer-Policy: strict-origin-when-cross-origin`, mais reste ouverte en brouillon ; application effective par l'hébergeur réellement retenu et présence sur les réponses HTTP non prouvées. | Correction proposée dans PR — non validée | Identifier l'hébergeur actif (Netlify étant annoncé déconnecté, Cloudflare restant à clarifier), vérifier les en-têtes HTTP de prévisualisation puis de l'environnement retenu avant toute fusion. |
| INFRA-006 | M57-09, M115, M116, audit statique M136/M138 | P1 | `sw.js` présent sur main et branche d'archives M139 (blob `dc18eb4a3f09d22d38ad7ed3dce23a5f726bc05c`) précache uniquement le HTML et ne traite que les navigations. Le HTML M136/M138 ne montre aucun enregistrement du worker ; il référence `update-client.js` (404 sur main et branche M139, aucun commit GitHub retrouvé pour ce chemin). Les illustrations et Google Fonts ne sont pas précachées. | Script présent, enregistrement et déploiement non démontrés | Retrouver la source exacte de `update-client.js`, prouver l'enregistrement sur environnement cible et définir un cache versionné des ressources ; tests offline/update/éviction sur appareils réels. |
| INFRA-007 | M138, audit M136/M138, M137-SYNC | P0 | Le HTML ne prouve aucune isolation serveur par profil. Le scope local IndexedDB comprend le profil, mais le chemin distant reste `data/users/{userId}`. Le test fictif M137 p1/p2 montre une collision possible sur un même ID de document ; règles et refus d'accès croisés du backend réel restent inconnus. | Bloqueur d'architecture multi-profils ; isolation serveur non vérifiée | Obtenir règles d'accès et modèle famille/profil ; prouver les refus de lecture/écriture croisée côté serveur avec deux comptes et profils synthétiques. |
| INFRA-008 | M57-12, M110, décisions architecture | P1 | Espace parent, sauvegardes indépendantes, restauration et RPO/RTO : objectifs documentés mais réalisation effective non démontrée. | À vérifier | Inventaire infrastructure, preuve de sauvegardes indépendantes et exercice de restauration. |
| INFRA-009 | M92-01, M92-02, M92-03, M92-05, M92-07, M92-08, M92-09, M92-10, M92-11, M92-12, M92-13 | P1 | Audit du pilote a relevé risques de validation de chemins/racines, autorisations forgeables, symlinks/races, fuites, gestion processus, rapports ambigus, récupération de fichiers temporaires, contamination concurrente et exceptions. Audit surtout statique ; corrections partielles ultérieures non toutes validées. | À vérifier | Réconcilier le pilote et les correctifs ; tests de sécurité dédiés avant toute exécution de missions sensibles. |
| INFRA-010 | M92-14, M112, M113, M116, Mistral/Vibe, M139, M145 | P2 | Gestion des zombies : M112 rapporte 7→71 (+64) après énumération Git large ; M113 72→74 autour d'opérations d'édition/commit. Le rapport Mistral Archives du 27/12 relève 11 zombies au début et à la fin, dont 10 Git, tous PPID 1, sans augmentation ; PID 36/2357 (1,53 %) et mémoire 3,80→3,93 %. M139 relève 11→15 (+4), nouveaux zombies PPID 1 ; PID 36→40/2357 (1,53→1,70 %), mémoire 4,23→5,04 %. **M145 relève 15→47 (+32)** pendant l'inspection d'un clone partiel ; PID final 72/2357 (3,055 %), mémoire 4,693 %. 28 nouveaux zombies sont apparus pendant `ls-tree`, simultanément à l'écriture de six packs (3 494 169 octets) par fetch paresseux. Association temporelle étayée par les compteurs/fichiers, mais mécanisme exact et causalité racine non démontrés. Tous les zombies finaux PPID 1 ; aucun kill, signal, nettoyage ou intervention PID 1. Le status final du workspace M145 n'a pas été recapturé. | Présence reproduite et nouvelle hausse importante observée ; cause racine et correction non établies | Ne pas relancer Git dans le clone partiel M145 ni supprimer ses packs ; arbitrer avec l'équipe environnement. Éviter les inventaires Git globaux et fetchs paresseux sur clone partiel ; privilégier API GitHub et lectures ciblées. Surveiller zombies et `pids.current/pids.max` avant/après opérations ; seuils 70/80/90/95 %, suspendre les suites lourdes à 95 %, ne pas perturber PID 1. |

### REG-DEV — Processus de développement, branches, tests et traçabilité

| ID | Réf. historique | Priorité | Constat et preuve disponible | Statut | À faire / dépendances |
|---|---|---:|---|---|---|
| DEV-001 | M1–M56, M31 | P1 | Les rapports/prompts originaux M1–M30 et M38–M56 ne sont pas retrouvés dans les sources accessibles ; M32 est non documentée et M33–M37 ne disposent que de fragments secondaires. L'archive `/workspace/flamquiz-mission31-reference.tar.gz` et ses équivalents restent absents ; seule une empreinte partielle secondaire `9e12e16d…2789c9` est connue. Cela ne prouve pas que ces missions n'ont pas existé. | Bloqué par archives manquantes | Récupérer l'archive M31 et les exports de conversations/rapports originaux ; intégrer les preuves sans inventer ni déclarer la période vierge. |
| DEV-002 | M57-01, M80, M110–M138, archive V5/V6 | P1 | Écarts entre référentiels : V6 existe dans l'archive comme sources non commitées sur la branche locale `vibe/sync-v6-236795`, base `50444af1f4a34d41f9aa6027a09f126ab809bf9d` (parent `d1920a6434dd550ce62451a5abd4145e19b9ffd9`). Les tests V6 sur copie V1 peuvent désigner le HTML de test et ne prouvent pas que l'ancestry du prototype est V1 : contradiction non démontrée. `main`, branche M111 et HTML M136/M138 restent trois bases distinctes. | Confirmé (écart de référentiel ; relation DEV-002 à clarifier) | Comparer les sources V6 archivées et le HTML de test M117/M118/M119 ; clarifier la portée exacte de « copie V1 » ; identifier la source de vérité M136/M138 avant toute correction. |
| DEV-003 | M80.1–M80.4, M92, M111, M113, M115, M116, M137, M138, archive V6 | P1 | De nombreux résultats sont simulés ou locaux. V6 déclare huit tests dans ses sources, mais journaux `v6-test-output-20261225T124436Z.txt` et `v6-resources-20261225T124436Z.jsonl` absents ; le 8/8 en 78,784 s et la hausse de zombies 4→40 restent secondaires et non vérifiables ici. M137 19/19 contient 18 simulations ; M138 `verify_plan.py` 50/50 valide le plan, pas le produit. Aucun test backend réel, navigateur/appareil réel, multi-appareils ou production démontré. | Confirmé (limite de preuve) | Étiqueter systématiquement les tests ; récupérer les journaux V6 ; définir matrice de validation et ne pas assimiler simulation/validation de plan à validation réelle. |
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

**Mise à jour par le rapport final Mistral « Mission Archives et historique Flam’Quiz » du 27/12/2026 :** l'archive a été lue en mémoire sans extraction disque ; empreinte SHA-256 recalculée et concordante (`ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`), taille 126 408 octets et 29/29 entrées du manifeste interne concordantes. Le rapport décrit 39 entrées au total, 16 fichiers sources exportés, trois patches Git et des métadonnées locales. Cette vérification est attribuée au rapport Mistral ; ChatGPT n'a pas refait le calcul binaire indépendamment dans son propre environnement.

**Contenu désormais établi selon ce rapport :** l'archive contient V6 comme travail non commité sur `vibe/sync-v6-236795`, au-dessus de la base `50444af1f4a34d41f9aa6027a09f126ab809bf9d` (parent `d1920a6434dd550ce62451a5abd4145e19b9ffd9`). V6 comprend sources, Worker, authentification, synchronisation, migrations SQL et quatre fichiers de tests. Huit déclarations de tests sont présentes, mais leur exécution n'est pas prouvée par les journaux, absents de l'archive.

**Limites maintenues :** aucun rapport M1–M56 n'a été récupéré par cette archive ; M31 reste manquante. Le README V6 décrit une simulation locale, données fictives, D1/Worker locaux et aucune connexion distante. L'authenticité/intégrité de l'archive ne valide donc ni les tests V6 ni une capacité de production.

**Précaution :** aucune extraction disque, modification de source, test, build, installation, migration, déploiement, push/pull/merge, appel payant, signal ou nettoyage n'a été effectué pendant la mission Mistral.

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

**Absence constatée dans l'arbre Git ordinaire examiné :**
- aucun dossier ou fichier de prototype V6 dans l'arbre Git ordinaire de cette branche ;
- V6 est toutefois présente dans l'archive binaire, sous forme de sources/tests non commités sur `vibe/sync-v6-236795` (voir section 8.7) ;
- aucun rapport de mission M1–M56 identifié dans l'arbre Git ordinaire ni dans les 39 entrées décrites de l'archive V5/V6 ;
- le README V6 décrit une simulation locale, données fictives, D1/Worker locaux et aucune connexion distante.

L'absence de V6 comme commit Git ne signifie donc pas l'absence de ses sources : elles sont conservées dans l'archive. Les huit déclarations de tests V6 ne prouvent pas leur exécution ; les journaux attendus sont absents. Aucun test n'a été exécuté par l'inventaire statique de la branche.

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

La chronologie Git visible ne montre pas de commit de code V6. Le rapport Mistral établit que V6 existe comme travail non commité conservé dans l'archive, sur la branche locale `vibe/sync-v6-236795`, à partir de la base `50444af1f4a34d41f9aa6027a09f126ab809bf9d` (parent `d1920a6434dd550ce62451a5abd4145e19b9ffd9`). Il s'agit d'une couche de prototype local au-dessus de V5, pas d'une release ni d'un commit V6. Les huit déclarations de tests sont présentes, mais les journaux d'exécution manquent ; le README précise que le Worker/D1 sont locaux et que les données sont fictives.

Les jalons V0–V5 sont des commits de prototypes locaux, pas des numéros de missions M. Les messages Git et README ne remplacent pas les rapports de mission originaux ni les preuves d'exécution indépendantes.

Source : https://github.com/Valarkh/flamquiz/commits/backup/v5-v6-export-20261225


### 8.11 Réconciliation du rapport final Mistral — archives et historique — 27 décembre 2026

Rapport source : « Mission Archives et historique Flam’Quiz », statut PARTIALLY_RESOLVED. La mission n'a créé aucun fichier et n'a modifié aucune source.

#### Archive V5/V6 — preuve et portée

- Archive : `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, 126 408 octets.
- SHA-256 recalculé par Mistral et concordant : `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`.
- Manifeste interne : 29/29 entrées concordantes ; archive décrite comme 39 entrées, 16 fichiers sources exportés, trois patches Git et métadonnées locales.
- V6 est du travail non commité conservé dans l'archive, sur `vibe/sync-v6-236795`, base `50444af1f4a34d41f9aa6027a09f126ab809bf9d`, parent `d1920a6434dd550ce62451a5abd4145e19b9ffd9`.
- Contenu V6 annoncé : sources, Worker, authentification, synchronisation, migrations SQL et quatre fichiers de tests. Huit déclarations de tests sont présentes.
- README V6 : SHA-256 `21319a42834fdbc1e355708d86ab466f134e7654234e2643002def04cf8633eb`, 8 783 octets. Il décrit une simulation locale au-dessus de V5, données fictives, D1/Worker locaux, sans connexion distante.
- Les journaux `v6-test-output-20261225T124436Z.txt` et `v6-resources-20261225T124436Z.jsonl` sont absents, y compris de l'archive. Le résultat 8/8 en 78,784 s et le passage zombies 4→40 sont donc des informations secondaires non vérifiables par les journaux.
- La mission Mistral a lu l'archive en mémoire sans extraction disque. Le checksum et le manifeste sont considérés comme vérifiés par le rapport Mistral ; ils n'ont pas été recalculés indépendamment par ChatGPT dans son environnement.

#### Missions et archives encore manquantes

- M31 : `/workspace/flamquiz-mission31-reference.tar.gz` et équivalents locaux absents. Empreinte partielle secondaire connue : `9e12e16d…2789c9`, distincte de l'archive V5/V6.
- M1–M30 et M38–M56 : aucun rapport ou prompt original exploitable retrouvé ; M32 non documentée ; M33–M37 seulement fragments secondaires. Cela ne prouve pas que ces missions n'ont pas existé.
- M123–M134 : aucun export primaire, journal ou rapport final retrouvé. M123/M130/M131 sont évoquées secondairement ; M132–M134 inconnues.
- M123–M130 : objectifs seulement planifiés dans le rapport local M120, sans preuve d'exécution. M130 présente une divergence de libellé entre « documentation/CI/family gate » et « Test privé » : décision/clarification requise.
- Chemins `/home/appuser/flamquiz-reconstructed` et `/home/appuser/flamquiz-reconstruct-work` absents de l'environnement examiné.
- Les ZIP M118/M119 contiennent des versions de test M117 V1/V2/V3, pas les prototypes V0–V6 ni l'arbre M136/M138.

#### Réconciliation d'anomalies et de limites de preuve

- DATA-003 : M137 = 19/19 vérifications locales, dont 18 simulations ; M138 = architecture proposée seulement (outbox, operationId, payloadHash, baseRevision, CAS serveur, reçus idempotents, révisions monotones). Pas de correction applicative ni test backend réel.
- APP-004 : M135 confirme statiquement sur HTML de test SHA `e94f8511…c9cad8a` l'absence de contrôle MIME/taille et le fallback vers fichier original. État du HTML M136 SHA `1d5107cd…b6fbfde` non revérifié.
- DATA-001 : le profil `p1` est confirmé statiquement dans la branche M111 ; son état dans le HTML M136 n'a pas été revérifié.
- DATA-007 : les projections/read paths des README V3/V6 ne démontrent pas dynamiquement un strict read-only ; reste à vérifier.
- INFRA-002 : `window.claude` est une dépendance statique ; runtime Claude.ai Artifacts seulement probable selon M138-RUNTIME, non confirmé.
- INFRA-003/007 : fournisseur, CAS, quotas et isolation serveur restent inconnus/non prouvés.
- INFRA-010 : relevé Mistral 11 zombies au début et à la fin, dont 10 Git, tous PPID 1 ; PID 36/2357 (1,53 %), mémoire 3,80→3,93 %, aucune augmentation de zombies. Ce relevé est historique et ne représente pas l'état courant. Cause racine non démontrée.
- DEV-002 : la mention « tests V6 sur copie V1 » peut concerner un HTML de test, tandis que l'ancestry V6 est V5 ; contradiction non démontrée.
- DEV-003 : les huit tests V6 déclarés n'ont pas de journaux d'exécution ; 50/50 M138 `verify_plan.py` valide le plan, pas le produit.

#### Intégrité de la base de travail et conditions d'arrêt

- HTML M136 inchangé selon Mistral : 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Mistral rapporte les empreintes contrôlées M114, tests M111 et rapports M136/M137/M138/M138-RUNTIME inchangées.
- Aucun test, build, installation, migration, déploiement, push/pull/merge, appel payant, signal ou nettoyage.
- Recommandation : conserver DEV-001 bloqué et DEV-003 comme limite majeure. Aucune validation d'ouverture familiale ou de production n'est acquise.

#### Décisions et prochaines preuves nécessaires

1. Retrouver l'archive M31 et les exports originaux M1–M56 et M123–M134.
2. Retrouver les journaux V6 ou rejouer ultérieurement ses tests sur une copie isolée, avec autorisation et surveillance des ressources.
3. Clarifier le libellé M130.
4. Clarifier DEV-002 (copie V1 vs ancestry V5).
5. Comparer les constats APP-004, DATA-001 et DATA-003 avec le HTML M136 exact avant correction.
6. Maintenir les garanties backend, isolation et synchronisation en P0 tant qu'elles ne sont pas prouvées.

Cette réconciliation documentaire n'autorise aucune correction de code, fusion de PR, modification d'hébergement ni ouverture aux familles.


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


### 8.12 Réconciliation du rapport final M139 — base centrale constituée — 27 décembre 2026

**Statut : RESOLVED pour le transfert archivistique.** Cette résolution ne ferme pas l'incident INFRA-010 (zombies), qui reste ouvert et sans cause racine démontrée.

#### Publication GitHub vérifiée

- Dépôt : `Valarkh/flamquiz`.
- Branche dédiée effective : [`vibe/m136-m138-base-centrale-20261227-b6438e`](https://github.com/Valarkh/flamquiz/tree/vibe/m136-m138-base-centrale-20261227-b6438e).
- Base documentaire : `docs/memoire-centrale-flamquiz-20261227`, commit `281d85dc04064bd302afb39bf629879842a87fa0`.
- Premier commit : [`2075dcef0893ecf9dc05508b5d7659e361d958a9`](https://github.com/Valarkh/flamquiz/commit/2075dcef0893ecf9dc05508b5d7659e361d958a9), 21 archives et manifeste initial.
- Commit final / HEAD distant confirmé : [`598350d7925c12ba5e5013e5d48de4e657783068`](https://github.com/Valarkh/flamquiz/commit/598350d7925c12ba5e5013e5d48de4e657783068), modification du seul manifeste.
- Manifeste : [`preserved/M136-M138/MANIFESTE-TRANSFERT.md`](https://github.com/Valarkh/flamquiz/blob/598350d7925c12ba5e5013e5d48de4e657783068/preserved/M136-M138/MANIFESTE-TRANSFERT.md), 34 637 octets, SHA-256 `b798f4b96e76c75519fba0df954db19a79fac2fcddf702b9b4666879c551d751`.
- Comparaison de la branche d'archive à sa base documentaire : deux commits d'avance, aucun en retard ; 22 ajouts au premier commit, tous sous `preserved/M136-M138/`. Le commit final modifie le seul manifeste ; les 21 archives n'ont pas changé.
- Répartition : 13 fichiers `core/`, 5 `annexes/`, 3 `adjacent/`, plus le manifeste.
- Vérification rapportée par Mistral : 21/21 SHA-256 du préflight confirmés avant copie ; 21/21 comparaisons source/destination identiques (taille, SHA-256, comparaison binaire) ; 22/22 fichiers relus conformes depuis GitHub au premier commit, puis à nouveau au commit final.
- Audit statique de sensibilité : aucun credential réel détecté selon le rapport ; cette analyse ne prouve pas l'absence absolue de données sensibles.

#### Workspace source protégé

- Branche source inchangée : `vibe/m115-mises-a-jour-transparentes-b6438e`.
- HEAD source inchangé : `c220474b60c64762441b8e0c368f0062a5e4be74`.
- Status initial/final identique, SHA-256 : `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`.
- HTML source inchangé : 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Worktree d'archive isolé conservé : `/workspace/github__Valarkh__flamquiz-m139-base-centrale`.
- Aucun test applicatif exécuté ; aucun PR, merge, release, suppression de branche, changement de `main` ou déploiement.

#### Lacunes toujours ouvertes

- `reports/M112/M112-01.md` : manquant dans l'environnement inspecté ; aucun substitut créé.
- `tests/M135/` et `tests/M138-RUNTIME/` : absents au préflight ; recherche dans les autres environnements non exhaustive.
- Historiques M1–M56 et M123–M134 toujours incomplets.
- Les 389 chemins non suivis n'ont pas été transférés en bloc.
- La base centrale doit être complétée progressivement par chaque environnement avec les pièces qu'il détient, en indiquant provenance, statut de preuve et empreintes. Ne jamais fabriquer un rapport original absent.

#### Incident ressources — INFRA-010 reste ouvert

- PID : 36/2357 (1,53 %) au début ; 40/2357 (1,70 %) à la fin.
- Mémoire : 4,23 % au début ; 5,04 % à la fin.
- Zombies : 11 au début ; 15 à la fin, soit +4.
- Quatre zombies additionnels : PID 1963, 1984, 2084 et 2172 ; tous PPID 1, sans ligne de commande récupérable.
- Associations temporelles rapportées avec `ls-remote`, `worktree add` et les deux commits. Le trailer de hook est présent, mais la causalité exacte n'est pas démontrée.
- Aucun kill, signal, nettoyage ou contournement de hook effectué ; aucun seuil d'alerte atteint.
- Conclusion : nouvelle augmentation observée, cause racine non établie, aucune correction validée. Conserver INFRA-010 ouvert et les mesures de précaution existantes.

Source de cette réconciliation : rapport final M139 fourni par le propriétaire le 27/12/2026, plus vérification GitHub de la branche, du diff et du commit final effectuée par ChatGPT.


### 8.13 Résultat M140 — collecte documentaire Mistral — 27 décembre 2026

**Statut : PARTIALLY_RESOLVED.** Inventaire read-only terminé ; aucun transfert réalisé. Voir le [rapport M140](M140-COLLECTE-MISTRAL-20261227.md).

#### Divergence de l'empreinte du status source — blocage de transfert

- Workspace source : branche `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD `c220474b60c64762441b8e0c368f0062a5e4be74`, rapporté inchangé.
- Empreinte initiale du status : 24 789 octets, 395 lignes, SHA-256 `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`.
- Empreinte finale du status sans en-tête de branche : 24 626 octets, 393 entrées, SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`.
- Écart : 163 octets et deux lignes ; cause non déterminée. La différence de commande et une évolution externe ne sont pas départagées.
- Aucun changement volontaire ni commande d'écriture n'est rapporté, mais l'identité de l'état source n'est pas certifiée.
- **Décision conservatoire :** aucun transfert depuis le workspace source tant que la méthode de capture et la divergence ne sont pas réconciliées. Ne pas modifier le workspace pour « réparer » l'écart.

#### Nouveaux éléments de collecte

- M112 retrouvé sur la tête de la PR #64 (`bbecef53667ae98ee88c4bed7664c570836aeddb`), rapport primaire distant, non présent dans les worktrees/branches centrales inspectés. Intégration à arbitrer après revue de sensibilité ; aucune copie transférée.
- Candidats locaux : sept rapports M111, un rapport M113, `tools/README.md`, deux harness M111/M113 et quatre suppléments M117. Non transférés ; audit de sensibilité absent. Les empreintes doivent être recalculées depuis les originaux, la transcription tabulaire du rapport étant aplatie.
- M109 et M110 déjà présents et identiques sur `main` et la branche documentaire ; aucun transfert.
- M114 : préserver la version avec addendum, 15 687 octets, SHA-256 `cc7af7ff366b2e66388885383e484afff14a22a3534269e39c66bcc1998e62de`. La copie de 10 084 octets est pré-addendum et ne doit pas la remplacer.
- Aucun original primaire M1–M56, M90–M95, M97–M108 et M123–M134 trouvé dans le périmètre inspecté. M31 et journaux V6 restent introuvables dans les chemins ciblés. Ces absences ne valent pas preuve d'absence dans tous les environnements.
- INFRA-010 : 15 zombies identiques avant/après M140, tous PPID 1 (14 Git et un sh). Aucun nouveau zombie ni intervention. Incident toujours ouvert, cause racine non établie.

Aucune anomalie applicative n'est fermée ou reclassée sur la seule base de M140. Les tests Node historiques rapportés 16/16 pour M117 ne sont pas rejoués et ne constituent pas une validation navigateur/appareil réel.


### 8.14 Résultat M141 — divergence du status Git source toujours non résolue — 27 décembre 2026

**Statut : blocage de transfert maintenu ; cause racine indéterminée.** Voir le [rapport M141](M141-RECONCILIATION-STATUS-20261227.md).

- Deux captures M141 identiques, commande `git status --porcelain=v1 --branch --untracked-files=all` avec options de configuration précisées dans le rapport ; dérivation sans en-tête identique au relevé final M140 : 24 626 octets, 393 lignes, SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`.
- En-tête actuel : 47 octets et une ligne. Écart résiduel à M139 : 116 octets et une ligne (comparaison avec la sortie actuelle avec en-tête).
- 389 chemins non suivis et quatre changements suivis non indexés, identiques entre les deux répétitions. Les listes brutes historiques M139/M140 ne sont pas disponibles pour vérifier l'identité des chemins dans le temps.
- Branche source et HEAD rapportés identiques avant/après M141 ; aucun fichier ou état Git modifié, aucun transfert, test/build, signal ou nettoyage.
- Cause possible : différence de méthode de capture ou évolution historique ; aucune n'est prouvée. Les commandes exactes et sorties brutes historiques sont nécessaires pour lever le blocage.
- INFRA-010 inchangé : 15 zombies identiques avant/après, tous PPID 1 ; aucune intervention et aucune clôture.

Aucune anomalie applicative n'est fermée ni reclassée sur la base de cette mission. Ne pas autoriser de transfert depuis le workspace source tant que la divergence n'est pas expliquée par des éléments primaires comparables.


### 8.15 Résultat M143 — inspection M111/M113 et README outils — 27 décembre 2026

**M143 RESOLVED pour l’inspection documentaire ; aucun transfert effectué.** Rapport détaillé : [M143 — vérification ciblée des candidats M111/M113](M143-VERIFICATION-CANDIDATS-M111-M113-20261227.md).

- Neuf documents inspectés dans le workspace Mistral : sept rapports M111, un rapport M113 et `tools/README.md`. Tous sont rapportés présents, réguliers, lisibles, suivis et propres. Les blobs recalculés depuis les octets locaux correspondent à l’index et à HEAD ; status ciblé final vide.
- La revue de sensibilité n’a pas identifié de credential ni de donnée réelle d’enfant selon le rapport, mais certains détails opérationnels sont à traiter avec prudence avant publication. La revue statique ne prouve pas une absence absolue d’informations sensibles.
- Les nombres de tests historiques (13/13, 11/11, 7/7, 8/8, 39/39 et 60/60) restent des résultats déclarés dans les rapports ; aucun test n’a été rejoué en M143 et aucune validation navigateur, appareil, backend ou multi-appareils n’est acquise.
- Les tableaux tailles/SHA-256 individuels et commits par chemin du rapport reçu étaient aplatis/désalignés ; aucune valeur individuelle ambiguë n’est recopiée. Récupérer une sortie brute structurée avant de publier les empreintes exactes.
- Workspace source revalidé avant/après : branche `vibe/m115-mises-a-jour-transparentes-b6438e`, HEAD `c220474b60c64762441b8e0c368f0062a5e4be74`. PID 40/2357, 15 zombies identiques avant/après, tous PPID 1 ; aucun nouveau zombie, signal, kill ou nettoyage.
- Aucun fichier source créé/modifié, aucune copie/transfert, aucun commit/push/changement de branche/PR, aucun test/build/installation/appel payant/déploiement. Harness M111/M113 et suppléments M117 non inspectés.
- **Le blocage du transfert M139/M140 demeure actif.** M143 ne le lève pas ; M141/M142 ne l’ont pas résolu. Aucun transfert ne doit être effectué sans réconciliation et autorisation distincte du propriétaire.
- **Aucune anomalie applicative n’est fermée, corrigée ou reclassée sur la seule base de M143.** INFRA-010 reste ouvert ; les 15 zombies sont inchangés durant cette inspection.

### 8.16 Clarification de la portée de la divergence M139/M140 — 27 décembre 2026

**Statut documentaire : clarification de gouvernance ; la cause technique de l'écart reste indéterminée.**

Le propriétaire a retrouvé une réponse de Mistral confirmant que M139 était déjà terminée et RESOLVED lorsque M140 a commencé. M140 a relu le rapport et le manifeste M139 et vérifié son worktree ; elle n'a pas réexécuté les 21 transferts. Les 21 archives M139 restent donc validées dans les limites des contrôles d'intégrité et de relecture consignés au rapport M139. La divergence de status découverte ensuite par M140 ne remet pas rétroactivement en cause l'archivage M139.

M140 reste PARTIALLY_RESOLVED : inventaire read-only, récupération de M112 sur PR #64 et identification des candidats, sans création ni transfert. M141 a reproduit le status final M140 sans expliquer l'écart historique avec M139. M142 n'a pas retrouvé les sorties brutes historiques. La cause racine n'est pas démontrée et ne doit pas être reconstruite.

Les anciennes décisions de blocage global des transferts, consignées dans les sections 8.13 à 8.15 et les rapports M140–M143, sont désormais à lire comme des mesures conservatoires historiques dont la portée est clarifiée ici : elles ne remettent pas en cause M139 déjà achevée et ne constituent pas un verrou global sur toute collecte future. Une nouvelle copie depuis le workspace source exige toutefois des vérifications propres aux fichiers (provenance, intégrité, sensibilité, état de la source) et une autorisation distincte du propriétaire.

M143 a inspecté en lecture seule neuf documents (sept rapports M111, un rapport M113 et tools/README.md) ; son rapport déclare leur présence, leur état suivi/propre et la concordance des blobs locaux, de l'index et de HEAD. La revue de sensibilité n'a pas détecté de credential ni de donnée réelle d'enfant selon le rapport, avec réserves explicites. Les tableaux individuels de tailles/SHA-256 reçus étant aplatis/désalignés, aucune empreinte individuelle n'est reprise comme valeur vérifiée. M143 n'a effectué aucun transfert et **la présente clarification n'autorise aucun transfert**. Une autorisation séparée doit être demandée avant copie des neuf fichiers.

INFRA-010 reste ouvert ; cette clarification ne modifie aucun statut d'anomalie technique ni aucune conclusion sur les zombies.


### 8.17 Audit Claude — candidats complémentaires et précisions (27 décembre 2026)

Source : rapport complémentaire Claude transmis par le propriétaire, lecture seule. Les éléments ci-dessous sont des constats rapportés par Claude ; les simulations sont isolées, avec données fictives. Ils ne constituent pas une validation backend/navigateur indépendante. Les nouveaux candidats restent à vérifier sur la version exacte M136/M138 avant correction.

#### Précisions P0 sur DATA-003

- **AUD-01 — écrasement distant dans F (P0, V-sim rapporté).** Une écriture locale préparée hors ligne (total 5) est renvoyée sur une valeur distante plus récente (total 9) sans conflit. Claude indique que seules les opérations déjà confirmées sont comparées et qu'aucune vérification de révision serveur avant `set` n'existe dans F. Cela précise DATA-003 ; ne pas créer un doublon de DATA-003.
- **AUD-02 — perte d'un conflit dans F (P0, V-sim rapporté).** Après détection d'un conflit 5/9, une nouvelle modification locale à 6 est envoyée ; l'accusé de réception efface ensuite l'enregistrement de conflit et la copie distante. Cela précise DATA-003. Simulation mémoire uniquement, pas de vrai backend.

#### Nouveaux candidats à réconcilier

| ID Claude | Priorité rapportée | Constat | Statut documentaire actuel | Preuve requise |
|---|---:|---|---|---|
| AUD-03 | P0 | Restriction d'âge Claude potentiellement incompatible avec l'usage autonome par des enfants. | Candidat réglementaire/contractuel ; portée exacte non validée. | Sources officielles à jour et analyse de la distinction compte enfant / application opérée par un adulte. |
| AUD-04 | P1 | Signalements stockés dans l'espace privé de chaque compte, sans boîte de réception transversale pour responsable. | Candidat fonctionnel et d'autorisation. | Vérifier le besoin produit et concevoir un accès adulte explicite côté serveur. |
| AUD-05 | P1 | Dans M, `saveStars()` n'écrit pas tant que `loaded` est faux ; risque de progression perdue. | Constat de code rapporté ; distinct de DATA-002 selon Claude. | Vérifier sur M136/M138 exact et tester panne/chargement initial. |
| AUD-06 | P1 | Quiz et progression écrits séparément en fin de partie, sans atomicité. | Candidat de cohérence des données. | Vérifier le flux M136/M138 et tester interruption entre écritures. |
| AUD-07 | P2 | `user.id()` nul non géré explicitement. | Candidat de robustesse/gestion d'identité. | Vérifier le code et tester session absente/expirée. |
| AUD-08 | P2 | Google Fonts chargé depuis un tiers. | Dépendance externe rapportée. | Inventaire des polices et décision d'auto-hébergement/confidentialité. |
| AUD-09 | P1 | Génération imputée au compte et au quota Claude connecté. | Dépendance d'exploitation rapportée par documentation Claude. | Vérifier contrat/quota officiel et définir quotas/coûts propres au service indépendant. |

Aucune de ces entrées ne ferme une anomalie existante ni ne démontre une correction. AUD-03/AUD-09 nécessitent une vérification documentaire officielle ; AUD-04 à AUD-08 nécessitent une vérification statique sur la version de référence. AUD-01/AUD-02 doivent être convertis en tests P0 bloquants sur un vrai backend avant toute reprise de la synchronisation F.

Référence détaillée : [Audit Claude — sortie de l'environnement](AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md) (rapport archivé sous `reports/`).


### 8.18 Première vérification statique directe du HTML M136/M138 — 27 décembre 2026

Source : [rapport d'audit statique M136/M138](AUDIT-STATIQUE-M136-M138-20261227.md). Lecture GitHub du fichier `preserved/M136-M138/core/FlamQuiz-vivante.html` sur la branche `vibe/m136-m138-base-centrale-20261227-b6438e`, blob Git `ee830ab51e730919773ea031a1a0a6c833544dba`, SHA-256 consigné dans le manifeste M139 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. Lecture statique uniquement, aucun test exécuté.

- **DATA-003 / AUD-01 / AUD-02 :** M136/M138 utilise une outbox IndexedDB, mais le chemin `syncLocalOperationLocked` (lignes 2260–2272) écrit par `col.doc(...).set(...)` sans lecture/révision distante ni CAS visible. `readSnapshot` (2329–2358) peut fusionner la valeur locale quand la signature distante diffère ; la détection `markConflict` est conditionnée à `latest.remoteConfirmed` dans le chemin consulté. `acknowledgeSnapshot` (2314–2323) supprime les opérations de révision inférieure ou égale à l'opération acquittée. Cela confirme statiquement le risque structurel DATA-003 et rend les scénarios AUD-01/AUD-02 cohérents avec le code. Les simulations Claude restent des simulations ; aucune reproduction indépendante ou validation backend réel n'a été exécutée.
- **APP-004 :** M136/M138 accepte `image/*` côté input (ligne 1866), limite l'interface à trois photos (1886), réduit à 1 600 px dans `shrink` (1907–1911), mais retourne le fichier original en cas d'échec (1912). Aucune validation MIME réelle ou taille fichier n'est visible dans le flux ciblé. Fallback confirmé statiquement sur le HTML exact M136/M138 ; audit complet du flux photo à poursuivre avant correction.
- **AUD-06 :** la fin de partie attend `saveStars()` (2517), puis enregistre le quiz séparément par `store(quiz)` (2519). Pas d'atomicité commune visible ; interruption entre les deux peut laisser un état partiel. Confirmé statiquement, pas testé par interruption.
- **AUD-05 :** le constat de Claude selon lequel `saveStars()` n'écrit rien tant que `loaded` est faux n'est pas confirmé pour M136/M138 : `store()` enregistre d'abord dans IndexedDB, puis diffère uniquement la synchronisation distante lorsque `!col || !loaded`. Il peut rester applicable à la version main examinée par Claude, mais ne doit pas être transposé à M136.
- **Identité / profils :** `PROFIL='p1'` reste codé en dur (ligne 1933) ; le scope IndexedDB utilise userId+profil (2108), mais cela ne démontre pas une isolation serveur par profil. `user.id()` est concaténé au chemin `data/users/<id>` sans contrôle explicite de nullité dans le bloc d'initialisation (2905).
- **Dépendances :** runtime `window.claude.use` (2900), `sample.json` (2028), `db`/`user`/collection/snapshot (2905–2909), Google Fonts (ligne 8).

Aucune anomalie n'est corrigée ou fermée. Priorité : concevoir CAS/révisions et idempotence serveur ; tester AUD-01/AUD-02 ; corriger le fallback photo et ajouter validation réelle ; rendre la fin de partie atomique ; concevoir identité/familles/profils côté serveur. Les tests navigateur, IndexedDB natif, backend, multi-comptes et multi-appareils restent à exécuter dans un environnement isolé autorisé.


### 8.19 Ressources et flux de signalement M136/M138 — seconde lecture statique (27 décembre 2026)

Source : addendum du [rapport statique M136/M138](AUDIT-STATIQUE-M136-M138-20261227.md). Lecture seule.

- **AUD-04 — signalements privés par compte (P1, confirmé statiquement).** `report(context)` (ligne 1085) appelle `store({id,type,text,context,date})` (ligne 1096). Le stockage utilise la collection du compte courant `data/users/<userId>`. Aucune boîte de réception centrale ou autorisation multi-familles n'est visible. Prévoir un service de signalement côté serveur avec droits adultes explicites et minimisation des données.
- **AUD-07 — identifiant utilisateur nul (P2, confirmé statiquement comme garde absente).** Le bloc d'initialisation vérifie `db&&user`, puis utilise `await user.id()` pour construire `data/users/<userId>` sans garde explicite contre null/vide. Le résultat réel du runtime n'a pas été testé.
- **Ressources graphiques :** tous les noms de fichiers `illustrations/` extraits du HTML sont présents dans le dossier racine `illustrations/` de `main` et de la branche M139. Toutefois, le dossier n'est pas inclus dans le manifeste M139 ; l'équivalence avec les fichiers du workspace M136/M138 n'est pas prouvée.
- **Dépendance manquante :** le HTML charge `update-client.js` à la ligne 2925 ; ce fichier renvoie 404 à la racine de `main` et de la branche M139. Son rôle et son emplacement éventuel dans d'autres environnements restent inconnus.
- **Ressources racine :** `sw.js`, `index.html` et `_headers` existent à la racine de `main` et de la branche M139, mais ne figurent pas dans le manifeste M139. Le HTML ne montre pas de référence directe à `navigator.serviceWorker` ; le rôle possible d'`update-client.js` reste inconnu.

Aucune correction n'a été faite et aucun test d'accès multi-comptes, de soumission de signalement ou d'enregistrement service worker n'a été exécuté. L'inventaire des assets exacts du workspace M136/M138 reste à compléter avant toute reconstruction ou publication.


### 8.20 Précisions sur IndexedDB et Web Locks dans M136/M138 — 27 décembre 2026

- **DATA-012 — verrouillage inter-onglets :** `withDocumentLock` (ligne 2257 du HTML archivé) utilise Web Locks si `navigator.locks.request` existe, mais retombe sur l'exécution directe du callback en son absence. Le verrouillage inter-onglets n'est donc pas garanti sur les navigateurs sans Web Locks. Cela précise le risque DATA-012 ; aucun test réel multi-onglets n'a été exécuté.
- **Protection des données locales :** aucune primitive de chiffrement applicatif (`crypto.subtle`, `encrypt`, `decrypt`) n'a été trouvée dans le HTML M136/M138 lors de la recherche. Les opérations IndexedDB semblent stockées comme objets de données ordinaires. Cela ne permet pas de conclure sur le chiffrement au niveau navigateur/OS ; l'exigence de protection locale doit être définie dans l'architecture cible.

Aucun test multi-onglets, aucun audit du profil navigateur et aucune vérification du chiffrement au repos n'ont été effectués. Ne pas déclarer une vulnérabilité du disque ou du navigateur sur cette seule base.


### 8.21 Historique des ressources statiques — complément (27 décembre 2026)

- `update-client.js` : le fichier est référencé par le HTML M136/M138 (ligne 2925), mais renvoie 404 dans `main` et la branche M139 ; la liste GitHub des commits sur ce chemin est vide. Source locale non commitée ou renommage éventuel non recherchés exhaustivement.
- `illustrations/` : commit historique `76b2cc65672e135b103e77746851b45a58ff00c1` (24/12/2026) décrivant l'extraction de 69 images base64 vers des WebP nommés. Les noms référencés par le HTML sont présents dans la branche M139 et dans `main`, mais leur identité avec les octets du workspace M136/M138 n'a pas été comparée.

La reconstruction doit inventorier les ressources statiques et confirmer leur provenance avant d'utiliser l'arbre Git courant comme copie de référence. Aucun test visuel/navigateur ni aucune restauration n'a été effectué.


### 8.22 Analyse détaillée de l'outbox, des ACK et du mode hors ligne M136/M138 — 27 décembre 2026

- **DATA-003 / AUD-01 (P0, confirmé statiquement sur M136/M138) :** `syncLocalOperationLocked` écrit directement par `col.doc(...).set(...)` sans lecture préalable de la version distante, CAS, révision serveur ou clé d'idempotence. `readSnapshot` ne crée un conflit durable que si l'opération locale est déjà `remoteConfirmed`. Une opération pending après hors ligne peut donc être renvoyée sur une valeur distante plus récente. Le scénario Claude V-sim est cohérent avec le code, mais n'a pas été reproduit indépendamment dans un navigateur/backend.
- **DATA-003 / AUD-02 (P0, confirmé statiquement sur M136/M138) :** `acknowledgeSnapshot` supprime toutes les opérations du même document dont la révision est inférieure ou égale à celle dont la signature est reconnue. Une opération ancienne marquée conflit peut ainsi être supprimée lors de l'acquittement d'une opération plus récente du même document. `retryStore` refuse de réessayer un état conflictuel ; aucun écran de résolution adulte n'est visible dans le code consulté.
- **DATA-012 (P1, précisé) :** Web Locks est facultatif ; sans `navigator.locks.request`, `withDocumentLock` exécute le callback sans verrou. Les événements `pagehide` et `visibilitychange` lancent une préservation asynchrone ; la promesse de `pagehide` n'est pas attendue. Tester deux onglets, navigateur sans Web Locks et fermeture immédiate pendant écriture. Ce dernier point reste un risque candidat non reproduit.
- **Stockage local :** IndexedDB utilise les stores `operations` et `meta`, scope `userId+PROFIL`, opérations avec révisions locales. Aucune primitive de chiffrement applicatif n'a été trouvée ; le chiffrement navigateur/disque reste inconnu.
- **INFRA-006 (précisé sur les fichiers racine actuels) :** `sw.js` blob `dc18eb4a3f09d22d38ad7ed3dce23a5f726bc05c` précache uniquement le HTML et ne traite que les navigations ; pas d'assets/images/polices. Le HTML M136/M138 ne montre aucun appel d'enregistrement de service worker et référence `update-client.js` à la ligne 2925, mais ce fichier est absent de `main` et de la branche M139 (404), sans commit GitHub retrouvé pour ce chemin. L'enregistrement effectif du worker n'est donc pas démontré. Génération explicitement indisponible hors ligne et sans runtime Claude.
- **Limite de portée :** la présence de `sw.js` dans l'arbre Git ne prouve ni son déploiement, ni son enregistrement, ni un mode hors ligne complet. Aucun test navigateur ou appareil réel n'a été effectué.


### 8.23 Comparaison exacte des fonctions critiques M136/M138 vs M111 — 27 décembre 2026

Comparaison statique octet par octet de sous-chaînes entre le HTML M136/M138 (blob `ee830ab51e730919773ea031a1a0a6c833544dba`) et le HTML de la branche `feature/M111-fiabilite-produit` (blob `e4b26bba1840855d9d8bdb22749816b37871bdc5`). Les fonctions `syncLocalOperationLocked` (1 172 caractères), `acknowledgeSnapshot` (759), `markConflict + readSnapshot` (2 047), `shrink` (384), `saveStars + watchStore` (497) et `report` (1 249) sont **strictement identiques** dans les deux fichiers.

Conséquences : M111 n'apporte aucune correction à DATA-003/AUD-01/AUD-02, APP-004 ou AUD-04 dans ces chemins critiques ; les risques statiques persistent dans les deux versions. La fin de partie utilise aussi deux appels séparés `saveStars()` puis `store(quiz)` dans les deux extraits consultés.

Différence notable : M111 ajoute un enregistrement inline du service worker sur HTTPS après `load`, avec erreurs silencieusement ignorées ; M136/M138 charge à la place `update-client.js`, introuvable dans les arbres Git consultés. Le worker lui-même ne précache que le HTML. La registration M111 n'a pas été testée dans un navigateur.

Comparaison limitée aux fonctions listées ; aucun test, merge ou changement applicatif. Voir [rapport d'audit statique](AUDIT-STATIQUE-M136-M138-20261227.md).


### 8.24 Qualification des preuves M137-SYNC et M138 — 27 décembre 2026

Le rapport primaire M137-SYNC-01 archivé sous `preserved/M136-M138/core/reports/M137-SYNC/M137-SYNC-01.md` décrit 19/19 diagnostics : 18 simulations Node/VM avec faux backend/IndexedDB/DOM/Web Locks et une vérification statique `pagehide`. Le rapport précise qu'un diagnostic réussi reproduit le comportement, même dangereux ; ce ne sont pas des critères de sécurité validés.

- **F-01/F-02 :** écrasement après hors ligne et suppression d'une alternative conflictuelle par ACK ; mécanismes client statiquement confirmés et reproduits dans le faux backend. Backend réel inconnu.
- **F-03 / DATA-001 / INFRA-007 :** profil `p1` codé en dur ; scope IndexedDB inclut le profil mais collection distante uniquement par `userId`. Le test p1/p2 montre une collision possible sur un même document distant ; règles serveur inconnues. Multi-profils non autorisé avant correction et tests B.
- **F-04 / DATA-002 :** le client marque distant confirmé après résolution de `.set()`. Le faux backend peut résoudre sans écrire, mais le contrat réel `.set()` n'est pas connu ; risque dépendant du fournisseur, pas incident réel établi.
- **F-05/F-06 / DATA-004 :** absence de révision monotone/garde anti-snapshot ancien ; simulations de snapshot hors ordre reproduisent régression de progression et faux conflit. L'ordre réel d'`onSnapshot` reste inconnu.
- **F-07 / DATA-003 :** aucun parcours adulte de résolution local/distant/fusion ; `retryStore` refuse un conflit et `syncCenter` ne propose pas de choix.
- **F-08/F-12 / DATA-003 :** reprise après réponse perdue ou après `syncing` peut réémettre `.set()` ; aucun `operationId`/reçu serveur visible. Effets métiers réels non testés.
- **F-09 / DATA-012 :** échec de commit local simulé pendant rechargement et préservation `pagehide` non attendue ; fermeture réelle non testée.
- **F-10 / AUD-06 :** fin de partie non atomique ; statique uniquement.
- **F-11 / DATA-003 :** Web Locks ne sérialise que dans une portée locale ; ne fournit aucune garantie inter-appareils.

**M138 :** le rapport M138-01 indique que T01–T15, backend réel, navigateur et appareils n'ont pas été exécutés. Le résultat `verify_plan.py` 50/50 vérifie des chaînes/documentations, des références F/T, des termes d'architecture, des empreintes et des motifs de secrets ; il ne teste pas l'implémentation. `tests/M138/ACCEPTATION.md` est un protocole S/B/N/D, pas un résultat de test.

Les preuves M137/M138 affinent DATA-001/002/003/004/012 et AUD-06 mais ne ferment aucune anomalie. Toute mention 19/19 ou 50/50 doit conserver la qualification « diagnostic simulé » ou « contrôle documentaire ».


### 8.25 Prototype V5 indépendant — portée et limites (27 décembre 2026)

Branche `backup/v5-v6-export-20261225`, HEAD vérifié `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`. Les fichiers `prototype-local/v5/` ont été relus en lecture seule. V5 contient un Worker loopback-only, D1 locale, sessions adulte/enfant séparées, modèle familles/profils, autorisations familiales côté serveur local, export/restauration versionnés et récupération idempotente. Des suites de tests locales incluent un parcours Chromium automatisé et des refus d'accès croisés.

**Limites explicites :** données/identités fictives, loopback uniquement, aucun backend distant ni authentification de production, synchronisation multi-appareils et résolution des conflits non implémentées, IndexedDB/exports non chiffrés, cookie parent sans `Secure` parce que HTTP local. Les résultats de tests inscrits dans README sont des déclarations historiques ; aucune suite n'a été rejouée pendant cet audit.

V5 peut servir de référence de conception pour les adaptateurs et la séparation famille/profil, mais n'est pas une solution de sortie Claude prête à publier. Ne pas fusionner ou déployer. M145 a depuis identifié l'archive V5/V6 et vérifié son blob, sa taille, son SHA-256 et les 29 empreintes du manifeste interne selon le rapport Mistral ; les 16 sources V6 ont été inventoriées par chemin, mais n'ont pas été extraites ni préservées séparément dans GitHub. Voir `reports/M145-RECUPERATION-V6-20261227.md`.


## 8.25 — M146 : renouvellement Vibe, workspace partiellement concordant et zombies pendant les lectures (27/12/2026)

**INFRA-010 — toujours ouverte.** Le diagnostic immédiatement antérieur à M146 avait relevé 2 zombies. M146, dans le même hostname/boot_id/namespace PID, a terminé avec 5 zombies (PID 215/226 git, 727 gh, 785 bash, 786 find ; tous PPID 1). Trois nouveaux zombies sont apparus pendant les lectures GitHub/API. La contemporanéité est observée, mais la causalité n'est pas démontrée. pids.current final 32/2357 (~1,36 %), mémoire ~3,98 %. Aucun signal, kill, nettoyage ou intervention PID 1.

La baisse historique de 47 zombies (M145) à 2 au premier diagnostic est compatible avec un changement d'environnement entre ces deux relevés, mais les identifiants historiques M145 manquent pour prouver un redémarrage ou le devenir des 45 entrées.

**DEV-003 / traçabilité workspace :** M146 confirme quatre fichiers racine applicatifs et trois documents `docs/` identiques à la mémoire centrale actuelle, mais ne confirme pas l'intégrité de l'ensemble du workspace. Le HTML local (227 924 octets) diffère du HTML M136/M138 (264 108 octets). Le registre local (56 061 octets) diffère de la version distante (91 137 octets). 35 fichiers distants sont absents localement ; 82 fichiers locaux de taille égale n'ont pas été comparés par SHA-256. Statut tracked/untracked non vérifié, aucune commande Git autorisée.

**Décision conservatoire :** ne pas écraser le HTML local ni le registre différent. Récupérer sélectivement les documents manquants après vérification des destinations. Les sources primaires M111/M113, l'arbre exact M136/M138 et l'archive V5/V6 ne sont pas présents dans le workspace et ne doivent pas être reconstitués à partir de résumés.

Source : rapport M146 transmis par l'utilisateur, archivé dans `reports/M146-VERIFICATION-WORKSPACE-20261227.md`. Aucun test, build, extraction, synchronisation ou changement du workspace n'a été effectué.


### 8.26 — M147 : nouvel environnement Vibe, intégrité du workspace et persistance d'INFRA-010 (27 décembre 2026)

**INFRA-010 — toujours ouverte.** M147 relève 3 zombies au début et 4 à la fin (PID finaux 214/225 `git`, 1156/1335 `gh`, tous PPID 1). Une apparition pendant les appels/API est observée temporellement, sans causalité démontrée. pids.current passe de 25 à 26 sur 2357 (1,06 %→1,10 %) ; mémoire cgroup 3,81 %→3,71 %. Aucun signal, kill, nettoyage ou intervention PID 1. La cause racine n'est pas établie.

**Indépendance environnementale :** hostname et boot_id M147 sont différents de M146 ; nouveau filesystem/workspace constaté. Le namespace PID `pid:[4026532137]` et les limites cgroup sont identiques à M146. Conclusion : nouvel environnement de boot et nouveau filesystem local démontrés par les éléments rapportés, mais isolation physique complète de l'hôte/namespaces non démontrée. Comparaison M145 impossible faute d'identifiants historiques dans le rapport M145.

**DEV-003 / intégrité workspace :** workspace `/workspace/github__Valarkh__flamquiz`, branche `main`, HEAD `7c66278daa1d6be77b0b0ef79eaebc4660657147`, identique au HEAD distant. Comparaison read-only de l'arbre au même HEAD : 90/90 fichiers locaux hors `.git` identiques en contenu et mode ; aucun fichier supplémentaire, manquant ou différent détecté. Aucune commande Git n'a été exécutée.

**Limites :** clone partiel `blob:none` susceptible de fetch paresseux ; index Git non parsé ; reflogs et objets inaccessibles non examinés. L'absence absolue de commits locaux orphelins n'est donc pas prouvée. Le workspace n'a subi aucune modification, synchronisation, extraction, build, test, commit ou push.

**Décision opérationnelle :** M147 reçoit le verdict **PRÊT SOUS RÉSERVES**. Une mission légère et ciblée peut être envisagée selon DEC-027 et le protocole Vibe v1.2 ; ne pas lancer de récupération V6, synchronisation générale ou opération lourde sur cette seule base. INFRA-010 reste ouverte. Rapport : `reports/M147-REPRISE-ENVIRONNEMENT-INDEPENDANT-20261227.md`.


### 8.27 — M148 : échec de checkout promisor et hausse répétée des zombies (27 décembre 2026)

**INFRA-010 — toujours ouverte, gravité opérationnelle renforcée.** Le diagnostic M148 rapporte le même hostname, boot_id et namespace PID que M147, donc pas de changement d'environnement démontré entre les deux missions. Le workspace est un clone partiel `promisor=true`, `blob:none`. Le nombre de zombies passe de 5 à 6 pendant la tentative de création de branche ; le nouveau PID 2504 (`git`, PPID 1) apparaît pendant le fetch/checkout échoué. Les autres zombies finaux sont PID 214/225 (`git`) et 1156/1335/1537 (`gh`), tous PPID 1. `pids.current` passe de 27 à 28/2357 (1,14→1,19 %) et la mémoire de 170 446 848 à 213 499 904 octets (4,02→5,04 %).

Le fetch ciblé de la branche documentaire a abouti, mais le checkout a échoué avec un objet promisor manquant (`4c3cb62c3ea3f5d4046da039d60699eb450811dd`). Le rapport indique des écritures locales dans `FETCH_HEAD` et une ref de suivi distante. `main`/HEAD et le working tree sont rapportés inchangés ; aucune branche M148 locale n'a été créée. Aucun nettoyage, signal, kill, intervention PID 1 ou nouvelle tentative Git n'a eu lieu. Les packs n'ont pas été inspectés.

**Conclusion prudente :** nouvel élément corroborant la récurrence d'incidents pendant les opérations Git dans le clone partiel, mais causalité racine non établie. Ne pas répéter le fetch/checkout dans ce workspace, ne pas inspecter/manipuler/nettoyer les packs ou processus sans arbitrage. Les options de reprise (nouvel environnement avec clone complet après préservation vérifiée, ou flux API GitHub) exigent revue des risques et autorisation explicite du propriétaire. Ne pas assimiler l'échec à une corruption démontrée du dépôt distant.

Rapport source : `reports/M148-SOCLE-IDENTITE-BLOQUEE-20261227.md`. M148 : BLOQUÉE, aucun code produit ni test créé.

### 8.28 — IDENTITY-M151-001 : preuve de réauthentification déclarative dans le prototype M149 (27 décembre 2026)

**Constat — confirmé statiquement, périmètre prototype uniquement.** `linkIdentity()` et `unlinkIdentity()` acceptaient `currentProof` avec `verified`, `at` et `method`, sans authenticité serveur, liaison à la session, expiration ou consommation anti-rejeu. Ce constat ne démontre pas une vulnérabilité d’un service public, aucun backend réel n’existant dans le périmètre.

**Traitement M151 — corrigé dans un prototype distinct.** Nouveau port `ReauthenticationPort.issue()` / `consume()`, identifiant opaque lié au compte, à la session, à la méthode, à l’action, à `issuedAt`/`expiresAt` et à un identifiant unique. Le service revérifie les liaisons, la validité et la consommation ; la doublure simule une consommation atomique. Les anciennes preuves déclaratives sont refusées.

**Preuves :** branche `vibe/m151-reauth-proof-7eb751`, commit `cbadbb1e401d3ac82723d227ba70b131b1fd1d27`, parent `52c8d8fadc2ced1649035035e7925472187d983b`. **75/75 tests M151** et **47/47 tests M149** réussis ; 19 fichiers relus identiques et exactement 19 ajouts sans modification existante.

**Statut : Corrigé — non testé en réel.** Les tests sont des simulations L1. L’unicité globale, le stockage sécurisé, la vérification réelle des credentials et l’atomicité distribuée restent à valider sur un backend réel. `main` reste à `7c66278daa1d6be77b0b0ef79eaebc4660657147` et la branche M149 à `52c8d8fadc2ced1649035035e7925472187d983b`.

Rapport : `reports/M151-REAUTHENTIFICATION-IDENTITY-20261227.md`.

### 8.29 — M151 : observation INFRA-010 après les livraisons API (27 décembre 2026)

**INFRA-010 — toujours ouverte.** Les tests M151 sont restés à 6 zombies. Après les livraisons API, le contrôle final observe 7 zombies : nouveau `PID 6161`, commande `gh`, PPID 1, en plus des six processus historiques. `pids.current` passe de 32 à 33/2357 ; dernier relevé mémoire `223 014 912 / 4 236 247 040` octets, uptime 4 074,11 s.

L’apparition est temporellement associée aux appels `gh api`, sans causalité démontrée. Une seule hausse est observée à ce stade, sans accélération répétée établie. Aucun kill, nettoyage, signal ou intervention sur PID 1 n’a été effectué. Aucun Git local n’a été utilisé. Surveillance non destructive à poursuivre lors de la prochaine mission.


### 8.30 — M152 : préservation V6 et défauts P0 ciblés (27 décembre 2026)

**V6-M152-001 — Confirmé (statique).** L’archive, authentique et strictement identique à la source, contient 16 sources mais pas l’arbre nécessaire au Worker et aux suites : 16 occurrences d’imports vers 9 fichiers absents, sans `node_modules`, lockfile ni HTML de test. Les quatre suites et huit déclarations `test()` sont lues mais non exécutées. Aucune réparation ou reconstitution de l’archive n’a été tentée.

**V6-M152-002 — Reproduit (L1 simulé).** Le dédoublonnage de `sync.js` compare le JSON complet plutôt qu’un identifiant stable de tentative : le même `attemptId` avec une métadonnée différente produit deux logs/résultats et un double total. Un score 999 sur un quiz inexistant est accepté. Les règles DEC-010 à DEC-014 ne sont donc pas satisfaites dans le périmètre testé.

**V6-M152-003 — Reproduit (L1 simulé).** Les snapshots 12 puis 10 régressent révision et cache ; une ancienne outbox part avant le pull ; un `sync_conflict` supprime la copie locale ; deux écritures localStorage concurrentes perdent une opération. IndexedDB natif et navigateurs réels restent non testés.

**V6-M152-004 — Reproduit (L1) et confirmé (statique).** Un `id` d’opération fourni par le client peut collisionner et produire une erreur SQLite brute avec trou de révision. Le claim de révision est séparé du batch métier et le verrou est local au processus ; la concurrence inter-instances n’est pas démontrée.

**V6-M152-005 — À vérifier (référence UI).** Le HTML local mesure 227 924 octets avec SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`, tandis que la référence documentaire M136/M138 annonce 264 108 octets et SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. Aucune conclusion sur la bonne version et aucune substitution ; identification requise par le propriétaire.

**INFRA-010 — toujours ouverte.** M152 commence avec 7 zombies et termine la livraison applicative avec 9, dont les nouveaux PID 6871 et 7428 `gh`, PPID 1. `pids.current` passe de 33 à 38/2357 ; mémoire après livraison applicative 221 089 792 / 4 236 247 040 octets. Les tests et l’extraction restent stables. Association temporelle sans causalité démontrée ; aucun kill, nettoyage, signal ou intervention PID 1.

**Statut global :** anomalies ouvertes dans le prototype, sans affirmation de vulnérabilité d’un service public. Aucune correction de production n’est déclarée. V6 est candidate sous corrections, pas validée en l’état. Preuves : branche `vibe/m152-v6-preservation-7eb751`, commit `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df`, 52/52 fichiers relus identiques.

Rapport : `reports/M152-RECUPERATION-V6-20261227.md`.
