# ROADMAP.md — Feuille de route Flam’Quiz

> **Statut :** version de travail consolidée proposée — non publiée.
> **Références :** `DECISIONS.md`, `VISION.md`, `COORDINATION.md`.
> Les statuts suivent les deux axes définis dans `README.md` et `DECISIONS.md`.

Cette feuille de route organise le travail par étapes cohérentes. Elle ne constitue ni une promesse de calendrier ni une preuve que les éléments sont déjà développés. Les priorités et dépendances peuvent évoluer après les audits et les tests.

## Principes de pilotage

- Sécuriser les fondations avant d'ajouter de nombreuses fonctions.
- Privilégier les solutions gratuites ou peu coûteuses, sans sacrifier sécurité, fiabilité ou réversibilité.
- Travailler par lots limités et vérifiables.
- Distinguer systématiquement l'existant, la cible, les inconnues et les validations requises.
- Aucun déploiement ou changement durable de production sans autorisation explicite du propriétaire.
- La fusion d'une PR ne vaut pas validation fonctionnelle.
- Les documents de référence doivent rester synchronisés avec les décisions et l'état réel.
- L'exception d'urgence est strictement définie dans `COORDINATION.md` et `DECISIONS.md`.

## Phase 0 — Référentiel et gouvernance

**Objectif :** donner à tous les intervenants une source commune et réduire les pertes de contexte.

**État au 25 décembre 2026 : en cours.** Le dossier `docs/` et les **huit documents de référence** ont été créés et publiés sur `main` sous forme de versions reconstituées. Les versions consolidées V3-V7 sont présentes sur la branche `vibe/docs-revision-complete-v3-v7-236795` de la PR #61, mais ne sont pas encore appliquées à `main`. La publication ne vaut donc pas validation définitive du contenu.

Travaux :

- Consolider les documents de référence dans `docs/`.
- Vérifier leur cohérence entre eux.
- Identifier clairement les décisions validées, propositions, inconnues et éléments à tester.
- Documenter les rôles Mistral, Claude, GPT et propriétaire.
- Définir les règles de mission, d'autorisation, de revue et de transmission.
- Tenir un historique des changements et décisions.

Critères de sortie :

- Les documents de référence sont présents, relus et approuvés par le propriétaire.
- Les intervenants savent où retrouver les règles et l'état du projet.
- Les autorisations de modification et de publication sont sans ambiguïté et distinctes.

## Phase 1 — Fondations techniques, sécurité et infrastructure

**Priorité : critique.**

**Objectif :** comprendre précisément le fonctionnement actuel et rendre l'application maîtrisable avant d'étendre ses capacités.

Travaux :

1. Identifier le runtime `window.claude`, son fournisseur réel, le modèle, les endpoints, l'authentification et le mécanisme d'injection.
2. Identifier les services réellement utilisés : hébergement, base de données, stockage, IA, authentification, statistiques et éventuels prestataires.
3. Identifier la configuration Cloudflare réellement utilisée (Pages, Workers ou autre configuration) et les éventuelles intégrations GitHub encore actives ; documenter que Netlify n'est plus la solution d'hébergement retenue et distinguer toute ancienne intégration Netlify historique de l'infrastructure actuelle.
4. Mettre en place ou confirmer les environnements distincts développement, test/préproduction et production — cible `VALIDÉE`, existence effective `INCONNUE`.
5. Établir le modèle de données cible : comptes adultes, profils enfants, quiz, résultats, progression, catalogue et quotas.
6. Concevoir l'isolation des profils côté serveur avant l'ouverture du multi-profil.
7. Vérifier la sécurité des accès, secrets, règles de base de données, chiffrement et limitation des abus.
8. Définir la persistance fiable, la sauvegarde indépendante, l'export, la restauration et la purge.
9. Définir une couche d'accès IA centralisée, contrôlable et remplaçable.
10. Mettre en place des tests automatisés de base, journalisation technique et alertes administratives.

**Situation Netlify / Cloudflare :** conformément à la décision du propriétaire, Netlify n'est plus utilisé comme solution d'hébergement du projet et Cloudflare est la solution retenue. Le type exact du service Cloudflare reste à identifier. Les observations Netlify antérieures sont historiques et ne décrivent pas l'infrastructure actuelle. Une ancienne intégration Netlify semble encore associée au dépôt GitHub, sans que son origine ni son fonctionnement exact soient connus ; les éventuelles intégrations GitHub encore actives restent à identifier, sans modifier aucune configuration externe.

**Aperçu Netlify de la PR #61 — signalé lors de la revue indépendante :** le contrôle GitHub `netlify/flamquiz/deploy-preview` a été signalé comme réussi, avec une URL d'aperçu de PR. Un aperçu automatique Netlify est associé à la PR, distinctement d'un déploiement en production. **Aucun déploiement en production n'a été effectué dans le cadre de cette PR**, mais un déploiement de prévisualisation a bien été signalé. Le mécanisme qui a déclenché cet aperçu reste incertain et ne doit pas être attribué à une personne sans preuve.

