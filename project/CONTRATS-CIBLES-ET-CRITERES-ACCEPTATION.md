# Contrats techniques cibles et critères d'acceptation — brouillon neutre

- **Date :** 27/12/2026
- **Statut :** cadre neutre partiellement arbitré : DEC-035 est adoptée pour les révisions et snapshots ; le reste demeure une proposition non implémentée et non validée.
- **But :** transformer les défauts observés M136/M138, les limites de V5 et les scénarios AUD-01/AUD-02 en contrats indépendants de tout fournisseur.
- **Interdiction :** ce document ne choisit ni framework, ni base, ni hébergeur, ni fournisseur IA, ni base de code. Il n'autorise aucun test sur les données réelles ni aucune migration.

## 1. Règles d'architecture

1. L'interface ne dépend pas directement d'un SDK ou d'un objet global fournisseur.
2. Toute identité et toute autorisation sont vérifiées côté serveur ; les identifiants fournis par le navigateur ne constituent jamais une preuve d'accès.
3. Le serveur est l'autorité sur les révisions, les droits, les quotas, les reçus d'opération et les écritures.
4. Le client peut conserver des opérations en attente, mais ne peut pas déclarer une opération distante confirmée sur la seule résolution d'une promesse réseau.
5. Une erreur de sauvegarde est visible et récupérable ; aucun succès n'est annoncé sans reçu durable.
6. Les données réelles restent dans leur environnement d'origine jusqu'à sauvegarde et migration validées séparément.
7. Chaque garantie doit être reliée à un test du niveau adéquat : un test unitaire ne prouve pas l'isolation serveur, et une simulation ne prouve pas le comportement multi-appareils.

## 2. Contrats logiques proposés

Les signatures ci-dessous sont illustratives. Elles décrivent les responsabilités et non une API ou un langage imposé.

### Identity

Méthodes de connexion produit :
- `signInWithEmail(email, password)` → authentifie le compte parent par e-mail et mot de passe.
- `signInWithGoogle()` → démarre le parcours Google OAuth 2.0 / OpenID Connect ; la validation finale de l'identité est effectuée dans un contexte serveur de confiance.
- `linkIdentity(provider, proof)` / `unlinkIdentity(provider)` → association ou retrait explicite après réauthentification et preuve de contrôle ; aucune fusion automatique de comptes/familles.
- `currentUser()` → identité du compte parent authentifié, ou état non authentifié.
- `listFamilies()` → famille du compte parent (un seul compte parent responsable par famille, DEC-020).
- `listProfiles(familyId)` → profils accessibles dans cette famille.
- `currentProfile()` et `switchProfile(profileId)` → profil enfant actif et changement contrôlé, avec vérification serveur.
- `restoreFamilyOnSignIn()` → recharge la famille, les profils et les données autorisées depuis le serveur après toute connexion réussie, notamment sur nouvel appareil (DEC-026).
- Prévoir sessions multi-appareils, déconnexion, révocation, expiration et récupération de compte.

Invariants :
- Les deux méthodes aboutissent au même compte parent et à la même famille lorsqu'elles sont explicitement associées et vérifiées ; Google ne crée pas une famille distincte.
- L'association exige une preuve de contrôle des deux identités et une confirmation non ambiguë ; aucune fusion silencieuse de comptes existants.
- Pour Google, vérifier côté serveur signature, issuer, audience, expiration, nonce/state et e-mail vérifié ; ne pas faire confiance aux claims libres du navigateur.
- Aucun secret client OAuth ni jeton durable dans le code public, le dépôt ou les journaux. Prévoir Authorization Code + PKCE et protections CSRF/rejeu selon le fournisseur retenu.
- L'interface ne dépend pas directement du SDK d'un fournisseur : toutes les méthodes passent par l'adaptateur Identity.
- Un compte adulte ne devient pas un profil enfant par simple changement d'identifiant côté client.
- Une connexion sur un nouvel appareil ne remplace jamais l'état serveur par un cache local vide ou ancien ; l'état local non synchronisé d'un ancien appareil n'est récupérable que s'il existe encore une copie accessible.
- Un profil enfant appartient à une seule famille ; aucun rattachement simultané à plusieurs familles n'est autorisé (DEC-025).
- Le compte parent peut ouvrir des sessions autorisées sur plusieurs appareils ; chaque appareil reste soumis à l'authentification et aux autorisations serveur.
- La reconnexion récupère les données serveur tant qu'aucune suppression complète n'a été exécutée (DEC-026).
- Chaque endpoint vérifie le propriétaire de la famille et le lien profil/famille. Aucun profil global codé en dur comme `p1` ne sert d'autorité.

