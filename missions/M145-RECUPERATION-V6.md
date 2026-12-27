# M145 — Récupération et préservation de la source V6

- **Statut : AUTORISÉE — fiche préparée, mission non démarrée.**
- **Responsable d'exécution :** Mistral Vibe, sur instruction du propriétaire.
- **Coordination :** ChatGPT.
- **Date de cadrage :** 27 décembre 2026.
- **Dépôt central :** `Valarkh/flamquiz`.
- **Branche documentaire de référence :** `docs/memoire-centrale-flamquiz-20261227`.
- **Objectif :** retrouver la source V6 locale historique, en préserver une copie vérifiable dans GitHub et documenter exactement ce qui a été récupéré, sans toucher à la source ni à l'application en production.

## 1. Contexte connu — pistes, pas preuves locales actuelles

Les traces historiques indiquent :
- branche locale Mistral : `vibe/restore-v6-ab27fb` ;
- checkpoint cité : préfixe `9028840…` ;
- autre branche citée : `vibe/sync-v6-236795`, non retrouvée sur GitHub ;
- V6 aurait été développée dans `prototype-local`, avec une architecture en couches V6→V5→V4→V3→V2→V1→V0, Cloudflare D1 et IndexedDB outbox ;
- capacités rapportées : devices, revisions, operations, conflict handling, auth/profiles, quiz/document sync, idempotency, offline outbox/recovery, stars/results projection ;
- quatre suites de tests mentionnées historiquement : browser, conflicts, resilience, sync. Les nombres de tests rapportés ne sont pas harmonisés ;
- V6 a été travaillée en simulation multi-appareils locale ; aucun backend distant réel ni déploiement n'est établi.

Ces éléments servent uniquement de pistes de recherche. **Ne pas supposer que la branche, le checkpoint, les fichiers ou les tests existent encore sous ces formes.** Le dossier de reprise centralisé est `reports/DOSSIER-REPRISE-V6-20261227.md`.

## 2. Lecture préalable obligatoire

Lire intégralement le protocole et les documents centraux avant toute commande :
- `project/PROTOCOLE-DEMARRAGE.md`
- `project/ETAT-PROJET.md`
- `project/ARCHITECTURE.md`
- `project/DECISIONS.md`
- `project/ROADMAP.md`
- `project/REGLES-DE-TRAVAIL.md`
- `missions/INDEX.md`
- `missions/ETAT-ACTUEL.md`
- `missions/TEMPLATE.md`
- `project/INVENTAIRE-COLLECTE-INTER-ENVIRONNEMENTS.md`
- `reports/REGISTRE-ANOMALIES.md`
- `reports/DOSSIER-REPRISE-V6-20261227.md`
- rapport final M144 et fiche M144.

Confirmer explicitement qu'aucune autre mission Mistral n'est active. M144 est arrêtée/BLOCKED et ne doit pas être reprise dans M145.

## 3. Périmètre autorisé

### Phase A — localisation en lecture seule
1. Identifier précisément le dépôt/workspace local Mistral concerné.
2. Capturer l'état initial : chemin, branche, HEAD, `git status --porcelain=v2 --branch`, worktrees existants, et empreinte de la sortie brute.
3. Vérifier les ressources avant inspection : nombre de zombies, `pids.current/pids.max`, mémoire disponible.
4. Rechercher d'abord les références exactes connues :
   - branche locale `vibe/restore-v6-ab27fb` ;
   - commit/checkpoint commençant par `9028840` ;
   - répertoire `prototype-local` ;
   - branche `vibe/sync-v6-236795` si elle existe localement.
5. Si ces références ne sont pas présentes, faire une recherche bornée dans les refs, reflogs et objets Git pertinents. Ne pas lancer de scan global coûteux ni de récupération destructive.
6. Identifier le commit exact de la source V6, son parent, son arbre, les fichiers et les éventuelles différences non commitées qui appartiennent à V6.

### Phase B — préservation isolée
1. Ne jamais changer de branche dans le workspace source, ne pas réinitialiser, nettoyer, stash, rebase, cherry-pick ou modifier ses fichiers.
2. Créer un worktree séparé à partir du commit V6 exact, dans un répertoire neuf et explicitement distinct du worktree M144 :
   `/workspace/github__Valarkh__flamquiz-m145-v6-recovery`
   Si le chemin existe déjà, ne pas le réutiliser ni le vider : choisir un autre chemin neuf et le signaler.