Critères de sortie :

- Runtime et services identifiés et documentés.
- Production et environnements identifiés sans ambiguïté.
- Risques critiques de sécurité et de données traités ou explicitement bloquants.
- Stratégie de sauvegarde et restauration testée.
- Modèle de données et stratégie d'isolation approuvés.
- Aucun secret dans le code ou les documents.

## Phase 2 — Fiabilité, persistance et continuité

**Priorité : critique.**

**Objectif :** éviter la perte de données et garantir la continuité des usages essentiels.

Travaux :

- Rendre les erreurs d'enregistrement et de synchronisation visibles et traitées.
- Éviter les écrasements de données et les conflits de synchronisation.
- Définir le comportement hors ligne et la reprise de synchronisation.
- Permettre l'utilisation des quiz déjà enregistrés sans accès au service IA.
- Mettre en place sauvegardes automatiques, copie indépendante et tests réguliers de restauration.
- Définir export, suppression et purge des données.
- Tester les objectifs RPO/RTO **validés comme objectifs de conception, pas comme garanties** : progression et résultats RPO 15 minutes ; quiz personnels, leçons, comptes et paramètres RPO 1 heure ; RTO 4 heures pour incident courant et 24 heures pour incident majeur.
- Vérifier le fonctionnement sur appareils réels et connexions instables.

Critères de sortie :

- Les parcours de sauvegarde, restauration et synchronisation sont démontrés.
- Les erreurs ne sont plus silencieuses pour les opérations critiques.
- Les scénarios hors ligne et de reprise sont testés.
- Les objectifs de continuité sont mesurés ; les écarts sont documentés.

## Phase 3 — Parcours utilisateurs et fonctions pédagogiques

**Objectif :** construire une expérience cohérente pour l'enfant et sa famille sur des fondations fiables.

Travaux :

- Finaliser la gestion de plusieurs profils enfants sur un appareil.
- Mettre en œuvre pseudonyme et code secret, renouvellement et récupération.
- Mettre en place le compte adulte et le rattachement des profils.
- Construire l'isolation stricte des données et la synchronisation multi-appareils.
- Clarifier les parcours de création, consultation, révision et suppression des quiz.
- Structurer le catalogue par pays, programme, niveau, classe, matière et chapitre.
- Déployer progressivement le programme français, avec validation humaine des leçons officielles.
- Versionner les leçons et préserver l'historique.
- **Définir, mettre en place et tester les contrôles pédagogiques et de sécurité automatisés des quiz/exercices IA** — décision `VALIDÉE`, implémentation `NON DÉMONTRÉE`.
- En cas de contenu incorrect ou douteux après les tentatives de correction prévues, refuser le quiz avec un message adapté à l'âge et ne pas le présenter à l'enfant. La mise en attente éditoriale concerne la modération du catalogue, pas le parcours normal de génération.
- Ajouter difficulté adaptative, répétition espacée et retour des notions fragiles.
- Construire un tableau de progression visuel et compréhensible.
- Mettre en place signalement, traitement administratif et suivi des contenus.
- Prévoir l'export des données et la suppression complète des profils/comptes.

**Contributions des familles :** évolution `VALIDÉE` comme fonctionnalité future. Le calendrier est **à planifier**, sans phase ni date de lancement inventée. Cette évolution ne doit pas être présentée comme implémentée.

Critères de sortie :

- Parcours enfant et adulte testés avec plusieurs profils.
- Isolation vérifiée par des tests dédiés.
- Contenus officiels contrôlés avant publication.
- Quiz IA contrôlés avant présentation à l'enfant.
- Progression et historique cohérents après synchronisation et mises à jour.

## Phase 4 — Interface, Flamme, accessibilité et internationalisation

**Objectif :** aboutir à une expérience agréable, cohérente, accessible et performante.

Travaux :

- Stabiliser le système graphique et les composants de l'application.
- Vérifier visuellement les modifications graphiques déjà fusionnées, notamment les accessoires après PR #60.
- Tester les animations de Flamme sur appareils modestes et écrans de tailles différentes.
- Vérifier les états d'expression, transitions, clignements, mouvements et superpositions.
- Vérifier la prise en compte du paramètre de réduction des animations.
- Contrôler les performances, le poids des ressources et les interactions tactiles.
- Corriger les problèmes d'accessibilité : contraste, tailles, lecteurs d'écran, alternatives textuelles, navigation et compréhension.
- Séparer proprement les textes de l'interface des contenus pédagogiques.
- Préparer l'architecture multilingue et les catalogues propres à chaque pays.

Contraintes :

