# État opérationnel de Flam’Quiz

> Document de pilotage partagé. Mis à jour le 28 décembre 2026.
> La première base d'archives M136/M138 est désormais publiée sur une branche dédiée et vérifiée ; elle n'est pas fusionnée dans `main`.
> État courant : M153 initial livré en L0/L1, DEC-033 à DEC-036 adoptées et M153 L2 autorisée mais non commencée. Voir la section finale M153/M156.

## Source de vérité

- Dépôt : https://github.com/Valarkh/flamquiz
- Branche de référence GitHub : `main` (référence du dépôt, pas nécessairement la version de travail la plus récente).
- Registre cumulatif : [reports/REGISTRE-ANOMALIES.md](../reports/REGISTRE-ANOMALIES.md).
- Mémoire centrale : dossier `project/` et registre `missions/`.
- Protocole de démarrage : `project/PROTOCOLE-DEMARRAGE.md`.
- Index des missions : `missions/INDEX.md` ; état/verrou documentaire : `missions/ETAT-ACTUEL.md` ; modèle : `missions/TEMPLATE.md`.
- Inventaire de collecte inter-environnements : `project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md` ; à consulter et compléter au fil des récupérations.
- Mission Mistral : aucune mission active confirmée à la dernière vérification. **DEC-027 adoptée : reprise conditionnelle autorisée dans un environnement Vibe indépendant après contrôle initial et préservation des travaux locaux utiles.** Le clone partiel M145 et ses six packs restent interdits d'utilisation/manipulation ; M144/M145 ne reprennent pas automatiquement.
- Branche d'initialisation et d'adoption documentaire : `docs/memoire-centrale-flamquiz-20261227`.
- Adoption Mistral : lecture intégrale déclarée au commit `b82e98cddaafbd4813bb662931c26916e2dc31a1`, accusé archivé dans `reports/DOC-001-ADOPTION-MISTRAL-20261227.md`. Le HEAD de la branche documentaire a depuis été actualisé ; consulter la référence courante avant reprise.
- Base d'archives M136/M138 : branche `vibe/m136-m138-base-centrale-20261227-b6438e`, HEAD `598350d7925c12ba5e5013e5d48de4e657783068` ; 21 archives et manifeste, contrôles d'intégrité vérifiés. Voir `reports/M139-BASE-CENTRALE-20261227.md` et `preserved/M136-M138/MANIFESTE-TRANSFERT.md` sur cette branche.
- La branche d'archives reste séparée de `main` et de la branche documentaire ; aucune PR ni fusion n'a été effectuée. La base doit être complétée par les autres environnements.

## État connu

- Le HTML de travail M136/M138 est archivé à titre de préservation sous `preserved/M136-M138/core/FlamQuiz-vivante.html` sur la branche dédiée.
- Taille : 264 108 octets ; SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Il s'agit d'une archive de travail, pas d'une modification de la racine applicative ni d'une nouvelle référence déployée. Ne pas remplacer le HTML de `main` ni considérer l'archive comme validée en production.
- L'archive V5/V6 est annoncée authentifiée : `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, 126 408 octets, SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`, manifeste 29/29 selon le rapport de mission.
- V6 est du code prototype non commité dans cette archive, pas un commit V6 ni une preuve de fonctionnement en production.
- M111/M113 contiennent des travaux de fiabilisation utiles, mais leurs tests Node/simulés ne valident pas un backend réel.
- PR historiques #61 à #66 ont été signalées comme brouillons/non fusionnées dans le rapport de recherche du 27/12/2026. Recontrôler leur état avant toute décision.

## Priorités de fiabilisation

1. Faire valider le rapport M156, lever les prérequis matériels puis exécuter M153 L2 selon DEC-036, sans raccordement HTML ni backend réel.
2. Reconstituer le packaging cohérent de la baseline candidate M136/M138 selon DEC-033, sans écraser `main` ni les fonctionnalités existantes.
3. Récupérer les sources originales du runtime M115 selon DEC-034 ; ne jamais les remplacer silencieusement.
4. Appliquer le contrat commun DEC-035 et établir les garanties réelles de persistance, synchronisation, isolation des profils et résolution des conflits.
5. Trancher séparément les questions métier ouvertes avant les fonctionnalités concernées, sans modifier DEC-020/DEC-031/DEC-032 silencieusement.
6. Mettre en place des tests réels progressifs : navigateur, appareils, backend, et maintenir le blocage familial/public tant que les garanties essentielles ne sont pas démontrées.

