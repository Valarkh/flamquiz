# M146 — Vérification du workspace après renouvellement Vibe

**Date : 27 décembre 2026**  
**Statut : terminée — inspection read-only ; intégrité partielle confirmée, plusieurs éléments manquants ou non vérifiables.**

## Périmètre et limites

Rapport transmis par l'utilisateur depuis Mistral Vibe. Selon ce rapport : aucune commande Git, aucun test/build, aucune extraction d'archive, aucune modification du workspace. Les lectures GitHub ont été effectuées par API GET et `gh api`. Aucun secret ou credential n'a été ouvert. Le rapport M146 n'a pas été écrit dans le workspace Vibe.

Les SHA-256 finaux sont déclarés identiques aux relevés initiaux de M146. Les constats ci-dessous sont ceux du rapport reçu ; ils n'ont pas tous fait l'objet d'une vérification indépendante dans cette session.

## 1. Identité et ressources

Workspace : `/workspace/github__Valarkh__flamquiz`.

- Hostname : `4b57ba51-8535-4900-9bda-665ccb81ec65`, inchangé pendant M146.
- `boot_id` : `500fc8bf-da5a-48a3-ad4a-d380e0498df1`, inchangé.
- Namespace PID : `pid:[4026532137]`, inchangé.
- Uptime : 385,16 s au premier relevé, 574,43 s au dernier.
- Zombies : 2 au départ, 5 à la fin.
- `pids.current/pids.max` : 26/2357 au départ, 32/2357 à la fin.
- Mémoire : 175 775 744 octets (4,149327 %) au départ ; 168 800 256 octets (3,984665 %) à la fin ; limite 4 236 247 040 octets.

Zombies finaux déclarés : PID 215 (git), 226 (git), 727 (gh), 785 (bash), 786 (find), tous PPID 1. Les PID 215 et 226 étaient déjà présents au début ; les trois autres sont apparus pendant les lectures et appels API. La contemporanéité est observée, la causalité n'est pas démontrée.

**Interprétation :** M146 s'est déroulée dans le même environnement que le diagnostic immédiatement précédent (hostname, boot_id et namespace PID identiques). Le renouvellement apparent s'est donc produit avant ce diagnostic, entre M145 et le premier relevé, et non à chaque nouvelle discussion. La baisse historique de 47 à 2 zombies est compatible avec un changement d'environnement, mais ne prouve pas la disparition individuelle de 45 zombies.

Occupation PID finale : environ 1,36 % ; mémoire finale : environ 3,98 %. Pas de saturation ni de seuil d'alerte atteint.

## 2. Fichiers applicatifs

