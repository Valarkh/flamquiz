# Politique de publication des rapports — autorisation du propriétaire

**Statut : AUTORISÉ — périmètre strictement limité aux rapports non sensibles.**

Le propriétaire autorise ChatGPT et Mistral à publier directement dans le dépôt `Valarkh/flamquiz` les rapports, synthèses et preuves expurgées nécessaires au suivi des missions et lots.

Cette autorisation vise à éviter que le propriétaire ait à recopier les comptes rendus entre les assistants. Mistral doit laisser les résultats sur GitHub ; le propriétaire peut simplement signaler à ChatGPT qu'un lot est terminé. ChatGPT consulte alors les rapports du dépôt et en réalise la revue.

## Périmètre autorisé

- Créer des fichiers de rapport sous `reports/<mission-ou-batch-id>/`.
- Publier un rapport par mission, une synthèse de lot et des preuves textuelles/JSON expurgées.
- Mettre à jour uniquement un rapport ou une preuve de ce périmètre, en conservant la traçabilité des résultats antérieurs.
- Publier les rapports sur la branche `main` avec des commits limités exclusivement à ces fichiers.
- Inclure les identifiants de commit, les versions/empreintes utiles, les tests exécutés et leurs résultats, les limites, les blocages et les décisions attendues.
- Signaler explicitement les tests non exécutés et distinguer les résultats simulés des exécutions réelles.

## Contenu interdit

Ne jamais publier :
- clés, tokens, secrets, cookies, variables d'environnement sensibles, données d'authentification ou fichiers de configuration contenant des secrets ;
- données personnelles, données d'enfants, photos, contenus privés ou données utilisateur ;
- dumps mémoire, journaux bruts non expurgés, chemins locaux sensibles, informations d'infrastructure permettant un accès ou une attaque ;
- clés privées, nonces actifs, signatures d'autorisation réutilisables ou matériel de confiance privé ;
- code source, modifications applicatives, configurations de déploiement ou artefacts sans rapport avec le compte rendu.

Les preuves doivent être minimisées et expurgées avant publication. En cas de doute sur leur sensibilité, ne pas les publier : indiquer le blocage dans le rapport.

## Hors périmètre — autorisation distincte obligatoire

Cette autorisation ne permet PAS :
- de publier ou modifier du code, des tests, de la documentation produit ou des configurations hors rapports ;
- de créer/modifier/fusionner/fermer une PR, ni de modifier une branche de travail ;
- de supprimer, déplacer ou écraser des archives ou rapports historiques ;
- de modifier les permissions, secrets, paramètres du dépôt ou services externes ;
- de lancer un déploiement, une migration, un appel réel payant, une action réseau non prévue ou d'ouvrir un gate d'exécution réel ;
- de considérer une proposition, un rapport ou un statut de tâche comme une autorisation d'exécution.

## Format de livraison recommandé

Pour chaque lot :
- `reports/<batch-id>/SYNTHESE.md` : bilan général, état final et décisions attendues ;
- `reports/<batch-id>/<task-id>.md` : rapport de chaque mission ;
- `reports/<batch-id>/evidence/` : uniquement les preuves non sensibles, expurgées et utiles.

Chaque rapport doit préciser : identifiant, objectif, statut, commit/base de travail, fichiers touchés, tests réussis/échoués/non exécutés, résultats simulés ou réels, coûts éventuels, limites et décisions attendues.

Mistral n'a plus besoin d'envoyer le rapport détaillé dans la conversation lorsque les fichiers ont été publiés et vérifiés sur GitHub. Un bref signalement de fin de lot suffit. Si la publication échoue, il doit le dire clairement et conserver les rapports localement ; ne jamais prétendre qu'ils sont accessibles à ChatGPT.

## Responsabilités

- **Mistral :** exécuter les missions autorisées, produire les rapports, expurger les preuves et les publier dans le périmètre ci-dessus.
- **ChatGPT :** consulter les rapports GitHub à la demande ou lors des échanges où le dépôt est accessible, vérifier la cohérence, relever les risques et préparer les missions suivantes.
- **Propriétaire :** conserve les décisions produit, les autorisations d'exécution sensibles et tout ce qui dépasse le périmètre de publication ci-dessus.

Cette politique n'active aucun déclencheur automatique et ne garantit pas que GitHub réveille les assistants. Elle autorise uniquement la publication limitée des rapports et preuves non sensibles.
