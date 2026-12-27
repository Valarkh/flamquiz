# Dossier de reprise V6 — état historique et plan de vérification

Date de consolidation : 27/12/2026.

## 1. Correction importante de cadrage

V6 ne doit pas être décrit comme un prototype inconnu ou supposé faible. Des travaux substantiels ont bien été réalisés avec Mistral dans l'environnement local. La limite actuelle est différente : **le contenu source exact de V6 n'a pas encore été extrait et relu dans cette session**, et sa branche locale n'est pas publiée sur GitHub. Les capacités ci-dessous sont donc des éléments historiques rapportés, pas une validation indépendante du code ni de son fonctionnement.

## 2. Provenance connue

- Environnement de développement rapporté : `prototype-local`.
- Branche locale rapportée : `vibe/restore-v6-ab27fb`.
- Une branche locale ultérieure `vibe/sync-v6-236795` a également été citée dans les rapports d'export.
- Point de restauration / checkpoint historique rapporté : préfixe `9028840…` (SHA complet à récupérer depuis l'environnement source).
- Une archive V5/V6 est conservée sur `backup/v5-v6-export-20261225` : `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, 126 408 octets. Le sidecar annonce SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`. Cette valeur est celle du sidecar et du rapport d'export ; elle n'a pas été recalculée indépendamment sur les octets de l'archive dans cette session.
- La branche locale V6 n'a pas été retrouvée comme branche distante GitHub lors des recherches effectuées.
- Les journaux annoncés `v6-test-output-20261225T124436Z.txt` et `v6-resources-20261225T124436Z.jsonl` ne figurent pas dans l'archive actuellement consultable.

## 3. Périmètre fonctionnel rapporté pour V6

Les travaux historiques décrivent une extension du backend prototype en couches V6 → V5 → V4 → V3 → V2 → V1 → V0, avec Cloudflare D1 comme cible de persistance du prototype et une outbox IndexedDB côté navigateur.

Capacités annoncées dans les échanges et comptes rendus antérieurs :

- registre des appareils et sessions/appareils ;
- révisions et opérations synchronisées ;
- détection et traitement de conflits ;
- authentification et profils issus des couches précédentes ;
- synchronisation des quiz et documents ;
- clés d'idempotence et déduplication d'opérations ;
- outbox hors ligne IndexedDB, reprise et résilience ;
- projection / reconstruction des étoiles et résultats ;
- scénarios de plusieurs appareils, perte de connexion, reprise et conflit.

L'objectif produit était de permettre à un enfant de retrouver ses profils, quiz, résultats, étoiles et progression sur plusieurs appareils, y compris après travail hors ligne, interruption ou changement d'appareil.

## 4. Tests et validation historiquement rapportés

- Quatre suites V6 ont été mentionnées : navigateur, conflits, résilience et synchronisation.
- Un historique de restauration mentionne 16 fichiers de restauration et 25 tests couvrant V1 à V6.
- Les rapports d'export mentionnent huit tests V6 déclarés, sans journaux associés dans l'archive.
- Ces nombres proviennent de comptes rendus antérieurs et ne sont pas harmonisés : ils peuvent compter des suites, cas ou tests différents. Ne pas les additionner.
- Aucun de ces résultats n'a été rejoué dans cette session.
- Les tests V6 étaient conçus autour de simulations locales de plusieurs appareils. Ils ne prouvent pas à eux seuls une synchronisation Internet réelle, un déploiement distant, ni une disponibilité de production.

## 5. Écarts d'intégration déjà connus

Les limites suivantes avaient été explicitement signalées pendant le développement et doivent rester dans la grille d'audit :

1. L'interface réellement utilisée reste le HTML legacy `FlamQuiz-vivante.html`, dépendant de `window.claude`.
2. La copie d'interface testée dans V1 (`prototype-local/v1/FlamQuiz-vivante.html`) n'est pas le HTML racine réel ; les résultats navigateur de cette copie ne prouvent pas l'intégration V6 dans l'application actuelle.
3. L'intégration V6 avec l'interface réelle n'était pas terminée.
4. La génération photo/IA réelle n'était pas remplacée par un fournisseur indépendant ; les scénarios IA restaient simulés.
5. L'interface de résolution de conflits n'était pas terminée.
6. L'espace parent / responsable n'était pas intégré.
7. Les exports R2 et le parcours de migration n'étaient pas terminés.
8. Le profil enfant codé en dur `p1` et les risques de persistance silencieuse / troncature destructive des étoiles avaient été signalés.
9. Les routes de lecture/pull pouvaient initialiser ou projeter des données V6 et donc écrire dans l'état. Aucun endpoint strictement read-only n'avait été démontré. C'est pourquoi le harness de consultation avait été abandonné et les données réelles ne doivent pas être interrogées.

## 6. Comparaison provisoire V5 / V6 / M136-M138 / M111-M113

| Domaine | V5 | V6 (historique rapporté) | M136/M138 | M111/M113 |
|---|---|---|---|---|
| Comptes adultes / familles | Prototype local inspecté | Hérite des couches V5 | Pas de séparation enfant côté serveur démontrée | Pas une solution familiale complète démontrée |
| Profils enfants | V4/V5, données locales | Hérite et ajoute la portée appareil/sync | `p1` codé en dur | Corrections ciblées, même profil codé |
| Outbox hors ligne | Adaptateurs locaux | IndexedDB outbox + reprise rapportées | Outbox locale présente | Outbox IndexedDB présente |
| Multi-appareil | Non implémenté dans V5 | Objectif central, conflits/révisions rapportés | CAS serveur absent ; écrasements possibles | Ne corrige pas les défauts CAS identifiés |
| Idempotence | Récupération de compte | Opérations de sync rapportées idempotentes | Reçus client/backend non fiables | Tests simulés, pas CAS distant |
| Résolution de conflits | Non | Mécanismes backend rapportés ; UI manquante | ACK peut effacer un conflit ; pas d'UI | Les fonctions clés comparées sont identiques à M136/M138 |
| Backend distant | Non, loopback | D1/Worker dans le prototype ; mode réel à vérifier | Runtime Claude `db` | Dépend encore de `db/user` Claude |
| Photos / génération IA | Non intégrées | IA réelle non intégrée | `sample.json` Claude | Même dépendance runtime |
| Tests | Tests locaux documentés, non rejoués | 4 suites V6 rapportées, non rejouées ici | M137 simulations ; M138 plan 50/50 documentaire | Suites Node/simulées déclarées |

Cette matrice est un outil de reprise, pas un classement de qualité. V6 mérite une inspection prioritaire précisément parce qu'il semble être le travail qui rapproche le plus les fondations V5 des exigences multi-appareils.

## 7. Plan de reprise V6 — sans toucher aux données réelles

### Étape A — retrouver la source et préserver l'original
- retrouver la branche locale exacte et le checkpoint complet ;
- contrôler branche, HEAD, état du working tree et ressources du sandbox ;
- localiser archive, sources V6, tests, journaux et manifeste ;
- recalculer les SHA-256 des fichiers sources ;
- copier vers un worktree isolé / branche d'archive dédiée, sans modifier la source ;
- ne jamais exécuter de routes pull/read sur une base réelle.

### Étape B — audit statique du code
- migrations D1 et schéma : appareils, sessions, révisions, opérations, conflits ;
- Worker : auth, permissions, validations, quotas, routes de lecture/écriture ;
- moteur sync : ordre, CAS, idempotence, ACK, reprise, tombstones ;
- IndexedDB : transactions, crash, fermeture onglet, quota, multi-onglets ;
- projections étoiles/résultats : conservation de l'historique, aucune troncature destructive ;
- tests : fixtures, assertions, faux backend, cas négatifs et couverture.

### Étape C — rejouer uniquement dans un environnement jetable
- tests unitaires et intégration D1 locale ;
- scénarios appareil A/B avec versions concurrentes ;
- perte de réponse après écriture, retry idempotent ;
- snapshot ancien après snapshot récent ;
- ACK reçu après conflit ;
- arrêt pendant transaction outbox ;
- restauration après redémarrage ;
- aucune donnée réelle, aucun endpoint distant.

### Étape D — intégrer sans bascule brutale
- adaptateur d'identité ;
- repository versionné ;
- SyncEngine indépendant du fournisseur ;
- interface visible d'état et de résolution de conflit ;
- adaptateur QuizGenerator séparé de l'ancien runtime Claude ;
- migration réelle seulement après sauvegarde, mapping, validation et plan de retour arrière.

## 8. Priorité des critères d'acceptation V6

| Priorité | Critère | Résultat requis |
|---|---|---|
| P0 | Aucune perte hors ligne | Une écriture locale ne peut pas écraser une révision distante plus récente |
| P0 | ACK exact | Un ACK ne supprime que l'opération effectivement confirmée |
| P0 | Idempotence | Un retry ne crée ni doublon ni perte |
| P0 | Révisions monotones | Un snapshot ancien ne fait jamais régresser l'état |
| P0 | Conflit récupérable | Conflit conservé jusqu'à résolution explicite et vérifiable |
| P0 | Isolation | Deux enfants / familles / appareils ne partagent pas par erreur un document mutable |
| P1 | Reprise après crash | Outbox persistée avant confirmation à l'utilisateur |
| P1 | Historique | Résultats/étoiles reconstruits sans troncature destructive |
| P1 | Interface parent | Le responsable voit les conflits et signalements nécessaires |
| P1 | Sortie Claude | Création photo/IA et persistance passent par des adaptateurs remplaçables |

## 9. Décisions à ne pas prendre prématurément

- Ne pas déclarer V6 « mauvais » ou « prêt » avant lecture du code exact.
- Ne pas remplacer V6 par V5 : V5 n'apporte pas la synchronisation multi-appareils.
- Ne pas fusionner V6 directement avec M136/M138 : l'interface et les contrats ne sont pas encore reliés.
- Ne pas utiliser les données Claude réelles pour explorer V6 ; les routes de lecture peuvent écrire.
- Ne pas confondre simulations locales, D1 local, D1 distant, tests navigateur et tests sur appareils réels.
- Ne pas reprendre de déploiement, migration, fusion ou publication sans validation explicite.

## 10. Conclusion provisoire

V6 est un chantier substantiel et stratégique, pas une piste à écarter. La priorité est de récupérer exactement son état local, de le préserver, puis d'auditer ses garanties de synchronisation et ses écarts d'intégration. **La bonne question n'est plus « V5 ou V6 ? », mais « comment faire de V6 le moteur de synchronisation robuste, tout en réutilisant les fondations famille/profil de V5 et l'interface produit M136/M138 ? »**

Statut : **À REPRENDRE — source exacte et preuves à récupérer ; aucun test ou déploiement validé dans cette consolidation.**