Progression OAuth Google : interfaces, adaptateurs et tests simulés dès maintenant ; création du client OAuth, URI/domaines, identifiants, secrets, consentements et tests avec de vrais comptes réservés à une phase de tests réels. Aucun secret ne doit être demandé, commité ou inventé pendant le prototype.

### QuizGenerator

- `generate(images, level, context, options)` → quiz validé ou erreur typée.
- `options.signal` permet l'annulation ; `options.onProgress` transmet une progression non sensible.
- Le serveur applique les limites de taille, nombre, format et quotas avant l'appel fournisseur.
- La réponse est validée par schéma avant d'être présentée ou sauvegardée.

Invariants :
- La clé du fournisseur IA reste côté serveur.
- Les erreurs, délais, annulations, quotas et réponses invalides sont distincts.
- Les photos ne sont pas conservées au-delà de la politique explicitement définie.
- La génération est facturée/quotée à une famille ou un compte adulte identifié, jamais à un enfant sans médiation adulte.

### Repository

- `list(scope)` → documents accessibles dans le périmètre autorisé.
- `read(documentId)` → document et sa révision serveur.
- `save(document, {baseRevision, operationId, payloadHash})` → reçu serveur ou conflit explicite.
- `subscribe(scope, onChange)` → mises à jour portant une révision comparable.
- `commitGameResult(quizResult, progressDelta, operationId)` → résultat et progression enregistrés atomiquement, ou journal d'événements équivalent.

Invariants :
- Une écriture conditionnelle refuse une baseRevision obsolète ; aucune stratégie « dernier écrivain gagne » silencieuse.
- `operationId` est unique et idempotent côté serveur.
- Le serveur recalcule ou vérifie `payloadHash`, il ne fait pas confiance à une empreinte déclarée par le client.
- Une répétition d'une opération déjà appliquée renvoie le même reçu logique sans appliquer deux fois l'effet.
- Le résultat de quiz et la progression ne peuvent pas être dans un état partiellement validé.

### SyncEngine

- `enqueue(operation)` → opération durablement inscrite dans l'outbox locale.
- `flush()` → envoi des opérations en attente avec leurs révisions de base.
- `applyReceipt(receipt)` → acquittement de la seule opération correspondant à l'identifiant confirmé.
- `resolveConflict(conflictId, decision)` → décision explicite conservant l'historique utile.

Invariants :
- L'opération est écrite durablement dans IndexedDB avant d'être considérée en attente.
- Une opération n'est retirée de l'outbox qu'après un reçu serveur durable correspondant au même `operationId` et au même hash.
- Un ACK ne supprime jamais une autre opération en conflit, même si elle concerne le même document.
- Les snapshots hors ordre ne peuvent pas faire régresser l'état : une révision inférieure à la dernière révision appliquée est ignorée ou traitée comme historique.
- Le mode hors ligne indique clairement ce qui est local, en attente, confirmé ou en conflit.
- Le comportement sans Web Locks, avec deux onglets et après fermeture brutale est défini et testé.

### Règle commune de révision et de snapshot — DEC-035

Les signatures ci-dessus restent illustratives. Pour toute révision ou tout snapshot, l'arbitrage commun adopté est [DEC-035](DECISIONS.md#dec-035--contrat-commun-de-révision-et-de-snapshot-28122026) :

