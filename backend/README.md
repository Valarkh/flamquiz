# Backend Flam’Quiz — API Node

Ce backend est l’API Node actuellement intégrée au runtime Flam’Quiz. Il constitue une reconstruction indépendante du backend historique M159 ; il ne s'agit pas d'une récupération des fichiers locaux Vibe perdus.

## Stack cible

- Node.js 22+
- Supabase local : Auth e-mail/mot de passe et PostgreSQL
- API HTTP Node : `127.0.0.1` par défaut en local ; `HOST` configurable pour l'interface réseau de l'hébergeur
- PostgreSQL direct depuis le serveur uniquement
- Schéma métier privé `flamquiz`, non exposé par PostgREST
- Google OAuth désactivé
- Aucune donnée familiale réelle

## Configuration

La configuration Supabase locale se trouve dans `supabase/config.jsonc`. Ce fichier est nouvellement écrit pour cette reconstruction. Il active actuellement les confirmations email (`enable_confirmations: true`), désactive Google OAuth et le liaisonnement manuel, et désactive les services non nécessaires aux tests. Ce réglage local ne préjuge pas de la politique à appliquer en préproduction.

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

Pour le serveur HTTP, `PORT` est fourni par la plateforme et `HOST` définit l'interface d'écoute. En local, l'absence de `HOST` conserve `127.0.0.1`. Dans un conteneur ou un hébergement derrière proxy, configurer `HOST=0.0.0.0` si l'hébergeur l'exige. Ne jamais exposer directement le port sans HTTPS/proxy et règles réseau.

Le serveur intercepte `SIGTERM` et `SIGINT` : il cesse d'accepter de nouvelles connexions, attend la fermeture HTTP, puis ferme le pool PostgreSQL. L'arrêt est idempotent (plusieurs signaux ne déclenchent pas plusieurs fermetures) et une erreur de fermeture est remontée avec un code de sortie non nul. La sonde publique `/health` renvoie uniquement un état minimal (`ok` et identifiant de service) ; les compteurs internes ne sont pas inclus dans la réponse.
## Secrets

Les clés locales Supabase sont des secrets d'environnement. Ne jamais les committer, afficher dans les logs, renvoyer dans les réponses HTTP ou inclure dans les artefacts TAP. La clé service-role reste uniquement côté serveur.

## Portée de cette étape

Le backend vise à démontrer avec de vraies instances locales Auth et PostgreSQL : isolation de familles/profils, enrôlement et révocation d'appareils, calcul de score serveur, atomicité, CAS, révisions DEC-035, idempotence, détection des collisions, reçus durables, snapshots et rollback.

Les récompenses utilisent des seuils de fixture de test seulement. Cette reconstruction ne déploie rien et ne migre aucune donnée réelle.
