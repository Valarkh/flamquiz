# Roadmap technique opérationnelle Flam’Quiz

> Mise à jour : 2 janvier 2027. Objectif prioritaire : obtenir une version candidate cohérente, intégrée et testée, puis la rendre exploitable en préproduction et en bêta familiale. Le chantier pédagogique est maintenu mais hors du périmètre d'exécution immédiat.

## 1. Verdict technique actuel

**Candidate technique validée par la campagne CI GitHub Actions sur son SHA exact `476cdc239bbccac23517c5795df11d69653dafa0` : 11 workflows sur 11 en SUCCESS.** Cela clôt T0 côté CI candidate. La version n'est pas déclarée prête pour préproduction : les services hébergés, OAuth réel, fournisseur IA réel et appareils physiques restent à valider.

### Références Git vérifiées

| Référence | SHA | Constat |
|---|---|---|
| `main` | `7c66278daa1d6be77b0b0ef79eaebc4660657147` | Référence historique protégée ; intacte |
| Branche d'intégration cible | `integration/progression-hardening-m171-20261229` @ `6b1be45a22837bd2140772a947c9cbb13e3f2873` | Base d'intégration à mettre à jour via une seule PR consolidée |
| Branche de validation CI | `integration/candidate-validation-20270102` @ `476cdc239bbccac23517c5795df11d69653dafa0` | P9 + adaptation CI + correctif test M170-B1 ; 11/11 workflows SUCCESS |
| Branche de consolidation propre | `integration/consolidation-ready-20270102` @ `c9bb922bb1a50e355f1ffe60ff715522a75253de` | P9 + seul correctif M170-B1 ; 1 fichier modifié depuis P9 ; aucun filtre CI spécifique ajouté |
| Base P9 consolidée | `fix/p9-r3-r5-schema-modernization-20270102` @ `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52` | Descend de la branche d'intégration, 52 commits en avance, 0 en retard |
| Dernier code M198 | `vibe/m198-generation-contract-47ef92` @ `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` | La branche P9 est 7 commits en avance, 0 en retard |
| PR #87 / M199 isolée | `vibe/m199-offline-shell-47ef92` @ `a61c7a500b8f94267ad109f27fe98741adf24749` | Branche séparée, plus ancienne que la chaîne M197–M198 |
| PR #88 / M197 | `vibe/m197-p9-r2-photo-47ef92` @ `80e34c7ac939911d60c20393ed7d0f700eef4c78` | Étape de la chaîne intégrée |
| PR #89 / M200 | `vibe/m200-p9-r4-revisions-47ef92` @ `ff563f75e28c71ee67a8c74b1ec18c1c7518aefa` | Étape de la chaîne intégrée |
| PR #90 / M201 | `vibe/m201-ai-quota-contract-47ef92` @ `33650d4bf8bc5c468004249655f0e5a5e6a1a24e` | Étape de la chaîne intégrée |
| PR #91 / M198 | `vibe/m198-generation-contract-47ef92` @ `bc4fdbfd9220ef413aaaee6e1a1f729b473c556b` | Tête de la chaîne #88–#91 |

Les comparaisons GitHub confirment que la branche P9 est un descendant linéaire de la branche d'intégration et de M198. La branche dérivée `integration/candidate-validation-20270102` est la candidate CI validée (11/11 SUCCESS), mais elle n'est pas encore intégrée ni prête au déploiement.

### Dépendances PR : résultat de la revue

- **#88 → #89 → #90 → #91** forment une chaîne empilée : M197 → M200 → M201 → M198. La comparaison Git confirme que P9 contient leurs têtes dans son ascendance : P9 est en avance de 29, 20, 15 et 7 commits respectivement, sans retard. Elles ne doivent pas être fusionnées séparément si P9 est intégré en bloc.
- **#87 est indépendante et divergente** : la comparaison avec P9 révèle quatre commits propres à cette branche. Le module `runtime-app/src/offline-shell.js`, les tests M199 et `vite.config.js` sont identiques entre #87 et P9 ; `offline-shell-plugin.js` et `public/sw.js` ont évolué dans P9. Les quatre commits spécifiques #87 ajoutent surtout le workflow autonome et le rapport/les preuves M199. Ne pas fusionner #87 séparément ni écraser les versions plus récentes ; conserver ses artefacts historiques.
- La tête de #87 a une CI historique partielle : tests shell et unitaires réussis selon son rapport, mais historique L2 à 94/97 et intégration P9-R4 à 0/1 sur un ancien sélecteur. Sur la tête M198, les workflows M197, M199, M200 et M201 ont ensuite réussi.
- Sur la tête M198, le workflow M171 a échoué sur des assertions P9-R3/R5 devenues obsolètes avant les corrections P9 : inventaire de schéma incomplet, table catalogue partagée non prévue dans l'ancienne attente, comptage de tables différent. Ce résultat n'est pas une preuve d'échec de la branche P9 corrigée.
- La branche P9 possède ses preuves locales sur le SHA final : L1 R3 2/2, L3 R3 5/5, L3 R5 7/7, E2E R3 1/1, E2E R5 2/2, runtime 201/201 et L3 M171 73/73 avec un skip conditionnel documenté. La branche de validation dérivée de P9 a ensuite obtenu 11/11 workflows GitHub Actions SUCCESS sur son SHA exact.
- Le commit final d'archivage P9 est documentaire ; les workflows CI ont été déclenchés sur la branche dérivée `integration/candidate-validation-20270102` après ajout des filtres de branche et correction du test M170-B1.

## 2. Socle technique déjà démontré