## État de validation

- Production : non démontrée.
- Backend réel / synchronisation multi-appareils : non démontrés.
- Isolation serveur des profils : non démontrée.
- Safari, appareils réels et usage familial : non validés.
- Ouverture publique : non autorisée.
- Phase privée familiale : prévue seulement après validation technique et sécurité.

## Règle de mise à jour

Toute mission terminée doit actualiser ce document, l'index des missions et le registre des anomalies si nécessaire. Toujours indiquer la date, la branche, le commit, les tests réellement exécutés et les limites.


## Transmission inter-agents

La reprise doit se faire à partir des documents GitHub, des branches et des commits référencés. Aucun résultat important ne doit rester uniquement dans un environnement local. La base centrale est amorcée par M139 ; chaque environnement doit ajouter les pièces manquantes qu'il détient, sans attendre une complétude globale et sans fabriquer d'originaux absents.


## Sortie de Claude — état au 27 décembre 2026

- Rapport d'audit Claude complémentaire archivé comme source secondaire : `reports/AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md`.
- Plan de libération neutre vis-à-vis des fournisseurs : `project/PLAN-SORTIE-CLAUDE.md`.
- Le manifeste M139 a été relu : il confirme que le HTML exact M136/M138 a bien été transféré dans `preserved/M136-M138/core/FlamQuiz-vivante.html` sur la branche d'archives. Taille 264 108 octets ; SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. Cette copie préserve le fichier local M136/M138 ; elle ne prouve pas son fonctionnement en production.
- M144 : **BLOCKED**. Neuf copies M111/M113 et manifeste préparés dans un worktree local Mistral ; aucun indexage, commit ou push en raison du HTTP 403 sur la lecture des règles de protection. Voir `reports/M144-BLOCAGE-TRANSFERT-M111-M113-20261227.md`. Le worktree local doit être conservé.
- Les scénarios AUD-01/AUD-02 sont des simulations isolées rapportées par Claude, pas des tests backend réels. Ils précisent DATA-003 et doivent être testés avant toute réintégration de la file F.
- Aucune migration, sélection de fournisseur, modification d'hébergement ou ouverture familiale n'est décidée par ces documents.


## Première lecture statique directe M136/M138 — 27 décembre 2026

