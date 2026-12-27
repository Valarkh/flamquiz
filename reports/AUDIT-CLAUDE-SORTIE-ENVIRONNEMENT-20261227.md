# Audit Claude — sortie de l'environnement et architecture indépendante

- **Date du rapport source :** 27 décembre 2026.
- **Provenance :** deux parties du rapport Claude transmises par le propriétaire dans la conversation.
- **Nature :** audit secondaire en lecture seule. Les constats ci-dessous ne sont pas une validation indépendante de ChatGPT.
- **Versions comparées par Claude :** C (page claude.ai, version 1797923961-a872), M (main, HTML blob 69966362), F (feature/M111-fiabilite-produit, commit 6bcb179). M136/M138 n'était pas accessible à Claude pendant son audit.
- **Étiquettes du rapport :** [V], [DOC], [D], [NV], [I] ; « V-sim » désigne une simulation isolée à données fictives, pas un vrai navigateur ou backend.

## 1. Runtime et dépendances Claude rapportés

Claude décrit `window.claude.use(name)` comme un accès asynchrone à un service ou `null`.

- `use('sample')` : génération IA, avec `sample.json(prompt, options)`. Options observées : images, `cache:false`, `signal`, `onText({text,delta})`.
- `use('db')` : base de documents ; chemins de collection à nombre impair de segments ; `doc(id).set(obj)` remplace le document entier ; `onSnapshot` fournit des snapshots. Aucun mécanisme transactionnel documenté dans le rapport.
- `use('user')` : `user.id()`, identifiant opaque ou null.
- Le code ne traite pas systématiquement les erreurs de persistance ; Claude rapporte que C et M ignorent certaines erreurs de `store()`.
- La file IndexedDB de F n'est activée que lorsque db et user existent ; elle n'est donc pas autonome hors runtime Claude selon l'analyse du code.
- Google Fonts est une dépendance tierce présente dans les trois versions comparées.
- La génération consomme le quota du compte connecté après consentement selon la documentation consultée par Claude.
- Contrat runtime déclaré 0.2.109. Le fournisseur réel de base, les modèles IA, la rétention et les sauvegardes restent inconnus dans ce rapport.

## 2. Données et persistance rapportées

Trois documents principaux ont été observés : deux documents quiz et un document `etoiles`. Les quiz contiennent notamment identifiant, titre, matière, niveau, score et huit questions. `etoiles` contient progression, badges, conseils, flamme, leçons vues/terminées et journal d'activité. Le code prévoit des champs qui n'étaient pas présents dans les trois documents observés ; ne pas assimiler schéma observé et schéma exhaustif.

Claude rapporte :
- C et M : pas de gestion explicite de conflits.
- F : file locale, révision locale, empreinte SHA-256, Web Locks et détection de certains conflits, mais pas de contrôle de version côté serveur avant `set`.
- En F, les conflits affichés ne disposent pas d'un vrai parcours d'arbitrage.
- Les écritures quiz et progression en fin de partie sont séparées, donc non atomiques.
- Le journal est tronqué et certaines anciennes entrées supprimées.
- En M, `saveStars()` n'écrit pas tant qu'aucun snapshot serveur n'est arrivé ; Claude en déduit un risque de progression perdue hors ligne.
- L'identité `user.id()` nulle n'est pas gérée explicitement.
- Les photos envoyées à l'IA ne sont pas enregistrées par l'application dans la base selon le code observé ; leur conservation côté fournisseur reste inconnue.

## 3. Scénarios de synchronisation critiques rapportés

Deux simulations isolées [V-sim], avec IndexedDB et base remplacées par de la mémoire, sont rapportées :

- **AUD-01 — écrasement distant :** total local 5 préparé hors ligne, total distant 9 ; après reconnexion, la valeur distante devient 5 sans conflit.
- **AUD-02 — perte d'un conflit :** conflit 5/9 détecté, puis nouvelle modification locale à 6 ; après accusé de réception, le conflit et la copie distante disparaissent, l'opération locale est effacée.

Ces simulations précisent DATA-003 mais ne prouvent pas le comportement dans un vrai navigateur, sur IndexedDB natif ou contre un backend réel. Les deux scénarios doivent devenir des tests de non-régression bloquants.

## 4. Sécurité, profils et limites de distribution

- Le profil `p1` est codé en dur dans les versions examinées ; le rapport ne constate pas d'isolation serveur entre enfants d'une même famille.
- Les données sont rangées sous `data/users/<id>`. Le rapport indique que les règles documentées isolent l'espace du compte, mais aucun test avec un second compte n'a été exécuté.
- Les signalements rangés dans l'espace privé d'un compte ne sont pas consultables transversalement par un responsable selon l'analyse de Claude.
- Les données mentionnées comprennent classe, scores, activité, badges, signalements, contenu de quiz et prénom facultatif.
- Le rapport cite la règle d'âge 18+ de Claude et en déduit une incompatibilité avec des enfants utilisateurs autonomes. La portée exacte sur une application opérée par un adulte doit être vérifiée juridiquement et dans les conditions officielles applicables ; ne pas généraliser au-delà du texte source.
- Google Fonts crée une requête tierce depuis l'appareil.
- Les exigences proposées avant ouverture incluent comptes adultes, profils enfants séparés, accès serveur, rétention, export/suppression, politique photo, hébergement et sous-traitants.