3. Préserver la source V6 sous `preserved/V6/` sur une branche d'archive dédiée, en conservant la structure et les octets des fichiers pertinents.
4. Inclure le code source, migrations, tests, fixtures, scripts, documentation, fichiers de configuration non secrets et historiques de commits utiles à comprendre V6.
5. Exclure les dépendances installées, caches, artefacts temporaires et fichiers générés sans valeur de source. Les inventorier dans le rapport plutôt que les copier.
6. Si des modifications non commitées V6 sont trouvées, ne pas les mélanger au snapshot commité : les inventorier séparément, avec statut et empreintes. Ne les copier qu'en préservation séparée si leur appartenance à V6 est certaine et si aucune donnée sensible n'est présente.
7. Ne jamais écraser une destination existante. Si `preserved/V6/` ou la branche cible existe déjà, arrêter la copie et comparer d'abord les contenus.

### Phase C — intégrité, sensibilité et transmission
1. Établir un manifeste exhaustif : chemin source, chemin destination, taille en octets, SHA-256, blob Git source, commit source, statut suivi/non suivi, catégorie et méthode de revue.
2. Recalculer les SHA-256 directement depuis les octets source et destination ; effectuer une comparaison binaire pour chaque fichier copié.
3. Relire les fichiers archivés depuis GitHub après publication et comparer les blobs/taille/empreintes disponibles.
4. Revue de sensibilité avant publication : secrets, tokens, clés privées, identifiants, données personnelles ou données réelles d'enfants. Ne jamais afficher une valeur secrète dans le rapport. Si un secret ou une donnée sensible est détecté, arrêter la publication du fichier concerné et rapporter le chemin et la nature générale sans révéler la valeur ; ne pas le supprimer ou le réécrire silencieusement.
5. Publier le rapport final sous `reports/M145-RECUPERATION-V6-20261227.md` et le manifeste sous `preserved/V6/MANIFESTE-RECUPERATION.md`.

## 4. Branche et autorisations GitHub

- Branche d'archive proposée : `preserved/v6-recovery-20261227`.
- Base : HEAD de la branche documentaire indiqué au démarrage, après revalidation.
- Vérifier que la branche et les destinations n'existent pas avant création.
- Ne pas modifier `main`, la branche documentaire existante, les PR ou toute autre branche.
- Les commits et push sont autorisés **uniquement** vers cette nouvelle branche d'archive, après préflight complet et vérification de l'accès.
- Si l'API ou Git refuse une opération (notamment HTTP 403), arrêter immédiatement. **Aucun contournement, aucun push via un autre compte, token, remote ou mécanisme alternatif.** Conserver le worktree isolé et les preuves locales, puis remettre un rapport BLOCKED.
- Ne pas ouvrir de PR, fusionner, publier une release ou déployer.

## 5. Exclusions absolues

- Aucun accès à une base réelle, aucun export/import/restauration de données utilisateur.
- Aucun test sur production, compte Claude réel, service distant ou appareils de famille.
- Aucun test, build, installation de dépendances ou commande lourde dans M145 : la mission est une récupération/préservation. L'audit technique et les tests V6 feront l'objet d'une mission ultérieure après relecture de l'archive.
- Aucun appel payant, aucune création de service, aucun choix de fournisseur, aucune migration.
- Aucun changement au HTML applicatif M136/M138/M111, à `main`, aux PR, à Cloudflare, à l'hébergement ou aux réglages.
- Ne pas toucher au worktree M144 `/workspace/github__Valarkh__flamquiz-m144-transfer`.
- Ne tuer aucun processus, ne signaler aucun PID, ne pas nettoyer les zombies et ne jamais perturber PID 1.

## 6. Surveillance des ressources et conditions d'arrêt

Avant et après les opérations Git, et entre les lots d'inspection :
- relever zombies et `pids.current/pids.max` ;
- signaler toute hausse du nombre de zombies ;
- avertir à 70 %, 80 % et 90 % de capacité PID ;
- à 95 % ou plus, arrêter toute opération potentiellement lourde ;
- si le nombre de zombies augmente, interrompre les opérations non essentielles et investiguer uniquement en lecture seule.