Le HTML archivé a fait l'objet d'une première lecture statique ciblée : [rapport d'audit M136/M138](../reports/AUDIT-STATIQUE-M136-M138-20261227.md). Cette lecture confirme le runtime `window.claude`, les services sample/db/user, le profil codé en dur `p1`, une outbox IndexedDB locale et une écriture distante `.set()` sans CAS/révision serveur visible. Elle confirme également le fallback photo vers le fichier original si la conversion échoue et les écritures séparées de la progression et du quiz en fin de partie. AUD-05, en revanche, n'est pas confirmé pour M136/M138 : l'opération est persistée localement dans IndexedDB avant que la synchronisation distante ne soit différée.

Aucun test n'a été exécuté. Les conclusions sont statiques et ne prouvent ni le comportement d'un backend réel ni une validation navigateur. Les détails et références de lignes sont dans le rapport ; le registre d'anomalies a été complété en section 8.18.


## Mise à jour opérationnelle — M144 et audit M136/M138 (27/12/2026)

- M144 est **BLOCKED** : préparation locale des neuf fichiers M111/M113 et du manifeste réussie selon Mistral, mais aucun `git add`, commit ou push après un HTTP 403 sur les règles de protection. Worktree isolé à préserver ; aucun transfert publié. Ne pas contourner les permissions.
- L'audit statique direct du HTML M136/M138 se poursuit en lecture seule : [rapport détaillé](../reports/AUDIT-STATIQUE-M136-M138-20261227.md).
- DATA-003 est confirmé plus précisément : écriture distante sans CAS, conflits conditionnels et ACK pouvant supprimer un conflit plus ancien. AUD-01/AUD-02 restent simulés côté Claude, non reproduits sur backend réel.
- APP-004 confirmé statiquement : le champ `accept=image/*` ne valide pas le contenu et le fallback photo renvoie l'original en cas d'échec de conversion.
- DATA-012 précisé : Web Locks facultatif, fallback sans verrou ; `pagehide` déclenche une écriture asynchrone sans attendre sa fin. Ce risque de fermeture reste candidat non reproduit.
- INFRA-006 précisé : `sw.js` précache uniquement le HTML ; aucun enregistrement du worker n'est visible dans le HTML archivé et `update-client.js` manque dans les arbres Git consultés.
- Aucun test navigateur, appareil, backend, multi-compte ou multi-appareil exécuté. Aucun correctif applicatif, migration, changement d'hébergement ou déploiement.
- La branche documentaire reste séparée ; `main` n'a pas été modifiée.


## Gel conservatoire après incident M145 — 27/12/2026

La récupération V6 est suspendue après le rapport M145 BLOCKED. La provenance de l'archive est établie, mais aucun fichier V6 n'a été extrait ou copié. Le clone partiel Mistral a reçu six packs pendant un fetch paresseux ; les zombies sont passés de 15 à 47 (+32), et le status final du workspace n'a pas été recapturé.

- Ne pas relancer Git dans ce clone partiel, ne pas supprimer/renommer les packs et ne pas intervenir sur les zombies ou PID 1.
- Aucun nouveau travail Mistral local tant que l'équipe responsable de l'environnement n'a pas arbitré l'incident.
- Une future extraction devra partir de l'archive binaire vérifiée dans un environnement isolé, sans fetch paresseux, avec nouvelle autorisation explicite.
- ChatGPT n'a pas d'accès direct au conteneur/processus Mistral pour diagnostiquer ou réparer l'incident. La centralisation documentaire peut continuer via les interfaces GitHub autorisées, sans toucher au clone local.

Rapport : [M145 — récupération V6](../reports/M145-RECUPERATION-V6-20261227.md). Registre : INFRA-010.


## Comparaison ciblée M136/M138 vs M111 — 27/12/2026

Une comparaison directe des fonctions critiques entre le HTML M136/M138 archivé (blob `ee830ab51e730919773ea031a1a0a6c833544dba`) et le HTML de `feature/M111-fiabilite-produit` (blob `e4b26bba1840855d9d8bdb22749816b37871bdc5`) a été effectuée. Six fonctions/blocs sont strictement identiques octet pour octet : `syncLocalOperationLocked`, `acknowledgeSnapshot`, `markConflict + readSnapshot`, `shrink`, `saveStars + watchStore`, `report`. Les problèmes de synchronisation, de fallback photo et de signalements observés dans M136/M138 sont donc également présents dans M111 sur ces chemins. M111 ajoute un enregistrement inline du service worker ; M136/M138 dépend d'un `update-client.js` introuvable dans les arbres Git consultés.

Cette comparaison est ciblée, pas exhaustive. Voir l'addendum du [rapport d'audit statique](../reports/AUDIT-STATIQUE-M136-M138-20261227.md). Aucun test réel n'a été exécuté ; aucun code n'a été modifié.


## Qualification des tests M137-SYNC et M138 (27/12/2026)

