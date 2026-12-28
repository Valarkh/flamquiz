# Feuille de route de fiabilisation

> Ordre indicatif. Une étape ne démarre que si ses dépendances et la version de référence sont claires.

## Phase 0 — Mémoire commune et préservation
- [x] Initialiser la mémoire documentaire partagée.
- [x] Créer le protocole de démarrage commun, l'index des missions, le modèle de mission et le registre de transmission.
- [x] Faire relire et obtenir l'accusé d'adoption du protocole par Mistral (lecture seule, commit `b82e98cddaafbd4813bb662931c26916e2dc31a1`).
- [x] Harmoniser les documents à partir des écarts relevés dans le rapport d'adoption DOC-001 (première passe ; poursuivre au fil des apports).
- [x] Récupérer dans GitHub les 21 fichiers M136/M138 approuvés dans un worktree séparé, sans altérer l'original (M139 RESOLVED).
- [x] Enregistrer SHA-256, tailles, provenance, statuts, comparaisons binaires et commits dans le manifeste vérifié.
- [x] Archiver le rapport final M139 et actualiser l'index, l'état opérationnel et le registre des anomalies.
- [ ] Documenter progressivement les branches actives et les missions réellement en cours des autres environnements.
- [ ] Compléter la base centrale avec les rapports, sources et preuves encore détenus dans les autres environnements.

## Phase 1 — Comparaison et audit ciblé
- [ ] Comparer M136/M138 avec les changements M111/M113.
- [ ] Comparer les sources V6 archivées avec M136/M138.
- [ ] Cartographier les fonctions de persistance, synchronisation et identité.
- [ ] Vérifier les anomalies DATA-003, DATA-001, DATA-007, APP-004 et INFRA-002/003/007.
- [ ] Publier un plan de correction avec preuves, dépendances et critères d'acceptation.

## Phase 2 — Corrections du socle
- [ ] Corriger la persistance et la gestion des erreurs.
- [ ] Corriger la synchronisation et la concurrence côté serveur.
- [ ] Garantir l'isolation des comptes, familles et profils.
- [ ] Sécuriser le traitement et le cycle de vie des photos.
- [ ] Revoir les dépendances runtime et l'infrastructure.

## Phase 3 — Validation
- [ ] Tests unitaires et d'intégration locaux.
- [ ] Tests navigateur réels.
- [ ] Tests appareils réels et reprise après interruption.
- [ ] Tests backend réel, multi-comptes et multi-appareils.
- [ ] Revue sécurité et confidentialité.

## Phase 4 — Test privé familial
- [ ] Autorisation explicite de lancer la phase.
- [ ] Usage gratuit, privé, sans publicité ni paiement.
- [ ] Collecte de retours et corrections.

## Phase 5 — Ouverture publique
- [ ] Décision explicite distincte.
- [ ] Revue finale sécurité, exploitation, coûts et support.
- [ ] Déploiement uniquement après autorisation.

## Critère de passage

Aucune étape n'est considérée terminée sur la seule base d'un rapport ou d'un test simulé. Les preuves et limites doivent être attachées à la mission correspondante.


## Suivi transversal — incident ressources INFRA-010

- [ ] Identifier la cause racine des créations de processus zombies observées pendant les missions antérieures, M139 et M145.
- [ ] Établir un protocole d'observation non destructif et reproductible, avec relevés avant/après et corrélation des processus enfants.
- [ ] Tester des opérations ciblées dans un environnement Vibe indépendant et stable, avec mesures avant/après.
- [ ] Ne jamais tuer, signaler ou perturber PID 1 ; suspendre les opérations lourdes à 90 % et tout nouveau travail lourd à 95 % de saturation PID.
- Statut au 27/12/2026 : incident toujours ouvert ; M139 a rapporté 11→15 (+4) et M145 15→47 (+32). M145 associe temporellement 28 nouveaux zombies à `ls-tree` et à l'écriture de six packs par fetch paresseux, sans cause racine démontrée. Le clone partiel M145 et ses six packs restent hors limites. DEC-027 autorise une reprise conditionnelle dans un environnement indépendant ; l'incident n'est pas déclaré corrigé.


## Phase 0 — Sortie de Claude et consolidation documentaire (mise à jour 27/12/2026)

