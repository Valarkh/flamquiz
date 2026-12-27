# M152 — Provenance et préservation de V6

- **Date :** 27 décembre 2026.
- **Responsable :** Mistral Vibe, sur autorisation explicite du propriétaire.
- **Statut :** archive originale récupérée, vérifiée, inventoriée et extraite sans écrasement.
- **Branche de livraison prévue :** `vibe/m152-v6-preservation-7eb751`.
- **Base applicative vérifiée :** `main` à `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- **Méthode :** lectures et écritures GitHub API uniquement ; aucune commande Git locale.

## 1. Identité de la source

Les valeurs suivantes ont été relues par GitHub GraphQL API puis confirmées sur les octets téléchargés par Contents API.

| Élément | Référence attendue | Valeur obtenue | Contrôle |
|---|---|---|---|
| Commit | `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d` | identique | OK |
| Arbre du commit | `f3fe4195487f577148eb165e05f47eec977bc571` | identique | OK |
| Parent | `1708bf88ba6bf8a995c5212ac42bfb34aa9daeb5` | identique | OK |
| Chemin | `backups/flamquiz-v5-v6-export-bndotz.tar.gz` | identique | OK |
| Blob Git | `bce115c2565424d8ae1b8d5caed4fefa44535709` | identique | OK |
| Taille | 126 408 octets | 126 408 octets | OK |
| SHA-256 | `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a` | identique | OK |

Le SHA Git du blob a également été recalculé localement selon la forme `sha1("blob <taille>\\0" + octets)` et correspond à `bce115c2565424d8ae1b8d5caed4fefa44535709`.

L’archive préservée est :

`preserved/V6/flamquiz-v5-v6-export-bndotz.tar.gz`

Elle n’a été ni modifiée, ni recompressée, ni reconstituée.

## 2. Commandes et méthode de récupération

Principales opérations exécutées :

```bash
gh api graphql -f query="$(cat /tmp/m152-api/metadata-query.graphql)"
gh api 'repos/Valarkh/flamquiz/contents/preserved/V6?ref=7c66278daa1d6be77b0b0ef79eaebc4660657147'
gh api 'repos/Valarkh/flamquiz/contents/backups/flamquiz-v5-v6-export-bndotz.tar.gz?ref=7d46a48361c7ec2d8c7ef393c0bff9f443b4110d'
sha256sum -c MANIFEST.sha256
```

Des scripts Python locaux ont décodé le Base64, recalculé les empreintes, inventorié le tarball avec `tarfile`, contrôlé les entrées et extrait chaque fichier avec ouverture exclusive (`xb`).

Difficultés rencontrées, sans effet sur l’intégrité finale :

1. Deux requêtes GraphQL de métadonnées ont été refusées par le schéma (`treeOid`, fragment `Blob`, puis chemin absent `preserved/V6`). Elles ont été corrigées en requêtes de lecture simples ; aucune écriture n’a été tentée.
2. Le téléchargement avec `Accept: application/vnd.github.raw+json` a échoué avec `transform: short source buffer`. Le temporaire de 2 octets n’a pas été utilisé.
3. La voie Contents API JSON/Base64 a retourné les métadonnées attendues. Le premier décodage strict a rejeté les retours à la ligne Base64 ; la suppression des seuls espaces de formatage a permis un décodage valide. Les octets décodés ont ensuite passé les trois contrôles taille, SHA-256 et blob Git avant toute extraction.
4. `preserved/V6` était absent localement et sa lecture sur le commit de base distant retournait le 404 attendu.

## 3. Inventaire et contrôles avant extraction

L’archive contient **39 entrées** : **30 fichiers** et **9 répertoires**, dont :

- les 16 chemins sources historiques V6/V5, tests et configuration ;
- `README.txt` ;
- trois patchs sous `patches/` ;
- neuf fichiers de métadonnées sous `git/` ;
- `MANIFEST.sha256`.

Contrôles effectués avant extraction :

- aucun chemin absolu, traversant, avec `..`, backslash ou caractère de contrôle ;
- aucun lien symbolique ou matériel, fichier spécial ou doublon de chemin ;
- tailles lues identiques aux tailles déclarées ;
- **29/29 empreintes du manifeste interne conformes**, avec couverture exacte de tous les fichiers autres que le manifeste lui-même ;
- aucune chaîne à forte confiance de clé privée, token GitHub, clé AWS/Google, jeton OAuth, JWT ou URL avec identifiants détectée ;
- aucun fichier `.env`, `.npmrc`, `.netrc`, credential ou clé privée nommé comme tel ;
- aucun chemin absolu local détecté dans les contenus ;
- les alertes `process.env` ont été examinées et classées comme faux positifs ;
- les adresses présentes sont un alias de plateforme `mistral.ai` et des adresses GitHub `users.noreply.github.com` associées au pseudonyme du projet.

Ces contrôles sont des détections ciblées, pas une preuve formelle d’absence de toute donnée sensible. L’archive originale, avec ses métadonnées, est publiée telle quelle dans le périmètre explicitement autorisé par le propriétaire.

## 4. Extraction et organisation préservée

La destination a été créée une seule fois, alors qu’elle était absente. Aucun fichier existant n’a été ouvert en écriture.

```text
preserved/V6/
├── flamquiz-v5-v6-export-bndotz.tar.gz
├── MANIFEST.sha256
├── README.txt
├── patches/
├── git/
├── sources/prototype-local/
├── evaluation/
├── PROVENANCE.md
├── TECHNICAL-EVALUATION.md
├── ARCHITECTURE-DECISION.md
└── RECOVERY-MANIFEST.json
```

Résultats :

- 38 entrées internes créées, hors racine `.` ;
- 30 fichiers extraits relus avec taille et SHA-256 identiques aux octets du tarball ;
- archive originale relue à 126 408 octets avec le SHA-256 attendu ;
- `sha256sum -c MANIFEST.sha256` : **29/29 OK** après extraction ;
- le manifeste externe `RECOVERY-MANIFEST.json` couvre les fichiers de préservation, d’évaluation et de rapport, hors lui-même.

## 5. Environnement et travaux locaux

Contrôle initial M152 :

| Mesure | Valeur |
|---|---|
| Hostname | `0ca3c883-3222-4636-a6de-9c697ea1421a` |
| Boot ID | `0afb521e-f563-441d-af9f-2807962b8a0e` |
| Namespace PID | `pid:[4026532137]` |
| Uptime initial | 4 411,36 s |
| Workspace | `/workspace/github__Valarkh__flamquiz` |
| `.git/HEAD` | `ref: refs/heads/main` |
| Zombies initiaux | 7 |
| PID initial | 33/2357 |
| Mémoire initiale | 224 567 296 / 4 236 247 040 octets |
| Disque initial sur `/workspace` | 3 092 480 octets utilisés, 1 % |

Le `main` distant a été relu à `7c66278daa1d6be77b0b0ef79eaebc4660657147`. Le SHA du HEAD local n’a pas été recertifié par une commande Git afin d’éviter tout lazy fetch.

Avant les livraisons, les relevés sont stables à **8 zombies**, **37/2357 PID** et environ **217 millions d’octets / 4 236 247 040 octets** de mémoire. L’échec de l’appel `raw` a été suivi d’une hausse unitaire de 7 à 8 zombies, avec nouveau PID 6871 `gh`, PPID 1. Les extractions et les 14 contrôles Node sont restés à 8 zombies. Aucune causalité n’est démontrée. Aucun kill, nettoyage, signal ou intervention sur PID 1 n’a été effectué.

Quarante et un fichiers locaux utiles ont été empreintés avant les travaux : 17 fichiers M149, 19 fichiers M151, quatre fichiers applicatifs et l’archive M149. Le contrôle final local `sha256sum -c /tmp/m152-preserve-before.sha256` donne **41/41 OK**. Le journal est conservé dans `evaluation/results/preserved-work-integrity.log`.

Point de vigilance interface : le fichier local `FlamQuiz-vivante.html` mesure 227 924 octets avec SHA-256 `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2`, alors que la référence documentaire M136/M138 annonce 264 108 octets et SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`. Le fichier local n’a donc pas été traité comme la référence M136/M138 et n’a pas été modifié.

## 6. Limites

- L’état Git complet des fichiers modifiés, non suivis et des commits non poussés n’a pas été certifié : `git status`, `fetch`, `checkout`, `pull`, `push`, `reset` et `gc` sont restés interdits dans ce clone partiel.
- Le clone M145, ses six packs, le worktree M144 et PID 1 n’ont pas été utilisés.
- Les sources extraites sont incomplètes pour exécuter le Worker historique : plusieurs imports V0–V5, `node_modules`, le lockfile et le HTML de test sont absents. Voir `evaluation/source-completeness.json`.
- Les rapports de tests et d’architecture distinguent les preuves L0/L1 des validations L2/L3/L4 non réalisées.
- Le SHA du commit de livraison et les preuves de relecture distante sont transmis dans le rapport final M152 et les suivis documentaires, plutôt que s’auto-référencer dans cette archive de travail.
