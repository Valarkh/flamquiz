# M141 — Réconciliation de la divergence du status Git source

- **Statut :** proposée — inspection en lecture seule.
- **Prérequis :** M140 terminée et rapport reçu ; aucune autre mission Mistral active.
- **Référence documentaire :** branche `docs/memoire-centrale-flamquiz-20261227`, HEAD connu `9475c78e6d5238d0818094e53fdabe1cad550b97`.
- **Workspace protégé :** `/workspace/github__Valarkh__flamquiz`.
- **Branche source attendue :** `vibe/m115-mises-a-jour-transparentes-b6438e`.
- **HEAD source attendu :** `c220474b60c64762441b8e0c368f0062a5e4be74`.

## 1. Objectif

Expliquer, si possible, la différence entre les empreintes du status Git relevées dans M139 et M140, sans modifier le workspace ni ses fichiers.

M139 rapporte :
- 24 789 octets, 395 lignes ;
- SHA-256 `cb2564d6926b5dabd19c05e16e547a4323ce8c668b0b8203da21b603d8d6440b`.

M140 rapporte :
- 24 626 octets, 393 entrées, status final sans en-tête de branche ;
- SHA-256 `a8a86a21446a80ebe478f1c27e3aff07c678d754b0e8abdf3d30c4d425446317`.

La différence de 163 octets/deux lignes n'est pas expliquée. Ne pas présumer qu'elle est bénigne ni qu'elle résulte d'une modification.

## 2. Travail autorisé

Inspection read-only uniquement :
1. Lire les rapports M139 et M140, et les éléments de méthode de capture disponibles.
2. Vérifier branche et HEAD, sans changer de branche.
3. Relever l'état Git avec une commande strictement identique répétée au moins deux fois dans la même session, en conservant exactement le même format de sortie et les mêmes options.
4. Si possible, produire directement dans le flux de commande la taille, le nombre de lignes et le SHA-256 de la sortie, sans créer de fichier temporaire.
5. Comparer les résultats répétés entre eux et aux empreintes historiques, en explicitant les différences de format : en-tête de branche, status porcelain/long, inclusion des chemins non suivis, fins de ligne, encodage, redirections et pipeline.
6. Si les commandes initiales de M139/M140 ne sont pas connues avec certitude ou si leurs sorties brutes ne sont plus disponibles, le dire clairement. Ne pas reconstruire une preuve historique à partir d'une supposition.
7. Relever si les chemins non suivis ou les changements suivis diffèrent entre les relevés ; ne pas afficher le contenu des fichiers.

## 3. Interdictions impératives

- Aucune écriture dans le workspace, même temporaire.
- Aucun fichier temporaire, rapport local, copie, déplacement, renommage ou suppression.
- Aucun checkout, fetch, pull, reset, clean, stash, rebase, merge, commit ou push.
- Aucun test, build ou commande de scan globale lourde.
- Ne pas modifier le HTML, les rapports M111/M113, les harness ou les candidats M117.
- Ne pas lancer de transfert, même partiel.
- Aucun kill, signal ou nettoyage de processus/zombies.
- Ne pas installer d'outil, appeler de service payant ou modifier la configuration.
- Ne pas affirmer que le workspace est inchangé si les éléments de preuve ne le permettent pas.

## 4. Ressources et état avant/après

Relever branche, HEAD, status, nombre de zombies et `pids.current/pids.max` avant/après. Toute différence de status doit être décrite ; ne pas tenter de la corriger. Si l'état devient ambigu, arrêter.

## 5. Rapport attendu

Fournir :
- commandes exactes utilisées ;
- résultats complets des tailles, lignes et SHA-256 ;
- comparaison avec M139/M140 ;
- cause démontrée, cause plausible ou cause indéterminée ;
- état Git avant/après et limites de preuve ;
- ressources/zombies avant/après ;
- conclusion explicite : transfert toujours bloqué ou divergence suffisamment expliquée.

Aucun fichier ne doit être créé dans GitHub ou localement pendant cette mission. Rapporter dans la conversation et s'arrêter.

**Résultat : PARTIALLY_RESOLVED (27/12/2026).** Les deux captures M141 sont stables et la dérivation sans en-tête reproduit exactement M140. L'écart historique avec M139 reste inexpliqué ; le transfert demeure bloqué. Voir [rapport M141](../reports/M141-RECONCILIATION-STATUS-20261227.md). Aucun transfert n'est autorisé par cette fiche.
