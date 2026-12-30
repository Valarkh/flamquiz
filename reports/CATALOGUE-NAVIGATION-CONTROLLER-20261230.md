# CATALOGUE NAVIGATION CONTROLLER — 30 décembre 2026

## Objet

Ajouter une couche de contrôle interactive réutilisable au-dessus du rendu hiérarchique du catalogue natif.

## Fichiers

- `runtime-app/src/catalogue-navigation-controller.js`
- `runtime-app/test/catalogue-navigation-controller.test.js`

Le contrôleur compose le rendu et la délégation d'événements déjà présents dans `catalogue-hierarchy-view.js`. Il ne remplace ni le catalogue canonique ni la progression certifiée.

## Comportements couverts

- état de navigation explicite : niveau, matière, chapitre, recherche et leçon sélectionnée ;
- filtres hiérarchiques en cascade, avec remise à zéro des sélections devenues incompatibles ;
- rejet des identifiants absents ou ambigus ;
- recherche insensible aux accents et limite de saisie ;
- sélection d'une leçon uniquement si elle est visible dans le filtre courant ;
- compteurs visibles et total ;
- montage/démontage des écouteurs délégués ;
- conservation du focus et de la sélection du curseur pendant la recherche ;
- callback de sélection de leçon avec l'objet canonique affiché.

## Tests locaux

Commande ciblée :

`node --test runtime-app/test/catalogue-navigation-controller.test.js`

Résultat : 8 tests réussis, 0 échec.

## Limites explicites

- Ce lot ne modifie pas `main.js` et n'active pas encore un nouvel onglet dans l'application.
- Il ne crée, ne modifie et ne supprime aucun quiz.
- Il ne prétend pas résoudre l'association backend `lessonId` / `subjectId` des quiz existants.
- Il ne déclenche aucune génération IA par leçon.
- Il ne modifie ni backend, ni schéma, ni quota, ni progression, ni synchronisation.
- La source de données et le raccordement au parcours enfant restent à intégrer après revue du lot de primitives et validation des contrats.

## Gouvernance

Travail ajouté sur la branche existante `vibe/p9-r6-d-b-ai-generation-634a74`, sans branche préparatoire.
Aucune modification de `main` ou `preserved/`, aucune PR, fusion ou mise en production.
