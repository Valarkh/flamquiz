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

À la date du 27/12/2026, les rapports M135, M136, M137-SYNC, M138 et M138-RUNTIME ne sont pas présents aux chemins recherchés sur la branche documentaire (404 rapportés par Mistral). Ne pas créer de fiches ou liens fictifs : conserver les synthèses secondaires dans le registre des anomalies et ajouter les rapports originaux uniquement après transfert vérifiable. Les historiques M1–M56 et M123–M134 restent incomplets selon l'inventaire disponible.


## État opérationnel — 27 décembre 2026

| Sujet | Responsable | Statut | Référence |
|---|---|---|---|
| Mission « Archives et historique Flam’Quiz » | Mistral | Terminée — partiellement résolue | Rapport final reçu ; détails et limites consignés dans `reports/REGISTRE-ANOMALIES.md`, section 8.11 |
| Préservation M136/M138 | Transfert depuis l'environnement local requis | Préflight proposé — lecture seule, transfert non autorisé à ce stade | [Mission préflight](M136-M138-TRANSFERT-PREFLIGHT.md) ; fichier attendu : `FlamQuiz-vivante.html`, 264 108 octets, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde` |
| Mémoire centrale et protocoles (DOC-001) | ChatGPT | En cours — adoption Mistral déclarée ; harmonisation et reprise M136/M138 restantes | [Fiche DOC-001](DOC-001-memoire-partagee.md) ; [accusé de lecture Mistral](../reports/DOC-001-ADOPTION-MISTRAL-20261227.md) — branche `docs/memoire-centrale-flamquiz-20261227` |

Aucune mission Mistral suivante n'est confirmée active. Cette mention décrit l'état de transmission connu, pas l'état des processus locaux.

Ne jamais présenter une fiche reconstituée à partir d'un rapport secondaire comme un rapport de mission original.