| Domaine | État démontré | Réserve restante |
|---|---|---|
| Accueil, runtime, profils, quiz, progression | Parcours successifs automatisés, tests unitaires et Chromium | Acceptation familiale sur appareils réels |
| Auth et persistance | Supabase local, GoTrue et PostgreSQL réels utilisés dans des tests intégrés ; isolation et suppression contrôlées | Projet hébergé, OAuth Google réel, sauvegarde/restauration externe |
| Hors ligne | M169 reprise/synchronisation ; M180 révisions préproduites ; M181 cycle de vie ; M199 shell versionné, rechargement et réouverture hors ligne ; CI M199 verte sur candidate | Acceptation sur appareils physiques ; ne pas assimiler shell hors ligne à toutes les données offline |
| Photo | M197 sépare les parcours natif et legacy ; validations et preuves Chromium | Formats réels, caméras et appareils physiques |
| Révisions | M200 parcours natif/legacy et reprise hors ligne ; CI candidate verte | Essais sur appareils physiques |
| Quota IA | M201 : GET read-only, POST génération, une unité par génération réussie | Fournisseur réel, facturation et coûts |
| Génération IA | M168 durcissement ; M198 contrat adaptatif 1–8 | Fournisseur réel, secrets, latence, qualité et coûts |
| Suppression profil enfant | M184/M190 et P9-R3/R5 : autorisations, rollback, purge, tombstone et absence de résidus prouvés dans les environnements de test | Rejouer le parcours sur candidate hébergée et appareils |
| P9-R3/R5 | **Validation locale confirmée, archivage final complet** ; manifestes 23/23 et 64/64, scans sans finding ; suites CI candidate vertes | Rejouer les parcours sur préproduction hébergée et appareils |

## 3. Plan d'exécution technique

### T0 — Verrouiller la candidate et ses preuves

**CI candidate clôturée — intégration toujours en attente de décision.**

1. [x] Prendre `fix/p9-r3-r5-schema-modernization-20270102` @ `1a2d8a8…` comme base P9, puis valider la branche dérivée `integration/candidate-validation-20270102` @ `476cdc2…`.
2. [x] Comparer les têtes #87–#91 à P9 : #88–#91 sont déjà dans son ascendance ; #87 est divergente et ses fichiers utiles sont présents, avec plugin/service worker plus récents dans P9.
3. [x] Exécuter les workflows applicables sur le SHA candidat exact : 11 runs GitHub Actions terminés en SUCCESS (matrice détaillée ci-dessous et dans le tableau de bord).
4. [x] Corriger le test E2E M170-B1 obsolète : navigation native M197+ au lieu d'attendre l'iframe legacy avant le lancement d'un quiz. Ce correctif concerne le test, pas le code applicatif.
5. [x] Produire la matrice `fonctionnalité → commit → SHA testé → workflow → résultat`.
6. [x] Préparer `integration/consolidation-ready-20270102` depuis P9 et y appliquer uniquement le correctif de test M170-B1 (commit `c9bb922…`). Comparaison P9 → branche : 1 commit, 1 fichier, 8 lignes modifiées ; aucun code applicatif ni workflow CI modifié.
7. [ ] Ouvrir une seule PR de consolidation vers `integration/progression-hardening-m171-20261229` après décision explicite ; faire exécuter les checks sur l'événement PR et examiner le diff complet (53 commits, environ 300 fichiers par rapport à la base d'intégration).
8. [ ] Garder #87–#91 ouvertes et inchangées jusqu'à la décision d'intégration. Après intégration seulement, décider explicitement de leur clôture documentaire.

**Attention au statut des preuves :** le SHA `c9bb922…` n'a pas encore de runs CI déclenchés sur sa propre branche. Les 11 succès appartiennent au SHA `476cdc2…`. Le contenu du test M170-B1 est identique entre les deux branches ; la branche propre retire les seuls changements de workflow propres à la campagne CI.

**Ordre recommandé :** intégrer P9 en une seule fois ; ne pas merger #88, #89, #90 et #91 séparément ; ne pas merger #87 ; conserver ses preuves propres comme historique.

**Critère de sortie atteint pour la validation CI :** une candidate unique, 11/11 workflows applicables verts sur le SHA exact `476cdc2…`. Cela ne vaut ni intégration par merge ni acceptation préproduction.

### T1 — Préproduction et services réels

**À faire après T0.**

1. Choisir l'hébergement applicatif/API et la région, avec préférence UE ; Cloudflare n'est pas un choix par défaut.
2. Créer les environnements test et préproduction séparés.
3. Déployer/configurer Supabase hébergé : Auth, PostgreSQL, migrations, RLS, Storage si nécessaire et secrets.
4. Tester e-mail/mot de passe et Google OAuth réel, dont récupération de compte et absence de liaison silencieuse.
5. Choisir le fournisseur IA ; valider succès, erreur, timeout, retry, quota, coûts et absence de double débit.
6. Configurer sauvegardes, rétention, alertes et journaux sans données sensibles inutiles.
7. Démontrer export, suppression et restauration sur données synthétiques.

**Critère de sortie :** préproduction accessible, services réels fonctionnels, sauvegarde/restauration démontrée et coûts connus.

### T2 — Acceptation fonctionnelle sur appareils

**À faire après T1, préparation possible en parallèle.**

- Parent : inscription, connexion, récupération de compte, sessions sur plusieurs appareils.
- Enfants : création/changement de profil, PIN facultatif, blocage progressif, suppression parentale.
- Apprentissage : quiz publié, photo, génération IA, correction, résultats, étoiles et progression.
- Hors ligne : ouverture, quiz disponible, fin de session, fermeture/réouverture, retour réseau et synchronisation.
- Sécurité : refus des actions parentales non autorisées, absence de résurrection après suppression, isolation entre familles/profils.
- Export et restauration selon politique retenue.

**Critère de sortie :** protocole passé sur au moins deux appareils physiques représentatifs, sans perte de données ni contournement de sécurité.

### T3 — Ergonomie et accessibilité

**Après les essais réels ; pas de refonte à l'aveugle.**

- Revue des écrans réels enfant et parent : hiérarchie, lisibilité, navigation, retours, erreurs, animations, responsive et accessibilité.
- Corriger les obstacles observés ; préserver les choix qui fonctionnent.
- Ne pas créer de prototypes redondants ni lancer une refonte générale sans preuve d'un problème.

