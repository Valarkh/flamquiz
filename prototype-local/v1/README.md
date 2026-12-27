# Flam’Quiz — intégration locale V1

Cette V1 est une copie de test strictement locale. Elle ne modifie ni l’application de référence, ni `main`, ni les services distants. Les photos et les réponses IA sont remplacées par des fixtures fictives ; aucun appel à une IA réelle n’est effectué.

## Flux

```text
copie FlamQuiz-vivante.html
  → v1/browser-adapters.cjs
  → v1/worker.js
  → src/repository.js et D1 local
```

L’adaptateur navigateur expose les contrats legacy `sample.json()`, `db.collection()` et `user.id()`. Le Worker V1 ajoute `/api/session`, `/api/documents` et `/api/generations/cancel`, puis délègue les autres routes au Worker V0.

Les résultats et la progression restent dans le document legacy `etoiles`, notamment `stars.log`, les étoiles, les badges, `done` et `seen`. La table V0 `results` n’est pas dupliquée dans ce document : cela éviterait deux sources de vérité et des doubles comptes.

## Base V1

La base de test V1 est créée depuis `v1/migrations/0001_init.sql`. Sa clé `(profile_id, id)` permet à Alice et Bob d’avoir chacun leur document `etoiles`. L’unicité globale des identifiants de quiz est conservée par le repository. Il s’agit d’un schéma neuf pour les fixtures V1, pas d’une migration des données existantes.

Les profils, PIN et quotas sont exclusivement fictifs. `FLAMQUIZ_LEGACY_PROFILE=profile-alice` décrit seulement le mapping temporaire des fixtures legacy ; ce n’est pas un mécanisme d’identification réel.

## Commandes locales

```bash
cd prototype-local
npm install
npx playwright install chromium
npm run db:migrate:v1
npm run db:seed:v1
npm run dev:v1
npm test
```

Sur une machine sans les bibliothèques Chromium, installer aussi les dépendances système recommandées par Playwright. Les tests démarrent leurs propres Worker et bases D1 temporaires sur `127.0.0.1`, puis les arrêtent et suppriment les bases temporaires.

## Tests

- `tests/v1-adapters.test.js` : adaptateurs, Worker, D1, formats historiques, documents arbitraires, quotas, concurrence, annulation, isolation et redémarrage.
- `tests/v1-browser.test.js` : Chromium réel, quiz historique et nouveau quiz, résultats/récompenses, redémarrage du contexte, profils et reprise après erreur.
- `tests/v1-concurrency.test.js` : bouton Retour, annulation proche de l’échéance, réponse serveur tardive, clics rapides et requêtes simultanées avec même clé.
- `tests/v1-browser-restart.test.js` : fermeture et réouverture du processus Chromium complet, puis rejeu et rechargement du quiz.

Les ressources non-loopback sont bloquées dans Playwright. Les tests n’utilisent ni photographie réelle ni donnée d’enfant.

## Limites

- Les snapshots sont initiaux puis invalidés après écriture ; ils ne constituent pas une synchronisation temps réel entre onglets.
- La table normalisée `results` V0 et les tables `progress`/`rewards` ne sont pas synchronisées avec `etoiles` dans cette copie.
- L’annulation compensatoire ne supprime un quiz que s’il est strictement identique à la réponse de génération. Un quiz modifié est conservé.
- Si le backend disparaît pendant l’annulation elle-même, la compensation ne peut pas être garantie ; cette limite doit être traitée avant tout usage réel.
- Les tests sont automatisés dans Chromium ; Safari, mobile, tests manuels et utilisation avec de vraies photos ne sont pas validés.
