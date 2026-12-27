# Politique GitHub et collaboration — autorisation du propriétaire

**Statut : AUTORISÉ — publication des rapports et développement sur branches dédiées, dans le périmètre des missions validées.**

Le propriétaire autorise ChatGPT à intervenir directement sur GitHub pour faire avancer Flam'Quiz, sans demander une approbation à chaque commit, dès lors que la mission concernée a été explicitement validée par le propriétaire et que son périmètre est défini.

Cette politique étend et remplace les restrictions opérationnelles précédentes uniquement dans les limites décrites ci-dessous. Elle ne constitue pas une autorisation générale de modifier le produit sans mission validée.

## 1. Rapports et preuves non sensibles

ChatGPT et Mistral sont autorisés à publier directement sur `main` :
- rapports individuels sous `reports/<mission-ou-batch-id>/` ;
- synthèses de lots ;
- preuves textuelles ou JSON minimisées et expurgées ;
- mises à jour de ces rapports, avec conservation de la traçabilité.

Les commits sur `main` dans ce périmètre doivent porter exclusivement sur les rapports et preuves autorisés. Aucun code applicatif ne doit être publié directement sur `main` au titre de cette section.

Chaque rapport précise au minimum : identifiant, objectif, statut, branche et commit de base, fichiers touchés, tests réussis/échoués/non exécutés, résultats simulés ou réels, coûts, limites et décisions attendues.

## 2. Développement autorisé sur branches dédiées

Pour toute mission de développement explicitement validée par le propriétaire, ChatGPT est autorisé, sans approbation commit par commit, à :
- créer une branche dédiée à la mission ou à un chantier cohérent ;
- lire et analyser le dépôt ;
- créer et modifier des fichiers dans le périmètre explicitement défini par la mission ;
- exécuter les tests et contrôles prévus par la mission ;
- effectuer plusieurs commits successifs sur cette branche ;
- pousser la branche sur GitHub ;
- ouvrir une pull request en brouillon vers `main` ;
- mettre à jour cette PR et sa branche avec les corrections nécessaires, tant qu'elles restent dans le périmètre de la mission validée.

Mistral peut effectuer les mêmes opérations lorsqu'une connexion GitHub officiellement autorisée et fonctionnelle est disponible dans son environnement. Si sa session refuse les mutations GitHub, il ne doit ni contourner la restriction ni prétendre que la publication a réussi ; ChatGPT peut alors prendre en charge les opérations GitHub autorisées à partir des fichiers et résultats qui lui sont effectivement accessibles.

### Conditions obligatoires

- Une mission doit être explicitement validée par le propriétaire avant tout changement applicatif. Un statut `READY`, une proposition ou un rapport ne vaut pas autorisation.
- La mission indique son objectif, son périmètre, les fichiers ou zones concernés, les exclusions et les critères d'acceptation.
- Une branche distincte est utilisée pour chaque mission ou ensemble cohérent de changements.
- Les modifications restent limitées au périmètre autorisé. Toute extension substantielle nécessite une nouvelle validation.
- Les commits décrivent clairement les changements. Aucun historique ne doit être réécrit et aucun force-push ne doit être utilisé.
- La PR doit résumer les changements, les tests, les risques, les limites et les éventuelles migrations.
- Les changements doivent être relus et vérifiés avant de recommander une fusion.
- Les branches, commits et PR restent traçables ; ne pas supprimer une branche ou une archive historique sans autorisation.

## 3. Actions réservées à une autorisation distincte

La présente délégation n'autorise PAS :
- fusionner une PR dans `main`, directement ou indirectement ;
- modifier directement le code applicatif sur `main` ;
- déployer en production, publier l'application ou ouvrir un accès public ;
- effectuer une migration ou une opération destructive sur des données ;
- supprimer des fichiers applicatifs ou de documentation, sauf autorisation distincte explicite ;
- engager une dépense, activer un abonnement ou lancer un appel payant ;
- créer, lire, publier ou modifier des secrets, tokens, clés privées ou paramètres d'authentification ;
- modifier les permissions du dépôt, les protections de branches, les règles CODEOWNERS ou les paramètres de sécurité GitHub ;
- modifier ou fermer une PR existante hors du périmètre d'une mission explicitement validée. En particulier, la PR historique #62 reste intacte sans autorisation distincte ;
- supprimer des fichiers, branches, archives, rapports historiques ou données utilisateur, ou écraser un historique ;
- étendre une mission à des services externes, à des données réelles ou à des actions réseau non prévues.

## 4. Contenus interdits sur GitHub

Ne jamais publier :
- clés, tokens, secrets, cookies, variables d'environnement sensibles ou données d'authentification ;
- données personnelles, données d'enfants, photos, contenus privés ou données utilisateur ;
- dumps mémoire, journaux bruts non expurgés, chemins locaux sensibles ou informations facilitant un accès ou une attaque ;
- clés privées, nonces actifs, signatures d'autorisation réutilisables ou matériel de confiance privé ;
- fichiers sans rapport avec la mission ou artefacts temporaires non vérifiés.

En cas de doute sur la sensibilité d'un élément, ne pas le publier et signaler le blocage.

## 5. Connexion GitHub de Mistral

La voie privilégiée est l'intégration officielle Mistral GitHub App / Vibe Code Web, si elle est disponible dans l'environnement de l'utilisateur :
- n'autoriser que le dépôt `Valarkh/flamquiz`, plutôt que tous les dépôts ;
- vérifier les permissions réellement demandées et accordées ;
- vérifier que l'autorisation utilisateur et l'installation de l'application sont toutes deux effectives ;
- tester d'abord la création et la publication d'une branche dédiée, sans toucher à `main`.

Aucun token personnel ne doit être copié dans un prompt, un rapport, un fichier du dépôt ou un chat. Ne jamais contourner une restriction de mutation imposée par l'environnement Mistral.

## 6. Responsabilités

- **Propriétaire :** fixe les priorités, valide chaque mission de développement, conserve les décisions de fusion, de déploiement, de dépenses et d'accès sensibles.
- **ChatGPT :** planifie et révise les missions, peut développer directement sur branches dédiées dans le périmètre validé, effectuer les commits, ouvrir et mettre à jour les PR brouillon, publier les rapports autorisés et vérifier les résultats GitHub.
- **Mistral :** exécute les missions validées, produit les modifications et les preuves, et publie ses branches/PR si l'intégration GitHub de son environnement le permet. Il signale explicitement tout échec de publication.
- **GitHub :** référentiel commun des branches, commits, PR, rapports et preuves vérifiables.

Cette politique n'active aucun déclencheur automatique et ne garantit pas qu'un dépôt ou un commit réveille les assistants. Toute opération reste soumise aux permissions techniques réellement disponibles dans chaque environnement.
