# Préparation M170-B2 — quota invité et anti-abus

**Statut :** préparation technique non normative, aucun code applicatif ni migration.
**Base vérifiée :** `vibe/m170b1-guest-identity-634a74` @ `504d4cace7bb981c28ae25c775a937584671e9f5`.
**Périmètre :** transformer P1 en contrat de quota invité fiable et concevoir les garde-fous anti-abus indépendants des données pédagogiques. B1 et le correctif M164/M169 sont hors périmètre.

## 1. Décisions produit déjà acquises

- Un espace invité dispose de **trois générations IA gratuites au total**.
- Une génération ne consomme un crédit qu'après publication réussie du quiz.
- Les erreurs techniques et les photos/sources inutilisables ne consomment pas de crédit.
- Le solde restant est conservé lors du rattachement à un compte adulte.
- Des traces anti-abus serveur persistent indépendamment de la suppression des données pédagogiques.
- La protection combine identité invitée, signaux appareil, limites IP et détection comportementale, sans pénaliser mécaniquement les familles partageant une IP.
- L'invité reste mono-appareil et mono-profil selon P2/P3.
- P9 (conformité mineurs, information, minimisation, rétention, traitement des photos et sous-traitants) reste un bloqueur avant toute exposition réelle aux familles.

Aucune décision n'est prise ici sur les limites globales de dépense fournisseur, les plafonds journaliers opérateur, les durées légales de conservation ou les seuils chiffrés d'anti-abus.

## 2. État technique constaté après B1

B1 apporte `account_identities` avec `kind/state`, `guest_profiles` avec un profil invité unique, et le rattachement de l'appareil via `devices.guest_account_id`. L'identité invitée est donc un principal serveur stable jusqu'à conversion ou perte de l'espace.

M168 possède déjà :
- `ai_generations`, registre idempotent par famille/profil/`generationId` ;
- réservation atomique et débit final lors de la publication, dans une transaction ;
- états d'échec et reprise explicite ;
- `profile_ai_usage` avec `reserved_units`, `debited_units` et `period_key` ;
- empreinte de requête sans persistance des prompts/images bruts.

Attention : le quota M168 est configuré par profil et période (`AI_QUOTA_LIMIT`, `AI_QUOTA_PERIOD`). Cette mécanique n'est pas à réutiliser aveuglément pour P1 : trois crédits invités sont un droit total par espace invité, pas un quota périodique réinitialisable.

## 3. Contrat de quota invité recommandé

### 3.1 Source d'autorité

Créer un registre de crédits invité dédié, rattaché à l'identité invitée serveur et non au profil pédagogique :
- clé primaire/unique : `account_id` ;
- allocation initiale : 3 unités ;
- unités réservées ;
- unités débitées ;
- révision ou verrouillage transactionnel ;
- dates de création/mise à jour ;
- état de transfert vers compte adulte, avec identifiant de transfert idempotent.

Le solde calculé est `granted - debited - reserved`. Le serveur est seul autoritaire. Ne jamais accepter un solde ou un nombre de générations provenant du navigateur.

### 3.2 Cycle d'une génération

1. Authentifier le principal et résoudre `kind/state` côté serveur.
2. Vérifier l'accès invité et le device actif enrôlé.
3. Vérifier/récupérer l'intention `generationId` dans le registre M168.
4. Dans une transaction, verrouiller l'allocation invitée et réserver une unité si le solde disponible est positif.
5. Exécuter le traitement IA selon le cycle M168.
6. Si source inutilisable ou échec certain avant publication : libérer la réservation, zéro débit.
7. Si issue inconnue : garder l'intention et la réservation selon la règle M168, ne pas autoriser une seconde génération facturée en parallèle.
8. Publication du quiz + état `completed` + transfert réservation→débit dans une seule transaction atomique.
9. Restituer un solde recalculé depuis le serveur.

La clé `generationId` doit rester idempotente. Une répétition HTTP, une perte de réponse ou un rechargement ne doit ni réserver ni débiter deux fois. Une même clé avec une empreinte de requête différente reste un conflit.

### 3.3 Concurrence et récupération

