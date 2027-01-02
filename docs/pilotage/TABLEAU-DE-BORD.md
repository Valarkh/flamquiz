# Tableau de bord technique Flam’Quiz

> Mis à jour le 2 janvier 2027 — périmètre actif : plan technique uniquement. Le chantier pédagogique est conservé dans sa roadmap et mis en pause dans l'exécution immédiate.

## État général

<badge>Candidate validée par CI — préproduction non validée</badge>

| Domaine | État | Prochaine action |
|---|---|---|
| Base candidate | Branche `integration/candidate-validation-20270102` @ `476cdc239bbccac23517c5795df11d69653dafa0` | CI 11/11 SUCCESS ; conserver comme preuve |
| Consolidation propre | `integration/consolidation-ready-20270102` @ `c9bb922bb1a50e355f1ffe60ff715522a75253de` | P9 + seul correctif M170-B1 ; créer une PR unique après décision, CI de ce SHA à déclencher |
| CI candidate | 11 workflows GitHub Actions / 11 SUCCESS sur le SHA exact | Conserver la matrice et traiter tout futur changement sur son propre SHA |
| Correctif M170-B1 | Sélecteur E2E aligné sur la navigation native M197+ ; test vert | Aucun correctif supplémentaire requis |
| PR #88–#91 | Chaîne empilée M197 → M200 → M201 → M198, reprise dans la candidate | Préparer l'ordre d'intégration |
| PR #87 M199 | Branche autonome ancienne, fonctionnalités reprises et évoluées dans la chaîne #88–#91 | Ne pas fusionner séparément ; conserver comme trace historique |
| P9-R3/R5 | Archivage final complet et suites intégrées/autonomes vertes en CI candidate | Réutiliser les preuves exactes, ne pas rouvrir sans anomalie |
| Préproduction | Paquet Linux préparé et CI validée ; VM/hébergement non validés | Valider sur VM jetable, puis arbitrer fournisseur/région UE |
| Services réels | OAuth Google et fournisseur IA non validés | Configurer après décision d'intégration |
| Appareils physiques | Pas de protocole complet réalisé | Essai sur deux appareils |
| Bêta | Non démarrée | Après préproduction et acceptation |

## P0 — Candidate et intégration

- [x] Archivage final P9-R3/R5 : `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52`.
- [x] Comparaison Git : candidate P9 descend de l'intégration (52 commits ahead, 0 behind).
- [x] Vérifier la relation M198 → P9 (7 commits ahead, 0 behind).
- [x] Identifier #87 comme branche indépendante ; #88–#91 forment la chaîne empilée.
- [x] Créer une branche de validation dédiée depuis P9, sans toucher à `main` ni `preserved/`.
- [x] Corriger le test M170-B1 devenu obsolète après la navigation native M197+ : attente de navigation native puis du titre de la vue quiz/révisions, au lieu de l'iframe legacy non montée avant lancement.
- [x] Exécuter les workflows applicables sur le SHA exact `476cdc239bbccac23517c5795df11d69653dafa0` : 11/11 SUCCESS.
- [x] Produire la matrice unique fonctionnalité/commit/SHA/workflow/résultat.
- [x] Revue d'ascendance PR : #88–#91 déjà incluses dans P9 ; #87 divergente mais code M199 utile repris/évolué.
- [x] Préparer une branche propre P9 + correctif M170-B1, sans modifications des filtres CI.
- [ ] Créer une seule PR de consolidation vers la branche d'intégration, après décision explicite ; aucune fusion sans demande explicite.

### Matrice CI — SHA `476cdc239bbccac23517c5795df11d69653dafa0`

