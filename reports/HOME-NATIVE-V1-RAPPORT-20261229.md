# HOME-NATIVE-V1 — Rapport final

## 1. Livraison

- Dépôt : `Valarkh/flamquiz`.
- Branche imposée et conservée : `integration/progression-hardening-m171-20261229`.
- Base exacte : `623cb1d1604f5cee833d27a916a98856a857c854`.
- Commit applicatif, tests et CI : `60ae63fbfb18e5ed6579d04895a28271ca09f8d7` (`feat(runtime-app): add native child home`).
- Correctif de robustesse du test d’isolation du canal : `75f41209d91cfa4466f338df56f7ef584652911a` (`test(runtime-app): stabilize session channel isolation proof`).
- HEAD applicatif validé par la CI dédiée : `75f41209d91cfa4466f338df56f7ef584652911a`.
- Le présent rapport et les captures forment un commit documentaire distinct. Le SHA du HEAD final après ce commit est communiqué dans la livraison de clôture.
- Aucun PR, merge ou déploiement. Aucune nouvelle branche de mission créée.

L’accueil natif est implémenté et testé dans le périmètre décrit ci-dessous. Cette livraison ne déclare ni la conformité P9, ni la disponibilité de la création par photo, ni une validation sur appareils physiques.

## 2. Architecture réalisée

### Accueil et navigation natifs

`runtime-app/src/main.js` affiche désormais directement :

- le profil actif, son nom et son niveau enregistré ;
- les actions existantes de changement de profil et de réglage PIN ;
- la navigation `Accueil`, `Mes quiz / Révisions`, `Progression` ;
- la mascotte Flamme, les étoiles, les badges, les leçons explorées/maîtrisées et la série quotidienne ;
- les quiz réellement enregistrés dans les documents du profil, regroupés par matière lorsque cette métadonnée existe ;
- la reprise ou le rejeu d’un quiz, les états de chargement, d’indisponibilité et de dernière synchronisation.

L’iframe historique n’est créée qu’au lancement ou à la reprise d’un quiz, avec `native=1`. Elle est détruite au retour à l’accueil. L’ancien accueil de l’iframe n’est plus affiché en mode natif. Les modules `prototype-local` n’ont pas été supprimés.

### Source de vérité et caches

Le nouveau module `runtime-app/src/native-home.js` :

- lit exclusivement `snapshot.data.progression` pour les récompenses affichées ;
- ne lit jamais `stars.total`, `stars.flame` ou les anciens compteurs locaux comme source de progression ;
- exclut les documents `etoiles` et `session-quiz` de la liste des quiz ;
- valide le schéma, les compteurs, les badges, la flamme, les documents, les questions, les réponses et les `choiceIds` ;
- refuse les documents d’un autre profil et les incohérences d’identifiant ;
- conserve les dernières projections certifiées dans `flamquiz.certified-progression.<profileId>` ;
- conserve les derniers quiz synchronisés dans `flamquiz.native-quizzes.<profileId>` ;
- refuse les révisions ou horodatages périmés et les caches mal formés ;
- distingue projection fraîche, dernière projection certifiée synchronisée et projection indisponible. En l’absence de projection exploitable, des tirets et un message explicite sont affichés, pas des zéros fictifs.

Le catalogue pédagogique historique n’est pas recopié dans une seconde source de données. Aucun contenu de catalogue non extrait n’a été inventé.

### Sauvegarde, reprise et complétion

Les mécanismes existants sont conservés :

- store de session M164, copie locale, CAS et reprise à la question exacte ;
- synchronisation et outbox M169, y compris le marqueur `cleared` après une complétion hors ligne ;
- pont de complétion et projection certifiée M153/M165 ;
- isolation du profil lors d’un changement de profil, d’une déconnexion ou d’un rechargement ;
- réglages PIN et contrôles parentaux existants.

Une erreur de polling pendant un quiz natif actif affiche un avertissement sans quitter artificiellement la partie. Les sauvegardes restent sérialisées et attribuées au profil d’origine.

## 3. Protocole de démarrage du lecteur

`runtime/src/session-protocol.js` conserve l’enveloppe M164 `v:1` et ajoute :

