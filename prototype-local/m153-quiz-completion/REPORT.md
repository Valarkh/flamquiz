# Rapport de conception et de réalisation M153

## 1. Statut

Prototype isolé terminé au niveau **L0/L1**. Le noyau de fin de quiz hors ligne idempotent et ses tests sont implémentés sans interface et sans intégration applicative. Les références de commit, de parent et de relecture GitHub sont consignées dans le rapport de mission M153 de la branche documentaire.

## 2. Environnement et références

Environnement initial :

- hostname `0ca3c883-3222-4636-a6de-9c697ea1421a` ;
- boot ID `0afb521e-f563-441d-af9f-2807962b8a0e` ;
- namespace PID `pid:[4026532137]` ;
- workspace `/workspace/github__Valarkh__flamquiz` ;
- `main` distant `7c66278daa1d6be77b0b0ef79eaebc4660657147` ;
- documentation initialement lue à `179357e18b10a9c6e4862a8691002a06c5046903`, puis relue à `b71f4569616c39bb9d32efe10b1ebc5defcc5fb8` après détection d’une avance concurrente ; DEC-030/DEC-031 et les documents familiaux nouveaux ont été examinés.

Mesures initiales : 9 zombies, 38/2357 PID, mémoire 227 565 568/4 236 247 040 octets, disque workspace 4 214 784 octets utilisés, uptime 5 645,64 s.

Mesure après les tests et avant livraison : 9 zombies, 37/2357 PID, mémoire 235 765 760/4 236 247 040 octets, disque workspace 4 452 352 octets utilisés, uptime 6 394,87 s. Aucun kill, nettoyage, signal ou intervention sur PID 1. INFRA-010 reste ouverte.

Les 179 fichiers présents au contrôle initial ont été revérifiés inchangés par SHA-256 après développement. Les seuls ajouts workspace sont sous `prototype-local/m153-quiz-completion/`.

## 3. Architecture retenue

Le prototype est neuf et neutre. Il ne modifie ni n’exécute V6. Les enseignements M152 sont traités dans ce nouveau noyau :

- identifiants scopés et empreintes recalculées ;
- dédoublonnage métier par `attemptId`, distinct de `operationId` ;
- autorisation dérivée de la session et catalogue de quiz scopé ;
- calcul serveur du score, des étoiles et de la progression ;
- transaction logique unique pour opération, historique, récompense, projection, révision et reçu ;
- journal de conflits persistant dont l’inscription avance atomiquement la révision sans effet métier partiel ;
- outbox locale transactionnelle avec statuts conservés ;
- restauration serveur read-only avant tout envoi ;
- snapshots monotones, quarantaine et rebase explicite ;
- ACK ciblé par opération et empreintes.

`CONTRACT.md` précise les ports et les garanties requises pour de vrais adaptateurs IndexedDB et backend.

## 4. Invariants démontrés en L1

- Une tentative rejouée ne crée ni second résultat ni seconde récompense.
- Un même `attemptId` avec un contenu différent produit un conflit explicite.
- Une collision `operationId` est typée et ne produit ni erreur brute ni trou de révision.
- Une interruption abandonne tout le brouillon local ou serveur.
- Le client ne peut pas attribuer son score, ses étoiles ou sa progression.
- Les familles et profils sont isolés dans les fixtures, y compris après changement de profil sur installation partagée (DEC-030/DEC-031).
- Le meilleur résultat par quiz et la moyenne à poids égal sont calculés sans les incomplètes.
- Les rewards sont append-only et non régressifs dans le prototype.
- Un snapshot ancien ne remplace jamais un état plus récent.
- Une ancienne outbox est restaurée/rebasée avant envoi.
- Un conflit ou rejet conserve la copie locale.
- Un ACK ne retire que l’opération confirmée.
- Deux onglets et deux appareils simulés ne perdent pas silencieusement leurs opérations.

## 5. Preuves exécutées

- Syntaxe : **6/6**.
- Suite complète : **53/53** — 49 tests comportementaux L1 et 4 contrôles statiques L0.
- Détail : serveur 22/22, hors ligne 17/17, concurrence 6/6, cas additionnels 4/4, statique 4/4.
- Commande : `npm run check && npm test`.
- Journal principal : `results/full-test.tap`.

Aucun test L2/L3/L4 n’a été exécuté. Les files partagées et les copies rollback sont des simulations dans le processus Node, pas une preuve de concurrence distribuée.

## 6. Anomalies et limites

Les défauts reproduits dans V6 par M152 ne sont pas déclarés corrigés dans V6. M153 démontre des réponses dans un prototype distinct, au statut maximal « corrigé — non testé en réel » pour ce nouveau noyau :

- dédoublonnage par JSON complet ;
- résultat arbitraire accepté ;
- collision brute et revendication de révision séparée ;
- snapshots régressifs ;
- ancienne outbox envoyée avant pull ;
- conflit local supprimé ;
- perte d’écritures concurrentes dans la doublure non atomique ;
- récompenses projetées par upsert.

Restent à prouver : IndexedDB natif, transactions D1/backend réel, unicité distribuée, autorisation réelle, concurrence entre isolates, navigateurs et appareils réels. La politique de seuils de stars des fixtures doit être validée métier séparément.

## 7. Préservation et exclusions

Le HTML racine est resté à 227 924 octets avec SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`. M149, M151, M152, M136/M138, M144/M145, `main` et les données réelles n’ont pas été modifiés. Aucune commande Git locale, installation, migration, déploiement, fusion, PR, dépense ou configuration OAuth n’a été effectuée.

## 8. Prochaine étape recommandée

Dans une mission distincte autorisée, implémenter un adaptateur IndexedDB natif utilisant une transaction `readwrite` unique et le tester en L2 avec fermeture et deux onglets réels. Ensuite seulement, qualifier un adaptateur backend transactionnel en L3. Ne pas intégrer ce prototype au HTML actif avant ces preuves et une décision explicite du propriétaire.
