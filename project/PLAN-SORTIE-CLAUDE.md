# Plan de libération de Flam'Quiz de l'environnement Claude

- **Statut :** architecture cible et plan de travail ; aucun fournisseur choisi, aucune migration autorisée ou exécutée.
- **Base documentaire :** audits Claude du 27/12/2026, archives M136/M138 et travaux M111/M113.
- **Objectif :** rendre l'application, ses données, sa génération IA, son identité, son hébergement et son exploitation reproductibles hors Claude, sans perte de fonctionnalités ni dépendance cachée.

## 1. Principe directeur

Ne pas réécrire immédiatement l'application. D'abord récupérer et comprendre les contrats, séparer l'interface des services, puis remplacer les dépendances une à une derrière des interfaces stables. La bascule doit être réversible. Les données réelles restent dans leur environnement d'origine jusqu'à validation complète de la migration.

## 2. État de départ connu

### Préservation des sources

- Le manifeste M139 confirme que le HTML M136/M138 exact a bien été transféré dans `preserved/M136-M138/core/FlamQuiz-vivante.html` sur la branche `vibe/m136-m138-base-centrale-20261227-b6438e`.
- Taille : 264 108 octets ; SHA-256 : `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Le transfert M139 a été vérifié selon son manifeste. Cette archive est une copie de préservation de l'état local M136/M138, pas une preuve de fonctionnement en production.
- M111/M113 sont des travaux distincts sur une autre branche ; leurs tests Node/simulés ne prouvent pas le fonctionnement d'un backend réel.
- Le transfert des neuf rapports M111/M113 reste non publié : M144 est BLOCKED, avec copies locales préparées dans un worktree Mistral conservé. Voir le rapport M144.

### Dépendances à sortir

Selon l'audit Claude, les dépendances directes à remplacer ou encapsuler sont `window.claude`, `sample`, `db`, `user`, le mécanisme de session et la publication dans claude.ai. Google Fonts est une dépendance tierce à évaluer et éventuellement auto-héberger. D'autres dépendances cachées doivent être recherchées dans le HTML M136/M138 exact.

## 3. Architecture cible neutre vis-à-vis des fournisseurs

| Composant | Contrat cible | Responsabilité |
|---|---|---|
| Interface | Écrans et logique de présentation | Ne connaît aucun SDK fournisseur |
| Identity | `currentUser()`, `currentFamily()`, `currentProfile()` | Authentification adulte, familles et profils enfants |
| QuizGenerator | `generate(images, level, options)` | Contrat de génération stable, progression, annulation et erreurs |
| Repository | `list()`, `subscribe()`, `save(doc, baseRevision, operationId)` | Persistance, révisions et conflits explicites |
| SyncEngine | outbox durable, idempotence, reprise | Synchronisation multi-appareils sans écrasement silencieux |
| ReportService | `report()` | Signalements avec accès adulte autorisé |
| API serveur | endpoints authentifiés et autorisés | Seule autorité sur les droits, révisions, quotas et écritures |
| Database | documents versionnés et transactions | Isolation famille/profil et atomicité |
| Backup/Restore | export versionné, sauvegardes chiffrées | Restauration testable et retour arrière |
| Hosting | build et déploiement reproductibles | Hébergement indépendant et observable |

Aucun nom de fournisseur, service ou technologie n'est imposé par ce document.

## 4. Garanties techniques non négociables

### Identité et autorisation

- Compte adulte responsable ; profils enfants rattachés à une famille.
- Identifiants de profil stables, distincts des comptes et jamais codés en dur comme `p1`.
- Autorisation côté serveur sur chaque lecture, écriture, export et suppression.
- Tests négatifs entre deux profils d'une famille et entre deux familles.
- Les clés IA et secrets restent côté serveur ; aucun secret privilégié dans le navigateur.

### Persistance et synchronisation

- Révision serveur monotone par document ou agrégat.
- Écriture conditionnelle (CAS ou transaction équivalente) avec `baseRevision`.
- `operationId` idempotent contrôlé côté serveur.
- Les opérations locales ne sont acquittées qu'après reçu serveur durable.
- Un conflit conserve les deux versions jusqu'à résolution explicite ; un nouvel envoi ne peut pas effacer silencieusement le conflit.
- La fin de partie met à jour quiz et progression atomiquement ou utilise un journal d'événements idempotent.
- Erreurs de sauvegarde visibles ; aucune promesse de sauvegarde sans confirmation.

### Données et photos

- Schéma versionné et migration explicite.
- Export/import complets, contrôles d'intégrité et restauration isolée.
- Politique de rétention et suppression vérifiable pour photos, quiz, journaux et signalements.
- Validation réelle du type MIME, taille, nombre et dimensions côté client et serveur.
- Minimisation des données et revue de confidentialité adaptée aux mineurs.

### Génération IA

- Interface fournisseur-neutralisée ; clé API conservée côté serveur.
- Format JSON validé strictement, erreurs typées, délais, annulation et limites de taille.
- Quotas et coûts suivis par famille, avec plafonds configurables et consentement adulte.
- Corpus fictif de référence pour comparer qualité, exactitude pédagogique, niveaux et matières.
- Le fournisseur peut être remplacé sans modifier les écrans ni le modèle de données.

### Infrastructure et exploitation

- Build reproductible à partir de GitHub.
- Variables et secrets gérés hors dépôt.
- Journaux sans photos ni données sensibles inutiles.
- Sauvegardes chiffrées et restauration périodiquement testée.
- Polices et ressources statiques maîtrisées, sans dépendance runtime Claude.

## 5. Tests bloquants

AUD-01 et AUD-02 deviennent deux tests de non-régression P0. Ils doivent être reproduits d'abord dans un test déterministe, puis sur IndexedDB natif et un vrai backend de test.

Autres portes de validation :
1. Contrats API et schémas.
2. Persistance et reprise après fermeture brutale.
3. Conflits multi-onglets, multi-appareils et réseau intermittent.
4. Isolation multi-profils et multi-familles.
5. Export, import et restauration.
6. Génération IA, erreurs, quotas et qualité pédagogique.
7. Validation photo et cycle de vie des données.
8. Accessibilité et tests sur appareils visés.
9. Absence de requête ou service Claude dans l'application indépendante.

Aucun test simulé ne remplace un test backend, navigateur ou appareil réel.

## 6. Ordre de sortie

| Étape | Travail | Porte de sortie |
|---|---|---|
| 0 | Préserver HTML M136/M138, rapports et ressources ; résoudre M144 séparément | Sources et preuves accessibles et intègres |
| 1 | Audit statique complet de M136/M138 : runtime, appels, données, UI, assets, SW, build | Inventaire exhaustif et référence choisie par décision |
| 2 | Définir les contrats Identity, Repository, QuizGenerator, SyncEngine et ReportService | Interfaces et schémas versionnés, sans fournisseur |
| 3 | Construire les adaptateurs et tests de contrat sur données fictives | Parité fonctionnelle sans migration réelle |
| 4 | Construire identité/familles/profils et autorisation serveur | Tests d'accès croisé réussis |
| 5 | Construire base, transactions, révisions, idempotence et outbox | AUD-01/AUD-02 et tests de concurrence passent sur vrai backend |
| 6 | Construire export, import, sauvegarde et restauration | Restauration isolée comparée champ par champ |
| 7 | Brancher le fournisseur IA derrière QuizGenerator | Qualité et coût évalués, quotas et consentement testés |
| 8 | Bascule réversible pour nouveaux comptes fictifs puis pilote contrôlé | Aucun appel Claude, aucun défaut bloquant |
| 9 | Migrer les données réelles en dernier | Autorisation explicite, sauvegarde double et rollback testé |
| 10 | Fermer l'environnement Claude uniquement après validation complète | Sources, données et exploitation indépendantes |

## 7. Migration des données réelles — prérequis obligatoires

- Export natif complet obtenu par le propriétaire ou méthode officielle.
- Deux sauvegardes chiffrées indépendantes et vérifiées.
- Inventaire de tous les comptes, documents, références et profils.
- Format d'export versionné et table de correspondance des identifiants.
- Gel des écritures pendant la copie ou mécanisme de delta fiable.
- Comparaison champ par champ et comptages avant/après.
- Test de restauration et retour arrière en environnement isolé.
- Autorisation explicite du propriétaire avant toute lecture/extraction de données réelles, migration ou suppression.

Aucune migration ni suppression de données Claude n'est autorisée par ce plan.

## 8. Points ouverts

- Fournisseur et modèle IA, prix, région et conditions de conservation.
- Fournisseur base, durabilité, sauvegardes et localisation.
- Fournisseur identité et modèle familial.
- Hébergeur cible et diagnostic des échecs Workers Builds.
- Inventaire exact des dépendances du HTML M136/M138.
- Portée des conditions Anthropic concernant une application utilisée par des enfants sous le compte d'un adulte.
- Politique légale et opérationnelle de données mineurs, photos et signalements.

## 9. Décisions non prises

Ce document ne choisit aucun fournisseur, ne sélectionne pas définitivement la base de code, ne valide aucune PR et n'autorise ni migration, ni publication, ni déploiement, ni ouverture familiale. Ces décisions devront être prises après audit de M136/M138 et preuves de tests adaptés.


## Addendum — inventaire de ressources à préserver

La première lecture statique du HTML révèle des dépendances relatives supplémentaires :
- tous les noms d'illustrations extraits du HTML existent dans `illustrations/` sur la branche M139, mais ce dossier n'est pas inclus dans le manifeste M139 ; l'équivalence avec le workspace M136/M138 reste à prouver ;
- le HTML charge `update-client.js`, introuvable à la racine de `main` et de la branche M139 (404) ; son rôle et sa source doivent être retrouvés ;
- `sw.js`, `index.html` et `_headers` existent à la racine de ces branches, mais ne font pas partie des 21 fichiers M139 ; leur provenance M136/M138 doit être confirmée ;
- aucune inscription explicite du service worker n'a été repérée dans le HTML ; vérifier si elle dépendait de `update-client.js`.

Ne pas considérer la présence des assets dans la branche comme preuve de leur identité avec les originaux du workspace M136/M138. Récupérer et comparer les originaux avant reconstruction ou déploiement.


## Addendum — sécurité du stockage local et compatibilité navigateur

- M136/M138 utilise IndexedDB pour les opérations locales. Aucune primitive de chiffrement applicatif n'a été repérée dans le HTML ; définir si un chiffrement local est requis et comment gérer les clés sans les exposer au client. Ne pas confondre absence de chiffrement applicatif visible et absence de chiffrement disque/OS.
- Le verrouillage inter-onglets repose sur Web Locks lorsqu'il existe ; le fallback exécute directement le callback sans verrou. Le contrat cible doit prévoir une sérialisation correcte sur tous les navigateurs supportés, ou refuser explicitement un mode non sûr.
- Ajouter aux tests bloquants : navigateur sans Web Locks, deux onglets concurrents, fermeture brutale et stockage local contenant des données fictives.


Le chemin `update-client.js` n'a aucun commit dans l'historique GitHub consulté malgré sa référence dans le HTML. Il faut le rechercher dans les exports/workspaces locaux ou déterminer si la référence est obsolète. Les illustrations proviennent d'un commit Git historique d'extraction de 69 images (24/12/2026) et sont présentes sur la branche d'archives, mais doivent être comparées aux originaux M136/M138 avant d'être considérées comme une sauvegarde exacte.


## Addendum — exigences bloquantes issues de l'outbox et du mode hors ligne

1. Ne pas réutiliser l'outbox M136/M138 telle quelle : l'écriture distante est un `set` sans CAS serveur ; les ACK peuvent supprimer des opérations conflictuelles antérieures. Le protocole cible doit utiliser `operationId`, empreinte du payload, `baseRevision`, contrôle CAS atomique, reçu idempotent et ACK ciblé par opération.
2. Ne pas considérer le service worker actuel comme une preuve de fonctionnement hors ligne : il ne précache que le HTML, n'intercepte que les navigations et son enregistrement n'est pas retrouvé dans le HTML. `update-client.js` est référencé mais introuvable dans les arbres Git consultés.
3. Définir les garanties locales : stockage IndexedDB, chiffrement si nécessaire, gestion de l'éviction, fermeture pendant écriture, navigation sans Web Locks, deux onglets et reprise après mise à jour.
4. La génération photo doit passer par un service indépendant de Claude, avec validation serveur du type/taille, suppression et rétention documentées, quotas par famille et annulation.
5. Définir une identité de famille avec comptes adultes et profils enfants côté serveur ; le profil local `p1` codé en dur n'est pas un modèle d'isolation.

Les tests bloquants doivent être exécutés sur un backend synthétique puis un navigateur réel, avec données fictives. Aucun test réel n'a été exécuté dans le cadre de cet addendum.


## Addendum — rôle du prototype V5 dans la sortie de Claude

V5 est disponible en code texte sur la branche `backup/v5-v6-export-20261225` (HEAD `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`). Il fournit un prototype local d'adaptateurs compatibles avec les services historiques, un Worker/D1 loopback, une structure adultes/familles/profils, des autorisations serveur locales et des exports/restaurations versionnés. C'est une source utile pour concevoir les contrats indépendants de Claude.

V5 ne constitue pas un backend de production : toutes les données sont fictives, le Worker refuse les hôtes non locaux, aucune synchronisation distante ni résolution multi-appareils des conflits n'est implémentée, et les données locales/exports ne sont pas chiffrés. Les tests Chromium décrits sont locaux. Les résultats README n'ont pas été rejoués dans cette passe.

Ne pas décider de reprendre V5 avant inspection du contenu V6 (actuellement archive binaire) et comparaison complète avec M136/M138. Conserver M136/M138 pour la référence UI et V5 comme prototype de contrats, sans choisir de fournisseur.