- Verrouiller la ligne d'allocation avant tout contrôle/réservation.
- Ajouter des contraintes DB empêchant les valeurs négatives et les dépassements de l'allocation.
- Une seule réservation par génération active ; toute reprise explicite réutilise la même intention.
- Libérer une réservation uniquement après un état serveur certain d'échec/non-publication.
- Réconcilier les réservations orphelines selon la machine d'états M168, jamais par simple expiration aveugle.
- Tests obligatoires : deux requêtes simultanées pour le dernier crédit, répétition même `generationId`, conflit de hash, crash avant/après publication, source inutilisable, timeout à issue inconnue, retry explicite.

### 3.4 Rattachement adulte

Le transfert du solde restant doit être atomique et idempotent :
- verrouiller identité invitée, allocation invitée et destination adulte ;
- déplacer uniquement les crédits non consommés ;
- conserver le total déjà débité et les traces anti-abus ;
- enregistrer un identifiant unique de transfert ;
- une répétition après perte de réponse retourne le résultat précédent ;
- empêcher toute double disponibilité côté invité et adulte.

Le transfert ne doit pas créer un deuxième quota gratuit. Si le compte adulte possède déjà un historique ou un quota distinct, le crédit invité restant est ajouté selon une opération explicite et traçable, sans remettre à zéro le quota adulte.

**Point à vérifier en B2 :** le modèle adulte actuel utilise `profile_ai_usage`. Il faut choisir une représentation de transfert qui ne crée pas de double source d'autorité (par exemple une écriture de crédit d'ouverture/ajustement dans le registre cible, ou une table de mouvements commune). Ne pas faire une simple copie de compteur non idempotente.

## 4. Registre anti-abus séparé

### 4.1 Séparation des finalités

Les traces anti-abus ne doivent pas être stockées dans les tables pédagogiques ni supprimées en cascade avec famille/profil/quiz. Elles ne doivent pas contenir :
- images, miniatures, prompts, texte des leçons ou réponses ;
- nom/prénom d'enfant, niveau scolaire ou contenu des quiz ;
- jetons Auth, refresh tokens, secrets ou identifiants de session bruts.

Elles peuvent contenir, sous réserve de P9 et d'une politique de rétention validée :
- identifiant pseudonyme de l'espace invité ;
- identifiant pseudonyme de l'appareil délivré par le serveur ;
- empreinte HMAC d'adresse IP ou préfixe réseau, jamais l'IP en clair dans le registre applicatif ;
- horodatage, type d'événement, résultat de décision et code de raison ;
- compteurs agrégés par fenêtres de temps ;
- indicateurs de risque minimaux, versionnés et explicables.

Les identifiants pseudonymes ne sont pas anonymes au sens juridique. Clé HMAC, rotation, accès et durée de conservation doivent être conçus avec le responsable de traitement.

### 4.2 Défense en couches

| Signal | Usage recommandé | Garde-fou |
|---|---|---|
| Identité invitée | Limiter les abus par espace et empêcher les doubles réservations | Ne pas croire le compteur client |
| Device enrôlé | Détecter rotation/recréation excessive d'espaces sur un même appareil | Ne pas utiliser d'empreinte invasive du terminal |
| IP/réseau | Détecter des rafales et signaux de risque | Signal souple, jamais blocage dur isolé |
| Comportement | Détecter créations rapides répétées, erreurs, retries anormaux | Règles documentées, faux positifs mesurés |
| Budget fournisseur | Protéger le coût global | Contrôle séparé du quota pédagogique |

Une IP partagée par une école, une famille, une résidence ou un opérateur ne doit pas entraîner à elle seule un refus. Utiliser des seuils progressifs, combiner plusieurs signaux, ralentir avant de bloquer et prévoir une voie de récupération.

### 4.3 Persistance et minimisation

- Les événements anti-abus doivent survivre à la suppression des données pédagogiques, conformément à P1.
- Cela ne signifie pas conservation illimitée : définir une finalité, une durée, un accès restreint, une purge planifiée et une procédure de contestation.
- La suppression d'un compte ne doit pas supprimer automatiquement les traces encore nécessaires à la prévention d'abus, mais elles doivent être dissociées et non ré-identifiantes au-delà du nécessaire.
- Pas de décision automatisée opaque ou irréversible sur un enfant ; les limites anti-abus doivent viser l'accès au service et prévoir une gestion des faux positifs.