Arrêter également si :
- le workspace, la branche ou le checkpoint ne peuvent pas être identifiés avec certitude ;
- l'état source change pendant la mission ;
- les fichiers V6 sont mélangés avec un autre chantier et ne peuvent pas être séparés sans ambiguïté ;
- un secret ou des données sensibles empêchent une publication sûre ;
- une destination existe déjà et son contenu n'a pas été réconcilié ;
- les hashes ou comparaisons binaires divergent ;
- une permission GitHub manque ou renvoie 403.

## 7. Critères de réussite

M145 est **RESOLVED pour la récupération archivistique** seulement si :
- la source V6 exacte et sa provenance sont établies ;
- le workspace source est inchangé avant/après ;
- tous les fichiers V6 retenus sont préservés sous `preserved/V6/` ;
- le manifeste est complet ;
- les comparaisons binaires et empreintes concordent ;
- les fichiers publiés sont relus depuis GitHub ;
- le rapport documente les exclusions, limites, fichiers non récupérés et tests non exécutés.

Si l'accès GitHub bloque après préparation locale, statut **BLOCKED** ; ne pas présenter la préparation locale comme un archivage central réussi.

## 8. Rapport final obligatoire

Fournir :
- chemin du workspace source, branche/HEAD initial et final, status initial/final et empreinte ;
- référence exacte du commit V6, parent, arbre, provenance ;
- liste des fichiers copiés, exclus, non suivis et modifiés localement ;
- tableau tailles/SHA-256/blob source/blob destination ;
- branche d'archive, commits, HEAD final et liens GitHub, ou erreur précise si bloqué ;
- résultats de revue de sensibilité sans divulguer de secret ;
- ressources PID/zombies avant/pendant/après ;
- confirmations explicites : aucun test/build, aucune base réelle, aucun accès production, aucune modification de main/PR/déploiement ;
- statut final et prochaines étapes recommandées.

**Ne pas démarrer une autre mission Mistral après M145 sans rapport final reçu et nouvel arbitrage du propriétaire.**


## Résultat final — 27 décembre 2026

- **Statut : BLOCKED.** Phase A aboutie ; phases B/C non exécutées.
- Source retrouvée dans `backups/flamquiz-v5-v6-export-bndotz.tar.gz`, commit d'archive `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d`, arbre `f3fe4195487f577148eb165e05f47eec977bc571`, parent `1708bf88ba6bf8a995c5212ac42bfb34aa9daeb5`.
- Archive : blob `bce115c2565424d8ae1b8d5caed4fefa44535709`, 126 408 octets, SHA-256 recalculé `ff591b9142ef590a6b5f8b40e89233838f3c59aab9fce7c920589c1d38a3229a`. Le rapport Mistral indique 39 entrées et 29/29 empreintes internes concordantes.
- La V6 est un travail non commité associé historiquement à `vibe/sync-v6-236795`, base `50444af1f4a34d41f9aa6027a09f126ab809bf9d`, arbre `6fd03691a5ac0d2f5187f4ad45f97453596c856f`, parent `d1920a6434dd550ce62451a5abd4145e19b9ffd9`.
- Le workspace source est resté sur la même branche et le même HEAD. Le status final n'a pas été recapturé ; le clone partiel a néanmoins reçu six packs dans `.git/objects/pack/` pendant un fetch paresseux. Il n'est donc pas certifié inchangé au niveau des objets Git.
- Incident ressources : zombies 15→47 (+32), PID 72/2357 (3,055 %), mémoire 4,693 %. Aucun kill/signal/nettoyage ; tous les zombies PPID 1.
- Aucun worktree M145, copie, manifeste, staging, commit ou push. Aucune revue de sensibilité complète, aucun test/build, aucun accès base réelle/production.
- M144 reste arrêtée/BLOCKED et hors périmètre.
- Rapport final : [M145 — récupération V6](../reports/M145-RECUPERATION-V6-20261227.md).
- **Décision conservatoire :** ne pas relancer de commande Git dans le clone partiel, ne pas supprimer les packs ni intervenir sur les zombies. Toute nouvelle récupération depuis l'archive vérifiée exige une mission distincte et une nouvelle autorisation.
