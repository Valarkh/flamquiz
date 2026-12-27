# M145 — Rapport final de récupération V6

- **Date :** 27 décembre 2026.
- **Statut : BLOCKED.**
- **Objectif atteint :** localisation et provenance de la source V6 établies, archive binaire identifiée et intégrité de l'archive vérifiée.
- **Objectif non atteint :** aucune copie dans `preserved/V6/`, aucun manifeste central, aucun commit/push d'archive.
- **Portée :** rapport retranscrit à partir du rapport final Mistral communiqué par le propriétaire. Les tableaux d'inventaire transmis dans la conversation sont aplatis/désalignés ; les valeurs individuelles de SHA-256 des fichiers internes ne sont donc pas recopiées comme données fiables.

## 1. Résultat synthétique

La phase A est aboutie : Mistral a retrouvé et vérifié la source archivée V6 dans le commit d'archive du dépôt. Les phases B et C n'ont pas été exécutées après un incident de ressources. Aucun worktree de récupération, copie, manifeste, staging, commit ou push n'a été créé.

M144 est restée arrêtée/BLOCKED. Son worktree n'a pas été consulté ni modifié.

## 2. Workspace source et état Git

- Workspace : `/workspace/github__Valarkh__flamquiz`.
- Branche initiale et finale lue directement dans les refs : `vibe/m115-mises-a-jour-transparentes-b6438e`.
- HEAD initial et final : `c220474b60c64762441b8e0c368f0062a5e4be74`.
- Status initial : `git status --porcelain=v2 --branch --untracked-files=all`.
- Taille : 24 789 octets ; 395 lignes ; SHA-256 `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`.
- Contenu résumé : 389 chemins non suivis, quatre changements suivis, deux en-têtes.
- **Status final non recapturé** afin de ne pas aggraver l'incident Git. L'identité complète du working tree final n'est donc pas certifiée.
- Aucune écriture volontaire dans les fichiers source n'est rapportée. En revanche, un fetch paresseux déclenché par `ls-tree` a écrit six nouveaux packs dans `.git/objects/pack/`. Le workspace ne peut donc pas être qualifié d'absolument inchangé au niveau du répertoire Git interne.

## 3. Provenance de la source V6

Les pistes historiques suivantes n'ont pas été retrouvées dans les refs locales bornées :
- `vibe/restore-v6-ab27fb` ;
- `vibe/sync-v6-236795` ;
- checkpoint `9028840…` ;
- répertoire `prototype-local` dans le périmètre local inspecté ;
- anciens chemins `/home/appuser/flamquiz-reconstructed` et `flamquiz-reconstruct-work`.

La source a été retrouvée dans l'archive Git :
- commit d'archive : `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d` ;
- arbre : `f3fe4195487f577148eb165e05f47eec977bc571` ;
- parent : `1708bf88ba6bf8a995c5212ac42bfb34aa9daeb5` ;
- chemin : `backups/flamquiz-v5-v6-export-bndotz.tar.gz` ;
- blob Git : `bce115c2565424d8ae1b8d5caed4fefa44535709` ;
- taille : 126 408 octets ;
- SHA-256 recalculé : `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`, concordant avec le checksum Git rapporté.

L'archive contient 39 entrées, dont 16 fichiers sources, trois patchs et des métadonnées Git. Les 29/29 empreintes du manifeste interne sont rapportées concordantes.

La V6 est décrite comme un travail non commité, historiquement associé à `vibe/sync-v6-236795`, et non comme un commit V6 autonome :
- base : `50444af1f4a34d41f9aa6027a09f126ab809bf9d` ;
- arbre : `6fd03691a5ac0d2f5187f4ad45f97453596c856f` ;
- parent : `d1920a6434dd550ce62451a5abd4145e19b9ffd9`.

Deux fichiers suivis étaient modifiés dans l'état de travail historique : `prototype-local/package.json` et `prototype-local/v5/recovery.js`. Quatorze fichiers source non suivis, comprenant V6, ses tests et `wrangler.v6.toml`, sont mentionnés. `node_modules/` et `.wrangler/` figurent seulement dans les métadonnées ; leur contenu n'est pas dans l'archive.

