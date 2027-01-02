# État runtime et préproduction — 2 janvier 2027

## Validation CI runtime

- Branche : `feat/preprod-runtime-bind-20270102`
- SHA exact testé : `46960d8f8ea906e2c76b1d431844777c2f944694`
- Run GitHub Actions : [53300039110](https://github.com/Valarkh/flamquiz/actions/runs/53300039110)
- Conclusion : **SUCCESS**, job `validate` terminé.
- Étapes : 16/16 étapes principales réussies, dont Backend L1, Runtime L1, installation Chromium, syntaxe/module photo, build + L2 Chromium, Supabase native jetable, alias loopback, L3 backend, intégration backend/application, parcours intégrés M166/M168/M169/B1/B2/P9-R3/R4/R5, nettoyage et artefacts.
- La preuve est attachée au SHA indiqué ci-dessus. Elle ne constitue pas une preuve de déploiement, de fonctionnement sur un fournisseur hébergé ou sur appareil réel.

## Paquet de déploiement Linux préparatoire

Une branche indépendante a été créée depuis ce SHA runtime :

- Branche : `ops/linux-preprod-package-20270102`
- HEAD actuel : `c85d03f2a0ab0a9694700d9395f9c7ba72c985e4`
- Répertoire `deploy/` : runbook de préproduction, unité systemd non privilégiée, modèle Nginx frontend/API et exemple d'environnement sans secrets.
- Le paquet est un modèle à valider. Il ne provisionne aucun serveur et n'installe aucun service. Les domaines, certificats, chemins, permissions et paramètres de sécurité devront être adaptés et vérifiés sur une VM jetable avant usage.
- Aucun fournisseur, compte, région, domaine ou ressource cloud n'a été sélectionné ni créé.
- La branche de packaging n'a pas encore de CI dédiée ni de validation sur VM Linux. Ne pas la présenter comme un paquet opérationnel prêt à déployer.

## Points restant à lever avant préproduction réelle

1. Faire relire et valider le paquet sur une VM Linux jetable (Nginx `nginx -t`, unité `systemd-analyze verify`, permissions, arrêt/redémarrage et rollback).
2. Approuver le fournisseur et la région UE ; provisionner uniquement après décision explicite.
3. Configurer Supabase hébergé, secrets, TLS, DNS, sauvegardes/restauration et supervision.
4. Valider Google OAuth et le fournisseur IA réel, sans exposer de secrets.
5. Effectuer les parcours sur appareils réels et une bêta familiale contrôlée avant toute ouverture.

## Protection du dépôt

Aucun merge, PR, déploiement ou modification de `main` / `preserved/` n'a été effectué dans cette étape.