## 5. Anomalies candidates identifiées par Claude

| ID | Priorité | Constat rapporté | Relation |
|---|---|---|---|
| AUD-01 | P0 | Écriture hors ligne peut écraser une valeur distante sans conflit dans la simulation F. | Précise DATA-003 |
| AUD-02 | P0 | Un nouvel envoi après conflit peut effacer l'enregistrement de conflit et la copie distante dans la simulation F. | Précise DATA-003 |
| AUD-03 | P0 | Restriction d'âge Claude potentiellement incompatible avec l'usage autonome par des enfants. | Nouveau candidat, portée à vérifier |
| AUD-04 | P1 | Signalements privés par compte, sans boîte de réception transversale pour responsable. | Nouveau candidat |
| AUD-05 | P1 | Dans M, progression non écrite tant que `loaded` est faux. | Distinct de DATA-002 selon Claude |
| AUD-06 | P1 | Quiz et progression enregistrés séparément, sans atomicité. | Nouveau candidat |
| AUD-07 | P2 | `user.id()` nul non géré explicitement. | Nouveau candidat |
| AUD-08 | P2 | Google Fonts chargé depuis un tiers. | Nouveau candidat |
| AUD-09 | P1 | Génération imputée au compte/quota Claude connecté. | Nouveau candidat |

Ne pas ajouter ces ID au registre sans réconciliation des doublons et de la portée. Les simulations ne ferment ni ne corrigent aucune anomalie.

## 6. Architecture indépendante proposée par Claude

Aucun fournisseur n'est choisi. Schéma conceptuel :

- Interface actuelle derrière des adaptateurs.
- `QuizGenerator` pour la génération.
- `Repository` pour list/subscribe/save avec révision de base.
- `Identity` pour compte et profil.
- API serveur propriétaire.
- File locale durable.
- Fournisseur IA remplaçable.
- Base versionnée.
- Sauvegardes chiffrées.

Contrats fonctionnels proposés :
- `generate(images, level, {signal, onProgress})`
- `list()`, `subscribe()`, `save(doc, baseRevision)` retournant nouvelle révision ou conflit
- `currentUser()`, `currentProfile()`
- `report()`

Exigences serveur : contrôle de version à l'écriture, identifiant d'opération idempotent, fin de partie atomique, isolation famille/profil, clé IA côté serveur et quotas.

## 7. Ordre de migration proposé par Claude

1. Choisir la base de code après récupération de M136/M138.
2. Corriger AUD-01/AUD-02 avant de réintégrer la file F.
3. Introduire les adaptateurs autour du runtime actuel sans changer le comportement.
4. Écrire des tests de contrat sur données fictives.
5. Ajouter identité et profils côté serveur.
6. Ajouter stockage, export/import et restauration en environnement isolé.
7. Ajouter génération IA et comparer la qualité sur leçons fictives.
8. Basculer par indicateur réversible, nouveaux comptes d'abord.
9. Migrer les données réelles en dernier, après autorisation.

Prérequis de migration : sauvegardes chiffrées en deux lieux, table ancien/nouvel identifiant, format versionné, gel des écritures, comparaison champ par champ et retour arrière testé.

## 8. Questions non résolues dans l'audit

- Le comportement réel de M136/M138 et le contenu complet de cette version.
- Le comportement runtime réel de l'IA, de la base et du mode hors ligne.
- Le modèle IA réellement utilisé.
- Le fournisseur, sous-traitants, région, rétention et sauvegardes de la base.
- La conservation des photos après génération.
- L'isolation testée avec un second compte.
- L'hébergement réellement en production et la cause des échecs Workers Builds.
- Le fonctionnement natif IndexedDB/Web Locks sur les appareils visés.
- La justesse pédagogique des contenus générés.
- L'usage éventuel de l'application par des enfants via le compte adulte.

## 9. Limites et statut de preuve

Ce rapport est un apport documentaire secondaire fourni par le propriétaire. Claude indique n'avoir modifié aucun fichier, dépôt, réglage ou donnée et n'avoir exécuté aucun test réel, restauration ou migration. Les simulations AUD-01/AUD-02 sont isolées et fictives. Les constats de code doivent être revérifiés sur la version de référence M136/M138 avant correction. Les règles Anthropic, contrats et tarifs doivent être vérifiés sur les documents officiels à jour avant décision.
