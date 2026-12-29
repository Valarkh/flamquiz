# P9 — Cartographie des données, flux et responsabilités

**Statut :** cartographie préparatoire, à compléter et valider avant tout traitement réel de données d'enfants. Ce document n'est ni un registre RGPD achevé, ni une AIPD, ni un avis juridique.
**Branche :** `prep/p9-minors-compliance-20261229`.
**Base technique consultée :** M170-B2 `2666946c542a81276b6096ad18841b6eaf27705e`.
**Aucun code, migration, collecte réelle, activation de fournisseur distant ou dépense n'est autorisé par ce document.**

## 1. Objet et méthode

Cette cartographie relie les parcours produit aux systèmes susceptibles de recevoir, stocker ou traiter des données. Elle distingue :
- les faits observés dans le code examiné ;
- les flux attendus par conception ;
- les éléments encore inconnus qui exigent une preuve technique, contractuelle ou juridique.

Ne pas considérer un flux comme validé parce qu'il est décrit ici. Le payload exact, les journaux, les régions, les accès de support, les sauvegardes et les contrats doivent être vérifiés sur la configuration réellement retenue.

## 2. Systèmes et acteurs à distinguer

| Acteur / système | Rôle technique envisagé | Données susceptibles d'être traitées | Qualification à confirmer |
|---|---|---|---|
| Enfant / utilisateur | Utilise l'application, crée des quiz et répond | Pseudonyme, niveau, photos de supports, réponses, progression | Personne concernée ; capacité et modalités d'information à cadrer |
| Parent / titulaire du compte adulte | Gère le compte et les profils rattachés | E-mail, identifiant Auth, demandes parentales, données des profils selon droits | Personne concernée et représentant selon les situations ; autorité à vérifier proportionnellement |
| Navigateur / appareil | Exécute le runtime et conserve une session locale | Session/token, identifiant appareil, données locales de session et cache, éventuelle outbox | Composant local ; accès physique partagé et sécurité à analyser |
| Supabase Auth | Authentifie les identités invitées et adultes | Identifiant utilisateur, e-mail pour comptes adultes, état anonyme/confirmé, sessions et jetons | Prestataire et rôle RGPD à qualifier contractuellement |
| Backend Flam'Quiz | Autorise les opérations, gère familles/profils, quiz, progression, quotas | Identifiants, relations, profils, quiz, tentatives, récompenses, générations et états | Rôle du responsable de traitement / éventuels sous-traitants d'hébergement à formaliser |
| PostgreSQL / stockage Supabase | Persiste les données backend et les relations | Tables applicatives, historiques, allocations, appareils, sessions, éventuels journaux | Région, sauvegardes, accès et responsabilités contractuelles à confirmer |
| Fournisseur IA | Traite les entrées de génération et produit un quiz | Image, prompt, paramètres pédagogiques, sortie, métadonnées réseau | Rôle réel à qualifier selon réutilisation, finalités propres et contrat |
| GitHub / CI | Héberge le code et exécute les tests | Code, rapports, fixtures synthétiques, journaux de build | Vérifier qu'aucune donnée réelle d'enfant, secret ou export personnel n'y est envoyé |
| Outils de supervision / support | Diagnostiquent incidents et demandes | Événements techniques, erreurs, identifiants pseudonymes éventuels | Prestataires, accès humains, rétention et transferts à inventorier |

## 3. Flux par parcours

### A. Première utilisation en invité

