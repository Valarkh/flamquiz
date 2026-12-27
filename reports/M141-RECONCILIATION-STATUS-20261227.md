# Rapport M141 — Réconciliation du status Git source

- **Date :** 27 décembre 2026
- **Statut :** PARTIALLY_RESOLVED
- **Nature :** inspection read-only ; aucun fichier créé/modifié, aucun transfert.
- **Workspace :** `/workspace/github__Valarkh__flamquiz`
- **Branche source avant/après :** `vibe/m115-mises-a-jour-transparentes-b6438e`
- **HEAD source avant/après :** `c220474b60c64762441b8e0c368f0062a5e4be74`

## Synthèse et décision

Les deux captures M141, exécutées avec la même commande et les mêmes options, sont identiques. Leur dérivation sans l'en-tête de branche reproduit exactement la taille, le nombre de lignes et le SHA-256 du status final M140.

Cela confirme la stabilité de l'état observé pendant M141 et la reproductibilité du relevé M140. Cela **n'explique pas** l'écart historique avec M139. Le transfert depuis le workspace source reste donc bloqué.

## Sources documentaires consultées

Mistral rapporte avoir lu, sans écriture, au commit documentaire `9475c78e6d5238d0818094e53fdabe1cad550b97` :
- la fiche M141 ;
- le protocole de démarrage ;
- `missions/ETAT-ACTUEL.md` et `missions/INDEX.md` ;
- `project/ETAT-PROJET.md` et l'inventaire inter-environnements ;
- les rapports intégraux M139 et M140.

La tête distante de la branche documentaire n'a pas pu être revérifiée par l'API publique (HTTP 403). Le rapport ne prétend donc pas que ce commit était encore le HEAD distant courant.

## Méthode de capture

Commandes exécutées via `subprocess.run(..., capture_output=True, check=True)`, sans shell ni fichier temporaire :

```python
GIT_OPTIONAL_LOCKS=0
PYTHONDONTWRITEBYTECODE=1
BASE = ['git', '--no-optional-locks',
        '-c', 'core.fsmonitor=false',
        '-c', 'core.untrackedcache=false',
        '-C', '/workspace/github__Valarkh__flamquiz']

BRANCH_CMD = BASE + ['rev-parse', '--abbrev-ref', 'HEAD']
HEAD_CMD   = BASE + ['rev-parse', 'HEAD']
STATUS_CMD = BASE + ['status', '--porcelain=v1', '--branch',
                     '--untracked-files=all']
```

`STATUS_CMD` a été exécutée deux fois avec des arguments strictement identiques. Taille, lignes et empreinte ont été calculées sur les octets bruts. Une dérivation a supprimé les lignes commençant par `## `, puis ajouté un LF final si la sortie n'était pas vide. Une seconde dérivation utilisant `splitlines(keepends=True)` a contrôlé l'effet des fins de ligne.

## Résultats vérifiables

| Capture | Octets | Lignes | SHA-256 |
|---|---:|---:|---|
| M141 répétition 1, brute avec branche | 24 673 | 394 | empreinte brute retranscrite de façon tronquée dans le rapport source ; ne pas la réutiliser |
| M141 répétition 2, brute avec branche | 24 673 | 394 | identique à la répétition 1 |
| M141 répétition 1, dérivée sans branche | 24 626 | 393 | `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317` |
| M141 répétition 2, dérivée sans branche | 24 626 | 393 | `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317` |
| Référence M140, status final sans branche | 24 626 | 393 | `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317` |
| Référence M139, status initial | 24 789 | 395 | `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b` |

L'en-tête actuel est `## vibe/m115-mises-a-jour-transparentes-b6438e`. Il représente 47 octets et une ligne. Les sorties actuelles utilisent LF, avec LF final ; les deux méthodes de dérivation donnent les mêmes octets.

Comparaison à M139 :
- avec en-tête : −116 octets et −1 ligne ;
- sans en-tête : −163 octets et −2 lignes.

L'en-tête explique donc 47 octets et une ligne, mais il reste 116 octets et une ligne inexpliqués après comparaison avec le relevé M139.

**Précaution de transcription :** le tableau du rapport M141 fourni dans la conversation a été aplati et certaines valeurs SHA brutes sont visiblement tronquées/désalignées. Seule l'empreinte dérivée sans en-tête, recopiée explicitement et concordante avec M140, est reprise comme valeur complète. Aucune empreinte brute M141 tronquée n'est présentée comme vérifiée.

## Chemins et statuts observés

Chacune des deux captures M141 contient :
- 389 chemins non suivis ;
- 4 changements suivis, tous non indexés :
  - `FlamQuiz-vivante.html` ;
  - `reports/M114/M114-01.md` ;
  - `tests/M111/niveaux.test.js` ;
  - `tests/M111/quiz.test.js`.

Aucun chemin ni statut ne diffère entre les deux répétitions. Empreinte annoncée de l'ensemble ordonné des chemins et statuts : `408c5978a705b633abcfe1cce98d4caddad768c1db57afc06e488447ac085694`.

Le nombre de 389 chemins non suivis correspond à celui rapporté par M139, mais les sorties historiques brutes et listes de chemins de M139/M140 ne sont pas disponibles pour une comparaison d'identité.

## Cause et limites

- **Démontré :** les deux captures M141 sont stables ; la dérivation sans en-tête reproduit exactement le relevé final M140 ; l'en-tête actuel ajoute 47 octets et une ligne.
- **Non démontré :** la cause des 116 octets/une ligne résiduels entre la sortie M141 avec en-tête et M139.
- Les commandes initiales de M139 et M140 et leurs sorties brutes ne sont pas connues avec certitude. Les formats historiques, options de non-suivis, encodages, redirections et pipelines ne peuvent pas être reconstruits.
- Une différence de méthode de capture et une évolution historique du workspace restent possibles ; aucune hypothèse n'est retenue comme cause racine.

## État et ressources avant/après

- Branche et HEAD : identiques avant/après, valeurs indiquées en tête du rapport.
- PID : 40 / 2357 avant et après.
- Mémoire : 207 523 840 puis 207 736 832 octets sur 4 236 247 040.
- Zombies : 15 identiques avant/après, tous PPID 1 : PID 76 (`sh`) et 372, 380, 388, 396, 404, 412, 420, 468, 945, 959, 1963, 1984, 2084, 2172 (`git`).
- Aucun Git/gh actif après les mesures ; aucun nouveau zombie ; aucun seuil atteint.
- Aucun signal, kill ou nettoyage.

## Actions et suites

Aucun fichier créé ou modifié, aucun changement d'état Git, aucun test/build/transfert, aucun signal ou nettoyage rapporté.

Pour lever le blocage, il faudrait récupérer les commandes exactes et, idéalement, les sorties brutes des captures M139 et M140 depuis les journaux de session ou auprès de leurs auteurs. Tant que ces éléments ne sont pas disponibles et comparables, **le transfert depuis le workspace source reste interdit**.

Aucune anomalie applicative n'est fermée ou reclassée sur la seule base de M141. INFRA-010 reste ouvert, sans nouvelle intervention sur les zombies.
