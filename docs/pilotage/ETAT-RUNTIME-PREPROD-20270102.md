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
- HEAD actuel : `d7bf8b2991a2a753acadc6d698ac2bb13874a4b9`
- Répertoire `deploy/` : runbook de préproduction, unité systemd non privilégiée, modèle Nginx frontend/API, exemple d'environnement sans secrets, script de validation et workflow CI dédié.
- Fichiers de validation : `deploy/scripts/validate.sh` et `.github/workflows/linux-preprod-package.yml`.
- Run de validation du paquet : [53301093929](https://github.com/Valarkh/flamquiz/actions/runs/53301093929)
- SHA exact testé : `d7bf8b2991a2a753acadc6d698ac2bb13874a4b9`
- Conclusion : **SUCCESS**. Les contrôles statiques des routes API et des protections systemd, la syntaxe Nginx avec certificat auto-signé temporaire et ports non privilégiés, ainsi que `systemd-analyze verify` ont réussi.
- Deux premières exécutions du validateur ont échoué sur des contraintes du runner (accès aux journaux/ports privilégiés, puis chemin Node absent dans l'image). Le script a été corrigé ; le run réussi est celui du SHA exact ci-dessus.
- Cette CI valide les fichiers de configuration et quelques invariants statiques. Elle ne démarre pas le service dans systemd, ne valide pas les permissions d'une installation complète et ne remplace pas un essai d'installation sur VM Linux jetable.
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