## 5. Séparer trois compteurs qui ne doivent jamais être confondus

1. **Crédits pédagogiques invités** : trois générations au total, débit après publication réussie, solde transférable.
2. **Anti-abus** : signaux de fréquence/risque et traces persistantes, indépendants du solde et des données pédagogiques.
3. **Budget fournisseur** : dépense réelle/tokens/coût, protection opérateur globale et éventuellement par fournisseur/modèle.

Une génération peut être autorisée par le quota pédagogique mais refusée temporairement par un garde-fou anti-abus ou un plafond de dépense opérateur. Les codes d'erreur et messages doivent distinguer ces causes sans révéler les seuils internes exploitables.

Le budget fournisseur ne doit pas être déduit du nombre de crédits gratuits : le coût des générations peut varier. Le plafond de dépense, les alertes, le comportement à saturation et les rôles habilités à modifier les limites sont à arbitrer séparément avant activation d'un fournisseur distant.

## 6. API et expérience enfant/parent

- Exposer un solde serveur simple : crédits disponibles, génération en cours, message d'indisponibilité.
- Ne pas afficher les signaux anti-abus, les scores de risque ni les seuils internes.
- À zéro crédit : message neutre, sans inciter l'enfant à recréer un espace pour contourner la limite.
- En cas de limitation temporaire : message compréhensible et durée seulement si elle est sûre à exposer.
- En cas d'erreur technique ou source inutilisable : préciser que le crédit n'a pas été consommé.
- Après rattachement : refléter le solde transféré depuis le serveur, pas une valeur locale.

## 7. Plan de livraison proposé

### B2.1 — Contrat et stockage
- Valider le registre d'allocation invité et les contraintes.
- Définir le modèle de transfert idempotent vers quota adulte.
- Définir événements anti-abus minimaux, pseudonymisation, séparation FK/cascade, accès et rétention.
- Ajouter les migrations uniquement après revue du modèle.

### B2.2 — Réservation et débit
- Brancher le quota invité au service M168 sans dupliquer sa machine d'états.
- Tester la concurrence du dernier crédit et les cas de reprise/perte de réponse.
- Prouver zéro débit sur erreur et débit unique après publication.

### B2.3 — Anti-abus
- Implémenter les limites progressives combinant identité, device, IP et comportement.
- IP seule = signal souple.
- Tester les scénarios d'IP partagée et la rotation d'identités/appareils.
- Ajouter métriques minimales sans données d'enfant.

### B2.4 — Transfert et non-régression
- Transfert atomique/idempotent du solde.
- Tests M168/B1/M169/M164 de non-régression.
- L1, L2 et L3 sur Supabase/PostgreSQL locaux jetables.

## 8. Critères d'acceptation

- Jamais plus de trois crédits invités consommés par espace.
- Jamais de crédit consommé deux fois pour une génération idempotente.
- Aucun débit pour source inutilisable ou échec technique certain.
- Débit atomique et unique après publication réussie.
- Rattachement ne perd ni ne duplique le solde restant.
- Une concurrence au dernier crédit ne crée pas deux réservations.
- Les traces anti-abus survivent à la suppression pédagogique mais respectent une rétention documentée.
- Une IP partagée seule ne bloque pas une famille.
- Aucun contenu de photo/quiz/enfant dans les traces anti-abus.
- Aucune activation fournisseur distante ni dépense réelle.
- P9 reste un verrou avant tout test externe/famille.

## 9. Arrêts et points à arbitrer

Arrêter et demander arbitrage si :
- le transfert du solde exige de changer la sémantique du quota adulte ;
- une solution anti-abus exige fingerprinting invasif ou conservation disproportionnée ;
- une politique IP ne peut pas éviter les blocages sur IP partagée ;
- les obligations de conservation/suppression ne sont pas déterminables sans cadrage P9 ;
- le budget fournisseur nécessite une dépense ou une activation distante.

**Ce document prépare B2 ; il n'autorise ni activation Supabase distante, ni appel IA réel, ni collecte de données réelles, ni exposition à des familles.**
