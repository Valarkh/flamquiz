# Index des missions Flam’Quiz

Ce dossier conserve une fiche durable par mission. Les références aux conversations ou aux environnements locaux ne remplacent pas les preuves archivées.

## Format de nommage

`MNNN-titre-court.md` pour les missions numérotées ; `DOC-NNN-titre-court.md` pour les missions transverses/documentaires ; conserver les identifiants historiques spécialisés (ex. `M137-SYNC`, `M138-RUNTIME`) sans les renommer.

Chaque fiche doit indiquer :
- ID et statut : proposée / autorisée / en cours / bloquée / terminée / annulée. « Abandonnée » est décrit dans le résultat final, pas utilisé comme statut concurrent.
- Objectif, périmètre et exclusions.
- Intervenant et date.
- Branche, commit de départ et commit final.
- Fichiers concernés.
- Tests exécutés, résultats et environnement.
- Anomalies et décisions associées.
- Liens vers PR, rapports et preuves.

## Missions historiques

Les missions M1–M56 et M123–M134 restent partiellement ou totalement non documentées dans les sources retrouvées. Ne pas fabriquer de fiches rétrospectives présentées comme originales. Toute reconstruction doit porter explicitement la mention « reconstitution secondaire » et citer ses sources.

## Missions récentes

Ajouter une entrée uniquement avec des éléments vérifiables. Les rapports M111/M113, M135, M136/M137/M138 et la mission d'archives doivent être référencés avec leur niveau de preuve et leurs limites. Ne pas créer de lien vers un rapport primaire absent ; inscrire explicitement « non archivé / 404 vérifié » si nécessaire.

### Disponibilité des rapports primaires

Le préflight M136/M138 a retrouvé dans l'environnement Mistral les rapports primaires M135, M136, M137-SYNC, M138 et M138-RUNTIME, ainsi que des preuves de tests ciblées. La mission M139 a transféré 21 fichiers (13 core, 5 annexes, 3 adjacent) et leur manifeste dans la branche dédiée `vibe/m136-m138-base-centrale-20261227-b6438e`. Le transfert est vérifié : 21/21 comparaisons source/destination et 22/22 relectures GitHub conformes. Voir le [rapport final M139](../reports/M139-BASE-CENTRALE-20261227.md) et le [manifeste](https://github.com/Valarkh/flamquiz/blob/598350d7925c12ba5e5013e5d48de4e657783068/preserved/M136-M138/MANIFESTE-TRANSFERT.md). M112 a depuis été retrouvé dans la PR #64 et archivé intact dans `preserved/M112/M112-01.md` sur la branche documentaire (commit d'archive `f727ed442270c331c226f8510f9f04492e118065`, blob identique à la source). Les historiques M1–M56 et M123–M134 restent incomplets.


## État opérationnel — 27 décembre 2026

