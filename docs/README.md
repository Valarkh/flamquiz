# Documentation de référence — Flam’Quiz

> **Statut :** version de travail consolidée proposée — non publiée.
> **Base des documents publiés :** `main@ce83d5f795a03c71b1c9d62538581467a7f79135` — commit du 24 décembre 2026 à 23:29:38 UTC.
> **Consolidation documentaire indiquée dans les versions publiées :** 25 décembre 2026. Cette date ne vaut pas date de test.

Ce dossier centralise la documentation du projet afin que le propriétaire, Mistral, Claude et GPT travaillent à partir d'une source commune.

## État des documents

Les **huit documents de référence** ont été publiés sous forme de versions reconstituées à partir des décisions conservées et des audits disponibles. Ils restent à relire et à valider par le propriétaire. Les versions consolidées V3-V7 sont présentes sur la branche `vibe/docs-revision-complete-v3-v7-236795` de la PR #61. Ce sont des versions de travail et elles ne sont pas appliquées aux fichiers publiés sur `main`.

- [README.md](README.md) — index, glossaire et règles de lecture.
- [VISION.md](VISION.md) — vision et principes du produit.
- [DECISIONS.md](DECISIONS.md) — décisions approuvées, arbitrages et points encore ouverts.
- [COORDINATION.md](COORDINATION.md) — rôles, autorisations et règles de collaboration.
- [ROADMAP.md](ROADMAP.md) — phases, priorités et critères de progression.
- [ARCHITECTURE.md](ARCHITECTURE.md) — architecture actuelle, inconnues et architecture cible.
- [FONCTIONNALITES.md](FONCTIONNALITES.md) — fonctionnalités existantes, à tester et à développer.
- [CHANGELOG.md](CHANGELOG.md) — historique des évolutions connues.

## Règles de lecture et statuts

Deux axes de statut indépendants sont utilisés :

- **Axe A — décision :** `VALIDÉE`, `PROPOSÉE`, `EN ATTENTE`, `REFUSÉE`, `ABANDONNÉE`.
- **Axe B — réalisation :** `OBSERVÉ`, `À IMPLÉMENTER`, `À TESTER`, `NON DÉMONTRÉ`, `INCONNU`, `OPÉRATIONNEL VÉRIFIÉ`.

Les règles suivantes s'appliquent :

- une décision validée n'implique pas que la fonctionnalité soit implémentée ;
- un objectif validé n'est pas une garantie opérationnelle ;
- une fonctionnalité présente dans le code n'est pas nécessairement testée ni validée ;
- une PR fusionnée ne vaut pas validation fonctionnelle par le propriétaire ;
- une architecture cible ne doit pas être décrite comme l'infrastructure actuellement opérationnelle ;
- les constats techniques doivent préciser leur source, leur date, leur commit et leurs limites lorsque ces informations sont connues ;
- les éléments inconnus restent identifiés comme tels et ne sont pas complétés par supposition ;
- une proposition ne devient pas une décision validée sans arbitrage du propriétaire ;
- en cas de contradiction, le conflit est signalé au propriétaire plutôt que résolu arbitrairement.

## Gouvernance

Le propriétaire du projet est le décisionnaire final.

La publication des documents dans ce dépôt sert de mémoire commune et de référence de travail. Elle ne signifie pas que leur contenu est définitivement approuvé, ni qu'une fonctionnalité cible est implémentée.

La présence d'un document dans ce dépôt ne donne pas, à elle seule, l'autorisation de modifier le code, les services externes, les paramètres de production ou de déployer.

Toute mission confiée à une IA doit préciser le périmètre autorisé. Une demande d'audit ou de relecture est considérée comme strictement en lecture seule, sauf autorisation explicite contraire.

L'approbation du contenu d'un document et l'autorisation de le publier ou de le remplacer sur GitHub sont deux validations distinctes.

L'exception d'urgence de confinement est strictement définie dans `COORDINATION.md` sections 3 et 8 et `DECISIONS.md` sections 10.4 et 11. Les règles générales doivent mentionner cette exception limitée et renvoyer à la procédure détaillée.

## Publication

La publication des versions corrigées nécessite :

1. une version corrigée des huit documents ;
2. une revue de cohérence complète ;
3. un rapport des modifications et des points non résolus ;
4. l'approbation explicite du propriétaire avant publication.