1. Le navigateur initialise le runtime et le client Supabase.
2. Le runtime appelle `signInAnonymously()`.
3. Supabase Auth délivre une identité et une session.
4. Le runtime enrôle l'appareil auprès du backend.
5. Le runtime appelle `POST /guest/bootstrap` avec les informations minimales de création du profil (nom d'affichage, nom de famille si utilisé, niveau).
6. Le backend valide le jeton via Supabase Auth, détermine l'identité invitée et crée/retourne l'espace selon le contrat d'idempotence.

**Faits observés dans le code :** persistance de session et rafraîchissement automatique activés côté client ; méthode d'authentification anonyme ; enrôlement appareil ; appel de bootstrap invité. Le backend récupère l'utilisateur auprès de Supabase avant d'établir le principal applicatif.

**À vérifier :** contenu exact de chaque requête, stockage local réel, politique de logs Supabase, région, durée des sessions, comportement lors d'une réinstallation et mécanisme de révocation.

### B. Création et utilisation d'un quiz

1. L'enfant choisit des photos et les transmet au parcours de génération.
2. Le runtime/backend crée et suit une génération identifiée.
3. Le fournisseur IA reçoit les données nécessaires à la génération, selon le payload effectivement construit.
4. Le backend valide le résultat et publie le quiz.
5. Le quiz et les données de progression sont associés au profil concerné.

**Faits établis par la conception M168 :** registre durable de génération, validation du résultat, idempotence et quotas ; les champs bruts image/prompt/réponse ne sont pas conservés dans le registre de génération décrit par M168.

**Non démontré :** absence de copie d'image ou de prompt dans tous les autres composants, rétention du fournisseur IA, logs réseau, télémétrie, stockage temporaire, accès humains et sauvegardes. Une inspection des requêtes et du fournisseur réel est obligatoire.

### C. Réponse, progression et reprise

1. Le jeu transmet les états de session au runtime.
2. Le runtime conserve localement les éléments nécessaires à la reprise et synchronise avec le backend.
3. Le backend conserve les tentatives, reçus, récompenses et projections certifiées selon les contrats M164–M169.
4. Les appareils autorisés récupèrent la projection correspondant au profil.

**À protéger :** séparation famille/profil, absence de mélange des niveaux scolaires, minimisation des données en cache local, effacement des états locaux après suppression et absence de données personnelles dans les journaux.

### D. Rattachement à un compte adulte

1. L'espace invité initie une demande de rattachement.
2. Supabase traite la confirmation de l'adresse e-mail.
3. Le backend vérifie la preuve réelle de confirmation et l'état de l'identité.
4. Le rattachement conserve l'identifiant et les ressources prévues par M170-B1/B2, sous réserve des règles validées.
5. Les droits adultes ne sont accordés qu'après la preuve de confirmation exigée.

**À distinguer :** confirmation de possession d'une adresse e-mail ne prouve pas automatiquement l'autorité parentale. Le contrôle de cette dernière, lorsqu'il est nécessaire, relève d'une analyse juridique et produit distincte.

### E. Demande d'effacement

La demande doit être enregistrée dans un système de gestion contrôlé, avec périmètre figé, vérification proportionnée, orchestration idempotente et suivi des systèmes actifs, prestataires et sauvegardes. Le parcours détaillé est décrit dans `P9-PARCOURS-EFFACEMENT-DONNEES.md`.

## 4. Matrice données → systèmes → finalités

| Catégorie | Collecte / origine | Systèmes potentiels | Finalité proposée | Points de vigilance |
|---|---|---|---|---|
| E-mail adulte | Parent | Supabase Auth, backend selon besoin | Authentification, récupération, rattachement | Ne pas exposer au profil enfant ni au fournisseur IA |
| Identifiant Auth / session | Supabase | Navigateur, backend, Auth | Authentifier et autoriser | Jetons secrets ; jamais dans logs ou analytics |
| Identifiant appareil | Runtime / enrôlement | Stockage local, backend | Lier session et appareil autorisé | Pseudonyme mais potentiellement personnel ; durée et révocation |
| Pseudonyme enfant | Enfant/parent | Runtime, backend, base | Affichage du profil | Éviter nom complet ; visibilité limitée |
| Niveau scolaire | Enfant/parent | Runtime, backend, éventuellement payload IA | Adapter le contenu | Donnée liée à un enfant ; ne transmettre au fournisseur que si nécessaire |
| Photos scolaires | Appareil | Mémoire temporaire, fournisseur IA selon flux | Générer un quiz | Risque de données de tiers, EXIF/GPS, noms et annotations ; rétention inconnue |
| Prompt / paramètres | Runtime/backend | Backend, fournisseur IA | Piloter la génération | Inspecter chaque champ ; exclure identifiants et secrets |
| Quiz généré | Fournisseur IA puis backend | Backend/base, appareils autorisés | Révision pédagogique et historique | Peut reproduire des données personnelles présentes dans la photo |
| Réponses / résultats | Enfant | Jeu, runtime, backend | Évaluer et suivre la progression | Profilage pédagogique à limiter ; accès parent/enfant à définir |
| Badges / progression | Backend calculé | Base, projections et cache | Motivation et suivi pédagogique | Pas de classement public ni réutilisation commerciale |
| Quota / coût IA | Backend | Base et outils de facturation éventuels | Contrôle d'usage et maîtrise des coûts | Séparer des données pédagogiques ; pas de données enfant dans la facturation |
| Logs sécurité | Systèmes | Backend, hébergeur, observabilité | Sécurité, diagnostic, prévention abus | Minimiser, pseudonymiser, accès restreint et durée propre |
| Preuve de consentement / information | Parcours parent/enfant | Backend ou registre conformité à définir | Démontrer l'information et le choix | Version du texte, date, finalité, représentant et retrait ; ne pas collecter plus que nécessaire |
| Demande de droits / effacement | Parent ou personne concernée | Système de support/registre à définir | Traiter et prouver la réponse | Contenu minimal, accès restreint, durée distincte |

## 5. Séparation des environnements

### Tests et développement

- Utiliser des données synthétiques uniquement.
- Les fixtures ne doivent contenir ni nom réel, ni photo d'un enfant, ni adresse e-mail personnelle.
- Les captures d'écran et rapports CI doivent être contrôlés avant publication.
- Les secrets de test doivent rester dans les mécanismes de secrets de CI, jamais dans le dépôt.
- Aucune connexion à un projet Supabase distant ou à un fournisseur IA payant n'est autorisée par cette préparation.

### Exploitation future

Avant toute ouverture :
- établir la liste exacte des projets, régions et comptes prestataires ;
- séparer production, préproduction et tests ;
- limiter les accès humains par rôle et besoin ;
- documenter les exports, sauvegardes et restaurations ;
- contrôler les journaux et la télémétrie ;
- tester la suppression de bout en bout avec des données synthétiques.

## 6. Responsabilités et décisions à formaliser

Le responsable de traitement doit être identifié juridiquement (personne physique ou morale, activité et finalités effectivement décidées). Il ne faut pas présumer que le nom de l'application ou le propriétaire du dépôt GitHub suffit à répondre à cette question.

À formaliser :
1. identité et coordonnées du responsable de traitement ;
2. éventuelle responsabilité conjointe si plusieurs acteurs déterminent réellement finalités et moyens ;
3. contrats article 28 avec chaque sous-traitant ;
4. qualification des fournisseurs pouvant agir pour leurs propres finalités ;
5. liste des sous-traitants ultérieurs ;
6. lieux d'hébergement et accès depuis pays tiers ;
7. procédure d'exercice des droits et point de contact ;
8. décision documentée sur la nécessité d'une AIPD et validation par les personnes compétentes.

## 7. Preuves techniques à obtenir avant de lever les inconnues

- Capturer et examiner les payloads réseau de chaque parcours, avec données synthétiques.
- Lister les tables, colonnes, relations, politiques RLS, fonctions et triggers du schéma final.
- Identifier tous les stockages locaux : session Auth, device ID, IndexedDB, localStorage, caches et fichiers temporaires.
- Inventorier tous les logs et traces, y compris proxy, hébergeur, Auth, base, CI et fournisseur IA.
- Documenter régions, sauvegardes, cycles de purge, accès support et sous-traitants.
- Exécuter un parcours d'effacement complet et vérifier l'absence de données orphelines.
- Vérifier les droits d'accès par profil et famille avec tests négatifs.
- Vérifier qu'aucune photo, aucun prompt ni jeton n'apparaît dans les logs ou artefacts CI.

## 8. Références et dépendances internes

Documents à lire ensemble :
- `P9-CADRAGE-MINEURS-DONNEES-IA.md`
- `P9-PARCOURS-DIRECT-ENFANT-ET-GATES.md`
- `P9-CONSERVATION-ESPACE-INVITE-PROGRESSION.md`
- `P9-MATRICE-CONSERVATION-SUPPRESSION.md`
- `P9-PARCOURS-EFFACEMENT-DONNEES.md`
- `P9-GRILLE-QUALIFICATION-PRESTATAIRE-IA.md`

Références réglementaires à faire valider :
- RGPD : articles 5, 6, 8, 12 à 22, 24, 25, 28, 30, 32, 35 et chapitre V.
- Loi Informatique et Libertés, notamment article 45 pour les services de la société de l'information proposés directement aux enfants.
- CNIL : information des mineurs, consentement, sous-traitance, sécurité, AIPD et transferts hors EEE.

## 9. Conclusion et statut

Cette cartographie donne un premier plan de travail, mais plusieurs flux restent inconnus tant que le fournisseur IA réel, les régions, les contrats et la configuration de production ne sont pas sélectionnés et vérifiés.

**P9 reste bloquante** avant tout test avec des familles. Les tests synthétiques locaux peuvent continuer dans le périmètre déjà autorisé. Aucun fournisseur distant, aucune collecte réelle, aucun changement de production et aucune dépense ne sont autorisés par ce document.
