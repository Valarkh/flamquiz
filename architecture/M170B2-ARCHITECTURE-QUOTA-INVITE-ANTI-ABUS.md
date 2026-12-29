# M170-B2 — Architecture finale du quota invité et préparation anti-abus

**Base :** `vibe/m170b1-guest-identity-634a74` @ `504d4cace7bb981c28ae25c775a937584671e9f5`
**Préparation confrontée :** `37562b87ae25f6c31129d47909e3c99b90fa1872`
**Statut :** architecture technique pour données synthétiques locales ; P9 bloque toute exposition à des familles.

## 1. Constats sur le code réel

1. M168 possède déjà une machine à états unique (`accepted`, `running`, `completed`, `unusable_source`, `failed_retryable`, `failed_final`, `outcome_unknown`), l’idempotence par `generationId`, la publication atomique et la réconciliation. B2 doit la brancher, pas en créer une seconde.
2. `profile_ai_usage` est un compteur par profil et `period_key`. Il ne représente pas le droit total de trois générations par espace invité.
3. Les releases M168 utilisent `greatest(reserved_units - 1, 0)`, qui peut masquer une double libération. Le chemin invité doit au contraire échouer sur une transition impossible et avoir des contraintes SQL sur les compteurs.
4. Un timeout fournisseur ne prouve pas le coût fournisseur final, même si l’absence de `completed` prouve l’absence de publication. La libération du crédit pédagogique et l’incertitude de coût sont deux problèmes distincts.
5. Copier le solde dans `profile_ai_usage` créerait deux autorités et mélangerait un crédit total avec un quota adulte configurable par période. La préparation demande justement d’éviter ce cas sans arbitrage produit.
6. Des espaces B1 peuvent déjà avoir des générations M168. Une allocation à trois crédits créée sans backfill leur donnerait indûment trois nouveaux crédits.
7. La préparation demande à la fois des traces anti-abus persistantes et une rétention documentée, alors que P9 n’a validé ni durée, ni accès, ni purge, ni clé HMAC. Ces exigences ne sont pas implémentables en production sans nouvel arbitrage.

## 2. Décision de quota

### Source d’autorité

Une table `guest_ai_allocations` est attachée au `account_id` serveur et au couple famille/profil invité d’origine. Elle contient :

- `granted_units`, initialement 3 ;
- `debited_units` et `reserved_units` ;
- l’état `active` ou `transferred` ;
- l’intention de conversion et la date de transfert ;
- les contraintes `debited_units >= 0`, `reserved_units >= 0` et `debited_units + reserved_units <= granted_units`.

Le solde disponible est `granted_units - debited_units - reserved_units`. Il est total, non périodique et jamais fourni par le client. `profile_ai_usage` continue de recevoir les métriques M168, mais ne décide pas l’autorisation lorsque l’allocation invitée existe.

### Cycle M168 conservé

- `beginGeneration` verrouille le compte, la session, le profil, l’intention et l’allocation avant de réserver.
- `completeGeneration` publie le quiz, son document, l’état `completed` et le transfert réservation → débit dans la même transaction.
- `markUnusableSource`, `failGeneration` et `reconcileOrphanedGenerations` libèrent la réservation selon les états M168 existants.
- Une issue incertaine conserve la réservation ; aucune expiration aveugle n’est ajoutée.
- Une même `generationId` et une même empreinte restituent le résultat sans nouvelle réservation ni nouvel appel fournisseur.

Les mises à jour invité sont strictes : réserver, libérer ou débiter sans la réservation ou le crédit correspondant échoue au lieu d’être silencieusement borné à zéro.

### Backfill

La migration initialise les espaces B1 existants depuis `ai_generations` : publications débitées et réservations actives/incertaines. Si l’historique dépasse déjà trois unités, `granted_units` absorbe cet historique uniquement pour préserver les contraintes et le solde reste zéro ; aucun nouveau droit n’est créé. Les nouveaux bootstraps reçoivent exactement trois unités.

## 3. Transfert au rattachement adulte

Le transfert ne copie pas le solde dans le quota configurable adulte :

