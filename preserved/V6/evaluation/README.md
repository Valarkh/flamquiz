# Harnais d’évaluation M152

Ce répertoire contient uniquement les harnais et preuves produits pendant M152. Il ne modifie pas les sources extraites de l’archive.

## Fichiers

- `server-behavior.test.mjs` : exécute le vrai `v6/sync.js` avec SQLite en mémoire et les migrations/fixtures réelles.
- `browser-behavior.test.mjs` : exécute le vrai `v6/browser-adapters.cjs` avec fetch et stockage fictifs.
- `loader.mjs` et `stubs/` : doublures explicites des imports absents de l’archive.
- `d1-sqlite.mjs` : adaptateur minimal `prepare`/`bind`/`run`/`all`/`batch` au-dessus de `node:sqlite`.
- `source-completeness.json` : imports et chemins nécessaires absents de l’archive.
- `results/` : journaux TAP et contrôles d’intégrité.
- `TEST-REPORT.md` : résultats, portée et limites.

## Rejouer

Depuis `preserved/V6/` :

```bash
node --test --test-concurrency=1 --experimental-loader ./evaluation/loader.mjs ./evaluation/server-behavior.test.mjs
node --test --test-concurrency=1 ./evaluation/browser-behavior.test.mjs
```

Node 22 avec `node:sqlite` est nécessaire. Aucune installation ni accès réseau n’est prévu par ces commandes.

## Avertissement

Les doublures ne sont ni le backend V0–V5 manquant, ni Cloudflare D1, ni un navigateur. Les tests `reproduction` confirment un défaut observé ; ils ne valident pas sa correction. Les adaptateurs simulés M149/M151 ne sont pas utilisés ici et ne doivent pas être déployés.