- [x] Archiver le rapport complémentaire Claude comme source secondaire, avec limites de preuve.
- [x] Établir un plan neutre vis-à-vis des fournisseurs pour sortir de Claude : [PLAN-SORTIE-CLAUDE.md](PLAN-SORTIE-CLAUDE.md).
- [x] Confirmer dans le manifeste M139 que le HTML exact M136/M138 est bien archivé sous `preserved/M136-M138/core/FlamQuiz-vivante.html` (264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`).
- [x] M144 arrêtée/BLOCKED après HTTP 403 ; aucun transfert GitHub. **Reprise suspendue par DEC-007** : ne pas ouvrir/réutiliser son worktree ni lancer d'opération locale Mistral/Git avant arbitrage environnement et nouvelle autorisation explicite.
- [ ] Auditer statiquement le HTML M136/M138 archivé et produire une cartographie exhaustive des dépendances Claude, services, ressources, stockage et appels.
- [ ] Reprendre les décisions de version de référence seulement après comparaison M136/M138, M111/M113 et V5/V6.

## Phase 1 — Sortie technique indépendante

- [ ] Définir les contrats Identity, QuizGenerator, Repository, SyncEngine et ReportService sans fournisseur imposé.
- [ ] Faire des scénarios AUD-01/AUD-02 des tests P0 déterministes, puis navigateur/IndexedDB/backend réels.
- [ ] Concevoir comptes adultes, familles et profils enfants avec autorisation serveur.
- [ ] Concevoir révisions serveur, CAS, idempotence, conservation des conflits et fin de partie atomique.
- [ ] Définir export/import versionné, sauvegardes chiffrées et restauration isolée avant toute migration réelle.
- [ ] Vérifier les conditions Anthropic et les coûts/fournisseurs sur des sources officielles à jour.


## Résultat de la première lecture statique M136/M138 (27/12/2026)

- [x] Confirmer l'emplacement et l'identité de la copie HTML M136/M138 dans le manifeste M139.
- [x] Effectuer une première lecture ciblée du runtime, de l'identité, de l'outbox et des flux photo/fin de partie.
- [x] Archiver le rapport et ajouter les constats au registre sans fermer les anomalies.
- [ ] Poursuivre l'audit exhaustif du HTML : toutes les fonctions de persistance, signalements, gestion de profil, service worker, ressources et dépendances externes.
- [ ] Construire une matrice M136/M138 vs M111/M113 vs V5/V6 avant tout choix de base de reprise.

Référence : [rapport d'audit statique M136/M138](../reports/AUDIT-STATIQUE-M136-M138-20261227.md). Les constats restent statiques ; aucun test navigateur ou backend réel n'a été exécuté.


## Mise à jour après lecture détaillée M136/M138 (27/12/2026)

- [x] Confirmer statiquement le mécanisme de l'outbox IndexedDB et les points d'écriture distante.
- [x] Confirmer le chemin de perte de conflit potentiel via ACK global de révisions antérieures.
- [x] Confirmer statiquement le fallback photo vers le fichier original et l'absence de validation réelle visible.
- [x] Vérifier le contenu de `sw.js`, `index.html` et `_headers` sur main et la branche d'archives M139.
- [x] Actualiser DATA-003, DATA-012, APP-004 et INFRA-006 dans le registre sans fermer les anomalies.
- [ ] Terminer l'inventaire exhaustif du HTML M136/M138 : lecture/écriture de chaque document, identité, progression, signalements, session et ressources.
- [ ] Retrouver la source exacte de `update-client.js` et comparer les assets M136/M138 aux copies GitHub.
- [ ] Comparer M136/M138 avec M111/M113 et V5/V6 avant de choisir une base de code.
- [ ] Préparer les tests P0 déterministes pour écrasement hors ligne, conflit/ACK, fermeture pendant écriture, deux onglets et multi-appareils.

**M144 reste BLOCKED et suspendue.** Les neuf fichiers M111/M113 et le manifeste sont préparés localement, mais aucun transfert GitHub n'a eu lieu après HTTP 403. Conserver le worktree intact, sans le rouvrir ni le réutiliser pendant le gel DEC-007.

Référence : [audit statique M136/M138](../reports/AUDIT-STATIQUE-M136-M138-20261227.md). Aucun test réel n'a été exécuté et aucune anomalie n'est déclarée corrigée.


## Comparaison ciblée M136/M138 — M111 (27/12/2026)

- [x] Comparer les fonctions critiques de persistance/synchronisation, photo, profil de sauvegarde et signalement par extraction et comparaison exacte des sous-chaînes.
- [x] Vérifier la différence de registration du service worker entre les deux fichiers.
- [ ] Étendre la comparaison aux fonctions UI, profils, catalogue pédagogique, animations, CSS, contenus et totalité des ressources.

Résultat partiel : six fonctions/blocs critiques sont strictement identiques entre M136/M138 et M111 ; aucun correctif de synchronisation ou de fallback photo n'est apporté par M111 dans ces chemins. M111 ajoute seulement, parmi les différences observées ici, une registration inline de `sw.js` sur HTTPS. Détails : [rapport d'audit statique](../reports/AUDIT-STATIQUE-M136-M138-20261227.md).


## Qualification des preuves historiques M137/M138 (27/12/2026)

- [x] Relire le rapport primaire M137-SYNC et ses deux suites de tests archivées.
- [x] Relire le protocole d'acceptation M138 et le vérificateur documentaire `verify_plan.py`.
- [x] Distinguer 19/19 diagnostics simulés de tests réels ; distinguer 50/50 contrôles documentaires de tests fonctionnels.
- [x] Réconcilier DATA-001/002/003/004/012 et AUD-06 avec les preuves M137/M138 sans fermer les anomalies.
- [ ] Autoriser une mission P0 distincte de correction et un environnement backend synthétique lorsque les contrats d'identité et de stockage seront définis.

Aucun test M137/M138 n'a été rejoué dans la session actuelle. Les rapports historiques déclarent leurs propres résultats ; les preuves B/N/D restent absentes.


## Première lecture du prototype V5 indépendant (27/12/2026)

- [x] Confirmer la présence du prototype V5 dans la branche `backup/v5-v6-export-20261225` et relever son HEAD.
- [x] Examiner ses adaptateurs, Worker, modèle familles/profils, migration SQL et tests locaux.
- [x] Documenter les limites : loopback, données fictives, absence de synchronisation distante, absence de chiffrement local et validation production.
- [x] Extraire/inspecter l'archive V6 et comparer son contenu au rapport M139 (M152, niveau L0/L1).
- [x] Comparer les contrats/adaptateurs V5/V6 avec le runtime M136/M138 et la cible indépendante (M152) ; référence HTML exacte encore à identifier.
- [ ] Choisir une base technique seulement après cette comparaison et les tests P0.

V5 est une référence de conception, pas une version déployable. Voir le [rapport d'audit](../reports/AUDIT-STATIQUE-M136-M138-20261227.md) et le [plan de sortie de Claude](PLAN-SORTIE-CLAUDE.md).


## Contrats et critères d'acceptation — 27/12/2026

- [x] Formaliser un premier brouillon neutre des contrats Identity, QuizGenerator, Repository, SyncEngine et ReportService.
- [x] Transformer AUD-01/AUD-02 et les risques connus en scénarios P0 vérifiables, avec niveaux de preuve attendus.
- [ ] Faire relire et arbitrer les choix métier ouverts avant toute implémentation.
- [ ] Décliner les scénarios P0 en tests déterministes, puis navigateur et backend de test.

Référence : [contrats cibles et critères d'acceptation](CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md). Le document est un brouillon ; aucune implémentation ni validation de test n'est revendiquée.


## Complément d'audit V5 — 27/12/2026

- [x] Lire la migration SQL V5, les routes Worker, le module famille et les fichiers de tests.
- [x] Dénombrer 12 cas de test présents dans les sources, sans les déclarer exécutés.
- [x] Documenter le modèle mono-propriétaire et l'association unique profil/famille comme décisions métier à arbitrer.
- [ ] Définir si une famille peut avoir plusieurs adultes responsables et les règles de garde/partage avant d'adopter un modèle cible.
- [ ] Ajouter des tests P0 pour CAS, conflits, ACK, snapshots hors ordre, fin de partie atomique et multi-appareils ; ces sujets ne sont pas couverts par les tests V5 examinés.

Référence : [analyse statique V5](../reports/ANALYSE-STATIQUE-V5-20261227.md).


## Exigences supplémentaires avant toute architecture publique

- [ ] Définir inscription adulte contrôlée, vérification de contact, récupération de compte et prévention des abus.
- [ ] Adapter les cookies/sessions à HTTPS public et définir une révocation robuste.
- [ ] Définir invitations et droits de plusieurs adultes responsables.
- [ ] Concevoir export chiffré, intégrité vérifiable, stockage indépendant et restauration/rollback testés.
- [ ] Faire réaliser une revue de sécurité indépendante avant pilote familial.

Détails : [analyse statique V5](../reports/ANALYSE-STATIQUE-V5-20261227.md). Le prototype local ne constitue pas un service public.


## Gel opérationnel après M145 — 27/12/2026

- [x] Consigner l'incident : 15→47 zombies (+32), six packs ajoutés au clone partiel pendant un fetch paresseux ; mécanisme exact non démontré.
- [x] Interdire toute nouvelle commande Git dans le clone partiel et toute suppression/manipulation des packs ou zombies.
- [ ] Obtenir l'arbitrage de l'équipe responsable de l'environnement sur les packs, les zombies et l'état final non recapturé.
- [ ] Après arbitrage et nouvelle autorisation du propriétaire, concevoir une extraction de l'archive binaire vérifiée dans un environnement isolé sans fetch paresseux.

**Aucune mission Mistral locale ni commande Git dans l'environnement affecté ne doit être lancée avant arbitrage de l'équipe responsable de l'environnement et nouvelle autorisation explicite du propriétaire.** La provenance de V6 est connue, mais les sources n'ont pas encore été extraites ni archivées séparément. Les audits documentaires GitHub read-only peuvent continuer sans toucher au clone.

Rapport : [M145 — récupération V6](../reports/M145-RECUPERATION-V6-20261227.md).


## Reprise V6 — priorité technique

- [x] Reconstituer le périmètre historique V6 à partir des informations de développement et des rapports disponibles.
- [x] Identifier l'archive binaire source V6 et vérifier son blob, sa taille et son SHA-256.
- [x] Extraire et préserver les fichiers V6 sous `preserved/V6/` dans un environnement isolé (M152), sans réutiliser le clone partiel.
- [x] Auditer au niveau L0/L1 schéma/migrations, appareils, révisions, opérations, conflits, ACK, idempotence et outbox ; défauts P0 documentés.
- [x] Exécuter 14 contrôles légers avec SQLite jetable et fetch/stockage fictifs : 8/8 serveur et 6/6 navigateur simulé.
- [ ] Rejouer les quatre suites historiques avec Wrangler/D1 et Playwright : arbre complet, imports, lockfile et outillage absents de l’archive.
- [x] Comparer les garanties V6 aux anomalies DATA-001/002/003/004 et aux risques AUD-01/AUD-02 dans la matrice M152.
- [ ] Préparer l'intégration à l'interface réelle, l'identité familiale M149/M151 et les adaptateurs de sortie Claude ; aucune intégration commencée.

Références : [dossier de reprise V6](../reports/DOSSIER-REPRISE-V6-20261227.md) et [rapport M152](../reports/M152-RECUPERATION-V6-20261227.md). Les tests historiques ne sont pas considérés comme rejoués. **V6 est candidate sous corrections P0, pas validée en l’état.**


## Résultat M146 — récupération du contexte après renouvellement Vibe (27/12/2026)

- [x] Vérifier en lecture seule la présence du workspace et les empreintes des fichiers racine de référence.
- [x] Comparer les documents locaux `docs/` aux références centrales.
- [x] Identifier les documents centraux et sources historiques absents localement.
- [x] Relever les ressources et zombies avant/après l'audit.
- [ ] Préparer une récupération sélective des 35 fichiers distants absents, après vérification de chaque destination et autorisation ; ne pas écraser le registre local différent.
- [ ] Comparer par SHA-256 les 82 fichiers locaux encore non vérifiés.
- [ ] Retrouver l'archive V5/V6, les sources exactes M136/M138 et les documents primaires M111/M113 depuis leurs références historiques, sans reconstitution supposée.
- [ ] Comprendre la création de zombies associée temporellement aux lectures/API, sans intervention sur PID 1.

M146 est read-only. Quatre fichiers racine et trois documents `docs/` sont confirmés identiques ; le HTML local diffère du HTML M136/M138 historique, et le registre local diffère de la version distante. Les zombies sont passés de 2 à 5 pendant l'audit, sans causalité démontrée. Le changement d'environnement entre M145 et le premier diagnostic est plausible mais non formellement prouvé. Voir [rapport M146](../reports/M146-VERIFICATION-WORKSPACE-20261227.md).


## Reprise Vibe — DEC-027 (27/12/2026)

- [x] Remplacer le gel général DEC-007 par des conditions de reprise proportionnées.
- [ ] Contrôler l'identité, l'état local et les ressources du nouvel environnement avant la première mission technique.
- [ ] Reprendre les tâches de développement ciblées dans une mission dédiée, une à la fois.
- [ ] Préparer séparément la récupération V6 depuis l'archive vérifiée dans l'environnement indépendant.
- Les interdictions ciblées sur M145/M144 et les autorisations explicites de merge/déploiement restent applicables.


## Identité parentale et récupération multi-appareils — DEC-028 (27/12/2026)

- [x] Valider e-mail/mot de passe et compte Google (OAuth/OIDC) comme méthodes de connexion parent.
- [x] Définir l'adaptateur Identity indépendant du fournisseur et l'association vérifiée des méthodes à un compte parent unique (M149/M151, L0/L1).
- [x] Implanter le prototype isolé et les tests locaux/simulés des deux parcours, sans secret ni configuration réelle Google.
- [x] Prototyper la récupération automatique famille/profils/données après connexion dans M149.
- [ ] Valider cette récupération sur backend réel sans écrasement par cache vide ou ancien ; M152 a reproduit une ancienne outbox envoyée avant pull dans V6.
- [ ] Préparer configuration OAuth réelle et tests avec comptes Google lors d'une phase dédiée de tests réels.
- [ ] Valider sessions multi-appareils, révocation, récupération de compte et isolation serveur sur backend de test.

Configuration Google réelle et tests avec comptes réels différés. Google OAuth reste non opérationnel. Aucun secret, déploiement, dépense ou accès à des données réelles autorisé.


## Résultat M148 — DEC-028 non implantée (27/12/2026)

- [x] Cartographier les sources candidates et les limites des références V5/M136/M138/M111 selon le rapport M148.
- [x] Consigner l'échec de checkout et la hausse des zombies ; arrêter conformément aux critères de sécurité.
- [ ] Définir/implanter le contrat Identity, les adaptateurs e-mail/mot de passe et Google OAuth/OIDC, et les tests locaux/simulés.
- [ ] Valider la récupération automatique de la famille, les sessions multi-appareils, la révocation et l'isolation sur backend de test.

**M148 BLOQUÉE — implantation non commencée.** Le checkout a échoué sur un objet promisor manquant dans le clone partiel ; les zombies sont passés de 5 à 6. Ne pas répéter le même fetch/checkout dans ce workspace. INFRA-010 reste ouverte. La reprise requiert un arbitrage explicite du propriétaire sur le nouvel environnement/clone complet ou un flux API GitHub après revue des risques. DEC-028 reste une décision produit validée, pas une fonctionnalité développée.

Rapport : [M148 — rapport final bloqué](../reports/M148-SOCLE-IDENTITE-BLOQUEE-20261227.md).


## Résultats Identity M149–M151 — DEC-029 (27/12/2026)

- [x] Conserver l'environnement courant et qualifier la voie GitHub API sans Git local fragile.
- [x] Produire le prototype Identity isolé M149 et le livrer par M150 : branche `vibe/m149-identity-api-20261227`, commit `52c8d8fadc2ced1649035035e7925472187d983b`, 18 ajouts relus.
- [x] Exécuter les tests simulés : 47/47 M149 initial et en régression, 75/75 M151.
- [x] Livrer M151 sur `vibe/m151-reauth-proof-7eb751`, commit `cbadbb1e401d3ac82723d227ba70b131b1fd1d27`, avec preuve de réauthentification liée et consommation anti-rejeu simulée.
- [ ] Valider backend réel, atomicité distribuée, sessions réelles et configuration Google OAuth ; ces éléments restent hors périmètre accompli.

**M149, M150 et M151 sont terminées au niveau documenté L0/L1. Elles ne sont plus « préparées » ou « non livrées ».** Voir les fiches M149/M150/M151 et leurs rapports.


## Résultat M152 — récupération et évaluation V6 (27/12/2026)

- [x] Récupérer l’archive par GitHub API et vérifier commit, arbre, blob, taille et SHA-256.
- [x] Préserver l’original et les sources sous `preserved/V6/`, avec manifeste, provenance, harnais et rapports.
- [x] Livrer sur `vibe/m152-v6-preservation-7eb751`, commit `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df` : 52 ajouts et 52/52 contenus relus identiques.
- [x] Exécuter les contrôles L1 et formuler la décision : **V6 candidate sous corrections P0, pas exploitable en l’état**.
- [x] Arbitrer la référence HTML : M136/M138 baseline candidate de développement et `main` référence legacy (DEC-033), sans écrasement.
- [ ] Reconstituer un packaging cohérent de la baseline candidate avant intégration ou déploiement.
- [ ] Achever la revue de l’arbre V0–V6 complet : la reconstruction `56bc7b4494f3811a2ad432c19fdfd06623390b4d` est préservée séparément et n’est pas validée comme M153 initial.
- [x] Restaurer et livrer le premier incrément M153 initial : `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, 26 ajouts, niveau L0/L1.
- [x] Autoriser M153 L2 IndexedDB natif et son harness navigateur réel (DEC-036).
- [ ] Exécuter M153 L2 dans une mission distincte et obtenir les preuves navigateur réel ; non commencée à la clôture de M156.

[Rapport M152](../reports/M152-RECUPERATION-V6-20261227.md) · [Décision d’architecture](https://github.com/Valarkh/flamquiz/blob/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df/preserved/V6/ARCHITECTURE-DECISION.md). À la clôture de M152, aucune mission suivante n’était commencée ; l’état courant figure dans la section finale M153/M156.

## Chantier produit — fonctionnement familial et multi-enfants (27/12/2026)

- [x] Consolider les décisions déjà adoptées DEC-019 à DEC-026.
- [x] Rédiger une conception fonctionnelle du compte parent, de la famille, des profils enfants, du tableau parental, des appareils et de la récupération automatique.
- [x] Arbitrer la divergence UX entre DEC-021 et DEC-022 : navigation libre entre profils sans PIN ; PIN facultatif activable par l'enfant et supprimable à tout moment par le parent (DEC-031).
- [ ] Préciser les parcours PIN, appareils/sessions, suppression et récupération de compte.
- [ ] Décliner les règles validées en contrats de services et scénarios de tests ciblés.
- [ ] Réaliser un prototype familial isolé, sans toucher au HTML actif ni au périmètre M153.

Référence : [CONCEPTION-FONCTIONNEMENT-FAMILIAL.md](CONCEPTION-FONCTIONNEMENT-FAMILIAL.md). Cette conception n'est pas une implémentation ; aucune validation backend ou multi-appareils réelle n'est acquise.


## Conception familiale — progression indépendante (27/12/2026)

- [x] Formaliser le modèle fonctionnel compte parent / famille / profils enfants.
- [x] Arrêter la règle de navigation libre entre profils sans PIN et du PIN facultatif supprimable par le parent (DEC-031).
- [x] Définir le contrat fonctionnel de sélection du profil, d'attribution des opérations et de protection PIN : [CONTRAT-SELECTION-PROFIL-ENFANT-PIN.md](CONTRAT-SELECTION-PROFIL-ENFANT-PIN.md).
- [x] Formaliser la spécification technique neutre fournisseur : [SPEC-TECHNIQUE-SELECTION-PROFIL-PIN.md](SPEC-TECHNIQUE-SELECTION-PROFIL-PIN.md).
- [x] Réaliser un prototype UX interactif dans la conversation et vérifier manuellement les parcours principaux (maquette uniquement, sans persistance ni intégration).
- [ ] Arbitrer les cinq points d'architecture ouverts dans la spécification, en cohérence avec Identity, Repository, SyncEngine et le backend retenu.
- [ ] Décliner les critères d'acceptation en tests déterministes puis navigateur/backend réels.
- [ ] Intégrer le parcours dans l'application après stabilisation des contrats et validation des dépendances, sans modifier le périmètre M153.

La conception, le contrat et la spécification sont documentés. Le prototype UX a fonctionné dans la maquette interactive ; aucun écran applicatif, PIN sécurisé, contrôle serveur ou test réel multi-appareils n'est encore implémenté ou validé.


## Arbitrages techniques sélection du profil enfant et PIN — 27/12/2026

- [x] Valider les cinq arbitrages fonctionnels/techniques : vérification hybride hors ligne, politique PIN 4–6 chiffres et limitation progressive, synchronisation versionnée avec priorité serveur, suppression parentale confirmée/réauthentifiée si nécessaire, pause et reprise durable du quiz lors d'un changement de profil.
- [x] Mettre à jour la spécification technique et consigner DEC-032.
- [ ] Décliner les arbitrages en contrats détaillés (vérificateur hors ligne, versionnement/révocation PIN, limitation persistante des essais, preuve Identity pour suppression, modèle de sauvegarde/reprise de session quiz).
- [ ] Ajouter les tests déterministes couvrant les cas nominaux, hors ligne, concurrence, redémarrage, ancien PIN temporaire, suppression parentale et absence de réattribution/doublon.
- [ ] Développer dans une mission dédiée et valider successivement en tests isolés, navigateur, backend de test et appareils réels.

**État exact :** les cinq arbitrages sont validés et documentés (niveau spécification L0). Aucun code de l'application active ou du backend n'a été modifié ; aucune fonctionnalité PIN ou reprise de quiz n'est encore déclarée développée ou testée. La suite doit rester distincte du périmètre M153 sauf décision explicite de coordination.


## M153 initial et arbitrages M155/M156 — 28/12/2026

- [x] Restaurer et livrer le M153 initial sur `vibe/m153-restore-653001`, commit `80f2ca744c4239aa9dabd8185555ff74ac42b09d` : 26 ajouts, 0 modification, 0 suppression, 26/26 empreintes distantes vérifiées ; tests historiques 53/53 et syntaxe 6/6, niveau L0/L1.
- [x] Préserver distinctement la reconstruction V0–V6 `56bc7b4494f3811a2ad432c19fdfd06623390b4d`, sans la confondre avec M153 initial ni la fusionner.
- [x] Effectuer M154/M155 en lecture seule et faire valider les quatre arbitrages par le propriétaire ; leurs rapports de conversation restent des sources secondaires, non des rapports primaires nouvellement archivés.
- [x] Enregistrer DEC-033 à DEC-036, sans modifier DEC-031/DEC-032.
- [x] Rechercher les sources M115 dans les branches, commits, arbres, archives et emplacements locaux accessibles : non retrouvées, sans conclure à une disparition définitive.
- [x] Inventorier les prérequis L2 et effectuer un smoke test Chromium/Playwright, sans exécuter de test applicatif L2.
- [ ] Valider le rapport M156 et arbitrer la reproductibilité du runner, l'origine loopback isolée et l'acceptation initiale Chromium-only ou multi-moteurs.
- [ ] Démarrer puis terminer M153 L2 sur une branche dédiée depuis `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, avec les scénarios navigateur réel et artefacts exigés par M155.
- [ ] Reconstituer le packaging cohérent de la baseline candidate M136/M138 (DEC-033), sans écraser `main` ni le HTML actif.
- [ ] Poursuivre la récupération des sources originales M115 auprès des archives/workspaces du propriétaire (DEC-034) ; ne décider un remplacement maîtrisé que si leur indisponibilité définitive est établie et explicitement arbitrée.
- [ ] Trancher séparément les questions métier ouvertes : plusieurs adultes autorisés, partage des quiz, seuils de récompenses et arbitrage UX des conflits.

[Rapport M153](../reports/M153-RESTAURATION-LIVRAISON-20261228.md) · [Rapport M156](../reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md) · [Décisions](DECISIONS.md). Aucune branche L2, aucun code L2, aucune PR, aucun merge et aucun déploiement n'ont été créés dans M156.
