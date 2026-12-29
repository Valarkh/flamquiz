# P9-R6 — Classification des données conservées hors ligne dans le navigateur

**Baseline :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** lecture statique du stockage legacy IndexedDB, des appels `store()`, `saveStars()`, du contrôle `storeSafetyError()` et des tests d'effacement R3 déjà publiés. Aucun profil ni appareil réel utilisé.
**Statut :** cartographie du contenu local et des limites de la protection ; ne modifie pas la décision produit d'un espace invité conservé sans expiration courte.

## 1. Contenu réellement conservé

Le moteur legacy utilise une base IndexedDB par scope utilisateur/profil : `flamquiz-sync-<scope>`, avec deux stores :
- `operations` : snapshots JSON complets, signatures, révisions, statuts de synchronisation, conflits et dates ;
- `meta` : compteur de révision.

Le snapshot est une copie de l'objet métier complet passé à `store(q)`. Les appels observés comprennent notamment :
- `store(stars)` via `saveStars()` : étoiles, progression locale, historique des résultats, badges et états de jeu ;
- `store(quiz)` : quiz et son contenu pédagogique ;
- les documents locaux en attente, confirmés ou en conflit, qui peuvent rester sur l'appareil en cas de perte réseau.

Les entrées d'historique de résultats peuvent contenir score, nombre de questions, type de quiz, niveau, titre tronqué, identifiant de quiz, chapitre, matière et références d'opération. Le journal est borné en nombre/taille dans le code examiné.

Le moteur runtime M164 conserve également l'état de session de quiz en local et le synchronise avec le serveur selon le protocole de session. Les clés exactes et les bases M153/legacy sont recensées dans le document d'inventaire des appels et contrôles R6.

## 2. Contrôle de données sensibles présent

Avant l'enregistrement legacy, `storeSafetyError()` refuse notamment :
- chaînes commençant par `data:image/` ;
- objets File/Blob, ArrayBuffer et vues binaires ;
- propriétés dont le nom contient `password`, `token`, `cookie`, `secret`, `authorization`, `credential` ;
- clés commençant par `file`, `photo`, `image`, `blob`, `buffer`, `arraybuffer`, `bytes` ou `bytearray`, et la clé `auth`.

C'est une protection utile contre l'enregistrement accidentel d'une photo brute ou de secrets dans les documents synchronisés.

## 3. Limite importante : contrôle par forme, pas par contenu

Ce contrôle est un filtre de noms de propriétés et de types, pas une classification sémantique du texte. Il ne peut pas savoir si un titre, une question, une réponse, un nom de profil ou une explication contient accidentellement une adresse, un nom complet ou une information sensible.

Il ne chiffre pas non plus les données au niveau applicatif avant IndexedDB. Les protections éventuelles du disque, du profil navigateur ou du système d'exploitation sont hors du contrôle de cette fonction et n'ont pas été vérifiées.

Il ne faut donc pas présenter `storeSafetyError()` comme une garantie qu'aucune donnée personnelle n'est enregistrée localement.

## 4. Conséquences pour le mode invité et les appareils partagés

La conservation locale durable est cohérente avec la décision validée : l'espace invité ne doit pas expirer automatiquement après quelques jours/semaines, et la progression reste disponible sur le même appareil tant que l'utilisateur ne la supprime pas ou que la politique de conservation annoncée ne s'applique pas.

Cette durabilité implique cependant :
- les personnes ayant accès au même profil navigateur/appareil peuvent potentiellement consulter les données accessibles dans l'application ou le stockage du navigateur ;
- un effacement de profil doit supprimer les opérations locales, snapshots, conflits, sessions et caches du scope concerné, pas seulement la ligne serveur ;
- un changement de famille/profil ne doit jamais exposer le snapshot d'un autre scope ;
- une reconnexion ne doit pas rejouer un snapshot supprimé ou révoqué ;
- une exportation ou sauvegarde locale éventuelle devra être traitée comme une copie supplémentaire.

## 5. Exigences et tests à ajouter

1. Définir un schéma allowlisté des champs autorisés dans chaque type de document synchronisé (profil, progression, quiz, résultat, session) plutôt que dépendre uniquement d'une denylist de noms de propriétés.
2. Tester les valeurs personnelles canaris placées dans chaque champ texte : vérifier ce qui est localement conservé et ce qui est envoyé au backend.
3. Vérifier qu'aucun contenu photo, binaire, JWT, refresh token, PIN ou secret ne peut entrer dans les snapshots, outbox, conflits ou reçus.
4. Vérifier les données réellement présentes dans les deux IndexedDB et les clés localStorage après chaque parcours : création, quiz, offline, reprise, changement profil, conversion, retrait et effacement.
5. Tester deux profils/familles dans le même navigateur et plusieurs onglets : aucune lecture, fusion ou suppression croisée.
6. Tester une suppression pendant que des opérations sont en attente, puis une reconnexion : aucune opération supprimée ne doit être rejouée.
7. Documenter clairement que le stockage navigateur n'est pas un coffre-fort contre un utilisateur ayant accès au profil de l'appareil.
8. Ne pas ajouter de chiffrement local avec une clé disponible au même JavaScript en le présentant comme une protection contre XSS ; cela ne résout pas ce scénario.

## 6. Statuts

- **Déjà décidé :** espace invité durable sur le même appareil, pas d'expiration automatique courte ; perte appareil avant rattachement = perte irrécupérable ; effacement explicite doit nettoyer le scope concerné.
- **Observé :** snapshots JSON complets de documents stars/quiz et opérations offline conservés dans IndexedDB ; filtre local bloque certaines formes de secrets et photos brutes.
- **À renforcer :** allowlists de schéma, tests canaris de contenu, vérification systématique des deux bases et localStorage.
- **À expliquer :** le stockage local est lié à la sécurité de l'appareil et du navigateur partagé.
- **Non démontré :** chiffrement au repos applicatif, résistance à un accès local au profil navigateur, effacement sur d'autres appareils ou navigateurs non testés.

Ce document complète les exigences R3/R5 d'effacement et l'inventaire des clés locales. Il ne remet pas en cause la conservation durable de l'espace invité validée par le propriétaire.
