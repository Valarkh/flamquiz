# Index des missions Flam’Quiz

Ce dossier conserve une fiche durable par mission. Les références aux conversations ou aux environnements locaux ne remplacent pas les preuves archivées.

## Format de nommage

`MNNN-titre-court.md` pour les missions numérotées ; `DOC-NNN-titre-court.md` pour les missions transverses/documentaires ; conserver les identifiants historiques spécialisés (ex. `M137-SYNC`, `M138-RUNTIME`) sans les renommer.

Chaque fiche doit indiquer :
- ID et statut : proposée / autorisée / en cours / bloquée / terminée / annulée. « Abandonnée » est décrit dans le résultat final, pas utilisé comme statut concurrent.
- Objectif, périmètre et exclusions.
- Intervenant et date.
- Branche, commit de départ et commit final.
- Fichiers concernés.
- Tests exécutés, résultats et environnement.
- Anomalies et décisions associées.
- Liens vers PR, rapports et preuves.

## Missions historiques

Les missions M1–M56 et M123–M134 restent partiellement ou totalement non documentées dans les sources retrouvées. Ne pas fabriquer de fiches rétrospectives présentées comme originales. Toute reconstruction doit porter explicitement la mention « reconstitution secondaire » et citer ses sources.

## Missions récentes

Ajouter une entrée uniquement avec des éléments vérifiables. Les rapports M111/M113, M135, M136/M137/M138 et la mission d'archives doivent être référencés avec leur niveau de preuve et leurs limites. Ne pas créer de lien vers un rapport primaire absent ; inscrire explicitement « non archivé / 404 vérifié » si nécessaire.

### Disponibilité des rapports primaires

Le préflight M136/M138 du 27/12/2026 a retrouvé dans l'environnement Mistral les six rapports primaires M135, M136, M137-SYNC, M138 et M138-RUNTIME, ainsi que leurs preuves de tests ciblées. Ils ne sont pas encore archivés dans GitHub. La mission M139 est autorisée pour transférer un périmètre défini vers une branche dédiée, avec manifeste et vérification des empreintes. M112 est absent de l'environnement inspecté et doit rester explicitement signalé comme manquant. Les historiques M1–M56 et M123–M134 restent incomplets selon l'inventaire disponible.


## État opérationnel — 27 décembre 2026

| Sujet | Responsable | Statut | Référence |
|---|---|---|---|
| Mission « Archives et historique Flam’Quiz » | Mistral | Terminée — partiellement résolue | Rapport final reçu ; détails et limites consignés dans `reports/REGISTRE-ANOMALIES.md`, section 8.11 |
| Préservation M136/M138 | Mistral Vibe ; coordination ChatGPT | Préflight conforme ; transfert autorisé sur branche dédiée, non exécuté | [Préflight](M136-M138-TRANSFERT-PREFLIGHT.md) ; [mission M139](M139-BASE-CENTRALE-TRANSFERT-ARCHIVES.md) ; HTML 264 108 octets, SHA-256 conforme à la référence |
| Mémoire centrale et protocoles (DOC-001) | ChatGPT | En cours — adoption Mistral déclarée ; harmonisation et reprise M136/M138 restantes | [Fiche DOC-001](DOC-001-memoire-partagee.md) ; [accusé de lecture Mistral](../reports/DOC-001-ADOPTION-MISTRAL-20261227.md) — branche `docs/memoire-centrale-flamquiz-20261227` |

Mission M139 autorisée, à ne déclarer « en cours » qu'après confirmation de son démarrage par Mistral. Le préflight a déclaré l'absence de mission concurrente à 15:21Z ; revalider au lancement. Cette mention documentaire ne constitue pas un verrou atomique.

Ne jamais présenter une fiche reconstituée à partir d'un rapport secondaire comme un rapport de mission original.
