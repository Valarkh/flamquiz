# P9-R6 — Courses concurrentes, retraits et reprise

**Nature :** préparation technique indépendante, sans modification du runtime/backend.  
**Code de référence :** baseline R4 `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Dépendance :** à revalider sur le HEAD final R5 avant toute implémentation.  
**Objet :** définir les invariants de concurrence pour les contrôles P9, les générations IA et les opérations offline.

## 1. Invariants non négociables

1. Une décision d'autorisation doit être liée au sujet, à la finalité, à sa version et à l'opération exacte.
2. Une vérification client seule n'autorise jamais une mutation ou un transfert serveur.
3. Le contrôle finalité + mutation locale serveur + débit de quota doivent être atomiques lorsqu'ils partagent une transaction PostgreSQL.
4. Un appel fournisseur externe ne peut pas être rendu atomique avec PostgreSQL. Il faut donc un état durable de génération, une clé d'idempotence et une politique de compensation/réconciliation ; ne jamais prétendre qu'un rollback SQL annule un appel déjà parti.
5. Le retrait empêche les nouveaux traitements à partir de son point d'effet défini. Les traitements déjà engagés doivent suivre une politique explicitement déterminée ; ne pas inventer une garantie d'annulation fournisseur.
6. Une opération offline n'est qu'une intention locale. Elle doit être réautorisée au moment du replay.
7. Une révocation ou suppression gagne contre toute restauration d'un ancien état local.
8. Le refus distant ne détruit pas automatiquement la progression locale.

## 2. Courses et comportement cible

| Course | Risque | Comportement attendu |
|---|---|---|
| Retrait et génération IA simultanés | le retrait passe après le contrôle mais avant l'appel provider | Sérialiser la décision par sujet/finalité ou utiliser une version/epoch vérifiée atomiquement ; définir le point de linéarisation avant l'appel externe |
| Retrait après création d'une génération, avant provider | génération déjà persistée, provider pas encore appelé | worker revalide l'état juste avant provider ; si retiré, état terminal bloqué/annulé, quota selon règle approuvée |
| Retrait après envoi au provider | données déjà transférées | marquer l'opération comme déjà transmise ; déclencher annulation/suppression fournisseur seulement si API et contrat le permettent ; consigner limite et statut |
| Réponse provider perdue après succès | retry peut doubler génération ou quota | clé idempotence stable ; réconciliation par generationId ; aucune seconde consommation |
| Changement de compte pendant sync | outbox du compte A envoyée avec session B | capturer le scope complet au dequeue ; comparer à la session courante juste avant requête ; abandonner l'envoi si mismatch |
| Révocation session pendant sync | opération envoyée après révocation | backend vérifie session active sur chaque requête ; réponses 401/403 arrêtent le lot sans boucle |
| Retrait entre création outbox et reconnexion | opération obsolète rejouée | revalidation serveur au replay ; état local bloqué/revue, pas de POST métier |
| Ancienne version de règle en cache | client pense être autorisé | serveur décide sur version active ; client ne peut pas rétrograder le serveur |
| Expiration pendant quiz local | perte de progression si session expire | continuer localement selon règles produit ; bloquer uniquement synchronisation distante ; garder l'opération durable |
| Suppression R5 et onglet secondaire ouvert | onglet secondaire réécrit localement après purge | signal local de purge + invalidation de session + recheck avant écriture/replay ; le serveur refuse définitivement l'ancien sujet |
| Réseau coupé pendant purge | client efface alors que serveur n'a pas confirmé | ne pas lancer le nettoyage local destructif avant reçu serveur ; conserver données locales et état « résultat inconnu » |
| Deux demandes de purge simultanées | deadlock ou double purge partielle | verrou d'identité + clé d'opération + transaction idempotente ; une demande retourne l'état final de l'autre |
| Révocation d'appareil et mutation en vol | mutation validée sur une session devenue révoquée | verrou/validation de session dans transaction métier au point de commit ; définir si l'opération déjà commitée reste acquise |
| Nouvelle identité invitée après effacement | réutilisation d'un ancien scope local | nouvel identifiant non réutilisé ; tombstone local/serveur ou epoch empêchant le rejeu de l'ancien scope |

## 3. Point de linéarisation

Pour chaque opération protégée, il faut définir l'instant auquel elle est considérée autorisée.

### Mutation PostgreSQL (profil, document, complétion, quota)
- Lire/verrouiller l'état de session et la version de finalité dans la même transaction que la mutation.
- Vérifier le scope famille/profil.
- Appliquer la mutation et le débit quota dans cette transaction.
- Commit : point de linéarisation.
- Si le retrait gagne le verrou avant la mutation, celle-ci est refusée. Si la mutation commit avant le retrait, elle est antérieure au retrait et suit la politique de traitement déjà engagé.

### Génération IA (effet externe)
- Créer une intention de génération durable avec identifiant idempotent.
- Transaction : vérifier finalité/session/scope, réserver le quota selon la règle approuvée, enregistrer l'état `authorized_pending_provider`.
- Juste avant l'appel provider, revalider version/epoch et statut.
- Marquer `provider_dispatch_started` de manière durable avant le transfert.
- Après réponse : enregistrer résultat/échec de façon idempotente.
- En cas de crash : worker de réconciliation distingue « pas envoyé », « envoyé/inconnu », « résultat connu ». Ne pas relancer aveuglément un appel au statut inconnu.
- Le retrait concurrent doit se sérialiser avec la transition vers `provider_dispatch_started`. Après cette transition, il ne peut garantir que le blocage des traitements ultérieurs et une demande d'annulation si supportée.

Les noms d'états ci-dessus sont conceptuels ; ils ne prétendent pas refléter le schéma déjà livré.

## 4. Synchronisation outbox : protocole recommandé

Chaque opération doit transporter un scope immuable minimal : identité, famille/profil si applicable, type d'opération, identifiant idempotent, version de payload et date de création. Ne pas considérer un token ou une autorisation capturés au moment de la création comme valables indéfiniment.

Avant chaque envoi :
1. lire l'opération et son scope ;
2. obtenir la session courante ;
3. comparer identité/famille/profil au scope de l'opération ;
4. obtenir une décision serveur fraîche (ou appeler l'endpoint métier qui la vérifie atomiquement) ;
5. envoyer une seule opération ;
6. marquer le reçu uniquement après réponse définitive ;
7. sur 401/403/retrait/version obsolète : arrêter le replay de ce scope, marquer bloqué et ne pas retry en boucle ;
8. sur timeout/réseau inconnu : interroger l'état par clé idempotente avant de renvoyer.

Le backend doit revalider, car une course reste possible entre le précontrôle client et la requête HTTP.

## 5. Modèle d'états minimal à tester

Pour une opération locale :
- `pending_local`
- `ready_to_sync`
- `dispatching`
- `confirmed`
- `blocked_policy`
- `blocked_identity`
- `retryable_unknown`
- `superseded`

Transitions interdites :
- `blocked_policy` → `dispatching` sans nouvelle décision valide ;
- `blocked_identity` → `dispatching` sous une autre identité ;
- `confirmed` → `dispatching` ;
- `superseded` → `dispatching`.

Ces états sont une proposition de contrat, pas une décision produit ni une migration à appliquer sans revue.

## 6. Matrice de tests de concurrence

| Test | Synchronisation du test | Assertion |
|---|---|---|
| Retrait gagne avant mutation | barrière transactionnelle après lecture initiale | mutation refusée, zéro quota |
| Mutation commit avant retrait | barrière avant commit puis retrait | mutation historique cohérente, aucun nouveau traitement après retrait |
| Retrait entre réservation IA et provider | pause worker avant dispatch | provider jamais appelé |
| Retrait après dispatch | provider simulé avec barrière | statut « déjà transmis » exact, aucun retry caché |
| Timeout provider | réponse perdue après acceptation simulée | réconciliation sans double appel ni double débit |
| Switch A→B pendant dequeue | pause après lecture outbox | aucun payload A avec bearer B |
| Révocation pendant sync | pause avant requête métier | backend refuse ; outbox ne passe pas à confirmed |
| Deux replays même opération | deux workers concurrents | une seule mutation et un seul débit |
| Deux purges mêmes identité | transactions concurrentes | une purge logique, état final idempotent |
| Purge pendant onglet secondaire actif | deux contextes Chromium | aucun rejeu/réécriture serveur par ancien token |
| Offline puis changement de version | créer outbox, modifier règle, reconnecter | aucune opération distante non autorisée |
| Réseau coupé pendant purge | interrompre avant réponse | aucune destruction locale prématurée |

## 7. Décisions restant volontairement ouvertes

Ces choix exigent des décisions produit/juridiques ou un contrat fournisseur, ils ne sont pas fixés ici :
- définition exacte du retrait et de son point d'effet ;
- politique de quota si une génération est réservée mais jamais transmise ;
- traitement d'une génération déjà envoyée à un fournisseur ;
- délais et obligations d'effacement chez les prestataires et dans les sauvegardes ;
- preuves minimales éventuellement conservées après retrait/effacement ;
- règles applicables aux comptes adultes après conversion d'un invité.

## 8. Critères d'acceptation R6

- Aucune opération outbox n'est envoyée avec une identité différente de son scope.
- Toute opération métier est réautorisée côté serveur au moment de son exécution.
- Retrait et mutations concurrentes ont un ordre déterministe et testé.
- Aucune double complétion, génération ou consommation de quota après retry.
- Aucun ancien token ou onglet secondaire ne ressuscite une identité effacée.
- Les données locales non synchronisées ne sont pas détruites par un refus ou une indisponibilité réseau.
- Les effets déjà transmis à un fournisseur sont distingués des opérations jamais envoyées.
- Les suites L1/L2/L3 et les tests de non-régression M153–M170 restent verts ; L4 reste séparé.
