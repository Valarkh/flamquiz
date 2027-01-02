# État runtime et préproduction — 2 janvier 2027

## Validation CI runtime

- Branche : `feat/preprod-runtime-bind-20270102`
- SHA exact testé : `46960d8f8ea906e2c76b1d431844777c2f944694`
- Run GitHub Actions : [53300039110](https://github.com/Valarkh/flamquiz/actions/runs/53300039110)
- Conclusion : **SUCCESS**, job `validate` terminé.
- Étapes : 16/16 étapes principales réussies, dont Backend L1, Runtime L1, installation Chromium, syntaxe/module photo, build + L2 Chromium, Supabase native jetable, alias loopback, L3 backend, intégration backend/application, parcours intégrés M166/M168/M169/B1/B2/P9-R3/R4/R5, nettoyage et artefacts.
- La preuve est attachée au SHA indiqué ci-dessus. Elle ne constitue pas une preuve de déploiement, de fonctionnement sur un fournisseur hébergé ou sur appareil réel.

## Paquet de déploiement Linux préparatoire

Branche indépendante créée depuis le SHA runtime :

- Branche : `ops/linux-preprod-package-20270102`
- HEAD actuel : `4a8fd8c54c24c0e0227f560ad66bd4c207e664fe`
- Répertoire `deploy/` : runbook de préproduction, unité systemd non privilégiée, modèle Nginx frontend/API, exemple d'environnement sans secrets, script de validation et workflow CI dédié.
- Fichiers de validation : `deploy/scripts/validate.sh` et `.github/workflows/linux-preprod-package.yml`.
- Run de validation du paquet : [53302391509](https://github.com/Valarkh/flamquiz/actions/runs/53302391509)
- SHA exact testé : `4a8fd8c54c24c0e0227f560ad66bd4c207e664fe`
- Conclusion : **SUCCESS**. Les contrôles statiques, le démarrage temporaire de Nginx avec certificat auto-signé, la redirection HTTP→HTTPS, le proxy API loopback (`/health` et `/guest/bootstrap`), le fallback SPA, la livraison d'un asset statique, les en-têtes de sécurité et `systemd-analyze verify` ont réussi.
- Le workflow utilise une API mock locale : il valide le routage Nginx, pas le démarrage du vrai backend connecté à Supabase.
- Deux premières exécutions du validateur ont échoué sur des contraintes du runner (accès aux journaux/ports privilégiés, puis chemin Node absent dans l'image). Le script a été corrigé ; le run réussi est celui du SHA exact ci-dessus.
- Cette CI démarre Nginx et un mock API temporaire pour le smoke test du proxy. Elle ne démarre pas le vrai backend sous systemd, ne valide pas les permissions d'une installation complète, ne teste pas Supabase hébergé et ne remplace pas un essai d'installation sur VM Linux jetable.
- Le paquet reste un modèle à adapter : il ne provisionne aucun serveur et n'installe aucun service. Domaines, certificats, chemins, permissions et paramètres de sécurité devront être vérifiés sur VM avant usage.
- Aucun fournisseur, compte, région, domaine ou ressource cloud n'a été sélectionné ni créé.

## Points restant à lever avant préproduction réelle

1. Installer le paquet sur une VM Linux jetable et vérifier le démarrage effectif, les permissions, l'arrêt contrôlé, Nginx en service, les journaux et le rollback.
2. Approuver le fournisseur et la région UE ; provisionner uniquement après décision explicite.
3. Configurer Supabase hébergé, secrets, TLS, DNS, sauvegardes/restauration et supervision.
4. Valider Google OAuth et le fournisseur IA réel, sans exposer de secrets.
5. Effectuer les parcours sur appareils réels et une bêta familiale contrôlée avant toute ouverture.

## Protection du dépôt

Aucun merge, PR, déploiement ou modification de `main` / `preserved/` n'a été effectué dans cette étape.


## Campagnes applicatives après correction du test PIN

- Correctif du test déterministe `backend/test/pin.test.js` : branche runtime @ `e03b4339ba51eec3c1209b6d87d6a51ade8a5b46`, branche packaging @ `bb5a0366728d06e4c0b72608e958e591e73b20df`.
- Le défaut corrigé était uniquement un test aléatoire : la présence fortuite de `2468` dans une chaîne hexadécimale de sel/hash pouvait provoquer un échec alors qu'aucun PIN brut n'était stocké.
- Backend L1 et Runtime L1 : SUCCESS sur les deux nouveaux SHAs.
- Campagne applicative complète M171 : runtime run [53301437839](https://github.com/Valarkh/flamquiz/actions/runs/53301437839), packaging run [53301442547](https://github.com/Valarkh/flamquiz/actions/runs/53301442547) — en cours au moment de cette mise à jour. Ne pas annoncer de validation complète avant leur conclusion.
- CI dédiée paquet Linux : run [53301442548](https://github.com/Valarkh/flamquiz/actions/runs/53301442548), SUCCESS sur le SHA packaging exact `bb5a0366728d06e4c0b72608e958e591e73b20df`.


## Smoke test Linux local complémentaire — 2 janvier 2027

Sur un conteneur Debian 13 local (Node v22.16.0, Nginx 1.26.3, systemd-analyze 257), le modèle Nginx a été exercé avec un certificat auto-signé et une API Node mock sur loopback :

- HTTP redirigé vers HTTPS.
- `/health` et `/guest/bootstrap` relayés vers `127.0.0.1:43229`.
- Route SPA inconnue renvoyée vers `index.html`.
- Asset statique servi correctement.
- Vérification des en-têtes `X-Frame-Options` et `X-Content-Type-Options`.
- Unité systemd vérifiée par `systemd-analyze verify` sur Debian 13.

Résultat : **PASS**. Ce test local n'est pas une VM isolée, ne démarre pas systemd en PID 1 et utilise un mock API ; il ne valide donc ni le vrai backend, ni les permissions complètes de release, ni un déploiement hébergé.


## Addendum — durcissement du paquet Linux (2 janvier 2027, en cours)

- HEAD de la branche paquet : `ops/linux-preprod-package-20270102` @ `6a260fed8fb88c1da85135a4ae256aafc4ad16c2`.
- Nginx autorise la caméra uniquement same-origin (`camera=(self)`), tout en gardant microphone et géolocalisation refusés.
- `/sw.js` et `/offline-shell-manifest.json` ont une règle explicite `Cache-Control: no-cache`, distincte du cache long des autres assets.
- Le validateur a été étendu : assertions statiques, fixtures du service worker/manifeste, test des réponses HTTP et vérification de leurs en-têtes au travers de Nginx live.
- README paquet mis à jour pour décrire le vrai smoke test Nginx + API mock, et ses limites.
- Échecs intermédiaires documentés : run [53303348476](https://github.com/Valarkh/flamquiz/actions/runs/53303348476) a révélé une assertion de nom de fichier trop stricte ; run [53303509617](https://github.com/Valarkh/flamquiz/actions/runs/53303509617) a révélé que le remappage des sockets IPv6 n'était pas appliqué. Les scripts ont été corrigés.
- Nouvelle CI dédiée : [53303574201](https://github.com/Valarkh/flamquiz/actions/runs/53303574201), en cours au moment de cette mise à jour, sur le SHA exact `6a260fed8fb88c1da85135a4ae256aafc4ad16c2`.
- Campagne applicative M171 sur le même SHA : run [53303574192](https://github.com/Valarkh/flamquiz/actions/runs/53303574192), en attente.

Aucune conclusion de succès n'est revendiquée pour ces deux nouveaux runs tant qu'ils ne sont pas terminés. Aucun serveur réel, compte cloud, domaine ou abonnement n'a été créé ; aucune PR, fusion ou mise en production.


## Mise à jour — validation paquet Linux (2 janvier 2027)

- HEAD paquet : `ops/linux-preprod-package-20270102` @ `c50686a39ca03b8e5f850daf93c02da09ef8d7b2`.
- CI dédiée paquet : [53303808116](https://github.com/Valarkh/flamquiz/actions/runs/53303808116) — **SUCCESS** sur ce SHA exact. Le validateur a réussi les assertions statiques, le test Nginx live, les routes API mockées, le fallback SPA, les assets, les règles `no-cache` du service worker/manifeste, la politique caméra same-origin et `systemd-analyze verify`.
- Campagne applicative M171 : [53303808108](https://github.com/Valarkh/flamquiz/actions/runs/53303808108) — encore en cours au moment de la mise à jour, sur le même SHA exact. Backend L1 et Runtime L1 sont déjà réussis ; installation Chromium en cours. Ne pas annoncer la campagne complète avant conclusion.
- Le run précédent [53303574192](https://github.com/Valarkh/flamquiz/actions/runs/53303574192) a été annulé par la concurrence des nouveaux pushes avant les suites applicatives ; il ne constitue pas un résultat de test.

La validation dédiée ne démarre toujours pas le vrai backend sous systemd et n'est pas une installation VM. Aucun hébergement réel, compte cloud, domaine ou abonnement n'a été créé.


## Clôture de la campagne M171 sur le paquet Linux — 2 janvier 2027

**Résultat final : SUCCESS sur le SHA exact `c50686a39ca03b8e5f850daf93c02da09ef8d7b2`.** Run [53303808108](https://github.com/Valarkh/flamquiz/actions/runs/53303808108). Les 16 étapes principales sont réussies : Backend L1, Runtime L1, installation Chromium, syntaxe/photo L1, build et L2 Chromium, arrêt preview, stack Supabase native jetable, alias loopback, L3 backend M160 à B2 et P9-R3/R4/R5, intégration backend/application, parcours M166/M168/M169/B1/B2/P9, nettoyage et artefacts. La CI dédiée du paquet [53303808116](https://github.com/Valarkh/flamquiz/actions/runs/53303808116) est également SUCCESS sur ce SHA.

La branche paquet est donc validée par la campagne applicative M171 et le validateur Nginx dédié. Cela ne remplace pas l'installation sur une vraie VM Linux : le test Nginx dédié utilise une API mock, et les jobs applicatifs tournent sur l'environnement CI jetable. Restent à faire : installation sur VM jetable, démarrage du vrai backend sous systemd, tests de redémarrage/rollback et essais sur appareils physiques. Services hébergés, Google OAuth réel et IA externe non validés. Aucun déploiement réel ni provisionnement cloud.


## Préparation de la validation sur VM — 2 janvier 2027

Après la clôture M171 sur `c50686a39ca03b8e5f850daf93c02da09ef8d7b2`, ajout d'un contrôle post-installation non destructif dans la branche `ops/linux-preprod-package-20270102` : `deploy/scripts/smoke-installed.sh`. Il contrôle systemd actif, santé du vrai backend sur `127.0.0.1:43229`, absence d'écoute non-loopback, health HTTPS via Nginx, en-têtes navigateur, `no-cache` du service worker/manifeste et fallback SPA. Le README documente son invocation sur VM de test sans données réelles.

HEAD paquet actuel : `52cece8bbc83b0e489d16d6f8907d28d3fb01dc8`. CI dédiée du paquet [53304467431](https://github.com/Valarkh/flamquiz/actions/runs/53304467431) : **SUCCESS** sur ce SHA exact, y compris validation de syntaxe du nouveau script. Campagne M171 [53304467426](https://github.com/Valarkh/flamquiz/actions/runs/53304467426) : en cours sur ce même SHA au moment de cette note ; elle doit finir avant d'attacher les preuves applicatives au nouveau commit.

Le smoke test VM est préparé mais pas exécuté : aucune VM, aucun fournisseur cloud et aucun abonnement n'ont été provisionnés. `main` et `preserved/` restent intacts.


## Clôture M171 sur le HEAD actuel du paquet Linux — 2 janvier 2027

**Résultat final : SUCCESS sur le SHA exact `52cece8bbc83b0e489d16d6f8907d28d3fb01dc8`.** Run [53304467426](https://github.com/Valarkh/flamquiz/actions/runs/53304467426). Les 16 étapes principales sont réussies : Backend L1, Runtime L1, installation Chromium, syntaxe et module photo L1, build et suite L2 Chromium, arrêt preview, stack Supabase native jetable, alias loopback, L3 backend M160 à B2 et P9-R3/R4/R5, intégration backend/application, parcours M166/M168/M169/B1/B2/P9, nettoyage et artefacts.

La CI dédiée du paquet [53304467431](https://github.com/Valarkh/flamquiz/actions/runs/53304467431) est également SUCCESS sur ce SHA. Le nouveau script `deploy/scripts/smoke-installed.sh` est donc présent sur un paquet dont la campagne applicative et la validation dédiée sont toutes deux vertes.

**Limite importante :** aucun de ces runs ne constitue une installation sur VM. Le prochain contrôle doit être exécuté sur une VM Linux jetable avec le vrai backend sous systemd, puis `sudo bash deploy/scripts/smoke-installed.sh https://<domaine-approuve>`. Le script n'a pas encore été exécuté sur une machine installée. Aucun serveur, domaine, compte cloud ou abonnement n'a été provisionné ; aucun déploiement réel.
