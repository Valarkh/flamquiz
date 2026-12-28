# Flam’Quiz — recherche des sources originales du runtime M115

Date : 28 décembre 2026  
Statut : recherche sur les sources actuellement accessibles terminée ; absence universelle non affirmée.

## Question

Retrouver les fichiers originaux du runtime M115, notamment `update-client.js` et `sw.template.js`, avant toute décision de remplacement.

## Résultats vérifiés

### GitHub

- La référence historique M115 `c220474b60c64762441b8e0c368f0062a5e4be74` renvoie `404 No commit found` via l'API GitHub et les URLs raw testées.
- La branche `vibe/m136-m138-base-centrale-20261227-b6438e` contient le HTML candidat préservé `preserved/M136-M138/core/FlamQuiz-vivante.html` (264 108 octets) et son manifeste de transfert.
- L'arbre de cette branche ne contient ni `update-client.js` ni `sw.template.js`.
- Le HTML candidat référence `update-client.js` comme script externe ; sa présence est donc nécessaire à l'exécution de ce candidat, sauf adaptation autorisée.
- Le manifeste M139 ne transfère que 21 fichiers approuvés et ne répertorie pas ces deux sources runtime.

### Bibliothèque ChatGPT

La recherche sémantique et le listing récursif de la bibliothèque ont retrouvé deux archives Flam’Quiz pertinentes :

1. `FlamQuiz-backup-2026-12.zip` (678 586 octets) : page claude.ai, HTML de main, manifeste et trois documents JSON/JSONL. Aucun fichier runtime M115, `update-client.js` ou `sw.template.js`.
2. `FlamQuiz_documentation_pour_relecture_Mistral.zip` (29 515 octets) : sept documents Markdown de référence. Aucun code runtime.

Aucun autre fichier de la bibliothèque ne correspond à une archive ou export M115/M136/M138.

### Recherche antérieure de l'environnement Vibe

Le rapport de reprise M156 documente des recherches non destructives dans les arbres de branches, GitHub, espaces locaux (`/workspace`, `/tmp`, `/mnt`, `/home/appuser`) et archives disponibles, sans récupération des sources originales. Cette recherche antérieure est conservée comme preuve historique ; elle n'établit pas l'absence de toute copie externe ou hors d'accès.

## Conclusion

Les sources originales M115 ne sont pas récupérables depuis les références GitHub et les archives de la bibliothèque actuellement accessibles. Cela ne permet pas d'affirmer qu'aucune copie n'existe dans un autre stockage ou un ancien espace Vibe.

Aucune reconstruction de `update-client.js` ou `sw.template.js` n'est présentée comme originale. Aucun runtime de remplacement n'a été écrit, aucun fichier applicatif actif n'a été modifié et aucun déploiement n'a été effectué.

## Décision nécessaire avant la suite

Deux voies restent possibles :

- poursuivre une récupération externe si une copie originale identifiable réapparaît ;
- autoriser explicitement une nouvelle couche runtime indépendante, conçue pour la baseline M136/M138 et le backend M159, avec provenance « reconstruction », sans écraser les sources préservées, sans modifier `main` et sans déploiement.

La seconde voie devra encore définir l'hébergement et le fournisseur IA. Le backend M159 couvre Auth et persistance, mais ne constitue pas à lui seul un remplacement complet de `window.claude` et de `sample.json`.
