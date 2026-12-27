# M149 — Reprise du socle Identity avec livraison GitHub API

- **Statut : terminée — prototype réalisé puis livré par M150.**
- **Décision de référence :** DEC-028 (connexion parent e-mail/mot de passe + Google OAuth/OIDC) et DEC-029 (continuité de l'environnement courant et livraison alternative).
- **Branche distante de livraison :** `vibe/m149-identity-api-20261227`
- **Commit de base vérifié :** `7c66278daa1d6be77b0b0ef79eaebc4660657147` (main).
- **Branche créée par GitHub API**, sans commande Git locale. Le commit applicatif final est `52c8d8fadc2ced1649035035e7925472187d983b`, créé et vérifié par M150.
- **Workspace de travail :** environnement M147/M148 courant `/workspace/github__Valarkh__flamquiz`, à conserver. Pas de renouvellement automatique.

## 1. Objectif

Reprendre concrètement le travail d'Identity sans répéter le fetch/checkout qui a bloqué M148. Développer un prototype local isolé et réversible, puis livrer les fichiers par une chaîne GitHub API contrôlée, sans Git local dans le workspace courant.

## 2. Contrôle initial non destructif

Avant tout travail :
- relire protocoles et DEC-027/028/029 ;
- vérifier hostname, boot_id, namespace PID si accessible, workspace, branche/HEAD, état local et ressources ;
- relever zombies, pids.current/pids.max et mémoire ;
- vérifier qu'aucune mission Mistral n'est active ;
- ne pas exécuter `git status`, `fetch`, `checkout`, `pull`, `push`, `reset`, `gc` ou commande pouvant provoquer un lazy fetch. L'état local déjà rapporté par M148 doit être traité comme référence historique, pas comme une preuve du nouvel état ;
- ne pas inspecter/manipuler les packs, reflogs ou objets Git locaux.

Si l'environnement est stable et les ressources faibles, poursuivre. Une hausse modérée des zombies ne bloque pas automatiquement le travail léger. Appliquer les seuils DEC-027.

## 3. Périmètre technique

Examiner statiquement les sources disponibles (HTML main, références M136/M138 et V5 déjà cartographiées) sans les modifier. Ne pas supposer que le HTML racine est la base produit définitive.

Créer un prototype neuf dans un répertoire isolé, par exemple `prototype-local/m149-identity/`, sans modifier les sources applicatives existantes. Le prototype doit :
- définir les contrats Identity indépendants du fournisseur ;
- distinguer l'identité parentale, la famille, les profils enfants et les sessions/appareils ;
- représenter e-mail/mot de passe et Google OAuth/OIDC comme deux méthodes menant au même compte parent après association vérifiée ;
- refuser l'association automatique sur la seule égalité d'adresse e-mail ;
- prévoir connexion, déconnexion, révocation, récupération de compte et restauration serveur de la famille/profils sur nouvel appareil ;
- inclure adaptateurs simulés et données fictives uniquement ;
- tester les cas d'association vérifiée/non vérifiée, mauvais compte, session révoquée, famille isolée, nouvel appareil, cache local vide/ancien et réponses serveur incohérentes ;
- ne pas inventer de stockage de mots de passe, de cryptographie, de politique de session ou d'implémentation OAuth serveur. Décrire les responsabilités qui exigent un backend et laisser des interfaces explicites ;
- ne pas déclarer Google OAuth opérationnel.

Le prototype est une base de conception/test, pas un backend de production ni une authentification sécurisée opérationnelle.

## 4. Livraison sans Git local

La branche distante `vibe/m149-identity-api-20261227` existe déjà et part du SHA main indiqué ci-dessus. Ne pas tenter de la checkout localement.

Mistral doit :
- conserver les sources existantes intactes ;
- produire les fichiers du prototype dans le workspace courant ;
- générer un inventaire des chemins, tailles et SHA-256 ;
- fournir les fichiers comme pièces jointes téléchargeables ou les transmettre de façon permettant à ChatGPT de lire leurs octets/contenus exacts ;
- fournir le rapport et les tests, sans tenter commit/push local.

ChatGPT prendra ensuite en charge la livraison via GitHub API : créer blobs, construire un tree basé sur l'arbre de la branche, créer un commit parenté au HEAD attendu, puis mettre à jour la référence avec contrôle de concurrence. Avant d'écrire, relire le HEAD de la branche et confirmer qu'il correspond au parent attendu. Après écriture, relire les fichiers et vérifier les SHA. Aucun force update, aucun merge, aucune PR automatique.

Si la livraison API ne peut pas garantir le parent attendu, l'intégrité des fichiers ou la protection contre une mise à jour concurrente, ne pas écrire et signaler le blocage.

## 5. Interdictions

- Aucun fetch/checkout/pull/push ou autre opération Git locale.
- Aucun nettoyage, reset, manipulation de packs, kill arbitraire ou intervention PID 1.
- Ne pas modifier le HTML principal, M136/M138, M144/M145 ou le clone M145.
- Aucun secret réel, compte réel, console Google, URI réelle, configuration OAuth réelle, migration de données, déploiement, merge, publication, dépense ou changement d'hébergement.
- Ne pas renouveler l'environnement sauf incapacité réelle à poursuivre en sécurité, après préservation vérifiée et arbitrage du propriétaire.

## 6. Critères d'arrêt

Arrêter les seules opérations concernées si :
- l'environnement révèle des travaux locaux non préservés ou une modification inattendue ;
- les ressources atteignent les seuils DEC-027 ;
- la hausse des zombies devient répétée et s'accélère pendant les tâches lancées ;
- les tests exigent un backend, secret ou compte réel hors périmètre ;
- la chaîne de livraison ne peut pas garantir l'intégrité et la concurrence.

Ne pas transformer un arrêt ciblé en renouvellement automatique de l'environnement.

## 7. Livrables attendus

1. Rapport de contrôle initial/final de l'environnement.
2. Cartographie et justification du point d'intégration.
3. Prototype complet, fichiers et SHA-256.
4. Tests exécutés, résultats et limites.
5. Rapport final distinguant prototype local, fichiers livrés via API, tests simulés et validations non faites.
6. Aucun merge ni déploiement.

**Statut courant : terminée. Voir le résultat final ci-dessous.**

## Résultat final M149 — terminée, livraison réalisée par M150

- **Statut final : terminée.** Le prototype isolé a été créé dans `prototype-local/m149-identity/` avec 16 fichiers sources et `MANIFEST.json`.
- Tests initiaux : **47/47 réussis**. Régression rejouée pendant M151 sur les fichiers inchangés : **47/47 réussis** en 460,865625 ms.
- Branche : `vibe/m149-identity-api-20261227` ; commit livré par M150 : `52c8d8fadc2ced1649035035e7925472187d983b` ; parent : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- Livraison M150 : 18 ajouts vérifiés, archive de 21 755 octets, SHA-256 `e2252cc3ec85cc8327dbb8d942dd29eac149815e9c26551d75abf9eb8a604733`, contenus relus identiques et `main` inchangée.
- Limites : preuve L0/L1 uniquement, Google OAuth non opérationnel, aucun backend réel. La preuve déclarative `currentProof` de M149 est remplacée dans M151, sans modifier cette branche de référence.
- [Rapport M149](../reports/M149-IDENTITY-API-20261227.md) · [Livraison M150](M150-LIVRAISON-GITHUB-M149.md) · [Suite M151](M151-REAUTHENTIFICATION-IDENTITY.md).