- `revision: number`, entier sûr et non négatif, attribué exclusivement par le serveur ; valeur initiale `0` ; comparaison numérique et monotonie stricte par agrégat.
- Portées explicites : famille `(familyId)` et profil `(familyId, profileId)`. `installationId` est local uniquement et ne définit pas une portée serveur.
- Lecture, restauration et replay idempotent : aucun incrément. Mutation durable visible ou conflit/rejet persisté selon le contrat : exactement un incrément dans l'agrégat concerné.
- CAS transactionnel, contraintes d'unicité et reçu écrits dans une transaction atomique côté serveur. Cette garantie reste à implémenter et à prouver au niveau L3 ; elle n'est pas acquise par les simulations M149/M151/M153.
- Snapshot composé de `scope`, `revision`, données canoniques et `payloadHash`. Révision inférieure ignorée ; même révision/même hash sans changement ; même révision/hash différent en quarantaine ; révision supérieure valide appliquée. Un cache local plus récent que le serveur bloque l'envoi.
- Aucune conversion silencieuse entre chaînes et nombres. Le `revision: number` de M153 et le `ServerSnapshot.revision: string` de M149/M151 sont ainsi arbitrés pour les contrats cibles ; l'union chaîne/entier acceptée historiquement par le service simulé M151 n'est pas une règle cible. Les codes historiques ne sont pas réécrits par cet arbitrage documentaire.

### ReportService

- `submit(report)` → reçu et statut.
- `listForResponsible(familyId)` → signalements accessibles à l'adulte responsable selon les droits.
- `resolve(reportId, status, note)` → résolution auditée.

Invariants :
- Un signalement n'est pas isolé dans un compte inaccessible à l'adulte responsable.
- Les textes libres sont minimisés et protégés ; les journaux n'exposent pas de photos ou données d'enfant sans nécessité.

## 3. Scénarios P0 de non-régression

| ID | Scénario | Résultat obligatoire | Niveau de preuve requis |
|---|---|---|---|
| P0-SYNC-01 | Client A part de révision 5 hors ligne ; client B enregistre la révision 9 ; A tente ensuite d'envoyer sa version basée sur 5 | Le serveur refuse le stale write ou produit un conflit explicite ; la révision 9 n'est jamais écrasée silencieusement | Test déterministe puis vrai backend de test |
| P0-SYNC-02 | Une opération locale est en conflit ; une autre opération reçoit un ACK | L'ACK ne supprime que l'opération acquittée ; le conflit antérieur reste consultable | Test déterministe + IndexedDB natif |
| P0-SYNC-03 | Le serveur applique une opération mais la réponse réseau est perdue ; le client réessaie | Même reçu logique ; aucun double effet ; une seule opération métier | Backend de test avec perte de réponse injectée |
| P0-SYNC-04 | Deux snapshots arrivent dans l'ordre 12 puis 10 | L'état courant reste à 12 ; pas de régression de progression | Test déterministe puis navigateur |
| P0-SYNC-05 | Fin de quiz : écriture du résultat réussie, écriture progression échoue | L'opération est atomique : tout est validé ou rien ne l'est ; reprise idempotente possible | Test transactionnel backend |
| P0-ID-01 | Un utilisateur tente de lire/modifier un profil d'une autre famille en changeant les IDs côté client | Refus serveur, aucune donnée divulguée ni modifiée | Deux familles synthétiques, vrai backend |
| P0-ID-02 | Deux profils d'une même famille enregistrent simultanément le même document logique | Isolation par profil ou agrégat explicitement défini ; aucun écrasement croisé | Backend concurrent |
| P0-ID-03 | Le même compte parent accède à une même famille depuis deux appareils autorisés ; un appareil révoqué tente ensuite une lecture/écriture | Les deux appareils autorisés retrouvent les mêmes profils selon les règles de synchronisation ; l'appareil révoqué est refusé côté serveur | Backend de test multi-session, puis appareils réels |
| P0-LOCAL-01 | Fermeture brutale après ajout à l'outbox mais avant envoi | Opération toujours présente après redémarrage et rejouable sans doublon | IndexedDB natif, navigateur réel |
| P0-LOCAL-02 | Deux onglets modifient le même profil sans Web Locks disponible | Sérialisation ou conflit explicite ; aucune perte silencieuse | Navigateurs avec et sans Web Locks |
| P0-PHOTO-01 | Fichier dont l'extension annonce une image mais dont le contenu n'est pas une image, puis fichier trop volumineux | Refus côté serveur ; aucune transmission du fichier original en contournement | API de test + navigateur |
| P0-PHOTO-02 | Annulation ou erreur pendant conversion/transfert | Aucune sauvegarde partielle ni photo résiduelle non prévue ; erreur visible | Tests API et navigateur |
| P0-RESTORE-01 | Restauration interrompue ou rejouée | Cible cohérente, intégrité vérifiée, opération idempotente ou rollback complet | Environnement isolé |
| P0-RESTORE-02 | Parent authentifié sur un nouvel appareil, puis connexion après suppression complète achevée | Avant suppression, les données serveur et profils autorisés sont récupérés sans écrasement par l'état local ; après purge achevée, les données supprimées ne sont pas restaurées par reconnexion | Backend de test, deux appareils synthétiques et vérification de purge |
| P0-REPORT-01 | Enfant soumet un signalement depuis son profil | L'adulte autorisé de la famille peut le consulter ; les autres familles ne le voient pas | Deux familles synthétiques, vrai backend |