| Workflow | Run GitHub Actions | Résultat |
|---|---:|---|
| Progression and runtime hardening tests | [53295107399](https://github.com/Valarkh/flamquiz/actions/runs/53295107399) | SUCCESS |
| M201 AI quota contract | [53295107377](https://github.com/Valarkh/flamquiz/actions/runs/53295107377) | SUCCESS |
| M197 native and legacy photo proof | [53295107438](https://github.com/Valarkh/flamquiz/actions/runs/53295107438) | SUCCESS |
| M200 P9-R4 revisions | [53295107431](https://github.com/Valarkh/flamquiz/actions/runs/53295107431) | SUCCESS |
| Runtime independent validation | [53295107477](https://github.com/Valarkh/flamquiz/actions/runs/53295107477) | SUCCESS |
| P9-R2 photo fail-closed — L1/L2/L3 | [53295107546](https://github.com/Valarkh/flamquiz/actions/runs/53295107546) | SUCCESS |
| M169 offline resilience | [53295107429](https://github.com/Valarkh/flamquiz/actions/runs/53295107429) | SUCCESS |
| M199 offline application shell | [53295107439](https://github.com/Valarkh/flamquiz/actions/runs/53295107439) | SUCCESS |
| M171 adaptive quiz | [53295107436](https://github.com/Valarkh/flamquiz/actions/runs/53295107436) | SUCCESS |
| P9-R5 guest erasure | [53295107461](https://github.com/Valarkh/flamquiz/actions/runs/53295107461) | SUCCESS |
| HOME-NATIVE-V1 | [53295107433](https://github.com/Valarkh/flamquiz/actions/runs/53295107433) | SUCCESS |

**Lecture de la campagne :** les 11 runs sont associés au même head SHA `476cdc2…` et sont terminés avec conclusion `success`. La branche de validation contient le branchement CI nécessaire et le correctif du test E2E M170-B1 ; aucun changement fonctionnel de l'application n'a été apporté par cette correction de test. Le test M170-B1 attend désormais la navigation native, car l'iframe legacy est montée à la demande au lancement d'un quiz. Le skip conditionnel historique documenté dans certaines suites demeure un skip conditionnel, pas un échec.

## P1 — Préproduction

- [ ] Choisir hébergement et région (préférence UE ; Cloudflare non présumé).
- [ ] Configurer Supabase hébergé, migrations, RLS, secrets et stockage.
- [ ] Tester OAuth Google réel et récupération de compte.
- [ ] Tester le fournisseur IA réel, quotas, erreurs, coûts et retries.
- [ ] Démontrer sauvegarde, restauration, export et suppression.

### Détail du cadrage préproduction

Voir [Architecture cible de préproduction](./ARCHITECTURE-PREPRODUCTION-20270102.md). Le bind réseau du serveur Node est désormais configurable (`HOST`/`PORT`) et validé par la CI runtime. Le paquet Linux systemd/Nginx possède également une CI dédiée verte ; il reste à l'essayer sur VM jetable. Le choix des fournisseurs et des plans reste ouvert ; aucun service distant n'est configuré.

### Durcissement arrêt backend — 2 janvier

- [x] Bind `HOST`/`PORT` configurable et tests HTTP réels.
- [x] Arrêt `SIGTERM`/`SIGINT` idempotent : serveur HTTP puis pool PostgreSQL ; 3 tests ajoutés.
- [x] Backend L1 et Runtime L1 SUCCESS sur HEAD `d020187…` (run `53297844455`).
- [ ] L2 Chromium et L3 intégrés sur ce même SHA : campagne encore en cours ; les runs précédents annulés ne valent pas validation finale.
- [ ] Retirer le filtre push temporaire M171 après la fin de la campagne.
- [ ] Réduire/protéger les compteurs actuellement exposés par `/health` avant exposition publique.

### Préparation runtime préproduction

- [x] Isoler le bind réseau du backend dans `feat/preprod-runtime-bind-20270102` @ `46960d8f8ea906e2c76b1d431844777c2f944694` : HOST/PORT configurables, défaut local conservé, documentation et `/health` corrigés.
- [x] Tests ciblés de configuration : 5/5 en exécution locale.
- [x] CI GitHub Actions complète sur le SHA exact `46960d8f8ea906e2c76b1d431844777c2f944694` : run `53300039110`, 16/16 étapes SUCCESS.
- [x] Préparer `ops/linux-preprod-package-20270102` : runbook, unité systemd non privilégiée, Nginx et exemple de secrets sans valeur réelle.
- [x] CI de validation Nginx/systemd/statique sur le SHA exact `bb5a0366728d06e4c0b72608e958e591e73b20df` : run `53301442548`, SUCCESS.
- [x] Corriger le faux positif probabiliste du test PIN dans `backend/test/pin.test.js` ; Backend L1 et Runtime L1 repassent sur les nouveaux SHAs.
- [x] Campagne applicative M171 packaging : run `53301442547` SUCCESS, 16/16 étapes principales sur le SHA exact `bb5a0366728d06e4c0b72608e958e591e73b20df`.
- [x] Campagne applicative M171 runtime : run `53301437839` SUCCESS, 16/16 étapes principales sur le SHA exact `e03b4339ba51eec3c1209b6d87d6a51ade8a5b46`.
- [ ] Installation effective et vérification opérationnelle sur VM Linux jetable ; aucune PR ni intégration à ce stade.

## P2 — Essais réels

- [ ] Parcours parent/enfant complet sur deux appareils.
- [ ] Synchronisation multi-appareils et hors ligne.
- [ ] Photo et génération IA sur appareils réels.
- [ ] Suppression de profil, révocation, absence de résurrection.
- [ ] Revue UI/UX/accessibilité sur écrans réels.

## P3 — Bêta

- [ ] Définir protocole et familles testeurs.
- [ ] Préparer information vie privée, support et procédure incident.
- [ ] Ouvrir une bêta privée après acceptation technique.
- [ ] Produire le bilan et décider de la suite.

## Réserves externes connues

- Pas d'hébergement de production/préproduction validé.
- Pas d'OAuth Google réel validé sur appareil.
- Pas de fournisseur IA externe réel validé.
- Pas d'essai complet sur appareils physiques.
- Pas de sauvegarde/restauration hébergée démontrée.
- Pas de bêta familiale ni de production.

## Protections

`main`, `preserved/`, PR #87–#91 et branches historiques restent protégés. Pas de merge, déploiement, suppression ou publication sans demande explicite. Le chantier pédagogique reste documenté mais n'est pas le chantier actif de cette phase.


### Incident CI Supabase — diagnostic et correction

- [x] Identifier la cause du run `53297844455` : le port PostgreSQL local `127.0.0.1:54322` ne peut pas être réservé lors du démarrage Supabase natif.
- [x] Vérifier que Backend L1 (113/113), Runtime L1 et L2 Chromium sont SUCCESS sur `d020187…`.
- [x] Ajouter `SUPABASE_DB_PORT=55432` au seul step de démarrage Supabase dans le workflow M171, commit `bbc930559e98dd448ae01c0e7a1a6eae656bfef4`.
- [x] Déclencher un run CI sur le SHA exact `bbc930559e98dd448ae01c0e7a1a6eae656bfef4` : run `53298268891` démarré.
- [ ] Confirmer que la stack démarre, puis obtenir les résultats L3 backend et E2E intégrés sur le même SHA.
- [ ] Après campagne complète, retirer le filtre push temporaire et documenter le SHA final.

**Statut exact :** campagne `d020187…` = FAILURE à l'étape stack Supabase ; L3/E2E non exécutés. Le correctif `bbc9305…` est poussé mais non testé par CI. Pas de validation globale revendiquée.


### Clôture campagne runtime et confidentialité `/health` — 2 janvier 2027

- [x] Correctif `/health` : suppression des métriques internes de la réponse publique et test dédié `backend/test/health.test.js`.
- [x] CI complète sur le SHA exact `c2a09635ab1765b1347e1d91bb8aaae3f63821cd`, run `53298748869` : job unique SUCCESS, 16/16 étapes SUCCESS (Backend L1, Runtime L1, L2 Chromium, Supabase native, L3, intégration et parcours E2E M166/M168/M169/B1/B2/P9-R3/R4/R5, nettoyage et artefacts).
- [x] Filtre push temporaire retiré dans le commit dédié `d69bd5becc419dbd674484524045a3073781b38a` ; le déclencheur `push` est désormais général. Le filtre `pull_request` existant est inchangé.
- [x] Vérifier le run déclenché sur le SHA exact `d69bd5becc419dbd674484524045a3073781b38a` : run `53299478867`, 16/16 étapes SUCCESS.
- [ ] Essais sur appareils réels et services hébergés restent non réalisés.

**État de preuve :** `c2a0963…` et `d69bd5b…` sont chacun validés par leur propre campagne CI complète (runs `53298748869` et `53299478867`). Aucune PR, fusion ou mise en production.


### État préproduction — validation du paquet Linux (2 janvier 2027)

- [x] Runtime Node : CI complète sur `46960d8f8ea906e2c76b1d431844777c2f944694`, run [53300039110](https://github.com/Valarkh/flamquiz/actions/runs/53300039110), 16/16 étapes SUCCESS.
- [x] Paquet Linux : branche `ops/linux-preprod-package-20270102` @ `bb5a0366728d06e4c0b72608e958e591e73b20df`.
- [x] Nginx `nginx -t`, invariants de routes API, exemple sans secrets et `systemd-analyze verify` : run [53301442548](https://github.com/Valarkh/flamquiz/actions/runs/53301442548), SUCCESS sur le SHA exact.
- [ ] Essai d'installation sur VM jetable (permissions, lancement systemd, health check, proxy TLS, arrêt, rollback).
- [ ] Choix explicite du fournisseur et de la région UE ; aucune ressource cloud créée.

Détail et limites : [État runtime et préproduction](./ETAT-RUNTIME-PREPROD-20270102.md).


### Complément paquet Linux — durcissement service worker et caméra (2 janvier)

- [x] Autoriser la caméra uniquement same-origin dans la politique Permissions-Policy ; microphone et géolocalisation restent refusés.
- [x] Ajouter `Cache-Control: no-cache` à `/sw.js` et `/offline-shell-manifest.json` pour permettre la détection des nouvelles releases offline.
- [x] Étendre le validateur au smoke test live des deux fichiers et de leurs en-têtes, avec API mock loopback.
- [x] Documenter précisément le périmètre et les limites du smoke test dans `deploy/README.md`.
- [ ] CI dédiée et campagne M171 sur SHA `6a260fed8fb88c1da85135a4ae256aafc4ad16c2` : runs [53303574201](https://github.com/Valarkh/flamquiz/actions/runs/53303574201) et [53303574192](https://github.com/Valarkh/flamquiz/actions/runs/53303574192), en attente de conclusion.
- [ ] VM Linux jetable et essais sur appareils physiques restent à faire.

Les runs intermédiaires [53303348476](https://github.com/Valarkh/flamquiz/actions/runs/53303348476) et [53303509617](https://github.com/Valarkh/flamquiz/actions/runs/53303509617) ont échoué sur des assertions/configurations de test ; leurs causes ont été corrigées dans la branche, sans modifier le backend applicatif.


### Résultat CI dédié du paquet Linux — 2 janvier

- [x] CI dédiée du paquet sur SHA exact `c50686a39ca03b8e5f850daf93c02da09ef8d7b2` : run [53303808116](https://github.com/Valarkh/flamquiz/actions/runs/53303808116), **SUCCESS**.
- [x] Smoke test Nginx live : redirect HTTP→HTTPS, proxy API mock loopback, fallback SPA, asset statique, service worker et manifeste en `no-cache`, en-têtes de sécurité et politique caméra same-origin.
- [ ] Campagne applicative M171 sur le même SHA : run [53303808108](https://github.com/Valarkh/flamquiz/actions/runs/53303808108), en cours ; Backend L1 et Runtime L1 déjà verts.
- [ ] Installation effective sur VM Linux jetable et tests appareils physiques.

Le run M171 précédent [53303574192](https://github.com/Valarkh/flamquiz/actions/runs/53303574192) a été annulé par les pushes successifs ; il n'est pas compté comme une validation.


### Clôture M171 — paquet Linux

- [x] Campagne applicative M171 complète : [run 53303808108](https://github.com/Valarkh/flamquiz/actions/runs/53303808108), **SUCCESS**, SHA exact `c50686a39ca03b8e5f850daf93c02da09ef8d7b2`, 16 étapes principales réussies.
- [x] CI dédiée du paquet : [run 53303808116](https://github.com/Valarkh/flamquiz/actions/runs/53303808116), **SUCCESS**, même SHA.
- [ ] Installation effective sur VM Linux jetable, vérification du vrai backend sous systemd, rollback et tests appareils physiques.
- [ ] Services hébergés, OAuth Google réel et IA externe.

La campagne CI ne vaut pas déploiement ni test sur VM réelle.


### Préparation test VM

- [x] Ajouter `deploy/scripts/smoke-installed.sh`, contrôle post-installation en lecture seule du vrai service systemd/backend/Nginx, du bind loopback, des en-têtes, du shell offline et du fallback SPA.
- [x] Documenter l'usage dans `deploy/README.md`.
- [x] CI dédiée du paquet [53304467431](https://github.com/Valarkh/flamquiz/actions/runs/53304467431) : **SUCCESS** sur SHA `52cece8bbc83b0e489d16d6f8907d28d3fb01dc8`.
- [ ] Campagne M171 [53304467426](https://github.com/Valarkh/flamquiz/actions/runs/53304467426) sur ce SHA : en cours.
- [ ] Exécuter le smoke test sur une VM Linux jetable après approbation explicite du provisionnement.

Aucun hébergement ni coût engagé. `main` et `preserved/` intacts.
