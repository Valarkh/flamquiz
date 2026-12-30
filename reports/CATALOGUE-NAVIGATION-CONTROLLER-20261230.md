# CATALOGUE NAVIGATION CONTROLLER — validation finale — 30 décembre 2026

## Références

- Branche : `vibe/p9-r6-d-b-ai-generation-634a74`.
- SHA initial : `010b54f5b2b6f71816ca762510663d5268d0668c`.
- SHA final applicatif : `ef6be0cc392bc165022904711bb9530edf7ba35e`.
- CI applicative : run `52663354800`, job `validate` `162976889257`, `success`.
- URL : https://github.com/Valarkh/flamquiz/actions/runs/52663354800

Le SHA et la CI du commit documentaire final sont fournis dans le rapport de livraison final. Ils ne changent pas le code applicatif référencé ci-dessus.

## Objet et fichiers

Le contrôleur compose `catalogue-hierarchy-view.js` et les primitives du catalogue sans remplacer le catalogue canonique ni la progression certifiée.

- `runtime-app/src/catalogue-navigation-controller.js`
- `runtime-app/test/catalogue-navigation-controller.test.js`
- `runtime-app/src/catalogue-hierarchy-view.js`
- `runtime-app/test/catalogue-hierarchy-view.test.js`
- `reports/CATALOGUE-NAVIGATION-CONTROLLER-20261230.md`

## Comportements finaux

- Sélection de niveau unique, de matière rattachée à un niveau unique et de chapitre rattaché à un niveau et une matière uniques.
- Rejet des chemins globaux, incomplets ou ambigus, même lorsque les titres des branches sont identiques.
- Aucune opération globale de matière n'est confondue avec `setSubject` ; aucun mélange silencieux de branches n'est effectué.
- Rejet des matières dupliquées dans un niveau, des chapitres dupliqués dans une matière et des leçons dupliquées visibles.
- Filtres en cascade et réinitialisation des sélections devenues incompatibles.
- Sélection uniquement parmi les leçons visibles et uniques ; compteurs visible/total cohérents.
- Recherche insensible aux accents, espaces internes normalisés et limite de 160 caractères.
- Copies défensives du modèle initial, de `getView()`, des objets transmis à `onChange` et à `onLessonSelect`.
- Conservation de la logique de focus et de sélection du curseur pendant le rendu de la recherche.
- Rejet des clics et événements `input` externes à la racine ; nettoyage des écouteurs au démontage.
- Chemins de rendu incomplets refusés au lieu de filtrer plusieurs niveaux.

## Tests de régression

Commande :

```sh
node --test --test-concurrency=1 \
  runtime-app/test/catalogue-roadmap-primitives.test.js \
  runtime-app/test/catalogue-hierarchy-view.test.js \
  runtime-app/test/catalogue-navigation-controller.test.js
```

Résultat local : **41 tests réussis, 0 échec, 0 skip** :

- primitives : 15 tests ;
- renderer hiérarchique et événements : 10 tests ;
- contrôleur : 16 tests.

Le contrôleur couvre notamment :

- matière présente dans deux niveaux et sélection globale refusée ;
- matière dupliquée dans un même niveau ;
- chapitre dupliqué dans une matière ;
- leçon dupliquée visible ;
- chemins incomplets et chemin valide unique ;
- réinitialisation des filtres dépendants ;
- mutations via `getState()`, `getView()`, `onChange` et `onLessonSelect` ;
- événements hors racine, focus, curseur et démontage.

La CI applicative contient les **41/41** tests ciblés dans son parcours L2 complet de **97/97** tests réussis. Backend L1 : **124/124** ; runtime L1 : **110/110** ; unitaires application : **31/31** ; build Vite : réussi.

Les non-régressions CI sont également vertes : D-B **7/7**, D-B multiprocessus **18/18**, D-A **7/7**, R5 **7/7**, R6-C/R6-B.1 **15/15**, R6-C standard **4/4**, M166 **6/6**, M168 **7/7**, M169 **6/6**, M170 **3 réussites + 1 skip**, Legacy **28 réussites + 1 skip**.

Chromium n'a pas été exécuté localement : 24 bibliothèques système sont absentes, dont `libglib-2.0.so.0`. La preuve Chromium L2 fournie est donc exclusivement celle de la CI GitHub ci-dessus. Le test de focus/curseur reste un test de DOM simulé, pas une validation sur appareil réel.

## Limites explicites

- Le contrôleur n'est pas raccordé à `main.js` ni à l'accueil enfant.
- Aucune génération IA par leçon n'est activée et aucun quiz par leçon n'est créé.
- Le flux réel ne transporte et ne persiste toujours pas le contrat complet `lessonId`/`subjectId` ; validation serveur, idempotence, persistance et réconciliation restent une mission distincte.
- Aucun changement de backend, schéma, quota, progression métier, synchronisation ou workflow.
- Aucune conformité globale P9 n'est déclarée ; L4 et les essais sur appareils réels restent hors périmètre.

## Gouvernance

Travail livré sur la branche existante, sans nouvelle branche, PR, fusion, déploiement, reset ou force push. `main` et `preserved/` sont intacts.