| Sujet | Responsable | Statut | Référence |
|---|---|---|---|
| Mission « Archives et historique Flam’Quiz » | Mistral | Terminée — partiellement résolue | Rapport final reçu ; détails et limites consignés dans `reports/REGISTRE-ANOMALIES.md`, section 8.11 |
| Préservation M136/M138 | Mistral Vibe ; coordination ChatGPT | M139 terminée — RESOLVED ; 21 archives publiées et vérifiées | [Rapport M139](../reports/M139-BASE-CENTRALE-20261227.md) ; [branche d'archives](https://github.com/Valarkh/flamquiz/tree/vibe/m136-m138-base-centrale-20261227-b6438e) ; [manifeste](https://github.com/Valarkh/flamquiz/blob/598350d7925c12ba5e5013e5d48de4e657783068/preserved/M136-M138/MANIFESTE-TRANSFERT.md) |
| Mémoire centrale et protocoles (DOC-001) | ChatGPT | En cours — base initialisée, adoption Mistral déclarée, M139 résolue ; collecte inter-environnements à poursuivre | [Fiche DOC-001](DOC-001-memoire-partagee.md) ; [inventaire de collecte](../project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md) ; [rapport M139](../reports/M139-BASE-CENTRALE-20261227.md) |

M139 est terminée. L'incident INFRA-010 reste ouvert : le rapport M139 signale une augmentation des zombies de 11 à 15, sans cause racine démontrée. La base centrale doit maintenant être complétée progressivement par les autres environnements ; ne pas attendre une récupération exhaustive avant d'intégrer les pièces disponibles. Cette mention documentaire ne constitue pas un verrou atomique.

Ne jamais présenter une fiche reconstituée à partir d'un rapport secondaire comme un rapport de mission original.

### Collecte inter-environnements — prochaine étape

- **M140 — Collecte documentaire ciblée dans l'environnement Mistral** : fiche proposée, inspection read-only uniquement. Recherche des pièces manquantes de l'inventaire ; aucun transfert ni changement Git autorisé. [Fiche M140](M140-COLLECTE-MISTRAL-ARCHIVES.md).


- **M140 — Collecte documentaire Mistral** : PARTIALLY_RESOLVED ; inventaire read-only terminé, transfert suspendu en raison d'une divergence inexpliquée du status Git source. [Rapport M140](../reports/M140-COLLECTE-MISTRAL-20261227.md).


- **M141 — Réconciliation du status Git source** : PARTIALLY_RESOLVED ; captures M141 stables, dérivation reproduisant M140, cause de l'écart M139 indéterminée ; transfert toujours bloqué. [Fiche M141](M141-RECONCILIATION-STATUS-GIT.md) · [Rapport M141](../reports/M141-RECONCILIATION-STATUS-20261227.md).


- **M142 — Récupération des preuves brutes M139/M140** : BLOCKED pour l'objectif de récupération ; inspection ciblée terminée, aucune sortie brute originale retrouvée. Le blocage du transfert demeure. [Fiche M142](M142-RECUPERATION-PREUVES-M139-M140.md) · [Rapport M142](../reports/M142-RECUPERATION-PREUVES-M139-M140-20261227.md).


### Archive M112 — original préservé

- Rapport primaire : [`preserved/M112/M112-01.md`](../preserved/M112/M112-01.md).
- Source : `reports/M112/M112-01.md` sur la tête de PR #64, commit `bbecef53667ae98ee88c4bed7664c570836aeddb`.
- Blob Git source et archive : `e4b0ea2ddc7eb3d3cd1a5b5bca0f288ef8390d2e` (identité vérifiée par relecture).
- Commit d'archivage : `f727ed442270c331c226f8510f9f04492e118065`.
- L'original a été copié sans modification ; PR #64 et `main` n'ont pas été modifiées.


### M143 — Vérification ciblée des candidats M111/M113

- **M143 — Vérification ciblée des rapports M111/M113 et de `tools/README.md`** : **terminée — RESOLVED pour l’inspection documentaire**. Neuf fichiers présents, suivis, propres et concordants entre octets locaux, index et HEAD selon le rapport Mistral ; revue de sensibilité effectuée. Aucun transfert, test rejoué ou changement source. Les valeurs individuelles de taille/SHA-256 et les commits par chemin ne sont pas recopiés car le tableau reçu était aplati ; récupérer la sortie brute avant de les consigner. Le blocage M139/M140 reste actif ; harness M111/M113 et suppléments M117 exclus. [Fiche M143](M143-VERIFICATION-CANDIDATS-M111-M113.md) · [Rapport M143](../reports/M143-VERIFICATION-CANDIDATS-M111-M113-20261227.md).

### Clarification chronologique M139–M143 — 27 décembre 2026

Une réponse de Mistral retrouvée dans l'historique confirme que M139 était terminée (RESOLVED) avant le début de M140. M140 a relu le rapport, le manifeste et contrôlé le worktree M139 ; elle n'a pas réexécuté les 21 transferts. La divergence de status constatée ensuite par M140/M141 ne remet donc pas en cause les 21 archives M139 déjà transférées et vérifiées. M140 reste PARTIALLY_RESOLVED (inventaire read-only, récupération de M112, candidats identifiés, aucun transfert). M141 a reproduit le status final M140 sans expliquer l'écart avec M139 ; M142 n'a pas retrouvé les sorties brutes historiques. La cause de l'écart reste indéterminée.

Les mentions historiques de « blocage du transfert » dans les entrées M140–M143 décrivent la décision conservatoire prise à ce moment-là. Elles ne constituent plus un blocage global ni une remise en cause de M139. Toute nouvelle copie depuis le workspace source reste soumise à une vérification propre aux fichiers concernés et à une autorisation distincte du propriétaire. **M143 n'a effectué aucun transfert et cet addendum n'en autorise aucun.**

### M144 — autorisation historique de transfert M111/M113 (depuis BLOCKED)

Le propriétaire avait autorisé le transfert des neuf fichiers vérifiés par M143 vers `preserved/M111-M113/` sur la branche documentaire uniquement. Cette autorisation a été exécutée jusqu'à la préparation locale, puis M144 a été arrêtée après HTTP 403 ; **aucun transfert GitHub n'a eu lieu**. Cette ancienne autorisation ne vaut pas reprise automatique. Fiche : [M144-TRANSFERT-M111-M113.md](M144-TRANSFERT-M111-M113.md) ; rapport : [M144 — blocage](../reports/M144-BLOCAGE-TRANSFERT-M111-M113-20261227.md).


### M144 — transfert M111/M113 bloqué (27/12/2026)

- **Statut final : BLOCKED — aucune archive publiée sur GitHub.**
- Préparation locale des neuf copies et du manifeste terminée dans le worktree isolé Mistral ; comparaisons binaires et empreintes locales rapportées concordantes.
- Arrêt avant indexation après HTTP 403 lors de la lecture des règles de protection de branche. Aucun `git add`, commit, push ou contournement.
- Worktree local à conserver : `/workspace/github__Valarkh__flamquiz-m144-transfer`. HEAD distant rapporté inchangé : `16ba63e9411ca5f5a4da5f738e3593e59f39f0c7`.
- Rapport : [M144 — rapport final de blocage](../reports/M144-BLOCAGE-TRANSFERT-M111-M113-20261227.md). Fiche mise à jour : [M144](M144-TRANSFERT-M111-M113.md).
- Suite historique, désormais suspendue : clarifier les permissions GitHub ne suffit pas à autoriser une reprise. Depuis l'incident M145, le gel conservatoire DEC-007 prévaut : aucune opération locale Mistral/Git ni reprise de M144/M145 avant arbitrage de l'équipe responsable de l'environnement et nouvelle autorisation explicite du propriétaire.


### État courant — M144 et comparaison technique (27/12/2026)

- **M144 : BLOCKED, aucun transfert GitHub.** Les neuf fichiers M111/M113 et le manifeste sont préparés dans le worktree isolé Mistral, mais aucun indexage/commit/push après HTTP 403. Conserver le worktree et ne pas contourner les permissions. Voir la fiche M144 et son rapport final.
- Audit statique M136/M138 poursuivi directement sur les archives M139 ; rapport : [AUDIT-STATIQUE-M136-M138](../reports/AUDIT-STATIQUE-M136-M138-20261227.md).
- Six fonctions critiques M136/M138 vs M111 comparées exactement et identiques ; les risques de sync/photo/signalements persistent dans les chemins comparés.
- M137-SYNC 19/19 = diagnostics simulés ; M138 50/50 = contrôles documentaires, pas tests backend/navigateur.
- V5 local indépendant relu sur `backup/v5-v6-export-20261225` (HEAD `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`) : utile comme référence d'adaptateurs et de structure famille/profil, mais loopback/fictif, sans sync distante ni production. V6 est localisée dans l'archive V5/V6 ; extraction et inspection des sources restent bloquées après l'incident M145.
- Aucune correction applicative, fusion, modification de main ou déploiement. Aucune mission Mistral suivante lancée.


### Analyse statique V5 — 27/12/2026

- Rapport détaillé : [ANALYSE-STATIQUE-V5](../reports/ANALYSE-STATIQUE-V5-20261227.md). Lecture de cinq fichiers V5, sans exécution ni test rejoué. Conclusion : prototype local utile pour les contrats famille/profil et récupération, non prêt pour production ; V6 reste à inspecter.


### Contrats cibles et tests P0 — brouillon (27/12/2026)

- [CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION](../project/CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md) : interfaces logiques Identity, QuizGenerator, Repository, SyncEngine et ReportService ; invariants et scénarios P0, sans choix de fournisseur ni implémentation.


### Approfondissement V5 — schéma, routes et tests (27/12/2026)

- Le rapport [ANALYSE-STATIQUE-V5](../reports/ANALYSE-STATIQUE-V5-20261227.md) a été complété par la lecture de la migration SQL, du Worker, des routes, et des cinq fichiers de tests V5. Douze cas de tests sont présents dans les sources, non exécutés ici. Le modèle a un propriétaire adulte unique par famille et une contrainte `UNIQUE(profile_id)` ; le partage parental n'est pas modélisé. V5 ne couvre toujours pas la sync distante ni AUD-01/AUD-02.


- [Dossier de reprise V6 — état historique, capacités rapportées, limites d'intégration et plan de vérification](../reports/DOSSIER-REPRISE-V6-20261227.md)


### M145 — récupération et préservation de la source V6

- **M145 terminée — BLOCKED.** Phase A a identifié la source V6 dans l'archive V5/V6 et vérifié le blob, la taille et le SHA-256 ; phases B/C non exécutées après incident de ressources. Aucun fichier extrait ni copié dans `preserved/V6/`. Voir [rapport final M145](../reports/M145-RECUPERATION-V6-20261227.md) et [fiche M145](M145-RECUPERATION-V6.md).
- Les pistes de branche locale `vibe/restore-v6-ab27fb`, checkpoint `9028840…` et workspace `prototype-local` n'ont pas été retrouvées dans le périmètre inspecté. La source a été localisée dans l'archive binaire du dépôt ; elle n'a pas été extraite.
- La branche d'archive proposée `preserved/v6-recovery-20261227` n'a pas été créée. Aucun fichier n'existe encore sous `preserved/V6/`.
- Fiche : [M145-RECUPERATION-V6](M145-RECUPERATION-V6.md). La mission est BLOCKED et ne doit pas être relancée sans nouvel arbitrage.


### Résultat M145 — récupération V6 (27/12/2026)

- **BLOCKED** : localisation/provenance de la source V6 réussie, mais aucune extraction ni copie centrale.
- Archive vérifiée : `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, commit `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`, SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`.
- Incident ressources pendant l'inspection : zombies 15→47 (+32), six packs ajoutés au clone partiel ; status final source non recapturé. Ne pas relancer Git dans ce clone ni supprimer les packs.
- Aucun worktree/copie/manifeste/commit/push V6, aucun test ou accès base réelle. M144 reste arrêtée.
- [Fiche M145](M145-RECUPERATION-V6.md) · [Rapport final M145](../reports/M145-RECUPERATION-V6-20261227.md).


### Gel opérationnel courant après M145 — 27/12/2026

- **Aucune mission Mistral n'est active ni autorisée à démarrer.** DEC-007 suspend les opérations locales Mistral/Git jusqu'à arbitrage de l'incident de ressources.
- Ne pas réutiliser le clone partiel M145, ne pas relancer Git dans celui-ci, ne pas supprimer/renommer les six packs et ne pas intervenir sur les 47 zombies ni PID 1.
- M144 reste arrêtée/BLOCKED ; son worktree local est hors périmètre et doit être conservé intact. M145 reste BLOCKED ; V6 n'a pas été extraite.
- Prochaine étape : obtenir un diagnostic/arbitrage non destructif de l'équipe responsable de l'environnement. Après arbitrage seulement, une mission distincte et une nouvelle autorisation seront nécessaires pour toute récupération V6.
- Références : [décision DEC-007](../project/DECISIONS.md), [état opérationnel](../project/ETAT-PROJET.md), [rapport M145](../reports/M145-RECUPERATION-V6-20261227.md), anomalie INFRA-010 dans le [registre](../reports/REGISTRE-ANOMALIES.md).


### M146 — vérification du workspace après renouvellement Vibe (27/12/2026)

- **Statut : terminée — read-only ; intégrité partielle confirmée, plusieurs éléments absents/non vérifiables.**
- Le workspace `/workspace/github__Valarkh__flamquiz` est présent. Quatre fichiers racine applicatifs et trois documents `docs/` sont confirmés identiques à la mémoire centrale actuelle.
- Le HTML local est une version de 227 924 octets, différente du HTML historique M136/M138 (264 108 octets) ; ne pas substituer.
- Le registre local (56 061 octets) diffère de la version distante (91 137 octets). 35 fichiers distants sont absents localement ; 82 autres fichiers locaux n'ont pas été comparés par SHA-256.
- L'archive V5/V6, les sources exactes M136/M138 et les documents primaires M111/M113 ne sont pas présents localement. Les archives centrales et les références historiques restent distinctes.
- Hostname, boot_id et namespace PID identiques au diagnostic précédent : M146 s'est déroulée dans le même environnement que ce diagnostic. Les zombies sont passés de 2 à 5 pendant M146 (git, gh, bash, find) ; contemporanéité observée, causalité non démontrée. pids.current final 32/2357.
- Aucun fichier modifié, aucune synchronisation, commande Git, extraction, test ou build. M144/M145 non reprises.
- **Décision opérationnelle :** la nouvelle discussion ne garantit pas un nouvel environnement. Le renouvellement apparent entre M145 et le premier diagnostic est plausible, mais non prouvé par identifiants historiques. Avant toute reprise technique, restaurer uniquement les documents manquants après contrôle des destinations et préserver le HTML/registre locaux différents.
- Rapport : [M146 — vérification du workspace](../reports/M146-VERIFICATION-WORKSPACE-20261227.md).


### Protocole vivant de reprise Mistral Vibe — 27/12/2026

- Référence durable à lire au début de chaque nouvelle session : [`project/PROTOCOLE-REPRISE-VIBE.md`](../project/PROTOCOLE-REPRISE-VIBE.md).
- Document versionné et cumulatif : les nouvelles pratiques sont ajoutées avec date, motif et portée ; les anciennes règles sont marquées remplacées, jamais effacées silencieusement.
- Le protocole couvre reprise du contexte, lecture de la mémoire centrale, missions, autorisations, protection du workspace, sauvegarde GitHub, preuves, ressources PID/zombies, rapports de fin et procédure d'évolution.
- Il reprend le gel DEC-007 sans le lever. Sa création n'autorise aucune opération locale Mistral/Git.

### Audit des PR avant intégration — 27/12/2026

- Rapport : [AUDIT-PR-INTEGRATION-20261227](../reports/AUDIT-PR-INTEGRATION-20261227.md).
- Lecture seule des PR #61 à #66 ; aucune PR modifiée ou fusionnée.
- Conclusion principale : #63 reste bloquée fonctionnellement par l'absence de CAS serveur démontré, l'identité de profil distante non séparée et l'absence de résolution complète des conflits. #65 est une amélioration d'en-têtes limitée ; #66 dépend de la base M111.
- Échecs Cloudflare observés sur les six PR consultées, y compris les PR documentaires ; cause racine non établie, journaux détaillés requis.
- Prochaine étape : poursuivre l'arbitrage des dépendances et définir le périmètre d'intégration minimal, sans lever le gel DEC-007.

### Arbitrage préparatoire des composants — 27/12/2026

- Rapport : [cartographie M136/M138, M111/M113, V5 et V6](../reports/ARBITRAGE-COMPOSANTS-M136-M138-M111-M113-V5-V6-20261227.md).
- Conclusion : aucune version seule n'est une base complète validée. M136/M138 reste la référence d'interface ; M111/M113 apporte des améliorations locales/pédagogiques sans corriger les défauts de sync serveur ; V5 fournit des modèles famille/identité locaux ; V6 reste à extraire et inspecter.
- Les démarches documentaires simples sont réalisées. L'extraction V6 est bloquée par DEC-007 et exige arbitrage environnement + autorisation distincte.
- Prochaine étape avec le propriétaire : discuter les cas critiques et arrêter les règles métier avant de choisir les corrections. Aucune fusion n'est autorisée par ce rapport.


### M147 — reprise contrôlée dans un environnement Vibe indépendant (27/12/2026)

- **Statut : terminée — PRÊT SOUS RÉSERVES.** Rapport final reçu du propriétaire et centralisé dans `reports/M147-REPRISE-ENVIRONNEMENT-INDEPENDANT-20261227.md`.
- Nouvel environnement de boot et nouveau filesystem local par rapport à M146 : hostname et boot_id différents. Namespace PID identique (`pid:[4026532137]`) et limites cgroup communes ; isolation physique complète non démontrée.
- Workspace neuf : `/workspace/github__Valarkh__flamquiz`, dépôt `Valarkh/flamquiz`, branche `main`, HEAD `7c66278daa1d6be77b0b0ef79eaebc4660657147`, identique au HEAD distant.
- Comparaison read-only : 90/90 fichiers locaux hors `.git` identiques à l'arbre GitHub au même HEAD (contenu et mode), aucun fichier supplémentaire/manquant ni différence détectée.
- Réserves : clone partiel `blob:none`, index Git/reflogs/objets inaccessibles non examinés ; éviter les commandes Git susceptibles de déclencher un fetch paresseux. Zombies 3→4 pendant M147 ; INFRA-010 reste ouverte, causalité non démontrée.
- Aucune modification du workspace, synchronisation, extraction V6, build, test, commit, push ou intervention sur processus/PID 1. M144/M145 et leurs workspaces/packs n'ont pas été touchés.
- **Portée du verdict :** une mission légère et ciblée peut être envisagée sous DEC-027 et protocole Vibe v1.2. Pas de certification d'isolation complète ni d'autorisation de récupération V6, synchronisation générale, opération lourde, merge, publication ou déploiement.
- [Fiche M147](M147-REPRISE-ENVIRONNEMENT-INDEPENDANT.md) · [Rapport final M147](../reports/M147-REPRISE-ENVIRONNEMENT-INDEPENDANT-20261227.md) · [DEC-027](../project/DECISIONS.md).

### Clarification historique — DEC-007 remplacée par DEC-027 (27/12/2026)

Les mentions antérieures du « gel DEC-007 » dans les entrées historiques décrivent l'état au moment de leur rédaction. Elles ne constituent plus la règle opérationnelle actuelle. DEC-027 a remplacé le gel général par une reprise conditionnelle dans un environnement Vibe indépendant. Les interdictions ciblées concernant le clone partiel M145, ses six packs, M144 et toute intervention arbitraire sur les processus/PID 1 restent applicables. Le résultat M147 confirme « PRÊT SOUS RÉSERVES » et clôt le diagnostic initial ; il n'autorise pas à lui seul une extraction V6, une synchronisation générale, une opération lourde, un merge ou un déploiement.


### M148 — Socle d'identité parentale multi-méthode

- **Statut : BLOQUÉE — implantation non commencée.** L'arrêt prévu par la fiche s'est déclenché après hausse des zombies (5→6) pendant la création de branche ; le checkout a échoué sur un objet promisor manquant.
- Aucun contrat détaillé, adaptateur, prototype, test, branche locale M148, commit, push ou PR. Aucun code produit modifié.
- `main`/HEAD et working tree rapportés inchangés, mais `FETCH_HEAD` et une ref distante ont été écrits dans les métadonnées locales. Ne pas répéter le fetch/checkout dans ce workspace.
- INFRA-010 reste ouverte. Toute reprise exige un nouvel arbitrage du propriétaire sur l'environnement et le mode de livraison.
- [Fiche M148](M148-SOCLE-IDENTITE-PARENTALE.md) · [Rapport final M148](../reports/M148-SOCLE-IDENTITE-BLOQUEE-20261227.md) · [DEC-028](../project/DECISIONS.md) · [Contrats Identity](../project/CONTRATS-CIBLES-ET-CRITERES-ACCEPTATION.md).


### M149 — état initial historique

- **Statut initial : préparée, puis terminée.** Cette section conserve uniquement l’état de préparation ; le résultat final est consigné dans la section suivante et dans la fiche M149.
- La branche `vibe/m149-identity-api-20261227` avait été créée depuis `7c66278daa1d6be77b0b0ef79eaebc4660657147` avant le développement.
- Ne plus utiliser le statut « pas encore démarrée » comme état courant.

### M149 — prototype Identity terminé et livré

- **Statut : terminée.** Prototype isolé, 47/47 tests initiaux et 47/47 en régression M151. Branche `vibe/m149-identity-api-20261227`, commit `52c8d8fadc2ced1649035035e7925472187d983b` livré par M150.
- [Fiche M149](M149-IDENTITY-API-CONTINUITE.md) · [Rapport M149](../reports/M149-IDENTITY-API-20261227.md).

### M150 — livraison GitHub API vérifiée

- **Statut : terminée.** 18 fichiers relus identiques, archive de 21 755 octets avec SHA-256 `e2252cc3ec85cc8327dbb8d942dd29eac149815e9c26551d75abf9eb8a604733`, exactement 18 ajouts et `main` inchangée.
- [Fiche M150](M150-LIVRAISON-GITHUB-M149.md) · [Rapport M150](../reports/M150-LIVRAISON-GITHUB-20261227.md).

### M151 — preuve de réauthentification serveur simulée

- **Statut : terminée au niveau L0/L1.** Branche `vibe/m151-reauth-proof-7eb751`, parent `52c8d8fadc2ced1649035035e7925472187d983b`, commit `cbadbb1e401d3ac82723d227ba70b131b1fd1d27`. Port backend, preuve liée et consommation anti-rejeu ; 75/75 tests M151 et 47/47 M149.
- 19 fichiers relus conformes, exactement 19 ajouts sous `prototype-local/m151-identity/` ; M149 et `main` préservées. Backend réel non validé.
- [Fiche M151](M151-REAUTHENTIFICATION-IDENTITY.md) · [Rapport M151](../reports/M151-REAUTHENTIFICATION-IDENTITY-20261227.md) · [Commit](https://github.com/Valarkh/flamquiz/commit/cbadbb1e401d3ac82723d227ba70b131b1fd1d27).


### M152 — récupération, préservation et évaluation ciblée de V6

- **Statut : terminée au niveau L0/L1.** Archive originale vérifiée et préservée ; évaluation statique et tests déterministes livrés, sans validation L2/L3/L4.
- Branche `vibe/m152-v6-preservation-7eb751`, parent `7c66278daa1d6be77b0b0ef79eaebc4660657147`, commit `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df`.
- Archive de 126 408 octets, SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a` ; 52 fichiers livrés et relus identiques octet par octet, exactement 52 ajouts.
- 8/8 contrôles serveur simulé et 6/6 navigateur simulé ; 6 mécanismes confirmés, 7 défauts reproduits et 1 limite métier. Quatre suites historiques et huit déclarations `test()` lues mais non exécutées.
- **Décision : V6 candidate sous corrections P0, pas exploitable en l’état.** Premier incrément M153 proposé et soumis à validation du propriétaire.
- [Fiche M152](M152-RECUPERATION-V6.md) · [Rapport M152](../reports/M152-RECUPERATION-V6-20261227.md) · [Commit](https://github.com/Valarkh/flamquiz/commit/b101c47f7bc57ed9b887f5eea0b1dfc11381c1df).


### M153 — restauration et livraison du prototype initial (28/12/2026)

- **Statut : terminée au niveau L0/L1.** Branche `vibe/m153-restore-653001`, commit `80f2ca744c4239aa9dabd8185555ff74ac42b09d`, parent `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Exactement 26 ajouts sous `prototype-local/m153-quiz-completion/`, zéro modification et zéro suppression ; 26/26 empreintes distantes vérifiées lors de la livraison. Taille cumulée 152 228 octets. Tests historiques 53/53 et syntaxe 6/6 ; aucune preuve L2/L3/L4.
- La reconstruction V0–V6 `56bc7b4494f3811a2ad432c19fdfd06623390b4d` sur `vibe/m153-quiz-completion-7eb751` est un travail distinct de 105 fichiers, préservé pour revue séparée ; elle n'est pas le M153 initial et n'est pas fusionnée.
- [Fiche M153](M153-RESTAURATION-INITIALE.md) · [Rapport de restauration/livraison](../reports/M153-RESTAURATION-LIVRAISON-20261228.md) · [Commit](https://github.com/Valarkh/flamquiz/commit/80f2ca744c4239aa9dabd8185555ff74ac42b09d).


### M156 — arbitrages M155, réconciliation M153 et recherche M115 (28/12/2026)

- **Statut : terminée — livraison documentaire sur branche dédiée, sans développement L2.** Base documentaire `80985af3cd5638bb1fe74cd5c202758e77887e1b`, branche `vibe/m156-arbitrages-m155-653001` ; le commit final est le HEAD de cette branche et son identifiant complet est transmis dans le rapport de conversation.
- DEC-033 à DEC-036 enregistrées ; DEC-031/DEC-032 inchangées. M136/M138 est la baseline candidate de développement, `main` reste la référence legacy et le packaging reste à reconstituer.
- Mémoire M153 réconciliée sans modifier les 26 fichiers originaux ni les rapports M152. Sources M115 non retrouvées dans les emplacements inspectés, sans conclure à une disparition définitive. Chromium/Playwright disponibles pour préparer L2 ; runner reproductible, origine isolée et acceptation multi-moteurs restent à arbitrer ou documenter.
- M154 et M155 ont été menées en lecture seule dans la conversation ; leurs rapports de conversation sont des sources secondaires pour M156, pas des rapports primaires nouvellement archivés par cette mission.
- [Fiche M156](M156-ARBITRAGES-M155-RUNTIME-M115.md) · [Rapport M156](../reports/M156-ARBITRAGES-M155-RUNTIME-M115-20261228.md) · [Décisions](../project/DECISIONS.md).