- `SESSION_START_VERSION = 1` ;
- les messages `START`, `HOME` et l’indicateur `HELLO { ready }` ;
- un `startId` obligatoire pour `START` ;
- la validation de 1 à 50 questions, des métadonnées, des choix, des réponses, des explications et des `choiceIds` ;
- le refus des choix équivalents, des identifiants dupliqués, des profils étrangers, des mauvaises origines/sources et des commandes actives ou rejouées ;
- la conservation des identifiants de choix lors du démarrage.

Le validateur inline de `runtime-app/public/legacy/index.html` a été aligné sur les types et limites du contrat parent pour `START` et `RESUME`. Un test Chromium envoie directement un `START` aux choix numériques invalides à la vraie iframe : il est refusé ; un `START` valide ultérieur est accepté.

Les longueurs 1, 4 et 8 questions sont testées au niveau protocole. Cela ne constitue pas un nouveau test de génération adaptative M171 et ne modifie aucun contrat de génération.

## 4. Fichiers livrés

### Application et protocole

- `.github/workflows/home-native-v1.yml` — nouveau workflow dédié.
- `runtime-app/public/legacy/index.html`.
- `runtime-app/src/main.js`.
- `runtime-app/src/native-home.js` — nouveau.
- `runtime-app/src/styles.css`.
- `runtime/src/session-protocol.js`.

### Tests

- `runtime/test/session-protocol.test.js`.
- `runtime-app/test/unit/native-home.test.js` — nouveau.
- `runtime-app/test/home-native.e2e.test.js` — nouveau.
- `runtime-app/test/integrated/m166.e2e.test.js`.
- `runtime-app/test/integrated/m169.e2e.test.js`.
- `runtime-app/test/m163-game.e2e.test.js`.
- `runtime-app/test/m164-session.e2e.test.js`.
- `runtime-app/test/m165-1-certified.e2e.test.js`.
- `runtime-app/test/m165-progression.e2e.test.js`.
- `runtime-app/test/m167-visual.e2e.test.js`.
- `runtime-app/test/pin.e2e.test.js`.
- `runtime-app/test/runtime-app.e2e.test.js`.

### Rapport et captures

- `reports/HOME-NATIVE-V1-RAPPORT-20261229.md`.
- `reports/artifacts/home-native-v1/mobile-360x640.png`.
- `reports/artifacts/home-native-v1/desktop-1280x800.png`.

Aucun fichier de `backend/`, `preserved/`, `runtime/src/runtime.js` ou `runtime/src/p9-gate.js` n’est modifié. Aucune migration SQL, aucun changement de quota, de règles P9, d’Auth, d’outbox ou de contrat IA n’est introduit.

## 5. Résultats de vérification

Les nombres ci-dessous sont les compteurs TAP, sous-tests inclus. Tous les résultats finaux indiqués ont zéro échec, zéro skip, zéro test annulé et zéro todo.

| Niveau | Périmètre | Local | CI dédiée finale |
|---|---|---:|---:|
| L1 runtime | Suite runtime complète, dont protocole | 92/92 | 92/92 |
| L1 backend | Suite unit backend complète | 165/165 | 165/165 |
| L1 application | `runtime-app/test/unit/*.test.js` | 38/38 | 38/38 |
| L2 Chromium | Suite applicable sélectionnée | 29/29 | 29/29 |
| L3 réel | M160/M163/M164/M165/M165.1/M165.1.1/M168, M171 et AI hardening | 33/33 | 33/33 |
| L3 intégré Chromium | M166 + M169 avec backend, Auth et PostgreSQL réels | 12/12 | 12/12 |
| L4 | Appareils physiques et autres navigateurs | Non exécuté | Non exécuté |

Précisions de comptage :

- les 165 tests backend locaux comprennent 138 tests de premier niveau ;
- les 33 tests L3 comprennent 10 tests de premier niveau et 23 sous-tests M168/M171/AI hardening ;
- M166 compte 6 tests ; M169 compte 6 résultats TAP, dont 5 sous-tests et leur test parent ;
- le protocole de session compte 10/10 tests dans la suite runtime, avec les longueurs 1, 4 et 8 ;
- le build Vite final transforme 71 modules ; les quatre scripts inline du lecteur passent `node --check`.

### CI et artefacts inspectés

