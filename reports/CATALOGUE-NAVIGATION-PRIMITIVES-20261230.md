# Préparation du catalogue natif — 2026-12-30

## Périmètre livré

Deux lots de primitives isolées sont présents sur la branche de travail :

- `runtime-app/src/catalogue-roadmap-primitives.js` : construction de l'arborescence canonique, projection de progression certifiée, recherche, rendu HTML simple, délégation d'événements, résolution exacte leçon/quiz et préparation/attachement du contexte de génération.
- `runtime-app/src/catalogue-hierarchy-view.js` : rendu hiérarchique niveau → matière → chapitre → leçon, filtrage, recherche sans sensibilité aux accents, états accessibles, échappement HTML et délégation d'événements.
- Tests associés dans `runtime-app/test/catalogue-roadmap-primitives.test.js` et `runtime-app/test/catalogue-hierarchy-view.test.js`.

Ces modules restent des briques pures. Ils ne sont pas encore raccordés à l'écran d'accueil ni au flux de génération réel.

## Règles de sûreté fonctionnelle

1. Une progression absente reste explicitement indisponible ; elle n'est pas déduite des caches locaux.
2. Un quiz n'est associé à une leçon que par identifiant canonique exact, jamais par titre ou ressemblance.
3. Les quiz d'un autre profil sont exclus.
4. Le contexte de génération doit résoudre un unique identifiant de leçon dans le catalogue.
5. Le HTML dynamique est échappé et les événements sont délégués avec fonction de nettoyage.

## Contrat de génération : point d'intégration restant

Le registre backend actuel conserve le chapitre et le niveau, mais le flux de génération n'enregistre pas encore `lessonId` et `subjectId` dans le document de quiz. Le contexte préparé côté runtime ne suffit donc pas à établir une association persistante.

Avant de rendre l'entrée « créer un quiz pour cette leçon » disponible dans l'application, il faut faire évoluer ensemble :
- la requête de génération et son empreinte d'idempotence, afin que deux leçons ne partagent pas la même clé de génération avec un contenu autrement identique ;
- la validation serveur des identifiants de catalogue ;
- la publication/version du quiz et le document durable ;
- la restitution/réconciliation de génération ;
- les tests backend, runtime et Chromium.

Ne pas contourner cette étape par un rapprochement sur le titre, ni considérer les métadonnées client comme autoritaires. Le serveur doit valider l'identifiant contre le catalogue canonique et vérifier la cohérence du niveau, de la matière et du chapitre.

## Validation

Commande de test attendue depuis la racine :

```sh
node --test runtime/test/*.test.js runtime-app/test/*.test.js
```

Le premier lot de primitives avait 6 tests locaux réussis avant publication. Le second lot ajoute 7 tests ciblés sur le rendu hiérarchique et les événements. La CI du premier commit était encore en cours lors de la préparation de cette note ; aucune validation CI du second lot n'est revendiquée ici.

## Limites explicites

- Aucun raccordement à `main.js` ni changement du parcours utilisateur.
- Aucun changement au moteur IA, au registre de génération ou au schéma backend.
- Aucun changement de données, quota, progression ou comportement hors ligne.
- Pas de fusion, PR, déploiement, ni modification de `main` ou `preserved/`.

La vérification indépendante devra notamment contrôler le contrat de données du catalogue, les tests, l'absence de régression et la cohérence entre contexte de génération, idempotence backend et persistance.