| Fichier | Taille | SHA-256 local | Résultat |
|---|---:|---|---|
| `FlamQuiz-vivante.html` | 227 924 octets | `1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2` | Identique à la mémoire centrale actuelle ; différent du HTML historique M136/M138 (264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`). |
| `index.html` | 3 282 octets | `d40e2d2dd7305b132b3267d2b079eec856cdbda97d9f031335db8543c072650` | Identique à la mémoire centrale. |
| `sw.js` | 916 octets | `b19681fb48026efd07acbbeb396609bd6f6d39b51cc4f371d2fe4a6585f45c69` | Identique à la mémoire centrale. |
| `_headers` | 639 octets | `beb987a862488deda774047fd492daca24fb70e6cd6f1fa5d9751d380404f66` | Identique à la mémoire centrale. |
| `reports/REGISTRE-ANOMALIES.md` | 56 061 octets | `e3490338467584451e1eea95520ba9b3fd42400798637bfd1fd9e9fbc525c843` | Présent mais différent de la version distante de 91 137 octets (SHA-256 `ca64b362fbfeb405c7fffa2b82fd3747f2ccaa95610e3df0749f84ae6fe8564f`). |

Le HTML local actuel ne doit pas être substitué au HTML exact M136/M138.

## 3. Gouvernance et mémoire centrale

Présents localement et identiques à leur chemin GitHub `docs/` :
- `docs/ARCHITECTURE.md` — 13 305 octets, SHA-256 `448966abebd6b2b80bed4e2408d53075d36586163864dc059cca416246c3d4a4`.
- `docs/DECISIONS.md` — 25 645 octets, SHA-256 `8c8e3b0a73f07fa1b9997f9bfdcedf4a3934d60c826ab83b592371e17b9a8499`.
- `docs/ROADMAP.md` — 12 097 octets, SHA-256 `47568f932d850f8f9de95af18c8650a2f89ea6bcc4e30b9edb811300ca20e2e2`.

Ces fichiers `docs/` ne sont pas des substituts aux documents de référence `project/`.

Absents localement :
- `project/ETAT-PROJET.md` (référence distante 13 098 octets, SHA-256 `c3d2560624e7084049f2e4bc1f696d506ebc7136adca4cf172f3f245d37c811a`).
- `project/ARCHITECTURE.md` (8 913 octets, SHA-256 `52a189be9db6b7b8645ba625c7fd62090dcf97dcbfe8fa2da84a01102d30fb95`).
- `project/DECISIONS.md` (1 725 octets, SHA-256 `190e8b73fc3a4e1d07d98f8ff59a8e581b19e93098f5299c311f2094b8400eee`).
- `project/ROADMAP.md` (14 823 octets, SHA-256 `a5bd8e66c7881dfef94158b0a832a0d3dd3c8c564e7496c20bb4b10a1ae8852a`).
- `project/REGLES-DE-TRAVAIL.md` (2 383 octets, SHA-256 `3b8c7ba03a49c4cfce9d6c6e883d6962e95d1218a628a3f96457aaa8b62e32e8`).
- `project/PROTOCOLE-DEMARRAGE.md` (4 537 octets, SHA-256 `c81358ae82b57741f24ced1dcc18ff6a8854eff875cdbdb619e908edca0daea9`).
- `missions/INDEX.md` (15 148 octets, SHA-256 `6c30eea6447c9e4088a5e644e773b662ae83eab4764925e5a3d01d1fd3194a45`).
- `missions/ETAT-ACTUEL.md` (27 104 octets, SHA-256 `971ebeb75397fb96b583d155b9fedcdb3195ad23ce7df4eea303baa055b92b9e`).

## 4. Archives et sources historiques

- Archive V5/V6 absente du workspace. Référence historique : branche `backup/v5-v6-export-20261225`, chemin `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, 126 408 octets, SHA-256 `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`. Cette empreinte n'a pas été recalculée pendant M146.
- Sources exactes M136/M138 absentes localement ; HTML actuel non substituable. Les archives préservées sur la branche dédiée restent la référence.
- Documents primaires M111/M113 absents localement ; seuls des résumés secondaires sont présents.
- Rapport M145 absent localement mais disponible dans la mémoire centrale :
  - `reports/M145-RECUPERATION-V6-20261227.md` : 7 527 octets, SHA-256 `fd63a5cb0c76d8f907e4f4dbff6f11401be8592e282dfb369e7385175b5a9aee`.
  - `missions/M145-RECUPERATION-V6.md` : 12 004 octets, SHA-256 `ff4f6c5ff61e0f9ecc3d1dce2a935181de51bbffe4cddf77c967f1aaac99ec94`.

## 5. Inventaire global

- 90 fichiers locaux hors `.git` : 74 illustrations, 8 documents `docs/`, 3 fichiers `reports/`, 1 fichier `coordination/`, 4 fichiers racine.
- Comparaison chemins/tailles avec 125 blobs de la mémoire centrale : 89 mêmes chemins et tailles ; aucun fichier local-only par chemin ; une différence de taille (registre) ; 35 fichiers distants absents localement (9 `project/`, 12 `missions/`, 12 `reports/`, 1 `preserved/M112/`, `releases/INDEX.md`).
- Parmi les 90 fichiers, 7 identités SHA-256 confirmées (quatre fichiers racine et trois documents `docs/`), 1 différent (registre), 82 non vérifiés par SHA-256 malgré une taille identique.
- Aucun mtime postérieur à la création du workspace (2026-12-27 19:22:56 UTC) ; cela ne prouve pas l'absence de modifications locales. Statut tracked/untracked non vérifié, aucune commande Git n'ayant été autorisée.

## 6. Conclusion et suites

**Ce qui est confirmé :** le workspace et les fichiers racine applicatifs existent ; quatre fichiers racine et trois documents `docs/` sont identiques aux références de la mémoire centrale actuelle.

**Ce qui n'est pas confirmé :** identité complète des 90 fichiers, état tracked/untracked, conservation de modifications locales non poussées, identité physique du filesystem par rapport à M145.

**À récupérer depuis GitHub, après autorisation :** les 35 fichiers distants absents localement, en priorité les documents `project/`, l'index et l'état des missions, le rapport M145, puis la version distante plus complète du registre. Toute récupération doit être non destructive et précédée d'une vérification des destinations.

**À retrouver depuis une source historique distincte :** archive V5/V6, arbre exact M136/M138 et documents primaires M111/M113. Ne pas les reconstruire depuis des versions actuelles ou des résumés.

M146 n'a effectué aucune synchronisation, restauration, extraction, sauvegarde ou modification. M144 et M145 ne sont pas reprises. INFRA-010 reste ouvert. Les trois zombies supplémentaires apparus pendant M146 sont à surveiller ; leur causalité avec les appels API n'est pas démontrée.