Les scénarios P0-SYNC-01 et P0-SYNC-02 reprennent les situations AUD-01/AUD-02 rapportées par Claude. Leur reproduction dans une simulation isolée ne vaut pas validation réelle.

## 4. Progression de validation exigée

- **L0 — revue statique :** code et schémas cohérents ; aucun comportement runtime prouvé.
- **L1 — tests déterministes :** tests unitaires avec doubles explicites ; ne prouvent pas IndexedDB natif ni serveur.
- **L2 — navigateur réel :** IndexedDB natif, fermeture, onglets, réseau intermittent ; ne prouvent pas isolation multi-comptes du serveur.
- **L3 — backend de test :** authentification, autorisation, CAS, transactions, idempotence et concurrence sur service réel de test avec données fictives.
- **L4 — appareils réels :** comportement sur les appareils et navigateurs visés.
- **L5 — pilote privé :** seulement après validation des portes précédentes, autorisation distincte, gratuit, sans publicité ni paiement.

Une ligne de test ne peut pas être déclarée « validée » à un niveau supérieur à la preuve obtenue. Les rapports doivent conserver commande, version, environnement, données de test, résultat, logs expurgés et limites.

## 5. Questions à trancher avant implémentation

- Modèle exact de famille : un seul compte parent responsable par famille (DEC-020). E-mail/mot de passe et Google doivent rejoindre le même compte après association vérifiée ; récupération du compte et traitement des doublons restent à spécifier.
- Appareils : plusieurs appareils du foyer peuvent utiliser le compte parent et accéder aux profils autorisés de la même famille (DEC-025). Enrôlement/révocation, sessions simultanées, déconnexion et récupération d'appareil restent à spécifier.
- Suppression : la récupération par reconnexion cesse pour les données dont la suppression complète a été achevée. Délais/périmètre de suppression, purge des sauvegardes et rétention légale éventuelle restent à spécifier.
- Modèle de synchronisation : document versionné, agrégat ou journal d'événements et stratégie de fusion des progressions ; le type, les portées et la sémantique de révision sont déjà fixés par DEC-035.
- Données hors ligne : quelles données sont disponibles localement, durée de rétention, effacement à la déconnexion et traitement des appareils partagés.
- Photos : transit direct ou stockage temporaire, région, durée, suppression, sous-traitants et consentement.
- Signalements : accès adulte, historique, modération et rétention.
- Politique de sauvegarde/restauration et gestion des clés de chiffrement.
- Contraintes légales et contractuelles applicables aux mineurs et à l'usage des services IA.

## 6. Sources de ce brouillon

- `project/PLAN-SORTIE-CLAUDE.md`.
- `reports/AUDIT-STATIQUE-M136-M138-20261227.md`.
- `reports/ANALYSE-STATIQUE-V5-20261227.md`.
- Rapport Claude complémentaire archivé : `reports/AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md`.
- Archives M137-SYNC et M138 sous `preserved/M136-M138/`.

Ce document est un cadre de conception et de tests. Il ne prouve aucune implémentation, aucun test exécuté et aucune aptitude à accueillir des données réelles.
