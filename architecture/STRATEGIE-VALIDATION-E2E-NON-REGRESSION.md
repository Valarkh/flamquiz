# Architecture préparatoire — stratégie de validation bout en bout et non-régression

> Proposition non normative. À revalider sur le HEAD réel après M163. Elle vise à réutiliser les tests existants, pas à reconstruire une usine à tests. Aucun choix d'hébergement ou service payant n'est imposé.

## 1. But

Établir une preuve progressive que Flam'Quiz reste utilisable et sûr lorsqu'on assemble les modules :
- authentification parentale, identité Google future et sessions ;
- appareils autorisés et PIN enfant ;
- profils et isolation familiale ;
- quiz photo IA, entraînement, révision et bonus ;
- sauvegarde locale, synchronisation et complétions offline ;
- résultats, étoiles, badges, flamme et progression ;
- export, suppression et restauration ;
- mise à jour/cache et reprise après incident.

La validation doit distinguer clairement tests unitaires, intégration avec dépendances réelles, navigateur réel, appareils physiques et environnement de préproduction. Un build réussi ne prouve pas qu'un parcours fonctionne.

## 2. Niveaux de preuve

| Niveau | Environnement | Ce que cela prouve | Limite |
|---|---|---|---|
| L0 | Statique, schéma, lint, type-check | cohérence syntaxique et structurelle | aucune exécution métier |
| L1 | Tests unitaires Node, ports simulés | règles, validations, idempotence locale | dépendances simulées |
| L2 | Chromium/Playwright réel, IndexedDB et plusieurs onglets | parcours UI, persistance navigateur, reload, concurrence front | backend souvent simulé, pas appareil physique |
| L3 | Supabase Auth + PostgreSQL réels locaux en CI | routes, transactions, RLS/contraintes si exercées, isolation et persistance réelle | pas infrastructure de production ni fournisseur Google/IA réel |
| L4 | Appareils physiques, réseaux réels, préproduction contrôlée | ergonomie mobile, cycle de vie OS, multi-appareils et intégration hébergée | ne vaut que pour appareils/configurations testés |

Ne jamais étiqueter « réel » un test qui remplace la dépendance concernée par un mock. Chaque rapport précise les services réellement utilisés et simulés.

## 3. Inventaire de base existant

À revalider sur la branche de travail :
- L1 runtime : `runtime/test/runtime.test.js` ;
- L1 PIN runtime : `runtime/test/pin.test.js` ;
- L1 PIN backend : `backend/test/pin.test.js` ;
- L1 IA : `backend/test/ai.test.js` ;
- L2 Chromium : `runtime-app/test/pin.e2e.test.js` ;
- L3 : `tests/l3/m160.test.js` ;
- workflow CI L3 : `.github/workflows/m160-pin-l3.yml`.

Le test L2 PIN existant utilise des routes interceptées et un état simulé ; il prouve le comportement navigateur mais pas les transactions backend. Le test L3 utilise Auth et PostgreSQL Supabase locaux via Docker. Conserver ces distinctions dans les rapports.

## 4. Pyramide de tests et responsabilités

### 4.1 L0 — vérifications rapides
- syntaxe de tous les modules JS ;
- validation du schéma SQL et ordre des migrations ;
- build Vite ;
- contrôle des imports/exports, chemins d'assets et liens HTML ;
- recherche automatisée de secrets évidents et configuration publique interdite ;
- validation du manifeste d'assets (images, polices, scripts) ;
- tests de compatibilité des versions Node/npm/Playwright documentées.

### 4.2 L1 — règles métier isolées
Tester les invariants de chaque module avec horloge, stockage, API et fournisseurs injectables :
- identité, association/dissociation et récupération ;
- PIN, verrouillage, réauth et rotation ;
- publication quiz immuable et validation IA ;
- complétion, score serveur, récompenses et idempotence ;
- progression et badges par fixtures ;
- backup/export/suppression/reprise de jobs ;
- redaction et classification des erreurs.

L1 doit être rapide et stable. Ne pas utiliser des attentes temporelles réelles quand une ClockPort permet de contrôler le temps.

### 4.3 L2 — navigateur
Parcours critiques dans Chromium :
- inscription/connexion, reprise session et déconnexion ;
- création famille, création/sélection profils, PIN ;
- enfant lance et termine quiz ;
- passage profil A → B sans fuite de données ni attribution erronée ;
- reload au milieu d'un quiz, reprise ;
- réseau coupé, redémarrage navigateur, retour réseau et sync ;
- deux onglets/appareils simulés avec CAS et opérations dupliquées ;
- export, suppression profil et tombstone ;
- update/cache : nouveau runtime sans réutiliser des assets incompatibles ;
- accessibilité clavier, viewport mobile et erreurs UI.

Séparer les tests UI avec API interceptée des tests L2 qui parlent à un backend L3. Les deux sont utiles, mais ne pas les confondre.

### 4.4 L3 — backend réel local
- migrations depuis base vide et upgrade depuis version précédente ;
- Auth local et sessions/appareils ;
- RLS/contrôle d'accès et isolation entre deux familles ;
- deux profils d'une famille et scope des documents ;
- CAS revision, rollback transaction et concurrence ;
- quiz immutable, score/reward calculés côté serveur ;
- retries idempotents après timeout ;
- PIN et réauth parentale ;
- tombstones, suppression et restauration ;
- backups, hashes et corruption ;
- reprise jobs après crash simulé ;
- requestId et absence de données sensibles dans les logs.

Utiliser données synthétiques dédiées par exécution, noms de test, horloge fixe et nettoyage borné au namespace du test. Aucun test CI ne doit toucher un projet Supabase distant ou des comptes réels.

