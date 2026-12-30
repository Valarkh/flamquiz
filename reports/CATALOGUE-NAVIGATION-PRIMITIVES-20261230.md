# Catalogue natif — corrections et validation finale — 2026-12-30

## Références de livraison

- Branche : `vibe/p9-r6-d-b-ai-generation-634a74`.
- SHA initial : `010b54f5b2b6f71816ca762510663d5268d0668c`.
- SHA final applicatif : `ef6be0cc392bc165022904711bb9530edf7ba35e`.
- Commit applicatif : `fix(catalogue): enforce canonical navigation contracts`.
- CI applicative : run `52663354800`, job `validate` `162976889257`, conclusion `success` sur `ef6be0cc392bc165022904711bb9530edf7ba35e`.
- URL CI : https://github.com/Valarkh/flamquiz/actions/runs/52663354800

Le commit documentaire qui actualise ce rapport est validé séparément ; le rapport de livraison final donne son SHA et sa CI. Le code applicatif documenté ici est exactement celui du SHA `ef6be0cc…`.

## Fichiers modifiés

- `runtime-app/src/catalogue-roadmap-primitives.js`
- `runtime-app/test/catalogue-roadmap-primitives.test.js`
- `runtime-app/src/catalogue-hierarchy-view.js`
- `runtime-app/test/catalogue-hierarchy-view.test.js`
- `runtime-app/src/catalogue-navigation-controller.js`
- `runtime-app/test/catalogue-navigation-controller.test.js`
- `reports/CATALOGUE-NAVIGATION-PRIMITIVES-20261230.md`
- `reports/CATALOGUE-NAVIGATION-CONTROLLER-20261230.md`

Aucun contrat backend/runtime, workflow ou fichier de `main.js` n'a été modifié.

## Corrections livrées

### Résolution canonique commune

- Un analyseur commun alimente la construction de l'arbre, la création du contexte et la résolution des quiz.
- Les leçons incomplètes, invalides, dupliquées, ambiguës ou contradictoires sont exclues ; aucune ne peut produire `ready`.
- Les statuts distinguent `invalid_lesson_id`, `invalid_lesson`, `unknown_lesson` et `ambiguous_lesson`.
- Les 56 leçons de `backend/src/lesson-catalogue.js` sont acceptées par les trois API avec leurs métadonnées réelles.
- Aucun matching par titre n'est introduit.

### Alias et libellés

- Tout alias présent doit être une chaîne valide, non vide, sans espace superflu et sans contradiction avec les autres alias.
- Les identifiants ne sont plus trimés silencieusement.
- Les alias de titres et libellés doivent être cohérents, y compris entre les entrées d'un même nœud hiérarchique.
- Les alias mal typés ne sont plus ignorés.

### Profils

- `resolveCatalogueLessonQuizzes` et `attachCatalogueGenerationContext` appliquent le même format d'identifiant que le validateur runtime natif : `[A-Za-z0-9._:-]{1,128}`.
- Les profils absents, nuls, vides, malformés, avec espaces ou étrangers sont refusés.
- Le backend conserve la validation UUID et l'autorisation réelle ; ce contrôle local ne les remplace pas.

### Progression certifiée

- Le catalogue canonique complet est analysé sans filtre avant la validation de la progression.
- Une snapshot certifiée doit contenir exactement une entrée valide pour chaque leçon attendue.
- Les snapshots vides, partielles, avec identifiants inconnus/dupliqués/invalides, statuts malformés ou métadonnées contradictoires sont `unavailable`.
- Les booléens, compteurs entiers positifs et relations de statut sont validés sans changer la sémantique backend.
- Le filtre de niveau est appliqué après validation. La progression complète des 56 leçons reste certifiée dans les vues `6e` (33 leçons) et `Seconde` (23 leçons).
- Une progression invalide expose uniquement `unavailable`, sans inventer `notStarted`.

### Recherche, rendu et événements

- La normalisation partagée ignore les accents et réduit les espaces internes à une seule espace, avec suppression des espaces extrêmes.
- La limite de saisie du contrôleur reste de 160 caractères.
- Les renderers refusent les chemins de filtre incomplets au lieu de mélanger des branches.
- Les événements `input` externes à la racine sont ignorés, comme les clics.
- L'échappement des textes et attributs est conservé.