**Critère de sortie :** parcours enfant/parent utilisables sur tailles ciblées et anomalies bloquantes corrigées.

### T4 — Bêta familiale contrôlée

- Définir familles/appareils testeurs, périmètre des données et durée.
- Préparer information vie privée, support et gestion d'incident.
- Activer seulement les fonctions validées.
- Suivre disponibilité et erreurs sans profilage publicitaire.
- Recueillir retours, corriger les blocages et décider explicitement de l'ouverture.

**Critère de sortie :** rapport bêta, anomalies triées et décision de lancement documentée.



### Résultats de la campagne CI candidate — 2 janvier 2027

SHA testé : `476cdc239bbccac23517c5795df11d69653dafa0`, branche `integration/candidate-validation-20270102`.

| Workflow | Run | Conclusion |
|---|---:|---|
| Progression and runtime hardening tests | [53295107399](https://github.com/Valarkh/flamquiz/actions/runs/53295107399) | SUCCESS |
| M201 AI quota contract | [53295107377](https://github.com/Valarkh/flamquiz/actions/runs/53295107377) | SUCCESS |
| M197 native and legacy photo proof | [53295107438](https://github.com/Valarkh/flamquiz/actions/runs/53295107438) | SUCCESS |
| M200 P9-R4 revisions | [53295107431](https://github.com/Valarkh/flamquiz/actions/runs/53295107431) | SUCCESS |
| Runtime independent validation | [53295107477](https://github.com/Valarkh/flamquiz/actions/runs/53295107477) | SUCCESS |
| P9-R2 photo fail-closed | [53295107546](https://github.com/Valarkh/flamquiz/actions/runs/53295107546) | SUCCESS |
| M169 offline resilience | [53295107429](https://github.com/Valarkh/flamquiz/actions/runs/53295107429) | SUCCESS |
| M199 offline application shell | [53295107439](https://github.com/Valarkh/flamquiz/actions/runs/53295107439) | SUCCESS |
| M171 adaptive quiz | [53295107436](https://github.com/Valarkh/flamquiz/actions/runs/53295107436) | SUCCESS |
| P9-R5 guest erasure | [53295107461](https://github.com/Valarkh/flamquiz/actions/runs/53295107461) | SUCCESS |
| HOME-NATIVE-V1 | [53295107433](https://github.com/Valarkh/flamquiz/actions/runs/53295107433) | SUCCESS |

Le premier passage avait révélé un sélecteur M170-B1 obsolète. Le test attendait « Mes révisions » dans l'iframe legacy, alors que depuis M197 l'espace enfant utilise la navigation native et que l'iframe n'est montée qu'au lancement d'un quiz. Le test a été corrigé pour cliquer la navigation native puis attendre le titre de la vue « Mes quiz / Révisions ». Sur le SHA final ci-dessus, M171, M169, HOME-NATIVE, M197, M199, M200, M201, P9-R2, P9-R5, progression/runtime hardening et runtime independent validation sont tous SUCCESS. Le skip conditionnel historique reste qualifié comme tel.

La branche de validation est dérivée de P9 et contient les adaptations nécessaires aux filtres CI ainsi que ce correctif de test. Aucun code applicatif, migration ou donnée utilisateur n'a été modifié dans le correctif M170-B1. La validation CI ne certifie pas les services hébergés, OAuth Google réel, fournisseur IA externe, appareils physiques ou production.

### Complément T1 — architecture de préproduction

Le cadrage détaillé est consigné dans [ARCHITECTURE-PREPRODUCTION-20270102.md](./ARCHITECTURE-PREPRODUCTION-20270102.md). Il confirme que le frontend Vite peut être hébergé en statique et que le backend Node doit rester un service persistant séparé de Supabase. Le bind réseau de `backend/src/server.js` est désormais configurable via `HOST`/`PORT` (défaut local conservé) et validé par la campagne runtime complète sur son SHA exact. Le paquet Linux systemd/Nginx a également passé sa CI de validation de configuration ; l'installation effective sur VM reste à faire. Le document relève aussi une incohérence entre le README backend (confirmations email locales annoncées désactivées) et `backend/supabase/config.jsonc` (`enable_confirmations: true`). Les fournisseurs, régions, coûts et DPA restent à décider ; aucune ressource distante n'a été créée.

## 4. Définition de clôture du plan technique

Le plan de construction est clôturé lorsque :
- une candidate unique est intégrée et ses workflows applicables sont verts ;
- les parcours parent/enfant/quiz/progression/hors ligne/suppression passent de bout en bout ;
- l'environnement de préproduction et les fournisseurs réels fonctionnent ;
- Google OAuth, IA réelle, sauvegarde/restauration et export/suppression sont testés ;
- au moins deux appareils physiques représentatifs passent le protocole ;
- les réserves restantes sont mineures, documentées et acceptées.

Cela ne vaut pas autorisation de publication publique. La bêta et la décision de lancement restent distinctes.

## 5. Règles anti-emballement

- Ne pas rouvrir une fonctionnalité déjà validée sans changement de code/environnement ou anomalie reproductible.
- Ne pas fusionner la PR #87 indépendamment : son implémentation M199 est reprise et évoluée dans la chaîne #88–#91.
- Ne pas considérer les tests de M198 comme tests du SHA P9 final.
- Ne pas transformer un échec historique pré-P9 en défaut actuel sans reproduction sur la candidate.
- Regrouper les correctifs par parcours ; chaque mission doit avoir un résultat vérifiable et un SHA exact.
- Pas de modification de `main` ou `preserved/`, pas de merge, déploiement, suppression ou publication sans demande explicite.


## Hébergement UE — état du comparatif au 2 janvier 2027

Le comparatif préliminaire est documenté dans `ARCHITECTURE-PREPRODUCTION-20270102.md`, section 14. Scénario de chiffrage privilégié, sans approbation ni provisionnement : OVHcloud VPS-1 en France (4,57 € TTC/mois affichés, 2 vCores, 4 Go RAM, 40 Go NVMe, sauvegarde hebdomadaire annoncée) pour frontend statique + backend Node, et Supabase Pro en région Paris `eu-west-3` (25 USD/mois de base documentés). Scaleway DEV1-S Paris est l'alternative VM à recalculer avec stockage et IPv4 ; Render propose Francfort mais pas Paris dans ses régions listées ; Koyeb liste Paris, mais son plan Pro affiché à 29 USD/mois rend l'option moins économique à ce stade.

Cette recommandation est conditionnelle : OVH VPS est non managé et implique administration système, sécurité, supervision, sauvegarde/restauration applicative et continuité de service. Le coût affiché n'inclut ni domaine, ni fournisseur IA, ni dépassements Supabase. Aucun compte, abonnement ou serveur n'a été créé. Toute souscription exige une validation explicite.


## 6. Complément de pilotage — runtime et paquet Linux (2 janvier 2027)

### Runtime Node

- Branche `feat/preprod-runtime-bind-20270102`, SHA testé `46960d8f8ea906e2c76b1d431844777c2f944694`.
- Run [53300039110](https://github.com/Valarkh/flamquiz/actions/runs/53300039110) : **SUCCESS**, 16/16 étapes principales, incluant L1, build/L2 Chromium, Supabase native, L3 backend, intégration et E2E M166/M168/M169/B1/B2/P9-R3/R4/R5.
- Le bind configurable et le shutdown contrôlé sont donc couverts par la CI sur ce SHA. Cela ne démontre pas un déploiement chez un hébergeur.

### Paquet Linux

- Branche indépendante : `ops/linux-preprod-package-20270102`, HEAD `bb5a0366728d06e4c0b72608e958e591e73b20df`.
- Contenu : runbook, unité systemd non privilégiée, modèle Nginx, exemple d'environnement sans secrets, script et workflow CI dédiés.
- Run [53301093929](https://github.com/Valarkh/flamquiz/actions/runs/53301093929) : **SUCCESS** sur le SHA exact `d7bf8b2991a2a753acadc6d698ac2bb13874a4b9`.
- Contrôles : invariants de routes API, upstream loopback, absence d'écoute publique sur le port Node, placeholders de secrets, `nginx -t` avec certificat temporaire et ports non privilégiés, `systemd-analyze verify`.
- Cette validation reste une vérification de configuration sur runner Linux. Elle ne démarre pas le service sous systemd et ne vérifie pas une installation réelle complète.

### Prochaine étape T1

1. Préparer une VM Linux jetable et isolée, sans données personnelles.
2. Installer Node.js `>=22.12.0`, Nginx et le compte système dédié ; adapter domaine, TLS et chemins.
3. Déployer une release frontend/backend de test et exécuter les contrôles de démarrage, health check, proxy, journaux, SIGTERM, redémarrage et rollback.
4. Détruire la VM de test après archivage des résultats ; ne pas créer de service cloud durable sans arbitrage explicite du fournisseur et de la région UE.

Aucun fournisseur, abonnement, serveur ou domaine n'a été sélectionné ni créé. Pas de PR, merge ou déploiement ; `main` et `preserved/` restent protégés.


### Addendum — fiabilité du test PIN et campagne applicative

Le run M171 déclenché sur le paquet initial avait isolé un faux positif dans `backend/test/pin.test.js` : la recherche de la séquence `2468` comme sous-chaîne dans un sel/hash hexadécimal aléatoire pouvait échouer par collision fortuite. Le test vérifie désormais la structure JSON et l'absence de valeur PIN brute, sans recherche probabiliste sur l'hexadécimal.

- Branche runtime : correctif `e03b4339ba51eec3c1209b6d87d6a51ade8a5b46`.
- Branche packaging : correctif `bb5a0366728d06e4c0b72608e958e591e73b20df`.
- Backend L1 et Runtime L1 : SUCCESS sur les deux nouveaux SHAs.
- CI dédiée Linux : [53301442548](https://github.com/Valarkh/flamquiz/actions/runs/53301442548), SUCCESS sur le SHA packaging exact.
- Campagne applicative M171 packaging : [53301442547](https://github.com/Valarkh/flamquiz/actions/runs/53301442547), **SUCCESS** sur le SHA exact `bb5a0366728d06e4c0b72608e958e591e73b20df`, 16/16 étapes principales réussies.
- Campagne applicative M171 runtime : [53301437839](https://github.com/Valarkh/flamquiz/actions/runs/53301437839), **SUCCESS** sur le SHA exact `e03b4339ba51eec3c1209b6d87d6a51ade8a5b46`, 16/16 étapes principales réussies.

La CI dédiée du paquet ne dépend pas du workflow M171 : elle vérifie la configuration Nginx/systemd et les invariants de déploiement. La validation sur VM jetable demeure nécessaire après les campagnes applicatives.


## Addendum — paquet Linux, cache offline et permissions navigateur (2 janvier 2027)

La configuration Nginx du paquet préparatoire autorise désormais l'accès caméra uniquement à la même origine (`camera=(self)`) et conserve microphone/géolocalisation désactivés. Le service worker `/sw.js` et le manifeste `/offline-shell-manifest.json` sont explicitement revalidés avec `Cache-Control: no-cache`, tandis que les assets ordinaires gardent leur cache long. Le validateur vérifie les réponses réelles Nginx de ces deux fichiers et leurs en-têtes avec une API mock locale. Le README décrit désormais ces tests et rappelle qu'ils ne démarrent pas le vrai backend.

Les premières exécutions ont isolé deux défauts du validateur (assertion trop stricte sur les noms des fichiers puis remappage IPv6 incomplet) ; les deux corrections sont présentes dans le SHA `6a260fed8fb88c1da85135a4ae256aafc4ad16c2`. CI dédiée run [53303574201](https://github.com/Valarkh/flamquiz/actions/runs/53303574201) et campagne M171 run [53303574192](https://github.com/Valarkh/flamquiz/actions/runs/53303574192) sont en cours sur ce SHA. Les runs précédents en échec ne sont pas masqués et ne sont pas assimilés à des validations réussies.

Aucun hébergement, serveur, compte cloud, domaine ou abonnement n'a été créé. main et preserved/ restent intacts ; aucun merge ni déploiement n'a été réalisé.


## Mise à jour de la campagne paquet Linux — 2 janvier 2027

La tête actuelle de la branche paquet est `c50686a39ca03b8e5f850daf93c02da09ef8d7b2`. La CI dédiée du paquet [53303808116](https://github.com/Valarkh/flamquiz/actions/runs/53303808116) est **SUCCESS** sur ce SHA exact. Elle a exercé Nginx en service temporaire, redirection HTTPS, proxy API mock local, fallback SPA, asset statique, service worker/manifeste avec `Cache-Control: no-cache`, Permissions-Policy caméra same-origin et vérification systemd.

La campagne applicative M171 [53303808108](https://github.com/Valarkh/flamquiz/actions/runs/53303808108) est en cours sur le même SHA ; Backend L1 et Runtime L1 sont déjà réussis. Le run M171 précédent [53303574192](https://github.com/Valarkh/flamquiz/actions/runs/53303574192) a été annulé par les pushes successifs et n'est pas considéré comme une preuve.

Le smoke test dédié utilise une API mock et n'est pas un déploiement réel. VM jetable, services hébergés, Google OAuth, IA externe et appareils physiques restent à valider. Aucun serveur cloud ni abonnement créé ; main et preserved/ restent intacts ; aucun merge ni déploiement.


## Clôture M171 du paquet Linux — 2 janvier 2027

La campagne applicative M171 [53303808108](https://github.com/Valarkh/flamquiz/actions/runs/53303808108) s'est terminée en **SUCCESS** sur le SHA exact `c50686a39ca03b8e5f850daf93c02da09ef8d7b2`. Les 16 étapes principales ont réussi, y compris les suites L1/L2/L3, la stack Supabase native jetable, l'intégration backend/application, les parcours M166/M168/M169/B1/B2/P9-R3/R4/R5 et le nettoyage/archivage des artefacts. La CI dédiée Nginx [53303808116](https://github.com/Valarkh/flamquiz/actions/runs/53303808116) est également **SUCCESS** sur ce même SHA.

Statut : paquet préparatoire et campagnes CI validés. Prochaine validation distincte : installer le paquet sur une VM Linux jetable, démarrer le vrai backend via systemd, tester les redémarrages et le rollback, puis essayer sur appareils physiques. Les services hébergés, OAuth Google réel et IA externe restent non validés. Aucun déploiement réel ou provisionnement cloud n'a eu lieu ; `main` et `preserved/` restent intacts.


## Préparation du test d'installation sur VM — 2 janvier 2027

Un script de smoke test post-installation en lecture seule a été ajouté : `deploy/scripts/smoke-installed.sh`. Il vérifie service systemd, vrai backend local, bind loopback exclusif, santé publique HTTPS, en-têtes de sécurité, revalidation `no-cache` du shell offline et fallback SPA. Le guide de déploiement explique comment l'utiliser sur une VM isolée. La CI dédiée [53304467431](https://github.com/Valarkh/flamquiz/actions/runs/53304467431) est **SUCCESS** sur le SHA `52cece8bbc83b0e489d16d6f8907d28d3fb01dc8`. La campagne M171 [53304467426](https://github.com/Valarkh/flamquiz/actions/runs/53304467426) est en cours sur ce SHA ; ne pas lui attribuer les résultats de la campagne précédente.

Aucune VM n'a été créée ni aucun coût engagé. La prochaine étape est l'approbation du provisionnement d'une VM Linux jetable, puis exécution de ce script et des vérifications fonctionnelles ciblées. `main` et `preserved/` restent intacts.



## Mise à jour — correction des en-têtes de sécurité Nginx (2 janvier 2027, 13:43 UTC)

Cette section remplace les références de tête de paquet et de statut de campagne des addenda antérieurs ci-dessus ; les historiques restent conservés pour traçabilité.

### Correctif livré

La revue du paquet a relevé un point d'héritage Nginx : lorsqu'un bloc `location` définit son propre `add_header`, les en-têtes définis au niveau serveur ne sont pas automatiquement hérités dans ce bloc. Le `location` des assets statiques (JS, CSS, polices et images) répétait `Cache-Control` et pouvait donc ne pas exposer toutes les protections attendues.

- [x] Répéter explicitement sur les assets statiques `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()` et `X-Frame-Options: DENY`.
- [x] Étendre `deploy/scripts/validate.sh` pour contrôler les en-têtes de sécurité sur la réponse réelle de l'asset `app.js` servi par Nginx pendant le smoke test.
- [x] Mettre à jour `deploy/README.md` pour décrire cette couverture.

### Références et preuves exactes

- Branche paquet : `ops/linux-preprod-package-20270102`.
- HEAD actuel du paquet : `12cebc6c4373057e711b02e47d064d53620fc280`.
- Correctif Nginx et assertions du validateur : commit [2fb1d02d1eafc7443a3f06825612116067e4ee37](https://github.com/Valarkh/flamquiz/commit/2fb1d02d1eafc7443a3f06825612116067e4ee37).
- Complément README : commit [12cebc6c4373057e711b02e47d064d53620fc280](https://github.com/Valarkh/flamquiz/commit/12cebc6c4373057e711b02e47d064d53620fc280).
- CI dédiée Linux [53305526824](https://github.com/Valarkh/flamquiz/actions/runs/53305526824) : **SUCCESS** sur le SHA exact `12cebc6c4373057e711b02e47d064d53620fc280`.
- Campagne applicative M171 [53305526800](https://github.com/Valarkh/flamquiz/actions/runs/53305526800) : **en cours** au moment de cette mise à jour, sur ce même SHA exact. Aucun résultat M171 n'est anticipé ni emprunté à un SHA antérieur.

### Limites et prochaine barrière

La CI dédiée valide le paquet Nginx/systemd et son smoke test avec API mock sur runner Linux ; elle ne constitue pas une installation réelle du backend. Le smoke test post-installation `deploy/scripts/smoke-installed.sh` est préparé, mais il n'a pas encore été exécuté sur une VM.

- [ ] Attendre la conclusion de M171 sur le SHA exact `12cebc6…` et enregistrer son résultat.
- [ ] Obtenir l'accord explicite avant tout provisionnement payant ou création de ressource distante.
- [ ] Après accord, installer le paquet sur une VM Linux jetable et isolée, démarrer le vrai backend via systemd, exécuter le smoke test post-installation, tester arrêt/redémarrage et rollback, puis détruire la VM et archiver les preuves.
- [ ] Après validation VM, poursuivre vers les services hébergés UE, OAuth Google réel, fournisseur IA réel et essais sur appareils physiques selon les décisions de configuration.

Aucune VM, ressource cloud, abonnement ou domaine n'a été créé et aucun coût n'a été engagé. Aucun merge, déploiement ou changement de `main`/ `preserved/` n'a été effectué.


## Nouvelle cible d'hébergement — Hostinger Business Web Hosting (2 janvier 2027)

L'utilisateur dispose déjà d'un abonnement Hostinger Business Web Hosting, avec un site e-commerce artisanal peu consommateur et les ressources affichées suivantes : 50 Go disque, 3 072 Mo RAM, 2 cœurs CPU, 600 000 inodes, 50 sites web, 120 processus maximum, 60 PHP Workers et bande passante illimitée. Ces valeurs sont rapportées depuis son tableau de bord ; elles ne prouvent pas que toutes les ressources sont dédiées à Flam’Quiz.

**Décision provisoire : évaluer Hostinger Business en premier, avant tout nouvel achat de VPS.** La documentation officielle confirme la prise en charge Node.js sur Business, les déploiements GitHub, Vite et les variables d'environnement. Elle précise aussi 120 processus NPROC / 60 entry processes pour le plan Business/Unlimited, un timeout de requête de 120 secondes, l'absence de WebSockets entrants, de workers permanents et de ports/services personnalisés. Le détail est dans [COMPATIBILITE-HOSTINGER-BUSINESS-20270102.md](./COMPATIBILITE-HOSTINGER-BUSINESS-20270102.md).

### Conséquence d'architecture

- Le paquet `ops/linux-preprod-package-20270102` (Nginx + systemd + port loopback fixe) reste la voie VM/VPS et ne doit pas être copié tel quel sur l'hébergement mutualisé.
- Créer un profil Hostinger distinct, utilisant le cycle de vie Node géré par Hostinger et le port de plateforme ; garder le profil VPS intact.
- Étudier une publication Vite statique et une API Node sur un site/sous-domaine distinct, avec CORS explicite, ou une variante mono-site uniquement après audit du client frontend et du shell offline.
- Rendre le pool PostgreSQL configurable : le code actuel fixe 12 connexions par processus (`backend/src/db.js`), à réévaluer pour Hostinger + Supabase pooler.
- Valider les timeouts de génération IA (<120 s), les redémarrages et l'absence de dépendance à un worker permanent.
- La documentation Hostinger permet de désactiver l'auto-déploiement GitHub : le garder désactivé tant que la procédure de release n'est pas approuvée. Ne jamais connecter la boutique existante ni le déploiement Flam’Quiz à `main`.

### Statut et prochaines étapes

- [x] Relever les ressources de l'abonnement communiquées par l'utilisateur.
- [x] Vérifier les capacités et limites Node.js Hostinger dans la documentation officielle.
- [x] Auditer le point d'entrée Node, les variables `HOST`/`PORT`, le pool PostgreSQL et les mécanismes de shutdown sur la branche paquet.
- [x] Documenter les écarts et les garde-fous.
- [ ] Terminer l'audit du client frontend (URL API, CORS, routes SPA, service worker et configuration build-time).
- [ ] Préparer une branche technique Hostinger dédiée avec tests de compatibilité et CI sur SHA exact.
- [ ] N'effectuer aucune création de site, connexion GitHub Hostinger, modification DNS ou déploiement avant accord explicite.

Aucun accès au compte Hostinger n'a été utilisé, aucun site ou sous-domaine n'a été créé, aucun secret n'a été saisi et aucun coût n'a été engagé. Le site e-commerce reste hors périmètre et inchangé. `main` et `preserved/` restent intacts.


### Résultat de l'audit frontend Hostinger (2 janvier 2027)

L'audit du client confirme que l'API est configurée par `runtime-config.json`, séparément de Supabase public ; le service worker met en cache le shell et la configuration publique, mais ignore les appels API/auth/rest. Une API sur une origine dédiée est donc envisageable sous réserve du CORS et des tests réels.

Bloqueurs précis consignés dans `COMPATIBILITE-HOSTINGER-BUSINESS-20270102.md` :
- le script existant `runtime-app/scripts/write-runtime-config.mjs` impose HTTP loopback pour E2E local et ne peut pas produire la configuration distante Hostinger ;
- `runtime-app` importe `../runtime/src`, dont l'accessibilité depuis le répertoire racine de build Hostinger doit être vérifiée ;
- aucun lockfile frontend `runtime-app/package-lock.json` n'a été trouvé ;
- le build Vite n'appelle pas encore le générateur de configuration ;
- `backend/package.json` ne déclare pas de script `start` (Hostinger propose toutefois un fichier d'entrée manuel « Other ») ;
- pool PostgreSQL fixé à 12 connexions à rendre configurable ;
- vérifier l'écoute sur le port plateforme, CORS cross-origin, routes SPA et service worker offline.

**Statut : audit documentaire terminé ; compatibilité faisable en principe, non validée par déploiement.** La prochaine tâche est une branche technique dédiée qui traite ces points avec tests/CI avant toute connexion au compte Hostinger. Aucun site ou sous-domaine n'est créé et aucun déploiement automatique n'est autorisé.


### Première adaptation Hostinger livrée et CI validée (2 janvier 2027)

Branche technique dédiée : `feat/hostinger-business-runtime-20270102), SHA testé `e79e8a85d7104a446db2012aa36e2ad64909d21a). CI Hostinger dédiée #53308298679 : SUCCESS sur ce SHA exact.

Livré :
- pool PostgreSQL configurable par `DATABASE_POOL_MAX), borné 1–12, défaut historique 12 ;
- binding sur `0.0.0.0` si `PORT` est injecté et `HOST` absent, sans changer le défaut loopback local ;
- script backend `npm start) ;
- générateur de configuration frontend Hostinger séparé de l'E2E loopback, HTTPS only, clés Supabase anon/publishable seulement, refus explicite des secrets serveur ;
- commande `npm run build:hostinger) ;
- tests unitaires et workflow CI dédié.

**Statut :** adaptation initiale et CI GitHub validées. Aucun déploiement Hostinger ni test réel sur le compte n'a eu lieu. Les étapes suivantes restent : lockfile frontend reproductible, vérification du build monorepo Hostinger, configuration CORS, routes SPA/service worker, test de démarrage et de redémarrage sur le runtime Hostinger, pool 3 connexions, et test des limites 120 secondes. Ne pas provisionner ni modifier le domaine sans accord explicite.


### Fournisseur Google Gemini (2 janvier 2027)

L'utilisateur a créé une clé Google AI Studio. L'adaptateur backend `gemini` est livré et validé par la CI dédiée #16 sur SHA `e0129aba62ecbc213f0efc68d93c3ea4cc3a3a41` (SUCCESS). Il prend en charge les images multimodales, JSON structuré, en-tête `x-goog-api-key), erreurs normalisées et usage tokens. Modèle sélectionnable via `AI_MODEL). Aucun appel réel ni utilisation de clé réelle n'a encore eu lieu. Ne jamais placer la clé dans le frontend, Git ou le chat. Avant activation : vérifier modèle et coûts, définir quota et concurrence, puis configurer le secret backend sur une plateforme autorisée par l'utilisateur.


Durcissement complémentaire du build frontend : les variables `GEMINI_API_KEY` et `GOOGLE_API_KEY` sont désormais explicitement refusées par le garde-fou de secrets, avec tests. CI Hostinger #18 SUCCESS sur SHA `1a86859c7dbf87d7b7ee943cc7555f204bca16e5` : https://github.com/Valarkh/flamquiz/actions/runs/53308735084


## Cadrage fournisseur IA — tests internes et application enfant (2 janvier 2027)

Une décision de pilotage dédiée est consignée dans [DECISION-FOURNISSEUR-IA-TESTS-20270102.md](./DECISION-FOURNISSEUR-IA-TESTS-20270102.md).

- Gemini Developer API : conserver l'adaptateur technique livré, mais ne pas l'activer dans le runtime Flam’Quiz accessible aux enfants. Les conditions supplémentaires interdisent l'usage dans une application dirigée vers ou susceptible d'être consultée par des moins de 18 ans ; le palier payant ne supprime pas cette restriction.
- Palier gratuit : certains modèles et projets éligibles disposent de quotas limités et spécifiques au modèle. Ne pas activer de facturation pour les tests internes. N'utiliser que des données synthétiques ; la possibilité d'utiliser un outil interne d'auteur pour produire des contenus destinés ultérieurement à une application enfant reste à faire confirmer par écrit par Google.
- Alternative à étudier : OpenAI API documente des garde-fous pour les applications servant des mineurs, mais elle est facturée séparément de ChatGPT et les exigences de rétention/données doivent être évaluées ; ce n'est pas présumé gratuit.
- Évaluer en parallèle un modèle local/open-weight, en tenant compte du coût matériel/maintenance et de la qualité vision/JSON.
- Aucune clé réelle, aucun appel fournisseur, aucune facturation ou déploiement n'a été activé. La CI Gemini #18 [53308735084](https://github.com/Valarkh/flamquiz/actions/runs/53308735084) est SUCCESS sur le SHA exact `1a86859c7dbf87d7b7ee943cc7555f204bca16e5`, mais valide uniquement le code et ses tests.


### Benchmark IA locale — prochaine étape

La décision IA détaille maintenant une présélection documentaire : Qwen3-VL 4B Instruct comme premier candidat, 2B/8B comme témoins selon le matériel, et LFM3-VL-2B comme candidat secondaire avec réserve sur le raisonnement complexe et sa licence. Ollama permet l'entrée image et la sortie contrainte par JSON Schema. Aucun modèle n'a été téléchargé ou exécuté. Avant le benchmark, relever OS, CPU, RAM, GPU/VRAM et espace disque ; ensuite exécuter le protocole de 30 images synthétiques/non personnelles décrit dans [DECISION-FOURNISSEUR-IA-TESTS-20270102.md](./DECISION-FOURNISSEUR-IA-TESTS-20270102.md). Aucun modèle local ne devient fournisseur retenu avant mesures de qualité pédagogique, conformité JSON, latence et mémoire.


## Règle permanente de pilotage — alertes réglementaires sans blocage du développement (2 janvier 2027)

**Décision produit : un sujet législatif, réglementaire ou contractuel non résolu ne doit pas bloquer les travaux de conception, de développement, les tests automatisés ni les essais internes contrôlés.** Il doit être inscrit comme une alerte traçable dans la roadmap, avec une action de résolution et une échéance située avant toute publication publique.

Cette règle ne signifie pas que le sujet est déjà conforme, ni qu'une restriction contractuelle peut être ignorée. Elle sépare explicitement la poursuite du travail technique de l'autorisation de mise à disposition publique.

### Règles d'application

- [x] Consigner les incertitudes légales, réglementaires, contractuelles et de protection des données comme **alertes ouvertes**, et non comme motifs d'arrêt général du projet.
- [x] Continuer les développements et les tests en environnement local, synthétique ou contrôlé, sans données personnelles réelles d'enfants lorsque le cadre applicable n'est pas encore validé.
- [x] Maintenir une architecture interchangeable afin de pouvoir remplacer un fournisseur, un service ou un flux non autorisé sans refonte de l'application.
- [ ] Pour chaque alerte, documenter : périmètre concerné, risque, décision attendue, action corrective, preuve de résolution et responsable de suivi.
- [ ] À la préparation de la bêta externe, effectuer une revue dédiée des alertes qui concernent les testeurs, leurs données et les services effectivement activés.
- [ ] Avant publication publique, obtenir une décision documentée pour chaque alerte : résolue, hors périmètre avec justification, ou bloquante pour la fonction/publication concernée.
- [ ] Ne pas activer en public une fonction, un fournisseur ou un traitement dont l'autorisation ou les garanties nécessaires ne sont pas établies. La date de correction peut être reportée jusqu'à la phase de publication, mais pas au-delà de son ouverture effective.

### Registre initial des alertes à suivre

| ID | Alerte | Traitement pendant le développement | Échéance / critère de levée |
|---|---|---|---|
| REG-01 | Conditions d'utilisation des fournisseurs IA, notamment restrictions d'âge, usages autorisés et droits sur les contenus | Poursuivre les adaptateurs, tests unitaires et simulations avec données synthétiques ; garder chaque fournisseur interchangeable et désactivé tant que son usage public n'est pas validé | Avant activation du fournisseur dans une bêta externe ou une version publique : conditions applicables vérifiées et usage Flam’Quiz explicitement compatible |
| REG-02 | Protection des données des enfants et des familles : base juridique, information, consentement/autorisation parentale le cas échéant, minimisation, droits et suppression | Continuer le modèle de données et les tests avec comptes/données synthétiques ; ne pas collecter de données réelles non nécessaires | Avant collecte auprès de familles externes : parcours d'information, base juridique, autorisations et exercice des droits documentés |
| REG-03 | Contrats et traitements des sous-traitants : hébergeur, base de données, IA, stockage, support et transferts éventuels hors EEE | Continuer l'intégration derrière des interfaces ; ne pas engager de service payant ou transférer de données réelles sans accord explicite | Avant bêta externe/publication selon le service activé : contrats, localisation, sous-traitants ultérieurs, transferts et garanties examinés |
| REG-04 | Photos, images envoyées ou générées : données personnelles éventuelles, droits d'utilisation, conservation, réutilisation et suppression | Tester avec images synthétiques ou autorisées ; conserver les garde-fous techniques et le principe de non-réutilisation | Avant ouverture de la fonction à des utilisateurs externes : règles d'information, droits, durée de conservation, suppression et fournisseur validés |
| REG-05 | Transparence sur les contenus générés par IA, exactitude pédagogique, modération et signalement | Continuer le moteur, les validations de schéma, les contrôles de qualité et la revue humaine des contenus | Avant publication : règles de transparence et de sécurité définies, parcours de signalement et responsabilités opérationnels |
| REG-06 | Mesure d'audience, cookies/traceurs, publicité et communications commerciales éventuelles | Continuer sans publicité comportementale ni traceurs non nécessaires ; les fonctions commerciales peuvent rester désactivées | Avant activation de mesure non essentielle, publicité ou campagnes publiques : obligations d'information, consentement et paramétrage vérifiés |
| REG-07 | Informations publiques du service : mentions légales, politique de confidentialité, conditions d'utilisation, support et contact | Développer et tester l'application sans attendre la rédaction finale des pages publiques | Avant publication du site/service : documents finalisés, cohérents avec les traitements et accessibles aux familles |
| REG-08 | Fournisseur IA temporaire de développement : conditions d'utilisation, restrictions d'usage, coût, rétention et limites techniques différents des critères finaux | Utiliser si besoin une API réelle pour les tests adultes en environnement fermé avec données synthétiques ; plafonner les appels/coûts, garder la clé côté backend, conserver un mock CI et une architecture interchangeable. Un fournisseur interdit pour le scénario précis n'est pas utilisé. | Avant bêta externe/publication : remplacer ou valider le fournisseur pour le périmètre externe, lever les alertes pertinentes et vérifier les secrets, quotas, coûts, traitement et garanties |

**État initial :** alertes ouvertes à instruire ; aucune conclusion de conformité n'est présumée. Ce registre est un outil de pilotage et ne remplace pas une revue juridique adaptée au périmètre réel du lancement.

### Conséquence pour le choix du fournisseur IA

La restriction identifiée dans les conditions Gemini Developer API reste enregistrée dans REG-01. Elle ne bloque pas la poursuite des travaux techniques de Flam’Quiz, du benchmark ni de la préparation d'alternatives. En revanche, elle interdit de traiter l'adaptateur Gemini comme automatiquement autorisé pour le runtime destiné aux enfants : le fournisseur utilisé en bêta externe ou en public devra être validé pour cet usage avant activation. Les essais internes doivent rester dans le périmètre effectivement autorisé par les conditions du fournisseur.

Cette règle s'applique à toutes les prochaines mises à jour des roadmaps technique et pédagogique : **alerter, tracer, poursuivre le travail ; lever les alertes pertinentes avant l'exposition publique.**

### Fournisseur IA temporaire — règle d'exécution

Le fournisseur temporaire est un outil de développement, pas une décision de fournisseur final. Il peut être moins bon marché, moins performant ou offrir des garanties inférieures aux critères de publication ; ces écarts sont suivis dans REG-08 et ne suspendent pas les tests internes. Les essais réels restent réservés aux adultes, sur environnement fermé, avec données synthétiques et conditions fournisseur compatibles avec ce scénario. Aucun fournisseur temporaire n'est exposé aux enfants ou aux familles par simple commodité.
