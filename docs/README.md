# Documentation de référence — Flam’Quiz

Ce dossier centralise la documentation du projet afin que le propriétaire, Mistral, Claude et GPT travaillent à partir d'une source commune.

## État des documents

Les sept documents de référence ont été publiés sous forme de versions reconstituées à partir des décisions conservées et des audits disponibles. Ils sont disponibles pour consultation par les intervenants, mais restent à relire et valider par le propriétaire.

- [VISION.md](VISION.md) — vision et principes du produit.
- [DECISIONS.md](DECISIONS.md) — décisions approuvées et points encore ouverts.
- [COORDINATION.md](COORDINATION.md) — rôles, autorisations et règles de collaboration.
- [ROADMAP.md](ROADMAP.md) — phases, priorités et critères de progression.
- [ARCHITECTURE.md](ARCHITECTURE.md) — architecture actuelle, inconnues et architecture cible.
- [FONCTIONNALITES.md](FONCTIONNALITES.md) — fonctionnalités existantes, à tester et à développer.
- [CHANGELOG.md](CHANGELOG.md) — historique des évolutions connues.

## Règles de lecture

- Une décision validée n'implique pas que la fonctionnalité soit implémentée.
- Une fonctionnalité présente dans le code n'est pas nécessairement testée ni validée.
- Une architecture cible ne doit pas être décrite comme l'infrastructure actuellement opérationnelle.
- Les constats techniques doivent préciser leur source, leur date et leurs limites.
- Les éléments inconnus doivent rester identifiés comme tels ; ne pas les compléter par supposition.
- En cas de contradiction, ne pas choisir arbitrairement : signaler le conflit au propriétaire.
- Les documents reconstitués peuvent nécessiter des corrections après comparaison avec les sources intégrales ou les nouveaux audits.

## Gouvernance

Le propriétaire du projet est le décisionnaire final.

La publication des documents dans ce dépôt sert de mémoire commune et de référence de travail. Elle ne signifie pas que leur contenu est définitivement approuvé, ni qu'une fonctionnalité cible est implémentée.

La présence d'un document dans ce dépôt ne donne pas, à elle seule, l'autorisation de modifier le code, les services externes, les paramètres de production ou de déployer.

Toute mission confiée à une IA doit préciser le périmètre autorisé. Une demande d'audit ou de relecture est considérée comme strictement en lecture seule, sauf autorisation explicite contraire.

L'approbation du contenu d'un document et l'autorisation de le publier ou de le remplacer sur GitHub sont deux validations distinctes.