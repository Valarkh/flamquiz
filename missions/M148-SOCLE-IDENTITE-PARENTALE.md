# M148 — Socle d'identité parentale multi-méthode

## Autorisation et statut
- Demandeur : propriétaire du projet.
- Autorisation explicite : commencer l'implantation initiale du socle parent e-mail/mot de passe et préparer l'intégration Google OAuth ; configuration Google réelle et tests avec comptes réels différés.
- Responsable : Mistral Vibe, après remise de cette fiche par le propriétaire.
- Statut : proposée — aucun démarrage confirmé.
- Date : 27/12/2026.

## Références de travail
- Dépôt : Valarkh/flamquiz.
- Branche documentaire : docs/memoire-centrale-flamquiz-20261227.
- Lire DEC-019/020/025/026/028, le contrat cible Identity et les protocoles de démarrage/reprise.
- Base de code : non arbitrée. Examiner les candidats et leurs preuves avant de choisir ; ne pas supposer que le HTML de main est la référence la plus récente.

## Objectif et périmètre
- Contrôle initial non destructif DEC-027 : identité environnementale, workspace, branche/HEAD, état local, ressources/zombies ; préserver les travaux utiles. Ne jamais utiliser le clone partiel M145, ses six packs, ni toucher à M144/PID 1.
- Cartographier les candidats de code et dépendances auth. Si aucune base d'intégration sûre n'est démontrée, garder le prototype isolé et documenter le point d'intégration ; ne pas modifier arbitrairement le HTML racine.
- Définir un contrat Identity indépendant du fournisseur : e-mail/mot de passe, Google OAuth/OIDC, association explicite et vérifiée des méthodes à un seul compte parent.
- Prévoir validation serveur, sessions, récupération de compte, déconnexion/révocation et rechargement serveur de la famille après connexion.
- Pour Google : préparer interfaces/adaptateur et tests simulés ; flux Authorization Code + PKCE lorsque pertinent, validation serveur des jetons, protection state/nonce contre CSRF/rejeu.
- Pour e-mail/mot de passe : ne pas inventer de cryptographie ni de stockage de mots de passe ; utiliser une abstraction sûre et documenter hachage, vérification e-mail, limitation des tentatives et récupération.
- Tests fictifs : identité reconnue, association explicite, refus d'association ambiguë, récupération famille sur nouvel appareil simulé, absence d'écrasement par cache vide, refus d'accès inter-famille.

## Exclus
- Aucun choix définitif de fournisseur d'identité/backend/hébergeur/framework sans justification et arbitrage documenté.
- Aucun client secret OAuth réel, aucune console Google, aucun compte Google réel ni test OAuth réel dans cette mission.
- Aucune migration, donnée réelle, dépense, merge, publication, déploiement ou changement d'hébergement.
- Ne pas modifier le HTML M136/M138 archivé ou le working tree préservé sans validation distincte.

## Critères d'acceptation
- [ ] Rapport de contrôle initial environnemental conforme DEC-027.
- [ ] Cartographie des candidats et justification du périmètre d'intégration.
- [ ] Contrat Identity documenté pour les deux méthodes et leur association vérifiée vers un compte parent unique.
- [ ] Prototype isolé ou intégration limitée/réversible, sans secret ni dépendance fournisseur exposée au navigateur.
- [ ] Tests locaux/simulés documentés pour connexion, association, refus de doublon ambigu, récupération famille et refus inter-famille.
- [ ] Google OAuth prêt à recevoir une configuration réelle ultérieure, sans prétendre qu'il fonctionne avec Google en production.
- [ ] Branche dédiée et sauvegarde GitHub vérifiée si code créé ; aucun changement hors périmètre.
- [ ] Rapport final complet : commits, fichiers, commandes, preuves, tests non exécutés et limites.

## Dépendances, risques et conditions d'arrêt
- Dépendances : DEC-019/020/025/026/028 ; contrat Identity ; choix de base technique ouvert.
- Arrêt si environnement instable, hausse répétée des zombies, seuils DEC-027 dépassés, travaux locaux non préservés, base incertaine ou besoin d'un secret réel.
- Si l'authentification existante ne peut être modifiée sans risque, ne pas la remplacer : produire un prototype isolé et un plan d'intégration.
- Une seule mission Mistral active à la fois ; attendre le rapport final avant toute suivante.

## Résultat final
- **Statut final : BLOQUÉE — implantation non commencée.**
- Environnement identique à M147 (hostname, boot_id, namespace PID) ; clone partiel `blob:none`.
- Pendant la création de branche, le checkout a échoué sur un objet promisor manquant après un fetch ciblé ; zombies 5→6. `FETCH_HEAD` et une ref de suivi distante ont été écrits. `main`/HEAD et working tree rapportés inchangés ; aucune branche M148 locale.
- Aucun contrat, adaptateur, prototype, test, commit, push ou PR. Aucun code produit modifié.
- Ne pas répéter le fetch/checkout. Toute reprise exige un arbitrage du propriétaire sur INFRA-010, un nouvel environnement/clone complet après préservation vérifiée, ou un flux API GitHub explicitement autorisé après revue des risques.
- Rapport : [M148 — rapport final bloqué](../reports/M148-SOCLE-IDENTITE-BLOQUEE-20261227.md).

## Transmission
- [ ] Changements de code sauvegardés : aucun changement de code n'a été produit.
- [x] Rapport final archivé ; index/état projet actualisés ; registre des anomalies réconcilié.
