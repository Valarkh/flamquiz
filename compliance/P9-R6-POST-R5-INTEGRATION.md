# P9-R6 — Reprise post-R5 et préparation de l'implémentation

**Nature :** préparation d'intégration et de mission ; aucun code applicatif modifié.  
**Branche :** `prep/p9-r6-post-r5-integration-20261229`.  
**Base :** HEAD final P9-R5 `08df85c36545fa3aeea0a17e5a79b44fe066d678`.  
**Référence applicative R5 :** `1b85127ed4a2a1029f84376d2204aa7df1225df4`.  
**Préparations R6 antérieures :** `prep/p9-r6-pre-auth-architecture-20261229`, fondées sur R4 `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Statut :** R6 n'est pas implémentée. Ce document ne vaut pas autorisation de choisir une base légale, une notice, un consentement, une durée ou un acteur juridique.

## 1. Pourquoi cette reprise est nécessaire

Les documents R6 antérieurs ont été préparés sur R4 pendant que R5 était en cours. Ils constituent une analyse utile, mais leur baseline n'est plus la bonne pour une mission d'implémentation. R5 est maintenant livré et a intégré sélectivement des preuves R3 ; R6 doit repartir du HEAD R5, pas fusionner aveuglément les branches documentaires ou techniques.

Références de préparation à conserver et relire :
- `compliance/P9-R6-ARCHITECTURE-CONTROLES-AVANT-AUTH.md`
- `compliance/P9-R6-MATRICE-CONTROLES-PAR-OPERATION.md`
- `compliance/P9-R6-COURSES-CONCURRENTES-ET-REPRISE.md`
- `compliance/P9-R6-INVENTAIRE-APPELS-ET-POINTS-DE-CONTROLE.md`
- `compliance/P9-R6-OBSERVABILITE-ET-PROTECTION-TRANSIT.md`
- `compliance/P9-R6-SANITATION-PHOTO-COTE-SERVEUR.md`
- `compliance/P9-R6-SUPABASE-SAUVEGARDES-LOGS-RESIDENCE.md`
- `compliance/P9-R6-FRONTIERE-POSTGRES-RLS-PRIVILEGES.md)
- `compliance/P9-R6-ENTREE-HTTP-RATE-LIMITS-TIMEOUTS-HEALTH.md)

Ces documents sont des analyses de baseline R4, pas des preuves que chaque constat est encore exact après R5. Toute zone touchée par R5 doit être relue sur la branche R5 avant patch.

## 2. Éléments R5 désormais disponibles

R5 ajoute, sans exposition produit :
- `backend/src/guest-erasure.js` : `createGuestErasureService({ sql, beforeStage })`, primitive serveur interne `purgeGuestAccount(accountId)` ;
- `runtime/src/guest-erasure.js` : `cleanupGuestBrowser(...)`, nettoyage navigateur après confirmation exacte `{ ok: true, status: 'purged' }` ;
- tests unitaires, L3, Chromium intégrés et workflow R5.

Garanties testées :
- purge SQL transactionnelle et ordonnée ;
- refus adulte, identité convertie, conversion pendante, périmètre ambigu/partagé et génération/réservation active ;
- rollback aux étapes injectées, y compris après suppression Auth ;
- sessions, Web Storage, IndexedDB, Cache Storage et Service Workers traités par scope/allowlist ;
- le témoin est préservé ; échec partiel retourne `local_incomplete` ;
- aucune route HTTP, aucun bouton UI, aucun import dans `createApp` : il s'agit d'une primitive interne, pas d'un parcours utilisateur prêt à l'emploi.

Ne pas réimplémenter ces primitives dans R6 et ne pas les exposer sans mission dédiée et revue d'autorisation.

## 3. Point de jonction critique : résultat serveur perdu après commit

Le rapport R5 identifie ce scénario non résolu :
1. le serveur commit la purge ;
2. la réponse `{ ok: true, status: 'purged' }` est perdue ;
3. le navigateur conserve correctement ses données locales, faute de confirmation ;
4. une nouvelle tentative répond `already_absent` ;
5. le client ne peut pas distinguer une cible jamais existée d'une cible déjà purgée ; il conserve donc les données locales.

Exigence pour toute future intégration :
- ne jamais traiter `already_absent` comme une confirmation de purge pour le nettoyage navigateur ;
- ne jamais effacer localement sur timeout, réponse ambiguë, 401/403 ou erreur ;
- définir une procédure de réconciliation authentifiée et idempotente permettant de retrouver le résultat d'une demande précise, sans réintroduire de donnée pédagogique, sans conserver un identifiant directement exploitable et sans transformer une preuve de purge en traceur durable ;
- faire valider par le propriétaire et le conseil juridique/DPO les données minimales, finalités, accès, durée et suppression de cette preuve avant de la mettre en œuvre ;
- jusqu'à cette validation, garder le comportement fail-closed actuel et documenter le cas comme non résolu.

Aucun tombstone, HMAC, registre de suppression ou identifiant de corrélation n'est décidé par ce document.

## 4. Invariants R6 après R5

Toute future implémentation doit préserver simultanément :
1. découverte locale sans création d'identité distante ni envoi de photo ;
2. gate avant `signInAnonymously()`, enrôlement appareil, bootstrap invité, conversion et toute mutation distante concernée ;
3. contrôle serveur autoritaire, lié au sujet, à l'opération et à la version de règle active ;
4. revalidation d'une session restaurée, rafraîchie ou reprise depuis un onglet secondaire ;
5. contrôle avant lecture/bufferisation du corps lorsque possible, avec limite streaming et limite ingress ;
6. génération IA contrôlée avant transfert provider et réservation/débit quota, avec prise en compte des opérations déjà dispatchées ou `outcome_unknown` ;
7. outbox offline réautorisée à chaque rejeu ; un refus distant ne détruit pas la progression locale ;
8. retrait, révocation, conversion et effacement sérialisés sans possibilité de résurrection ;
9. nettoyage navigateur R5 exécuté uniquement après preuve de purge positive ;
10. aucune suppression globale de stockage navigateur ni effacement des données d'un profil témoin.

## 5. Séquencement de mission recommandé

Ne pas lancer une mission monolithique qui modifie simultanément Auth, runtime, toutes les routes et l'effacement. Découper et valider les lots dans cet ordre :

### R6-A — Contrat technique de gate et intégration R5
- relire la totalité des changements R5 ;
- rebaser les constats R6 sur le HEAD R5 ;
- cartographier les points d'entrée et les opérations sensibles ;
- proposer un contrat de décision/version côté serveur sans inventer les valeurs juridiques ;
- spécifier le traitement de session restaurée, retrait, offline et résultat d'effacement inconnu ;
- aucun changement de code si les champs juridiques nécessaires ne sont pas arbitrés.

### R6-B — Gate technique à configuration fermée
Après validation du contrat :
- introduire un mécanisme fail-closed dont les finalités non configurées n'autorisent aucune opération distante concernée ;
- garder la découverte purement locale ;
- empêcher la création Auth avant le gate ;
- revalider au démarrage et avant les opérations protégées ;
- tester les sessions persistées, onglets multiples, refus, réseau indisponible et ancienne version de règle.

### R6-C — Enforcement backend et opérations différées
Après validation de R6-B :
- appliquer les contrôles côté serveur aux routes concernées ;
- authentifier avant lecture du corps lorsque possible ;
- appliquer limite de taille/temps ingress ;
- lier contrôle, mutation et quota dans la même transaction quand possible ;
- protéger les appels provider et opérations `outcome_unknown` ;
- réautoriser l'outbox au replay sans détruire la progression locale.

### R6-D — Intégration de l'effacement R5
Seulement après spécification et validation du mécanisme de réconciliation :
- exposer l'effacement via un appelant serveur authentifié et autorisé, pas une route anonyme ;
- préserver le service interne R5 et ses protections ;
- garantir que les demandes concurrentes et répétées retrouvent un état final sûr ;
- exécuter le nettoyage local seulement après une preuve positive vérifiable ;
- si la réconciliation n'est pas juridiquement et techniquement définie, ne pas exposer de parcours utilisateur.

## 6. Périmètre des tests exigés

- L1 : tests du registre/version, états d'autorisation, session restaurée, fail-closed, invalidation, idempotence, contrôle du corps et outbox.
- L2 : Chromium sur découverte locale, démarrage avec session, création invité, refus, retrait, offline/reconnexion, plusieurs onglets et stockage témoin.
- L3 : Supabase/Auth/Postgres réels, fournisseur simulé, concurrence gate/génération/retrait/effacement, replay outbox, anciennes sessions et réponse de purge perdue.
- L4 : navigateurs et appareils physiques réels avant toute mise à disposition famille ; pas de revendication L4 depuis Chromium headless.

Les tests ne doivent pas utiliser de vrais enfants, photos personnelles ou clés fournisseur réelles. Toute configuration de secrets réels, dépense, hébergement, déploiement, migration destructive ou exposition publique requiert l'accord explicite du propriétaire.

## 7. Hors périmètre et décisions réservées

Cette préparation ne décide pas :
- les bases légales, les textes d'information, l'existence et la nature d'un consentement ;
- qui agit comme responsable de traitement, représentant légal ou titulaire autorisé ;
- les durées de conservation, la rétention des journaux, les sauvegardes et la résidence contractuelle ;
- les catégories de données ou finalités autorisées pour chaque fournisseur ;
- la preuve minimale à conserver pour réconcilier une purge dont la réponse a été perdue ;
- l'ouverture d'un parcours utilisateur de suppression.

Ces sujets doivent rester explicitement bloquants pour l'exposition réelle aux familles tant qu'ils ne sont pas validés par les personnes compétentes.

## 8. Règles de livraison

- Branche de travail issue de R5, jamais de `main` ni de `preserved/`.
- Une seule mission Vibe active à la fois.
- Avant modification d'un fichier, vérifier qu'il n'est pas dans une autre mission active.
- Pas de fusion aveugle des branches R3/R4/R5/R6.
- Commits applicatifs et rapports séparés.
- CI L1/L2/L3 détaillée ; L4 indiqué comme non réalisé tant qu'il ne l'est pas.
- Aucun PR, merge, déploiement ou changement d'hébergement sans accord explicite.
- Ne jamais déclarer P9 conforme sur la base de contrôles techniques seuls.

**Conclusion :** R5 est une primitive technique livrée. R6 doit maintenant être reprise sur sa vraie base, avec un point bloquant explicite sur la réconciliation d'une purge confirmée côté serveur mais dont la réponse est perdue. Cette préparation n'autorise ni l'exposition de l'effacement ni une déclaration de conformité P9.