- la même ligne d’allocation reste l’unique autorité pour le profil invité d’origine ;
- `completeConversion` la marque `transferred` avec `transfer_intent_id` et `transferred_at` dans sa transaction ;
- le nombre de crédits alloués, débités, réservés et disponibles ne change pas ;
- un instantané des compteurs au transfert permet à un rejeu de restituer le résultat initial, même après de nouvelles publications, sans double disponibilité ;
- les autres profils créés après rattachement utilisent les règles adultes existantes, sans héritage implicite de ce crédit.

Cette représentation applique P1/P6 (« historique et compteur transférés sans reset ») sans modifier la sémantique des comptes adultes existants. Une future fusion dans un quota adulte différent nécessiterait un arbitrage produit séparé.

La conversion est refusée avec `AI_GENERATION_IN_PROGRESS` tant qu’une génération du profil est `accepted`, `running` ou `outcome_unknown`. Cela évite de révoquer la session pendant une publication et de transférer une réservation dont l’issue n’est pas certaine.

## 4. API et interface

`GET /profiles/:id/ai/quota` retourne uniquement des données pédagogiques serveur : type de quota, période, unités grantées/débitées/réservées/disponibles, génération non finalisée et état du transfert. Les réponses de génération réussie portent le même solde recalculé.

Le runtime expose `getAiQuota(profileId)` et transmet le solde reçu. Le shell affiche le solde invité sans exposer de signaux de risque, de seuils anti-abus ou de données de coût. Aucun compteur envoyé par le navigateur n’est accepté.

## 5. Anti-abus : préparation sans collecte de production

B2.1 ne crée **ni table d’événements anti-abus, ni clé HMAC, ni collecte IP, ni règle de blocage**. Cette absence est volontaire : écrire des traces durables avant P9 créérait précisément la collecte et la conservation non validées que la mission interdit.

Le contrat préparatoire pour un lot ultérieur est :

- finalités séparées : crédits pédagogiques, signaux anti-abus et budget fournisseur ;
- identifiants pseudonymes serveur, jamais les contenus pédagogiques, photos, prompts, noms d’enfants, tokens ou IP brutes ;
- toute écriture future devra porter une classe de rétention et une échéance explicitement validées par P9 ;
- suppression des données pédagogiques indépendante des éventuelles traces autorisées ;
- IP uniquement comme signal souple combiné à d’autres signaux, jamais motif suffisant de refus ;
- aucun seuil chiffré, score opaque, fingerprinting invasif ou blocage automatisé en B2.1 ;
- procédure de révision et de recours avant toute limitation progressive future.

Les scénarios livrés utilisent uniquement des données synthétiques et n’écrivent aucun événement anti-abus. L’activation du registre, de la purge et des règles de décision reste bloquée par P9.

## 6. Lots

| Lot | Contenu | Statut |
|---|---|---|
| B2.1 | Allocation totale, réservation/débit M168, backfill, transfert idempotent, API/solde, tests L1/L2/L3 | Livré dans cette branche |
| B2.2 | Cadrage P9 puis registre anti-abus minimal, HMAC/rotation, rétention/purge et règles progressives arbitrées | Bloqué par P9 |
| B2.3 | Plafonds et alertes de budget fournisseur, réconciliation des coûts incertains | Arbitrage opérateur requis |
| B2.4 | Durcissement de production et L4 après validation P9 | Non autorisé |

## 7. Preuves attendues

- trois publications maximum, quatrième refusée avant appel fournisseur ;
- concurrence sur le dernier crédit : une seule réservation ;
- idempotence, conflit d’empreinte, perte de réponse et retry explicite ;
- zéro débit sur source inutilisable et erreur technique certaine ;
- réservation conservée sur issue incertaine puis réconciliation M168 ;
- transfert sans variation du solde et rejeu de conversion sans duplication ;
- refus de conversion pendant une génération active ;
- isolation entre espaces et absence de compteurs client ;
- non-régression M168, B1, M164/M169 et suites L1/L2/L3 existantes ;
- aucune collecte anti-abus réelle, aucun fournisseur distant, aucune dépense et aucune exposition familiale.
