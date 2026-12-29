# M170-B0 — sondes Supabase anonyme locales

Ces scripts sont des **sondes de vérification**, pas une implémentation du compte invité. Ils n’appellent aucun fournisseur IA, ne contiennent aucun secret et refusent toute URL non loopback. Les identités et adresses utilisées sont synthétiques (`example.test`).

## Fichiers

- `auth-anonymous.probe.mjs` : création anonyme, claims JWT, `getUser()` serveur, conversion e-mail dans les deux modes, stabilité de `user.id`, e-mail existant, usurpation de métadonnées, anciens tokens, sign-out local/global et créations répétées.
- `backend-anonymous.probe.mjs` : enrôlement device avec le backend existant, doublon et concurrence, révocation applicative avec rejeu du JWT, absence des routes invité et inventaire des tables. Ce script révèle notamment si le backend actuel crée `parent_accounts` pour un anonyme ; il ne valide pas pour autant la séparation cible.
- `artifacts/` : sorties JSON expurgées des exécutions locales. Elles ne doivent contenir ni JWT, ni refresh token, ni clé, ni mot de passe, ni photo.

## Préconditions

- Node.js 22 et les dépendances déjà présentes dans `backend` (`@supabase/supabase-js`, `postgres`).
- Supabase CLI 3.8.0, runtime **natif expérimental** écoutant sur `127.0.0.1`. Le runtime Docker de cette version publie sur toutes les interfaces et ne doit pas être utilisé pour ces sondes dans le sandbox.
- Deux répertoires de travail jetables hors du dépôt, par exemple `/tmp/flamquiz-b0-confirm-on` et `/tmp/flamquiz-b0-confirm-off`, chacun contenant `supabase/config.jsonc`.
- Pour la sonde backend uniquement, une copie des migrations **existantes et inchangées** dans le répertoire jetable, puis un reset de cette base jetable. Ne jamais pointer ces commandes vers un projet lié ou distant.

Exemple de configuration à adapter dans chaque copie jetable :

```json
{
  "project_id": "flamquiz-b0-confirm-on",
  "api": { "port": 55421 },
  "db": { "port": 55422, "shadow_port": 55420 },
  "auth": {
    "enable_anonymous_sign_ins": true,
    "email": { "enable_confirmations": true, "double_confirm_changes": false }
  },
  "local_smtp": { "enabled": true }
}
```

Pour le second mode, utiliser des ports différents et `enable_confirmations: false`. Conserver les autres réglages du fichier versionné, notamment `jwt_expiry`, et désactiver les services inutiles.

## Démarrage et variables

Depuis `backend`, avec le CLI local :

```bash
export SUPABASE_EXPERIMENTAL_STACK_ENABLED=1
export SUPABASE_HOME=/tmp/flamquiz-b0-home
export SUPABASE_LOCAL_LISTEN_ADDRESS=127.0.0.1
npx --no-install supabase stack start \
  --runtime native --stack m170b0-confirm-on \
  --workdir /tmp/flamquiz-b0-confirm-on \
  --preparation on-demand --eager --yes
npx --no-install supabase stack status --env \
  --workdir /tmp/flamquiz-b0-confirm-on \
  --stack m170b0-confirm-on --output-format text \
  > /tmp/flamquiz-b0-confirm-on/status.env
chmod 600 /tmp/flamquiz-b0-confirm-on/status.env
```

Le fichier `status.env` contient des identifiants locaux jetables : ne pas le committer ni l’afficher. Dans le shell de test :

```bash
source /tmp/flamquiz-b0-confirm-on/status.env
export SUPABASE_URL="$API_URL"
export SUPABASE_PUBLISHABLE_KEY="$PUBLISHABLE_KEY"
export SUPABASE_SERVICE_ROLE_KEY="$SECRET_KEY"
export DATABASE_URL="$DB_URL"
export MAILPIT_URL="$MAILPIT_URL"
export B0_MODE=confirm-on
```

Pour le backend, appliquer les migrations copiées dans le répertoire jetable :

```bash
npx --no-install supabase db reset --local --no-seed --yes \
  --workdir /tmp/flamquiz-b0-confirm-off \
  --stack m170b0-confirm-off
```

## Exécution

Depuis la racine du dépôt :

```bash
node tests/b0/auth-anonymous.probe.mjs > /tmp/b0-auth-confirm-on.json
B0_MODE=confirm-off node tests/b0/auth-anonymous.probe.mjs > /tmp/b0-auth-confirm-off.json
B0_MODE=confirm-off B0_REPEAT=40 node tests/b0/auth-anonymous.probe.mjs > /tmp/b0-auth-rate.json
B0_MODE=confirm-off B0_REPLAY_DELAY_MS=35000 node tests/b0/auth-anonymous.probe.mjs > /tmp/b0-auth-replay-35s.json
node tests/b0/backend-anonymous.probe.mjs > /tmp/b0-backend.json
```

`B0_REPEAT` est borné à 100 et `B0_REPLAY_DELAY_MS` à 120000. Les scripts affichent uniquement des vues expurgées ; rediriger la sortie vers un fichier puis le relire avant toute publication. Une exécution contre une URL non loopback est refusée.

## Arrêt et destruction

Arrêter puis détruire uniquement les stacks créées pour B0, avec les mêmes `SUPABASE_HOME` et répertoires de travail :

```bash
npx --no-install supabase stack stop --workdir /tmp/flamquiz-b0-confirm-off --stack m170b0-confirm-off --yes
npx --no-install supabase stack destroy --workdir /tmp/flamquiz-b0-confirm-off --stack m170b0-confirm-off --yes
```

Répéter pour `m170b0-confirm-on`. Ne pas utiliser `--all`, ne pas supprimer de volume partagé et ne pas toucher au projet Supabase distant.

## Limite d’interprétation

Les résultats décrivent la version et la configuration locales mesurées. Ils ne prouvent ni les limites du service hosted, ni le comportement des routes invité qui ne sont pas implémentées, ni la conformité P9. Les scénarios bootstrap, niveau/PIN invité, quota de trois générations et registre anti-abus doivent rester marqués **inconnus/non démontrés** tant que B1/B2 ne sont pas autorisés et testés.