## Résultats des sondes initialement défaillantes

| Sonde initiale | Résultat final vérifié |
|---|---|
| Alias `lessonId: "l1"`, `id: "l2"` | Arbre invalide, contexte refusé, quiz `invalid_lesson`, jamais `ready` |
| Leçon plate `{ lessonId: "l1" }` | `invalid_lesson` dans les trois décisions de résolution |
| `profileId: "bad profile"` | `invalid_profile` |
| `id: 42`, identifiant avec espaces, titres contradictoires | Entrée rejetée, `invalidCount: 1` |
| Progression complète filtrée sur `6e` | `certified`, 33 leçons |
| Progression partielle ou vide | `unavailable`, aucun `notStarted` inventé |
| `setSubject("Maths")` sans niveau | `false` ; aucun mélange `6e`/`Seconde` |
| Chemin valide `6e / Maths / Nombres et calculs` | Accepté, 4 leçons visibles |
| Matière, chapitre ou leçon dupliqués | Sélection refusée |
| Mutation via `getView()`, `onChange`, `onLessonSelect` | Modèle source et vues suivantes inchangés |
| `input` hors racine | Ignoré ; écouteurs supprimés au démontage |
| `comparer   les` | 1 leçon visible, recherche accentuée conservée |
| Injection HTML via catalogue ou recherche | Balises échappées, aucune balise active produite |

## Validation locale

Commande ciblée :

```sh
node --test --test-concurrency=1 \
  runtime-app/test/catalogue-roadmap-primitives.test.js \
  runtime-app/test/catalogue-hierarchy-view.test.js \
  runtime-app/test/catalogue-navigation-controller.test.js
```

Résultat : **41 tests réussis, 0 échec, 0 skip** :

- primitives : 15 tests ;
- renderer hiérarchique et événements : 10 tests ;
- contrôleur : 16 tests.

Autres vérifications locales :

- Backend L1 : **124/124** ;
- Runtime L1 : **110/110** ;
- Tests unitaires application : **31/31** ;
- Checks backend/runtime : réussis ;
- Build Vite : réussi, 74 modules ;
- `git diff --check` : réussi.

Chromium n'a pas été exécuté localement : 24 bibliothèques système sont absentes, dont `libglib-2.0.so.0`. Aucune suite Chromium locale n'est déclarée comme exécutée.

## Validation CI applicative

Run `52663354800` sur `ef6be0cc392bc165022904711bb9530edf7ba35e` : **success**.

- Chromium L2 : **97/97**, incluant les **41/41** tests ciblés ;
- Backend L1 : **124/124** ;
- Runtime L1 : **110/110** ;
- Unitaires application : **31/31** ;
- D-B : **7/7** ; D-B multiprocessus : **18/18** ;
- D-A : **7/7** ; R5 : **7/7** ;
- R6-C/R6-B.1 : **15/15** ; R6-C standard : **4/4** ;
- M166 : **6/6** ; M168 : **7/7** ; M169 : **6/6** ;
- M170 : **3 réussites + 1 skip** ;
- Legacy : **28 réussites + 1 skip**.

Les artefacts TAP ont été téléchargés et comparés aux tests locaux : les 41 noms de tests ciblés sont tous présents dans le TAP L2 de la CI.

## Limites restantes

- Le contrôleur demeure non raccordé à `main.js` et à l'accueil enfant.
- La génération IA par leçon demeure désactivée et aucun quiz par leçon n'est créé.
- `runtime/src/runtime.js` n'envoie toujours pas `lessonId`/`subjectId` et `backend/src/ai-generations.js` ne les persiste toujours pas dans le document. Validation serveur, empreinte d'idempotence, persistance et réconciliation restent une mission distincte.
- Le focus et le curseur sont couverts par un DOM simulé, pas par un essai sur appareil réel.
- L4 et les essais sur appareils réels restent hors périmètre.
- Aucune conformité globale P9 n'est déclarée.
- `main` et `preserved/` sont intacts ; aucune PR, fusion, déploiement, suppression de branche, reset ou force push n'a été effectué.
