# M192 — Architecture CI cible

## Principe directeur

La CI doit prouver quelles validations ont réellement été exécutées sur le SHA examiné. Un workflow vert ne doit jamais signifier « tout est validé » si des suites ont été filtrées, non déclenchées ou remplacées par des simulations.

## 1. Déclenchement et couverture

- Conserver les workflows rapides `pull_request` vers `integration/progression-hardening-m171-20261229` pour L1, build et checks de configuration.
- Supprimer les allowlists de branches de mission dans les jobs ; filtrer par événement, branche cible et, lorsque pertinent, par chemins.
- Exécuter M169 L1/L2/L3 sur toute PR d’intégration, comme le fait désormais M192.
- Maintenir un manifeste de couverture relu à chaque ajout de test. Tout nouveau fichier doit être classé : requis, historique, obsolète documenté ou validation externe manuelle.
- Faire échouer l’audit de couverture sur tout fichier non classé, sans transformer les exclusions documentées en exécutions artificielles.

## 2. Découpage en jobs parallèles

| Job | Contenu | Indépendances et preuves |
|---|---|---|
| `l1-fast` | Runtime, backend, application, checks de syntaxe et build Vite | Parallèle avec L2/L3 ; TAP et log de build rattachés au SHA. |
| `l2-chromium` | Tous les tests top-level applicables, sans exclusion silencieuse | Preview loopback ; captures et TAP ; toute exclusion nécessite une justification versionnée. |
| `l3-core-a` | Premier shard Auth/PostgreSQL réel | Stack jetable dédiée, migrations depuis zéro, env protégé, TAP. |
| `l3-core-b` | Second shard Auth/PostgreSQL réel | Stack et ports indépendants ; aucun partage de fixture avec le shard A. |
| `integrated-a` | Parcours navigateur M166/M169/M174/M175/M177 | Backend, Vite et fournisseur simulé sur ports dédiés. |
| `integrated-b` | Parcours M178/M180/M184/M170 et child-path | Même exigences ; tous les scénarios sont tentés avant le code de sortie final. |
| `legacy-l3` | M159/P9 et autres tests historiques applicables | Job séparé et visible ; activation après arbitrage des fixtures, jamais `continue-on-error`. |
| `coverage-audit` | Présence et classification de tous les fichiers de test | Échoue sur fichier nouveau non classé ou référence vers un workflow inexistant. |
| `external-manual` | IA réel, Cloudflare, appareil physique, revue pédagogique | Dispatch manuel avec prérequis explicites ; statut BLOQUÉ si accès absent, jamais succès simulé. |

Les shards doivent utiliser des stacks, ports et répertoires d’artefacts distincts. Les échecs sont agrégés à la fin de chaque shard pour éviter qu’un premier rouge masque les scénarios suivants.

## 3. Gestion des secrets

- Ne plus écrire la sortie brute `supabase status` ou `stack status` dans `$GITHUB_ENV`.
- Capturer dans un fichier temporaire créé avec `umask 077`, filtrer les lignes `NAME=VALUE`, encoder avec `printf %q`, puis `chmod 600`.
- Sourcer ce fichier uniquement dans les steps consommateurs après `set +x` ; ne journaliser que les noms de variables.
- Dans le cleanup `always()`, restaurer l’environnement nécessaire à l’arrêt de la stack avant de supprimer les fichiers raw/env/status.
- Conserver les canaris de clés privées hors des artefacts publics et analyser les logs avant publication.
- Recommandation admin distincte : désactiver `ACTIONS_STEP_DEBUG` au niveau repository/organisation si son usage n’est pas indispensable. Un `env:` YAML ne suffit pas à garantir ce réglage.

État M192 : HOME et M169 suivent ce modèle ; 16 workflows historiques contiennent encore `$GITHUB_ENV` et doivent être migrés ou retirés du service actif après coordination.

## 4. Rapports rattachés au SHA

Chaque job publie :

- `head_sha`, événement, branche et numéro de PR ;
- nom du workflow, job et shard ;
- commande exacte et code de sortie ;
- TAP brut et résumé `tests/pass/fail/skipped` ;
- captures utiles et logs expurgés ;
- liste explicite des suites non exécutées et leur motif.

Un rapport consolidé doit échouer si :

- une suite requise n’a produit aucun résultat ;
- un skip inattendu apparaît ;
- un artefact est manquant alors que le job est vert ;
- un fournisseur simulé est présenté comme réel ;
- un check externe requis est absent.

## 5. Réduction des redondances

- Geler les workflows monopostes historiques sauf correction de sécurité ou nécessité démontrée.
- Réutiliser les mêmes scripts de tests dans les shards actifs plutôt que dupliquer les commandes dans 21 fichiers.
- Conserver les workflows historiques pour rejouer une mission ancienne, pas comme preuve implicite sur une nouvelle PR.
- Mesurer les durées par shard avant de fixer les timeouts ; ne pas supprimer de tests pour gagner du temps.

## 6. Arbitrages bloquant la cible complète

1. M175 : autoriser un GET de quota tout en interdisant les générations, ou supprimer l’appel produit.
2. M159 : réparer les fixtures sans affaiblir la validation des images et des contrats de quiz.
3. P9-R3/R5 : réconcilier tables, FK, triggers, fonctions et politique de badges avant de modifier les compteurs.
4. M170-B1 E2E, M170-B2 L3 et P9 E2E : confirmer leur applicabilité puis les planifier dans les shards actifs.
5. M179 E2E : conserver l’exclusion M180 ou définir un nouveau contrat de révision avant toute réactivation.
6. Seize workflows historiques : migrer leur gestion d’environnement ou les retirer explicitement du service actif.