- **Ne pas refondre le rig SVG de Flamme avant le bilan complet** — architecture graphique, tests visuels sur appareils représentatifs, superpositions et zones de contenu, performances sur appareils modestes, réduction des animations, états et transitions — **puis décision explicite du propriétaire**.
- Un audit en lecture seule sans test visuel ne lève pas cette exigence. Une demande de travail ne remplace pas la décision du propriétaire.
- Ne pas ajouter d'animations décoratives qui gênent la lecture ou la compréhension.
- Les changements graphiques restent coordonnés avec Mistral.

Critères de sortie :

- Validation visuelle sur appareils et tailles d'écran représentatifs.
- Réduction des animations vérifiée.
- Accessibilité évaluée sur les parcours essentiels.
- Aucun problème majeur de performance ou de superposition.

## Phase 5 — Économie, publicité et maîtrise des coûts IA

**Objectif :** vérifier la viabilité économique sans dégrader l'expérience ni la confidentialité.

Travaux :

- Mesurer les coûts réels de génération par modèle et type de tâche.
- Comparer les fournisseurs selon qualité, coût, latence, confidentialité et réversibilité.
- Centraliser les appels IA et les limites de consommation.
- **Mettre en place les quotas par profil synchronisés côté serveur et la gestion des erreurs** — décisions `VALIDÉES`, réalisation `À IMPLÉMENTER` et `À TESTER`.
- Garantir qu'une erreur technique ne consomme pas de tentative.
- Définir les prix et quotas Premium après observation des coûts.
- **Laisser les différences de quotas entre offres, les valeurs Premium et les conditions commerciales définitives `EN ATTENTE` tant que le propriétaire ne les a pas arbitrées après mesure des coûts.**
- Concevoir les emplacements publicitaires discrets, non personnalisés et indépendants.
- Vérifier qu'aucune donnée pédagogique n'est accessible aux annonceurs.
- Mettre en place le paiement réservé aux adultes.
- Prévoir alertes de coûts, limites et mécanismes de prévention des abus.

Critères de sortie :

- Coûts réels documentés et contrôlables.
- Quotas testés, cohérents et résistants aux abus.
- Parcours gratuit et Premium compréhensibles.
- Publicités absentes des activités pédagogiques et sans ciblage individuel des enfants.
- Prestataires remplaçables sans refonte majeure.

## Phase 6 — Bêta familiale, conformité et lancement

**Objectif :** vérifier le produit dans des conditions réelles avant toute ouverture publique.

Travaux :

- Tests familiaux privés sur plusieurs appareils et profils.
- Bêta fermée avec un groupe limité de familles volontaires.
- Collecte de retours minimaux sur bugs, pédagogie, explications, ergonomie et accessibilité.
- Audit de sécurité et tests de restauration.
- Audit pédagogique des leçons et des contrôles IA.
- Vérification RGPD/CNIL, DSA, publicité destinée aux enfants, consentements, sous-traitants, transferts et conservation.
- Évaluer la nécessité d'une AIPD/DPIA.
- Vérifier les droits sur la marque, le nom de domaine, le logo, les contenus et les ressources.
- Finaliser la rubrique de transparence destinée aux parents.
- Préparer support, signalements, gestion des incidents et procédures de suppression.
- Vérifier la procédure de retour arrière et la compatibilité des données.
- Obtenir l'accord explicite du propriétaire avant ouverture publique.

La cible validée prévoit trois environnements distincts : développement, test/préproduction et production. Leur existence effective reste `INCONNUE`. Aucune mise en production sans tests, vérification en préproduction, rapport de risques et autorisation explicite du propriétaire.

Critères de sortie :

- Aucun défaut bloquant connu sur les parcours essentiels.
- Restauration et continuité démontrées.
- Audits et obligations applicables traités.
- Retours de bêta analysés et corrections prioritaires effectuées.
- Procédures de support et d'incident prêtes.
- Autorisation explicite du propriétaire.

## Ordre de priorité transversal

1. Sécurité, confidentialité et maîtrise des accès.
2. Intégrité des données, sauvegarde et restauration.
3. Identification des services et séparation des environnements.
4. Parcours enfant et isolation des profils.
5. Qualité pédagogique et fiabilité de la génération.
6. Accessibilité et expérience utilisateur.
7. Gamification et enrichissements graphiques.
8. Modèle économique et ouverture publique.

L'ordre peut être ajusté par le propriétaire si un risque ou une dépendance le justifie.

## Règles de suivi

Pour chaque lot :

- définir un périmètre limité ;
- identifier les fichiers et services concernés ;
- annoncer les interdictions et les risques ;
- préciser les tests et preuves attendus ;
- documenter le résultat et les limites ;
- mettre à jour les documents après validation ;
- ne pas commencer une modification concurrente sur les mêmes fichiers.

Les phases ne sont pas déclarées terminées sur la seule base d'une PR fusionnée. Leur clôture dépend de critères de sortie vérifiés et de la validation du propriétaire.