- [RUN HOME-NATIVE-V1 final — 52623213488](https://github.com/Valarkh/flamquiz/actions/runs/52623213488) : succès sur `75f41209d91cfa4466f338df56f7ef584652911a`, job `validate` en 2 min 11 s.
- [CI Progression and runtime hardening — 52623213338](https://github.com/Valarkh/flamquiz/actions/runs/52623213338) : succès des jobs `backend-boundaries` et `runtime-config` sur le même HEAD.
- Artefact `home-native-v1-proof` téléchargé et inspecté : `app-l1.tap`, `backend-l1.tap`, `runtime-l1.tap`, `chromium-l2.tap`, `l3.tap`, `integrated-m166.tap`, `integrated-m169.tap` et les deux captures PNG.
- Les captures produites par la CI ont aussi été inspectées : profil, progression, navigation, quiz et mention P9-R6-D-B visibles ; aucun débordement horizontal ou chevauchement détecté.

Le workflow est reproductible depuis `.github/workflows/home-native-v1.yml`. Elle utilise une stack Supabase native jetable, des URL loopback, des données synthétiques et aucun fournisseur IA réel. Les variables et logs de démarrage contenant des clés ne sont pas imprimés ni joints aux artefacts.

### Échec initial et correction, sans masquage

Le premier run [52622376489](https://github.com/Valarkh/flamquiz/actions/runs/52622376489) a échoué à l’étape Chromium avec 28/29 réussites : le test d’isolation du canal prenait son compteur de référence pendant l’activité de sauvegarde initiale. Les étapes L3 n’ont pas été atteintes dans ce run.

Le commit `75f41209d91cfa4466f338df56f7ef584652911a` corrige uniquement le test :

- attente d’une fenêtre stable de 300 ms avant le compteur de référence ;
- conservation de l’assertion « zéro nouvelle écriture après les messages forgés » ;
- ajout du détail des écritures inattendues en cas d’échec ;
- vérification que le quiz légitime reste actif.

Cinq exécutions locales consécutives du fichier M164 ont ensuite réussi, soit 30/30, avant le run CI final vert. Des attentes `data-source="fresh"` ont également été ajoutées aux assertions de projection pour ne plus lire l’état transitoire `loading` affiché avec des tirets ; les valeurs métier attendues sont inchangées.

## 6. Scénarios effectivement prouvés

### L2 Chromium

Les 29 tests couvrent notamment :

- arrivée sur l’accueil natif sans iframe initial ;
- profil, niveau, progression serveur et refus des valeurs locales forgées ;
- liste des quiz, lancement réel, sauvegarde, reprise à la bonne question, fin et retour ;
- rechargement avec API indisponible et utilisation du cache certifié validé ;
- changement de profil sans fuite de quiz ou de progression ;
- refus d’un `START` mal formé dans la vraie iframe ;
- reprises M164, abandon sans résurrection, messages forgés ignorés ;
- projection M165, opérations en attente distinctes des récompenses ;
- PIN, changement de niveau, contrastes, illustrations et `prefers-reduced-motion` ;
- absence de débordement horizontal à 360 px et absence d’erreur JavaScript dans les parcours dédiés.

### L3 avec Auth/PostgreSQL réels

Les suites réelles vérifient :

- cycle PIN et isolation inter-familles M160 ;
- complétion, idempotence et reprise M163 ;
- persistance, fraîcheur, CAS et attribution des sessions M164 ;
- projection certifiée M165, badges permanents et révisions atomiques M165.1/M165.1.1 ;
- registre IA M168, quotas, reprise, réconciliation, isolation et confidentialité, avec fournisseur simulé à sa frontière ;
- nombres variables de questions M171 et refus combinés du durcissement IA, sans double débit ;
- parcours intégrés M166 : second contexte Chromium, hors ligne réel, resynchronisation, idempotence et anti-falsification ;
- parcours M169 : coupure en plein quiz, complétion hors ligne, outbox durable et absence de résurrection sur second appareil.

Certains tests L3 historiques déclarent un stockage local en mémoire : ils ne sont pas présentés comme des preuves navigateur. Les parcours M166/M169 utilisent, eux, Chromium et IndexedDB réels. Aucun mock n’est substitué à Auth ou PostgreSQL dans les preuves L3 revendiquées.

## 7. Captures locales finales

Les captures sont des `fullPage` obtenues avec les viewports demandés :

- [Mobile — viewport 360 × 640](artifacts/home-native-v1/mobile-360x640.png), image full-page 360 × 1505, SHA-256 `d9febe18fe55a532a05ef25e61e11c6ab628df7cc1031ca732bf3856a2b5c1f3`.
- [Desktop — viewport 1280 × 800](artifacts/home-native-v1/desktop-1280x800.png), image full-page 1280 × 1179, SHA-256 `b17db3a744f6075325d50af74c6a9e59cb5fee698d0e6a3afda8dd4b639ec157`.

Inspection visuelle locale et CI : aucun clipping horizontal, débordement, chevauchement ou contenu dupliqué. La hauteur mobile full-page provient de l’empilement normal des cartes.

## 8. Exclusions et limites restantes

1. **Création photo indisponible.** L’accueil affiche `En attente de revue et de l’intégration de P9-R6-D-B.` Aucun appel de génération, de quota ou de réconciliation IA n’est déclenché par ce nouvel accueil ; les tests dédiés vérifient un compteur d’appels IA égal à zéro. La récupération des anciennes générations et le quota restent à raccorder lors d’une mission ultérieure.
2. **Ancien test photo exclu.** `runtime-app/test/p9-r2-photo.e2e.test.js` est explicitement exclu de la suite L2 applicable : 4 tests de premier niveau, 9 résultats TAP avec sous-tests. Il exige l’ancien parcours opérationnel que cette mission laisse en attente. La suite non filtrée n’est donc pas déclarée verte.
3. **M168 intégré photo non exécuté.** Le parcours Chromium intégré de création photo n’est pas utilisé pour contourner cette indisponibilité. En revanche, les tests L3 backend/runtime M168, M171 et AI hardening sont bien exécutés avec fournisseur simulé, comme non-régression.
4. **Rechargement totalement hors ligne non résolu.** Le test L2 « API indisponible » conserve le shell servi par Vite et coupe les API ; ce n’est pas une coupure de tout le réseau. Le diagnostic M169 réel confirme qu’un rechargement alors que tout le réseau est coupé échoue avec `ERR_INTERNET_DISCONNECTED`, faute de service worker. La copie locale, la reprise et la resynchronisation après rétablissement sont prouvées ; le shell rechargeable hors ligne ne l’est pas.
5. **L4 non exécuté.** Aucun appareil physique, autre navigateur ou système d’exploitation alternatif n’est validé. Les seconds appareils de M166 sont des contextes Chromium indépendants, pas des appareils physiques.
6. **Finition et catalogue.** La finition esthétique complète reste à revoir. Seuls les quiz réellement enregistrés sont présents ; aucun catalogue historique non extrait n’est inventé.
7. **Portée P9.** Aucun choix juridique, consentement, finalité ou durée de conservation n’est introduit. Cette mission ne valide pas P9 et ne modifie pas P9-R6-D-B.

## 9. Intégrité et clôture technique

Vérifications effectuées à la rédaction du présent rapport :

- `main` distant inchangé : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- `vibe/p9-r6-d-b-ai-generation-634a74` distant inchangé : `667bf95f422fa66a04615fe1ed1c4c8f0c0ba022`.
- Branche cible distante au HEAD applicatif : `75f41209d91cfa4466f338df56f7ef584652911a`.
- Diff vide sur `preserved/`, `backend/`, `runtime/src/runtime.js` et `runtime/src/p9-gate.js` depuis la base.
- `gh pr list --head integration/progression-hardening-m171-20261229` : aucun PR.
- Ports `4173`, `43229`, `43330`, `54321`, `54322` et `54324` fermés (`connect_ex = 111`) ; aucun processus de test actif et aucun `runtime-config.json` ou lock Supabase résiduel. Des entrées zombie héritées du sandbox restent visibles, sans processus actif ni listener associé.
- À la rédaction, seuls le présent rapport et les deux captures sont ajoutés pour le commit documentaire. La correspondance HEAD local/distant et la propreté de l’arbre après ce commit sont vérifiées dans la livraison de clôture.

Aucun secret réel, aucune dépense, aucun fournisseur IA réel, aucun merge et aucun déploiement.
