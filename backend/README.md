# Backend M159 — reconstruction indépendante

Ce backend est une nouvelle implémentation sur la branche `recovery/m159-independent-20261228`. Il ne s'agit pas d'une récupération des fichiers locaux Vibe perdus.

## Stack cible

- Node.js 22+
- Supabase local : Auth e-mail/mot de passe et PostgreSQL
- API HTTP Node limitée à `127.0.0.1` en environnement de test
- PostgreSQL direct depuis le serveur uniquement
- Schéma métier privé `flamquiz`, non exposé par PostgREST
- Google OAuth désactivé
- Aucune donnée familiale réelle

## Configuration

La configuration Supabase locale se trouve dans `supabase/config.jsonc`. Ce fichier est nouvellement écrit pour cette reconstruction. Il reprend les décisions connues (projet isolé, email confirmations off pour les tests locaux, Google/manual linking off et services non nécessaires désactivés), mais ne prétend pas reproduire le fichier Vibe original.

La configuration doit être validée par la version CLI épinglée avant tout démarrage :

```sh
npx supabase config validate
```

## Démarrage local

Depuis ce dossier :

```sh
npm install
npx supabase start
npx supabase status
npm run check
npm run test:unit
npm run test:l3
```

Le runner L3 doit lire les paramètres de connexion fournis par `supabase status` sans les imprimer. Il doit refuser tout hôte non local et toute URL de base de données non locale.

## Secrets

Les clés locales Supabase sont des secrets d'environnement. Ne jamais les committer, afficher dans les logs, renvoyer dans les réponses HTTP ou inclure dans les artefacts TAP. La clé service-role reste uniquement côté serveur.

## Portée de cette étape

Le backend vise à démontrer avec de vraies instances locales Auth et PostgreSQL : isolation de familles/profils, enrôlement et révocation d'appareils, calcul de score serveur, atomicité, CAS, révisions DEC-035, idempotence, détection des collisions, reçus durables, snapshots et rollback.

Les récompenses utilisent des seuils de fixture de test seulement. Cette reconstruction ne déploie rien et ne migre aucune donnée réelle.