## 4. Inventaire de l'archive interne

Les 16 chemins relatifs à `sources/prototype-local/` mentionnés dans le rapport Mistral sont :
- `v6/auth.js`
- `v6/worker.js`
- `v6/auth.sql`
- `v6/sync.js`
- `v6/browser-adapters.cjs`
- `v6/seed.sql`
- `v6/migrations/0001_init.sql`
- `v6/README.md`
- `tests/v6-resilience.test.js`
- `tests/v6-sync.test.js`
- `tests/v6-helper.mjs`
- `tests/v6-browser.test.js`
- `tests/v6-conflicts.test.js`
- `package.json`
- `wrangler.v6.toml`
- `v5/recovery.js`

Le tableau tailles/SHA-256 transmis dans le rapport conversationnel est aplati et plusieurs noms, tailles et empreintes se chevauchent. **Aucune empreinte individuelle de ces 16 fichiers n'est donc publiée ici.** Le manifeste interne est rapporté 29/29 conforme, mais ses octets n'ont pas été centralisés ni relus indépendamment dans cette session.

## 5. Incident de ressources

- Zombies : 15 au démarrage → 17 → 19 → 47 au blocage, soit +32.
- PID : 40/2357 → 42 → 44 → 72/2357, soit environ 3,055 % à la fin.
- Mémoire finale : 198 811 648 / 4 236 247 040 octets, soit environ 4,693 %.
- Les 28 nouveaux zombies du dernier lot sont apparus pendant `ls-tree` ; six packs totalisant 3 494 169 octets sont apparus simultanément.
- Le rapport établit une association temporelle avec les fetchs paresseux du clone partiel par la présence des fichiers et compteurs ; le mécanisme exact de non-réapage n'est pas démontré.
- Aucun processus Git/`gh` actif au relevé final ; tous les zombies sont PPID 1.
- Aucun kill, signal, nettoyage, suppression de pack ni intervention sur PID 1.

**Décision conservatoire :** ne pas relancer de commande Git dans ce clone partiel. Ne pas supprimer les packs et ne pas intervenir sur les zombies. Faire arbitrer l'incident par le propriétaire/l'équipe environnement avant toute nouvelle opération.

## 6. Actions non exécutées et limites

- Worktree `/workspace/github__Valarkh__flamquiz-m145-v6-recovery` non créé.
- Aucun fichier copié, aucun staging, commit, push ou branche distante.
- `preserved/V6/MANIFESTE-RECUPERATION.md` et le rapport M145 n'existaient pas avant cette centralisation documentaire.
- Aucune revue de sensibilité complète des 16 sources ; aucune relecture GitHub d'une archive V6 reconstruite.
- Aucun test, build, installation, accès à une base réelle, compte Claude réel, production ou appel payant.
- Journaux historiques d'exécution V6 toujours absents ; tests V6 non rejoués.
- M144 reste BLOCKED et arrêtée ; aucun accès à son worktree.

## 7. Conclusion et suite recommandée

M145 est **BLOCKED**, mais la localisation/provenance de la source V6 est une réussite documentaire significative. L'archive binaire est identifiée par son commit, blob, taille et SHA-256. Les sources internes et tests sont listés, mais pas encore extraits et préservés dans GitHub sous une arborescence lisible.

Avant une nouvelle récupération :
1. obtenir un arbitrage sur l'incident des 32 zombies supplémentaires et les six packs écrits dans le clone partiel ;
2. ne pas réutiliser le clone partiel ni exécuter de nouveau `ls-tree`/fetch paresseux dans ce workspace ;
3. concevoir une récupération depuis l'archive binaire déjà vérifiée, dans un environnement isolé et à partir d'une source d'octets contrôlée, sans fetch paresseux ;
4. obtenir une nouvelle autorisation du propriétaire pour cette mission distincte ;
5. séparer l'extraction/préservation de l'audit et des tests V6, qui devront eux aussi être réalisés sur des données fictives et un environnement jetable.

Aucune autorisation de reprise automatique, de nettoyage, de suppression des packs, de test ou de modification du projet n'est déduite de ce rapport.
