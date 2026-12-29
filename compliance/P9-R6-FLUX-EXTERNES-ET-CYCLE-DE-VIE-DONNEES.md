# P9-R6 — Cartographie des transferts externes et du cycle de vie des données

**Nature :** inventaire technique en lecture seule, basé sur les fichiers effectivement examinés de la baseline P9-R4.  
**Code :** `vibe/p9-r4-pre-auth-gates-634a74`, référence `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Statut :** constats de code partiels ; aucun audit de production, contrat fournisseur, compte cloud ou configuration réelle n'a été inspecté.  
**Dépendance :** revalider après R5 avant l'implémentation R6.

## 1. Ce qui est démontré dans le code examiné

### Images et génération IA

Dans `backend/src/ai.js` :
- Les images sont acceptées sous forme de data URL JPEG/PNG/WebP.
- Le serveur décode les octets, vérifie signature, taille (4 MiB par image), dimensions et nombre de pixels.
- Le parseur retourne un SHA-256, le type, le poids et les dimensions ; ces métadonnées sont renvoyées dans le résultat de génération.
- `createQuizGenerator` transmet directement les images encodées en base64 au fournisseur configuré : Anthropic ou OpenAI.
- Le prompt demande explicitement une analyse de leçon destinée à des enfants.
- Timeout et annulation sont gérés, mais le commentaire M168 précise que l'abandon du navigateur ne prouve pas l'arrêt du fournisseur ; la route peut aboutir à `outcome_unknown`.
- Les erreurs fournisseur sont normalisées ; le corps brut du fournisseur, la clé, l'image et le prompt ne doivent pas apparaître dans les messages d'erreur.

**Conséquence :** l'image et le prompt quittent le périmètre Flam'Quiz lors d'une génération réelle. Le code confirme le transfert, mais ne prouve ni la région de traitement, ni la rétention, ni l'absence d'entraînement, ni les sous-traitants, ni l'effacement chez le fournisseur.

### Persistance métier

Les routes et services examinés utilisent PostgreSQL/Supabase pour les identités, sessions, appareils, familles, profils, documents, quiz, complétions, quotas et générations. La présente lecture n'a pas inspecté l'ensemble des migrations, politiques de sauvegarde ou paramètres de projet hébergé.

### Authentification

`backend/src/auth.js` utilise le client Supabase Admin pour vérifier le bearer via `auth.getUser(token)`, puis vérifie identité, session et appareil dans les tables métier. Les tokens sont donc également traités par le service Auth Supabase. Cela ne documente pas à lui seul la durée de conservation des journaux Auth ni leur région.

### Mesures et erreurs

`backend/src/app.js` contient des compteurs en mémoire `requests`, `completions`, `errors`, exposés par la route `/health`. Ce constat ne démontre pas l'absence d'autres logs : journaux d'exécution, hébergeur, reverse proxy, CI, Auth, base, fournisseur et plateforme peuvent produire leurs propres traces.

## 2. Ce qui n'est pas démontré — ne pas conclure à l'absence

Les chemins/configurations suivants n'ont pas été retrouvés dans les chemins ciblés ou n'ont pas été inspectés dans cette analyse. Cela ne prouve pas qu'ils n'existent pas ailleurs :

- Supabase Storage : buckets, objets, règles RLS, URLs signées, suppression et rétention.
- CDN, cache HTTP, proxy, WAF et journaux réseau.
- Sauvegardes PostgreSQL, PITR, snapshots, rétention et restauration.
- Journaux d'application hébergée, traces, crash reporting, analytics et télémétrie.
- Journaux Supabase Auth et audit du projet hébergé.
- Région de traitement, rétention, entraînement, sous-traitants et suppression chez OpenAI/Anthropic.
- Copies locales ou exportées par l'utilisateur, captures d'écran et sauvegardes système de l'appareil.
- Emails transactionnels et fournisseurs de livraison de liens/code.
- Journaux CI, artefacts de tests et jeux de données de diagnostic.
- Ressources tierces chargées au démarrage (fonts, runtime config et éventuels scripts additionnels).

Un résultat « aucune ligne dans PostgreSQL » ne suffit donc pas à établir l'effacement de toutes ces copies ou traces.

## 3. Registre de flux à compléter avant ouverture réelle

| Flux / système | Données potentiellement concernées | Preuve actuelle | Informations manquantes |
|---|---|---|---|
| Navigateur → backend IA | images, prompt, profil, générationId | route et client identifiés | transit TLS/config ingress, journaux proxy, région |
| Backend → OpenAI/Anthropic | images base64, prompt, paramètres modèle | code de transfert direct | DPA/contrat, région, rétention, entraînement, sous-traitants, suppression |
| Navigateur → Supabase Auth | identité invitée/adulte, tokens | intégration Auth identifiée | région projet, logs Auth, rétention, options de session |
| Backend → Supabase Auth Admin | bearer token pour validation, opérations admin | `getUser` observé | logs d'audit, accès opérationnel, rétention |
| Backend ↔ PostgreSQL | identité, famille, profil, progression, quiz, quotas | services SQL observés | sauvegardes, PITR, logs, réplication, restauration |
| Navigateur ↔ stockage local | session, identifiant appareil, quiz/outbox/cache | M153, legacy, localStorage observés dans les tests | navigateurs/appareils, sauvegarde OS, suppression multi-onglets |
| Application ↔ ressources de démarrage | runtime config, fonts | R4 a observé config et Google Fonts | inventaire exhaustif et politiques de logs |
| Plateforme d'hébergement | IP, user-agent, requêtes, erreurs | non inspecté | fournisseur, région, journaux, durée, accès |
| CI et tests | données synthétiques, rapports, captures | runs CI précédents | rétention artefacts, accès, suppression |

## 4. Exigences de conception

1. Ne jamais journaliser images, data URLs, prompt complet, bearer, clés, contenu de quiz enfant ou payload d'outbox.
2. Préférer des identifiants techniques aléatoires et des codes d'erreur canoniques ; limiter les métadonnées de diagnostic au strict nécessaire.
3. Distinguer traces opérationnelles, sécurité/anti-abus et données pédagogiques. Leurs objectifs, accès et politiques ne sont pas interchangeables.
4. La suppression métier ne doit pas prétendre supprimer les sauvegardes immédiatement si l'architecture ne le permet pas ; le cycle de vie des backups doit être documenté et techniquement démontré.
5. Pour les fournisseurs IA, ne transmettre que les images nécessaires, au moment de la génération explicitement déclenchée ; documenter configuration et contrat réels avant activation publique.
6. Prévoir un inventaire versionné des sous-traitants et régions réelles, alimenté par les paramètres déployés et contrats, pas par des suppositions de code.
7. Les preuves de purge doivent séparer : données actives, stockage objet, caches, journaux, sauvegardes, fournisseur externe et appareils. Un statut unique « effacé partout » serait trompeur sans preuve de chaque couche.

## 5. Tests et preuves à demander

- Inspection automatisée du dépôt : rechercher tout usage Storage, analytics, crash SDK, logs et URL externes.
- Tests avec fournisseur IA simulé : prouver qu'aucun appel n'est effectué si l'autorisation échoue.
- Tests de logs : injecter des marqueurs canaris dans prompt/image/token et vérifier qu'ils ne ressortent dans aucune sortie applicative accessible.
- Tests de suppression Storage si des buckets sont activés : objet, version, URL signée, accès après suppression et objets orphelins.
- Vérification des politiques réelles de sauvegarde et exercice de restauration/suppression selon le mécanisme retenu.
- Vérification documentée des réglages et contrats fournisseur IA, sans exposer de secrets.
- Inventaire de l'hébergeur et de ses journaux/observabilité.
- Revue des artefacts CI et captures pour confirmer qu'ils ne contiennent pas de données réelles.

## 6. Décisions non prises

Ce document ne choisit pas :
- une base légale ou un mécanisme de consentement ;
- une durée de conservation de logs ou sauvegardes ;
- une région d'hébergement ou de traitement non déjà contractualisée ;
- un fournisseur IA définitif ni un niveau contractuel ;
- une promesse d'effacement immédiat des backups ou données déjà envoyées à un prestataire.

Ces sujets exigent inventaire de l'environnement réel, choix d'exploitation et validation juridique/contractuelle. Aucun test local ne remplace ces preuves.


## 7. Complément après lecture de la configuration Supabase locale

La baseline R4 contient `backend/supabase/config.jsonc` (et non `supabase/config.toml`). Ce fichier est explicitement la configuration du projet local de reconstruction. Il indique :
- `storage.enabled: false` ;
- `analytics.enabled: false` ;
- `realtime.enabled: false` ;
- `edge_runtime.enabled: false` ;
- Auth anonyme activée pour le parcours invité local ;
- confirmations e-mail activées ;
- fournisseur Google désactivé dans cette configuration locale.

Les migrations SQL M159 à M170-B2 examinées ne déclarent pas de bucket ni de table de métadonnées Storage. Aucun usage de `storage.objects` ni de politique Storage n'a été repéré dans ces migrations.

**Conclusion limitée :** Storage, Analytics, Realtime et Edge Runtime sont désactivés dans la stack locale versionnée et aucun bucket applicatif n'apparaît dans les migrations examinées. Cela ne permet pas de conclure sur les options d'un éventuel projet Supabase hébergé, sur les services externes de la plateforme, ni sur les paramètres de production. Il faudra lire la configuration du projet réellement déployé avant de promettre l'absence de stockage objet ou de télémétrie.

### Documents existants à ne pas dupliquer

Cette analyse complète, sans remplacer, les revues déjà présentes dans la baseline R4 :
- `compliance/P9-REVUE-SCHEMA-M168-M170-RETENTION.md` : champs M168/M170, intentions de conversion, empreintes et compteurs IA, quotas, cascades et questions de rétention.
- `compliance/P9-VERIFICATION-TECHNIQUE-RETENTION-IA-ET-SUPPRESSION.md` : minimisation du registre IA, données pédagogiques, cascades et limites de suppression.

Ces deux documents sont les références pour les questions de schéma et rétention des données métier. Le présent document se concentre sur les transferts externes, les couches de plateforme et les systèmes non démontrés par les migrations.


## 8. Ressource tierce chargée directement par le navigateur : Google Fonts

L'inspection exacte de `runtime-app/index.html` et `runtime-app/public/legacy/index.html` confirme des chargements directs de Nunito depuis Google Fonts :
- `https://fonts.googleapis.com/css2?family=Nunito:wght@500;600;700;800;900&display=swap` dans le shell runtime, avec `preconnect` vers `fonts.googleapis.com` et `fonts.gstatic.com` ;
- une seconde feuille Nunito depuis `fonts.googleapis.com` dans la page legacy.

Cela déclenche des requêtes navigateur vers un tiers dès le chargement de l'interface, indépendamment de la génération IA. Le tiers reçoit au minimum les informations réseau nécessaires à la requête ; les en-têtes effectivement transmis et les éventuels journaux du tiers ne sont pas inspectés ici.

**Option recommandée à étudier :** héberger localement les fichiers de police Nunito dans les assets statiques, après vérification de la licence et des fichiers utilisés, supprimer les `preconnect`/imports externes et vérifier en Chromium qu'aucune requête vers Google Fonts/gstatic ne subsiste. Cela conserve l'apparence tout en supprimant ce contact tiers au démarrage.

Cette modification n'est pas encore implémentée ni validée. Il faut aussi vérifier que le CSS final, les polices de secours et la page legacy continuent de fonctionner hors ligne et sur les appareils cibles.