Les preuves historiques ont été relues directement dans les archives M139 :
- M137-SYNC : 19/19 diagnostics réussis, dont 18 simulations Node/VM et une vérification statique. Plusieurs tests reproduisent explicitement des comportements dangereux (écrasement, perte d'alternative, régression de snapshot, etc.). Ce résultat ne valide pas la sécurité.
- M138 : 50/50 contrôles de `verify_plan.py`, qui vérifie la présence de références et de termes dans les documents, des empreintes et des motifs de secrets. Les tests fonctionnels T01–T15, backend réel, navigateur et appareils n'ont pas été exécutés.
- Les scénarios M137 sont désormais intégrés à l'audit et au registre comme preuves simulées. Les contrats du fournisseur réel, l'ordre des snapshots, l'authentification, les règles d'accès et les effets métier restent inconnus.

Voir le rapport [audit statique M136/M138](../reports/AUDIT-STATIQUE-M136-M138-20261227.md) et les sources primaires archivées dans `preserved/M136-M138/core/reports/M137-SYNC/` et `preserved/M136-M138/core/reports/M138/` sur la branche d'archives. Aucun test n'a été exécuté dans la session actuelle.


## Prototype V5 indépendant — état de l'examen (27/12/2026)

Le code V5 du dépôt `backup/v5-v6-export-20261225` (HEAD `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`) a été relu statiquement. Il apporte un prototype local de Worker/D1, adaptateurs `sample/db/user`, comptes adultes, familles/profils, autorisations, export/restauration et récupération idempotente. Il fonctionne uniquement en loopback avec données fictives ; pas de synchronisation distante, pas de gestion multi-appareils des conflits, pas de production. Les données locales/exports ne sont pas chiffrés. Les tests Chromium documentés sont locaux et n'ont pas été rejoués dans cette passe.

V5 est une référence de conception pour les contrats et la séparation famille/profil, pas une base validée à publier. Le contenu V6 reste à inspecter depuis l'archive binaire. Aucune décision finale de base de code n'est prise.


## Résultat M146 — workspace après renouvellement Vibe (27/12/2026)

M146 a effectué une vérification read-only du workspace retrouvé. Le dossier et quatre fichiers applicatifs racine, ainsi que trois documents `docs/`, sont confirmés identiques à la mémoire centrale actuelle. L'identité complète du workspace et l'absence de travaux locaux non poussés ne sont pas démontrées.

Le HTML local est différent du HTML historique M136/M138 ; le registre local est plus ancien/différent de la version distante. 35 fichiers de la mémoire centrale sont absents localement ; 82 autres fichiers locaux de taille identique n'ont pas été comparés par SHA-256. L'archive V5/V6 et les sources primaires M111/M113/M136/M138 ne sont pas présentes dans ce workspace.

M146 s'est déroulée dans le même environnement que le diagnostic précédent (hostname, boot_id, namespace PID identiques). Les zombies sont passés de 2 à 5 pendant les lectures/API ; causalité non établie. pids.current final 32/2357. La baisse historique de 47 à 2 est compatible avec un changement d'environnement entre M145 et le premier diagnostic, sans preuve formelle du devenir des processus individuels.

Aucune écriture, commande Git, synchronisation, extraction, test ou build. M144/M145 restent suspendues. INFRA-010 reste ouvert.

Rapport : [M146 — vérification du workspace](../reports/M146-VERIFICATION-WORKSPACE-20261227.md).


## Décision DEC-008 — renouvellement Vibe en cas de zombies critiques (27/12/2026)

En cas d'accumulation critique, l'ouverture d'un nouvel environnement Vibe devient l'option privilégiée par rapport à un nettoyage risqué, sous conditions : préserver les travaux locaux non poussés, vérifier que ce renouvellement ne perturbe pas l'utilisation de l'application, puis contrôler l'identité du nouvel environnement et l'intégrité du workspace. Mistral doit relire le protocole permanent `project/PROTOCOLE-REPRISE-VIBE.md` pour retrouver sa méthode et le contexte partagé.

Cette décision ne suppose pas que le workspace survive au renouvellement et ne prouve pas que les zombies précédents ont été nettoyés. Elle ne lève pas le gel DEC-007 : aucune reprise technique locale Mistral/Git n'est autorisée par DEC-008 seule.


## Mise à jour opérationnelle — DEC-027 (27/12/2026)

Le gel général des opérations locales est remplacé par une reprise conditionnelle dans un environnement Vibe indépendant. L'objectif est de ne pas bloquer le développement lorsque les risques propres à l'ancien environnement ne sont plus présents.

- Interdiction maintenue : opérations Git dans le clone partiel M145, manipulation des six packs, intervention arbitraire sur les processus/PID 1 ; M144/M145 ne sont pas relancées automatiquement.
- Avant toute mission technique : contrôler identité de l'environnement, branche/HEAD, état local et ressources ; préserver tout travail utile avant synchronisation ou remplacement.
- Les tâches légères et le développement ciblé peuvent reprendre si l'environnement est stable. Les opérations lourdes sont graduées selon les seuils du protocole Vibe ; à 95 % PID, aucun nouveau travail lourd.
- Une seule mission Mistral active à la fois, avec fiche, périmètre, critères d'arrêt et rapport final.
- V6 pourra être récupérée par une mission distincte dans le nouvel environnement depuis l'archive vérifiée, jamais depuis le clone M145.
- INFRA-010 reste ouvert : DEC-027 encadre le risque, elle ne prétend pas avoir identifié ni corrigé sa cause racine.


## Résultat M147 — reprise contrôlée et état opérationnel (27/12/2026)

M147 est terminée avec le verdict **PRÊT SOUS RÉSERVES**. Le rapport final est archivé dans `reports/M147-REPRISE-ENVIRONNEMENT-INDEPENDANT-20261227.md`.

Le nouvel environnement présente un hostname, un boot_id et un filesystem différents de M146. Le workspace `/workspace/github__Valarkh__flamquiz` est sur `main`, HEAD `7c66278daa1d6be77b0b0ef79eaebc4660657147`, identique au distant. Une comparaison read-only confirme 90/90 fichiers locaux hors `.git` identiques à l'arbre GitHub (contenu et mode). Aucune commande Git ni modification locale n'a été effectuée.

Réserves : namespace PID et limites cgroup identiques à M146, donc isolation physique complète non démontrée ; clone partiel `blob:none` ; index Git, reflogs et objets inaccessibles non examinés ; zombies 3→4 pendant M147. INFRA-010 reste ouverte et sa cause racine n'est pas établie.

**Conséquence DEC-027 :** une mission légère, ciblée et contrôlée peut être envisagée dans cet environnement en appliquant le protocole Vibe v1.2 et les seuils adaptatifs. M147 n'autorise pas une extraction V6, une synchronisation générale, une opération lourde, un merge, une publication ou un déploiement. M144/M145 et le clone partiel M145 restent hors périmètre. Les anciennes mentions de gel général DEC-007 dans les historiques sont dépassées par DEC-027 et doivent être lues comme des états historiques, non comme le verrou courant.


## Identité parentale et connexion Google — DEC-028 (27/12/2026)

- Décision adoptée : connexion parent par e-mail/mot de passe ou compte Google (OAuth 2.0 / OpenID Connect).
- Les deux méthodes doivent aboutir au même compte parent et à la même famille après association vérifiée ; aucune fusion silencieuse.
- La récupération automatique des profils et données serveur sur nouvel appareil reste régie par DEC-026.
- Le contrat Identity prévoit les deux méthodes, l'association/dissociation sécurisée, les sessions multi-appareils et la validation serveur des jetons.
- État : décision et spécification adoptées ; aucune authentification opérationnelle ni configuration Google réelle revendiquée.
- Prochaine étape proposée : M148, prototype isolé du socle Identity et tests locaux/simulés. Configuration Google réelle différée.


## Résultat M148 — socle Identity bloqué (27/12/2026)

M148 s'est arrêtée avant toute implantation après un échec de checkout sur un objet promisor manquant et une hausse des zombies de 5 à 6. Le diagnostic initial rapporte le même hostname, boot_id et namespace PID que M147, avec un clone partiel `blob:none`. Le fetch a écrit `FETCH_HEAD` et une ref de suivi distante ; `main`/HEAD et le working tree sont rapportés inchangés. Aucun code produit, prototype, contrat détaillé, adaptateur, test, branche locale M148, commit, push ou PR n'a été créé.

**Statut : BLOQUÉE — implantation non commencée.** Ne pas répéter le même fetch/checkout dans ce workspace. INFRA-010 reste ouverte ; la cause racine n'est pas établie. Toute reprise nécessite un nouvel arbitrage du propriétaire entre traitement de l'incident, nouvel environnement avec clone complet après préservation vérifiée, ou flux API GitHub explicitement autorisé après revue des risques.

Rapport : [M148 — rapport final bloqué](../reports/M148-SOCLE-IDENTITE-BLOQUEE-20261227.md). La décision produit DEC-028 reste valide, mais son implantation n'a pas commencé.


## DEC-029 — continuité de l'environnement et voie GitHub API (27/12/2026)

Le propriétaire confirme que l'environnement Vibe ne doit pas être renouvelé à chaque difficulté : il faut débloquer et poursuivre le développement proprement tant que l'environnement reste exploitable. Le renouvellement est un dernier recours, après préservation vérifiée, lorsque les ressources ou la stabilité le justifient. Une hausse modérée des zombies ne bloque pas automatiquement le travail léger ; appliquer les seuils adaptatifs DEC-027.

Pour éviter de répéter le blocage M148 dans le clone partiel, une voie de livraison GitHub API est en cours de qualification. La branche distante `vibe/m149-identity-api-20261227` a été créée via API depuis le HEAD main vérifié `7c66278daa1d6be77b0b0ef79eaebc4660657147`. À cette étape, elle ne contenait encore aucun code. La procédure doit vérifier le parent attendu, les contenus/SHA, le commit et la mise à jour concurrente de la référence ; aucune force update ni fusion automatique.

À l’étape DEC-029, M149 était préparée mais pas démarrée. Les états finaux M149/M150/M151 sont consignés dans la section suivante. INFRA-010 reste ouverte ; DEC-029 ne prétend pas résoudre sa cause racine.

Fiche : [M149](../missions/M149-IDENTITY-API-CONTINUITE.md).

## Missions Identity M149–M151 — état après M151 (27/12/2026)

- **M149 terminée :** prototype livré sur `vibe/m149-identity-api-20261227` au commit `52c8d8fadc2ced1649035035e7925472187d983b` ; 47/47 tests initiaux et en régression M151.
- **M150 terminée :** voie GitHub API qualifiée avec 18 ajouts vérifiés, archive de 21 755 octets et SHA-256 `e2252cc3ec85cc8327dbb8d942dd29eac149815e9c26551d75abf9eb8a604733`.
- **M151 terminée au niveau L0/L1 :** `vibe/m151-reauth-proof-7eb751`, commit `cbadbb1e401d3ac82723d227ba70b131b1fd1d27` avec parent `52c8d8fadc2ced1649035035e7925472187d983b`. Preuve serveur simulée liée compte/session/méthode/action/dates/identifiant, consommation anti-rejeu et 75/75 tests.
- 19 fichiers M151 relus identiques ; exactement 19 ajouts sans modification d’un fichier existant. Branche M149 préservée à `52c8d8fadc2ced1649035035e7925472187d983b` et `main` préservée à `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Limites : simulations uniquement, Google OAuth non opérationnel, backend réel et atomicité distribuée non validés. Aucun merge, déploiement ou PR.

Suivi : [index des missions](../missions/INDEX.md) · [rapport M151](../reports/M151-REAUTHENTIFICATION-IDENTITY-20261227.md) · [anomalie IDENTITY-M151-001](../reports/REGISTRE-ANOMALIES.md).


## Mission M152 — préservation et évaluation V6 (27/12/2026)

- **Statut : terminée au niveau L0/L1.** L’archive V6 originale est récupérée par API, vérifiée à 126 408 octets avec SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`, inventoriée et extraite sous `preserved/V6/` sans écrasement.
- Branche `vibe/m152-v6-preservation-7eb751`, commit `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df`, parent `7c66278daa1d6be77b0b0ef79eaebc4660657147`, arbre `338499978d51c702510e48ac8e9b314b893fe78c`.
- 52 ajouts et 52/52 contenus relus identiques ; archive distante et manifeste externe vérifiés. `main`, M149 et M151 restent inchangés.
- 14 contrôles L1 exécutés : 6 mécanismes confirmés, 7 défauts reproduits et 1 limite métier. Les suites Wrangler/Playwright historiques ne sont pas exécutées car l’arbre source et les dépendances sont incomplets.
- **Décision proposée : V6 base candidate sous corrections P0.** M153 « noyau de fin de quiz hors ligne idempotent » est proposé sans interface et attend l’autorisation du propriétaire.
- INFRA-010 reste ouverte ; les zombies sont passés de 7 à 9 autour d’appels API sans cause racine démontrée. Aucun nettoyage ou renouvellement automatique.

Suivi : [fiche M152](../missions/M152-RECUPERATION-V6.md) · [rapport M152](../reports/M152-RECUPERATION-V6-20261227.md) · [commit applicatif](https://github.com/Valarkh/flamquiz/commit/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df).


## M153 initial, arbitrages M155 et clôture M156 — 28 décembre 2026

- **M153 initial livré :** branche `vibe/m153-restore-653001`, commit `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, parent `7c66278daa1d6be77b0b0ef79eaebc4660657147`. Exactement 26 ajouts sous `prototype-local/m153-quiz-completion/`, zéro modification/suppression et 26/26 empreintes distantes vérifiées lors de la livraison. Tests historiques 53/53 et syntaxe 6/6 ; niveau L0/L1 uniquement. Voir la [fiche M153](../missions/M153-RESTAURATION-INITIALE.md) et le [rapport de livraison](../reports/M153-RESTAURATION-LIVRAISON-20261228.md).
- **Travaux distincts :** la reconstruction V0–V6 `56bc7b4494f3811a2ad432c19fdfd06623390b4d` sur `vibe/m153-quiz-completion-7eb751` compte 105 fichiers et reste préservée pour revue séparée. Elle n'est pas le M153 initial et n'est pas fusionnée.
- **DEC-033 :** M136/M138 est la baseline candidate de développement ; `main` demeure la référence legacy. Aucun écrasement global : le packaging cohérent de la candidate reste à reconstituer avant intégration ou déploiement. Le HTML actif n'a pas été modifié.
- **DEC-034 :** la récupération des sources originales M115 reste prioritaire. M156 ne les a pas retrouvées dans les emplacements inspectés, sans preuve de disparition définitive ; aucun remplacement silencieux n'est autorisé.
- **DEC-035 :** le contrat commun impose `revision: number`, entier sûr/non négatif attribué par le serveur, monotonie stricte et comparaison numérique par agrégat famille/profil, CAS/unicité/reçu atomiques et snapshot avec `scope`, `revision`, données canoniques et `payloadHash`. Le détail est dans [DECISIONS](DECISIONS.md) et les [contrats cibles](CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md).
- **DEC-036 :** M153 L2 IndexedDB natif et son harness navigateur réel sont autorisés depuis `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, sur une future branche dédiée. Aucun développement L2, raccordement HTML, backend réel, OAuth, PIN, migration ou déploiement n'a été commencé dans M156.
- **Environnement L2 :** Chromium 161 et Playwright 1.66.1 ont passé un smoke test de lancement ; IndexedDB est exposé sur `about:blank`. Ceci n'est pas un test applicatif L2. Runner reproductible, origine loopback isolée, Web Locks/service workers sur origine sécurisée et acceptation Chromium-only restent à traiter.
- **Livraison M156 :** branche documentaire dédiée `vibe/m156-arbitrages-m155-653001` depuis `80985af3cd5638bb1fe74cd5c202758e77887e1b`. Le commit final et sa relecture distante sont consignés dans le rapport de conversation. Aucune PR, fusion ou modification de `main`.
- **Questions métier ouvertes :** plusieurs adultes autorisés, partage des quiz, seuils de récompenses et arbitrage UX des conflits. DEC-020 (un seul compte parent) et DEC-031/DEC-032 restent inchangées ; la question des adultes doit distinguer partage d'un compte et plusieurs comptes.
- **Prochaine étape recommandée :** après validation du [rapport M156](../reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md), lever les prérequis matériels puis démarrer M153 L2 dans une mission distincte. INFRA-010 reste ouverte et DEC-027 continue de s'appliquer.