### 4.5 L4 — validation appareils / préproduction
- Android et iOS représentatifs, tailles d'écran et versions OS supportées ;
- installation, mise à jour, redémarrage forcé, fermeture complète ;
- offline prolongé, changement de réseau, retour réseau ;
- stockage faible/quota, espace insuffisant ;
- deux appareils familiaux autorisés et révocation ;
- notifications et retour d'auth ;
- ergonomie enfant/parent, lisibilité, erreurs compréhensibles ;
- vraie configuration OAuth Google et fournisseur IA uniquement après autorisation et configuration officielle ;
- contrôle de restauration et suppression dans un environnement de préproduction isolé.

Ne pas prétendre avoir couvert tous les appareils avec un seul Android physique.

## 5. Parcours de bout en bout prioritaires

### P0 — intégrité et isolation
1. Parent crée compte/famille et deux profils.
2. Chaque profil n'accède qu'à ses données.
3. PIN et changement de profil préservent l'isolation.
4. Quiz publié, version immuable, complétion et récompense calculées côté serveur.
5. Retry/reload ne double ni tentative ni étoile.
6. Appareil révoqué ne peut plus écrire.
7. Suppression profil/famille ne peut pas être annulée par ancien snapshot.
8. Backup restauré respecte tombstones et isolation.

### P1 — disponibilité et continuité
1. Quiz commencé en ligne, connexion perdue, fermeture/relaunch offline.
2. Session quiz restaurée sur le bon profil.
3. Complétion offline durable, puis sync unique.
4. Conflit de révision résolu sans écrasement silencieux.
5. Session expirée récupérée sans perdre outbox.
6. Fournisseur IA indisponible : message clair et aucune publication partielle.
7. Backend redémarre avec jobs pending et les reprend.

### P2 — expérience et exploitation
- export lisible et vérifiable ;
- aide/diagnostic parental ;
- update/cache et rollback applicatif ;
- accessibilité, performance, chargement images ;
- parcours de récupération de compte et Google OAuth.

## 6. Fixtures et tests de caractérisation

Avant de remplacer une règle legacy :
- capturer des fixtures synthétiques décrivant le comportement historique ;
- inclure les cas limites (plusieurs tentatives, quiz bonus, jours manqués, classes/matières, données legacy) ;
- comparer ancienne logique et nouvelle projection ;
- documenter chaque différence intentionnelle ;
- ne pas utiliser de données réelles d'enfants dans fixtures ou CI.

Pour les 19 badges historiques, la flamme, les révisions et les moyennes par chapitre, créer une fixture de référence par catégorie et comparer les résultats exacts. Si le comportement historique est ambigu, isoler le cas et demander arbitrage plutôt que choisir arbitrairement.

## 7. Fiabilité des tests et CI

- tests déterministes, horloge contrôlée et données isolées ;
- éviter les tests dépendants de l'ordre ou d'attentes arbitraires ;
- Playwright : attendre états observables, pas des délais fixes sauf animation explicitement testée ;
- répéter les scénarios sensibles de concurrence et d'idempotence ;
- conserver traces, screenshots et logs seulement en échec et sans secrets/données enfant ;
- artifacts CI avec rétention minimale documentée ;
- workflows limités aux branches/paths nécessaires et permissions minimales ;
- pas de push automatique de code produit par les tests ;
- annuler les runs redondants sans interrompre une preuve critique déjà en cours ;
- les échecs intermittents sont investigués, jamais masqués par retry illimité ;
- chaque test indique le niveau L0-L4, les dépendances simulées et la preuve.

## 8. Critères de sortie avant bêta privée

La bêta privée avec entourage ne démarre que lorsque :
- parcours P0 passe en L2 et L3 ;
- isolation famille/profil est testée en base réelle locale ;
- PIN et appareils passent les scénarios essentiels ;
- sync/outbox/retry/idempotence ne perdent ni ne doublent les complétions ;
- backup/restauration et suppression/tombstone ont au moins une preuve intégration ;
- erreurs et reprise sont compréhensibles ;
- aucun secret réel dans le client, le dépôt ou les artefacts ;
- aucune vulnérabilité critique connue non traitée ;
- plan de sauvegarde et retour arrière validé ;
- limites restantes et appareils testés sont documentés.

L'ouverture publique est une étape distincte : elle exige validation juridique/confidentialité, monitoring réel, capacité de support, sécurité préproduction, procédures d'incident et arbitrages fournisseurs/hébergement.

## 9. Rapport standard de preuve

Chaque mission doit livrer :
- branche, commit et parent ;
- liste exacte des fichiers modifiés ;
- commandes et environnements utilisés ;
- résultats L0/L1/L2/L3/L4 séparés ;
- nombre de tests passés/échoués/ignorés ;
- tests réels vs mocks et services utilisés ;
- artefacts et rétention ;
- scénarios non testés et risques restants ;
- preuve que `main` n'a pas bougé et qu'aucun déploiement/secret/donnée réelle n'a été touché ;
- décision attendue du propriétaire, si nécessaire.

## 10. Consignes Vibe

- Revalider l'inventaire sur le HEAD courant après M163.
- Réutiliser les workflows et harnesses stables avant d'en créer de nouveaux.
- Ne pas lancer toute la matrice après chaque changement documentaire : exécuter les tests ciblés, puis la suite adaptée au risque.
- Avant une mission, définir critères de réussite, arrêt et niveaux de preuve.
- Toute correction d'un test flaky doit corriger la cause, pas réduire les assertions.
- Ne pas fusionner, déployer ou utiliser des services payants/données réelles sans autorisation explicite.
