# ROADMAP.md — Feuille de route Flam’Quiz

> **Statut :** version de travail reconstituée — à relire et valider.  
> **Dernière consolidation :** 29 décembre 2026.  
> **Références :** `DECISIONS.md`, `VISION.md`, `COORDINATION.md`.

Cette feuille de route organise le travail par étapes cohérentes. Elle ne constitue ni une promesse de calendrier ni une preuve que les éléments sont déjà développés. Les priorités et dépendances peuvent évoluer après les audits et les tests.

## Principes de pilotage
- Sécuriser les fondations avant d'ajouter de nombreuses fonctions.
- Privilégier les solutions gratuites ou peu coûteuses, sans sacrifier sécurité, fiabilité ou réversibilité.
- Travailler par lots limités et vérifiables.
- Distinguer systématiquement l'existant, la cible, les inconnues et les validations requises.
- Aucun déploiement ou changement durable de production sans autorisation explicite du propriétaire.
- La fusion d'une PR ne vaut pas validation fonctionnelle.
- Les documents de référence doivent rester synchronisés avec les décisions et l'état réel.

## Phase 0 — Référentiel et gouvernance

**Objectif :** donner à tous les intervenants une source commune et réduire les pertes de contexte.

**État au 25 décembre 2026 : en cours.** Le dossier `docs/` et les sept documents de référence ont été créés et publiés sur `main`. Les versions actuellement publiées sont reconstituées à partir des décisions et audits conservés ; elles restent à relire et à valider par le propriétaire. La publication ne vaut donc pas validation définitive du contenu.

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
- Les autorisations de modification et de publication sont sans ambiguïté.

## Phase 1 — Fondations techniques, sécurité et infrastructure

**Priorité : critique.**

**Objectif :** comprendre précisément le fonctionnement actuel et rendre l'application maîtrisable avant d'étendre ses capacités.

Travaux :
1. Identifier le runtime `window.claude`, son fournisseur réel, le modèle, les endpoints, l'authentification et le mécanisme d'injection.
2. Identifier les services réellement utilisés : hébergement, base de données, stockage, IA, authentification, statistiques et éventuels prestataires.
3. Déterminer le rôle réel de Cloudflare, Netlify et GitHub Pages et identifier la production actuelle.
4. Mettre en place ou confirmer les environnements distincts développement, test/préproduction et production.
5. Établir le modèle de données cible : comptes adultes, profils enfants, quiz, résultats, progression, catalogue et quotas.
6. Concevoir l'isolation des profils côté serveur avant l'ouverture du multi-profil.
7. Vérifier la sécurité des accès, secrets, règles de base de données, chiffrement et limitation des abus.
8. Définir la persistance fiable, la sauvegarde indépendante, l'export, la restauration et la purge.
9. Définir une couche d'accès IA centralisée, contrôlable et remplaçable.
10. Mettre en place des tests automatisés de base, journalisation technique et alertes administratives.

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
- Tester les objectifs RPO/RTO retenus : progression et résultats RPO 15 minutes ; quiz et leçons personnels 1 heure ; comptes et paramètres 1 heure ; RTO 4 heures pour incident courant et 24 heures pour incident majeur.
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
- Concevoir des référentiels versionnés et extensibles par pays/système éducatif, matière, niveau et année ; ne pas supposer que le programme français sera l'unique cible. Les correspondances de programme doivent être explicites et vérifiables.
- Versionner les leçons et préserver l'historique.
- Renforcer les contrôles pédagogiques et de sécurité automatisés des quiz/exercices IA ; adapter le nombre de questions au contenu réellement exploitable et à la fiabilité, sans quota fixe de huit questions ni remplissage artificiel.
- Ajouter difficulté adaptative, répétition espacée et retour des notions fragiles.
- Construire un tableau de progression visuel et compréhensible.
- Mettre en place signalement, traitement administratif et suivi des contenus.
- Prévoir l'export des données et la suppression complète des profils/comptes.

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
- Ne pas refondre le rig de Flamme sans analyse et décision préalable.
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
- Mettre en place quotas par profil, synchronisation serveur et gestion des erreurs.
- Garantir qu'une erreur technique ne consomme pas de tentative.
- Définir les prix et quotas Premium après observation des coûts.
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
- Bêta fermée avec un groupe limité de familles.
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


---

# Compléments issus de la veille concurrentielle et de l'audit de compatibilité — 29 décembre 2026

> Cette mise à jour enrichit la feuille de route existante. Elle ne transforme pas les propositions en décisions adoptées, ne vaut pas validation juridique et ne déclare aucune fonctionnalité développée sans preuve. Les lots sont à confronter au code réel avant chaque mission.

## 7. État de référence technique au 29 décembre 2026

Les livraisons suivantes sont documentées sur des branches dédiées et techniquement validées selon leurs rapports, mais **ne sont pas réputées fusionnées dans main ni déployées** :

- **M166 — intégration E2E** : parcours Chromium + backend/Auth/PostgreSQL réels, reprise quiz, progression, synchronisation, offline, idempotence et isolation. Preuve L3 en CI ; pas de validation sur appareils physiques.
- **M167 — harmonisation visuelle** : corrections responsive et cohérence visuelle du shell, captures avant/après ; jeu historique non entièrement retouché ; pas de validation d'usage L4.
- **M168 — fiabilité IA** : validation structurelle, registre durable, idempotence, quotas atomiques et erreurs fournisseur simulées ; la qualité pédagogique réelle des questions reste à mesurer.
- **M169 — résilience quiz offline** : sauvegarde/reprise et publication différée de complétion, sans doublon ; le shell complet n'est pas encore rechargeable hors ligne et L4 reste ouvert.
- **M170-B0/B1/B2** : fondations documentées/implémentées pour l'identité invitée, le rattachement et les allocations de générations selon les rapports de mission ; ne pas assimiler cela à une conformité P9.
- **P9** : toujours bloquant pour toute bêta avec de vraies familles. P9-R1 faisabilité validée ; P9-R2 photo validée techniquement ; P9-R3 investigation d'effacement livrée ; P9-R4 investigation avant authentification livrée et CI réussie. R3+R4 ne sont pas encore implémentés ensemble. Aucun de ces lots ne vaut validation juridique ou conformité globale.
- **P9-R2** : implémentation livrée et techniquement validée sur branche dédiée (HEAD 2414f8f73b02dedd631c3c5920a1691dda0c1c58, CI 52502637829) : réencodage JPEG fail-closed, contrôle signature/dimensions, rejet avant tout appel IA et sans consommation de quota. L1/L2/L3 réussis ; L4 non exécuté. Ne vaut pas conformité P9 globale.

Ces états sont une photographie documentaire. Chaque nouvelle mission doit vérifier les HEAD, les rapports et les preuves les plus récents.

## 8. Lots à ajouter ou préciser dans les phases existantes

### 8.1 Phase 1 — Protection des enfants, identité et contrôles d'accès

Ajouter :
- Construire un **moteur de contrôles P9 versionné par finalité**, avec état explicite et refus fermé lorsque la configuration nécessaire est absente.
- Distinguer les preuves : déclaration d'âge/majorité, identité adulte, confirmation e-mail, autorité parentale, choix de l'enfant et autorisations par finalité. Ne jamais déduire automatiquement l'autorité parentale d'un paiement ou d'un simple e-mail confirmé.
- Contrôler les traitements distants avant toute création de session invitée si la base légale et le parcours le requièrent ; ne pas limiter le contrôle à la seule route de bootstrap.
- Conserver une approche proportionnée : pas de collecte systématique de pièce d'identité ni de biométrie par défaut ; définir une méthode de vérification raisonnable si le niveau de risque ou le droit applicable l'exige.
- Appliquer le contrôle P9 avant chaque opération sensible, notamment première transmission photo/IA, rattachement adulte, activation de fonctions parentales et traitement de données facultatives.
- Ajouter des tests de refus : configuration absente, autorisation manquante/révoquée, mauvais profil, mauvaise finalité, session invitée et tentative d'accès parentale.

Critère de sortie supplémentaire :
- Aucun traitement réel destiné à des enfants n'est activable tant que les finalités, bases légales, informations, preuves et contrôles correspondants ne sont pas validés par le responsable de traitement et, si nécessaire, un DPO/juriste.

### 8.2 Phase 1 et 2 — Photos, génération IA et cycle de vie des données

Ajouter :
- **Prétraitement photo fail-closed** : ne jamais transmettre le fichier original en cas d'échec de conversion ; produire un nouveau JPEG vérifié, dimensions maîtrisées, métadonnées sensibles supprimées ; si une photo échoue, interrompre toute la demande sans appel IA, sans publication et sans débit de crédit.
- Vérifier les octets réellement transmis, pas seulement le résultat visuel du canvas ; utiliser des fixtures synthétiques comportant des métadonnées EXIF/GPS pour les tests.
- Vérifier les limites de taille, format réel, dimensions, nombre de photos, erreurs de décodage, timeouts et absence de fuite partielle.
- Inventorier pour chaque prestataire IA : rôle contractuel, région de traitement, sous-traitants, transferts, rétention, journaux, réutilisation éventuelle, suppression et gestion des incidents.
- Définir les durées et suppressions **par finalité** : photos sources, quiz publiés, progression, compte, traces anti-abus, preuves de consentement, journaux techniques et sauvegardes. Une conservation longue de progression invitée ne justifie pas une conservation identique des photos ou journaux.
- Construire un workflow d'effacement idempotent et vérifiable couvrant base, Auth, stockage objet, navigateur/IndexedDB, prestataires, logs et restauration ; les tombstones doivent empêcher la résurrection par synchronisation ou backup ancien.
- Définir et tester l'export parent et la suppression du profil/compte avec contrôle de périmètre et sans exposition de secrets.

Critères de sortie supplémentaires :
- Toute erreur de prétraitement photo bloque la chaîne complète et ne consomme aucun crédit.
- Les demandes d'effacement ont un état traçable et une preuve de fin par système concerné.
- Les exceptions légales de conservation sont identifiées, limitées et expliquées.

### 8.3 Phase 3 — Qualité pédagogique des quiz générés

Ajouter un lot autonome après stabilisation des contrôles photo et P9 :
- Constituer un corpus **synthétique et représentatif** par niveau, matière, chapitre et type de document ; ne pas utiliser de données personnelles d'enfants.
- Évaluer séparément : fidélité à la source, exactitude de la réponse, absence d'ambiguïté, adéquation au niveau, qualité des distracteurs, explication, couverture des notions et absence de répétitions.
- Tester les cas difficiles : photo floue/cadrage incomplet, page contenant plusieurs exercices, schémas/tableaux, consigne négative, unités, calculs, texte manuscrit, informations manquantes et sources contradictoires.
- Introduire un résultat de contrôle explicite : accepté, rejeté ou à clarifier ; ne pas inventer une question lorsque la source ne permet pas de répondre avec confiance.
- Conserver la règle des questions courtes et accessibles, sans transformer le contrôle qualité en écran de relecture obligatoire pour l'enfant.
- Mesurer les taux d'erreurs par matière et difficulté avant d'ajuster prompts ou modèles.
- Ajouter une procédure de signalement d'une question erronée par le parent, avec retrait/correction ciblée et sans exposer de données d'autres familles.

Critères de sortie :
- Corpus de référence versionné, résultats reproductibles et seuils d'acceptation documentés.
- Les erreurs critiques sont rejetées avant publication ; les explications ne contredisent pas la réponse validée.
- Aucun score global de qualité IA n'est présenté comme preuve de justesse sans analyse par dimension.

### 8.4 Phase 3 — Révisions espacées et apprentissage adaptatif

Ajouter un chantier pédagogique progressif, sans mécanisme culpabilisant :
1. **Étape initiale — “À revoir”** : proposer une courte file de notions/questions à reprendre à partir des réponses réellement observées, des erreurs et de la fraîcheur des tentatives.
2. **Étape suivante — réactivation différée** : planifier des rappels espacés simples, réglables et transparents ; commencer par une heuristique explicable plutôt qu'un modèle opaque.
3. **Étape ultérieure — adaptation** : ajuster difficulté et fréquence selon plusieurs observations, sans conclure à une maîtrise sur un seul QCM.
4. Distinguer notion découverte, en cours d'acquisition, à consolider et maîtrise suffisamment observée ; expliquer que ces états sont des indicateurs pédagogiques, pas des diagnostics.
5. Éviter les séries punitives, pertes de progression, notifications insistantes ou obligation quotidienne.
6. Rendre la fonction facultative et permettre à l'enfant/parent de comprendre pourquoi une notion est proposée.
7. Utiliser uniquement des tentatives confirmées et des projections serveur ; afficher clairement les opérations en attente hors ligne.

Critères de sortie :
- Les recommandations sont explicables, stables et reproductibles.
- Les résultats d'un quiz isolé ne suffisent pas à déclarer une maîtrise.
- Les rappels n'effacent pas la progression et ne pénalisent pas l'absence d'utilisation.

### 8.5 Phase 3 — Espace parent et compréhension de la progression

Ajouter :
- Concevoir un tableau parent **léger**, centré sur les informations qui aident à accompagner : activité récente, matières travaillées, quiz terminés, moyenne descriptive, notions à revoir et progression dans le catalogue.
- Distinguer explicitement moyenne des quiz, meilleur résultat, activité et maîtrise pédagogique ; ne jamais présenter une moyenne comme un niveau scolaire ou une preuve de maîtrise.
- Afficher la période et le nombre de quiz derrière chaque moyenne ; conserver les règles de calcul déjà décidées sauf arbitrage explicite.
- Ajouter une lecture des tendances dans le temps seulement si les données sont suffisantes ; éviter les comparaisons entre enfants et les classements familiaux.
- Permettre au parent de retrouver les informations utiles sans devoir interpréter des indicateurs techniques (révisions, synchronisation, certification).
- Prévoir les états vides et les explications adaptées lorsque le profil débute ou a peu de données.

Critères de sortie :
- Les parents comprennent ce que chaque indicateur mesure et ne mesure pas.
- Les données affichées sont celles du profil et de la période sélectionnés, issues de la projection certifiée.
- Aucun indicateur ne pousse l'enfant à prolonger artificiellement sa session.

### 8.6 Phase 4 — Design, accessibilité et appareils réels

Ajouter :
- Poursuivre la direction visuelle hybride retenue comme hypothèse de travail : univers magique reconnaissable, interface moderne, lisible et structurée ; conserver Flamme comme élément d'identité.
- Réaliser une revue écran par écran avant toute refonte : accueil, sélection de matière, question, réponses/explication, résultat, révisions, badges/progression, espace parent et états d'erreur/chargement.
- Pour chaque écran, décider explicitement ce qui est conservé, simplifié, hiérarchisé ou remplacé ; comparer à des références actuelles sans copier leurs mécaniques de rétention.
- Limiter les décorations et effets lumineux lorsqu'ils réduisent la lisibilité ; animations utiles, brèves, sobres et compatibles avec la réduction des mouvements.
- Tester contraste, tailles de texte, zoom, lecteurs d'écran, labels, ordre de focus, navigation clavier, zones tactiles et compréhension des erreurs.
- Tester les téléphones et tablettes en portrait/paysage, petits et grands écrans, navigateurs supportés, faible mémoire et performances modestes.
- Mesurer les temps de chargement, poids des images/animations, consommation mémoire et stabilité des sessions longues.
- Ajouter une matrice d'appareils représentatifs et un protocole L4 avant toute bêta famille ; les simulations Chromium ne remplacent pas les appareils physiques.

Critères de sortie :
- Parcours essentiels utilisables au zoom et avec technologies d'assistance retenues.
- Pas de débordement, contrôle inaccessible ou texte tronqué bloquant sur les tailles ciblées.
- Animations réduites si l'utilisateur l'a demandé ou si le système le signale.
- Tests L4 documentés sur appareils physiques représentatifs.

### 8.7 Phase 5 — Modèle économique et distribution respectueuse des enfants

Ajouter :
- Décider des canaux visés (web, Google Play, Apple App Store/Kids Category) avant de sélectionner un réseau publicitaire.
- Faire une revue des politiques de chaque store pour les catégories enfants/famille, achats, liens externes, SDK publicitaires, analytics et données transmises.
- Ne pas supposer qu'une publicité non personnalisée est automatiquement permise dans toutes les catégories ; la catégorie Apple Kids est particulièrement restrictive et Google Families impose des exigences spécifiques aux SDK et formats.
- Garder comme invariants : aucune publicité dans un quiz, une révision, une explication ou une récompense ; aucune publicité ciblée/profilage enfant ; aucun message de pression à l'achat ; pas de paywall trompeur ni de compte à rebours artificiel.
- Les achats, abonnements, liens commerciaux et paramètres de paiement restent dans un parcours adulte avec contrôle parental approprié.
- Prévoir une version sans publicité si nécessaire pour satisfaire les règles de distribution ou préserver la confiance.
- Mesurer les coûts IA et le coût de service par usage avant de fixer les tarifs ; expliquer les limites gratuites sans pousser l'enfant à acheter.

Critères de sortie :
- Matrice de conformité store par canal et version datée.
- SDK et prestataires validés avant intégration ; données envoyées minimisées et documentées.
- Parcours d'achat inaccessible depuis l'activité enfant et aucune incitation commerciale dans le jeu.

### 8.8 Phase 6 — Préparation bêta et exploitation

Ajouter avant toute ouverture externe :
- Vérification finale P9 par finalité et revue compétente des bases légales, textes, consentements/autorisation, responsabilités et contrats sous-traitants.
- Test bout en bout des parcours d'information, retrait, révocation, accès, export et suppression.
- Tests d'accessibilité et L4 sur appareils physiques représentatifs.
- Revue de sécurité ciblée sur les surfaces réellement exposées : auth invité, rattachement, photos, génération IA, quotas, stockage et effacement.
- Procédures de support parent, signalement de contenu, correction de quiz erroné, incident de données, indisponibilité IA et restauration.
- Procédure de pause/kill switch pour génération photo/IA et pour une version problématique, sans supprimer les données pédagogiques.
- Test de restauration et de retour arrière avec données synthétiques ; vérifier les migrations et compatibilités.
- Définir les indicateurs opérationnels minimaux sans collecte excessive : erreurs, latence, taux d'échec photo, qualité IA agrégée, conflits de sync, suppressions en attente.

**Règle de blocage maintenue :** aucune bêta avec de vraies familles, aucun traitement réel de photos d'enfants et aucune ouverture publique avant validation P9 et autorisation explicite du propriétaire. Les tests synthétiques locaux peuvent continuer.

## 9. Ordre opérationnel révisé — du plus urgent au plus différable

Cet ordre tient compte de ce qui a déjà été livré techniquement et des dépendances P9. Il ne lance pas automatiquement les missions et ne suppose pas de fusion des branches.

| Ordre | Lot | Priorité | Dépendance / condition | Statut initial |
|---:|---|---|---|---|
| 1 | P9-R2 — prétraitement photo fail-closed | Critique | Mission dédiée ; tests sur octets réellement transmis | PREPARED |
| 2 | P9 — contrôles par finalité, identité adulte/autorité parentale, information | Critique, bloquant externe | Bases légales et parcours à valider ; tests synthétiques | SPECIFIED / REVIEWED |
| 3 | P9 — conservation, export, effacement bout en bout | Critique, bloquant externe | Matrice par finalité et tombstones | PARTIALLY SPECIFIED |
| 4 | Audit de sécurité ciblé M170 invité/rattachement/quota et contrôle avant traitements | Haute | R2 et choix P9 ; aucun fournisseur réel | TO REVIEW |
| 5 | Corpus de qualité sémantique IA et seuils d'acceptation | Haute | Photos synthétiques ; chaîne IA fail-closed | TO PREPARE |
| 6 | Moteur « À revoir » v1, basé sur tentatives confirmées | Haute | Projection M165/M166 et décision pédagogique | TO SPECIFY |
| 7 | Espace parent simplifié et indicateurs bien interprétés | Moyenne | Projection serveur existante ; design à valider | TO DESIGN |
| 8 | L4 : appareils physiques, tablettes, accessibilité et performance | Haute avant bêta | P9 préalable pour tests externes ; tests internes synthétiques possibles | NOT TESTED |
| 9 | Revue UI/UX écran par écran et finalisation du système graphique | Moyenne | Captures réelles, base M167, décisions de conservation/modification | PARTIAL |
| 10 | Décision canaux de distribution et compatibilité publicitaire | Différée | Modèle économique et politiques stores | NOT DECIDED |
| 11 | Tarification, Premium et mesure des coûts à l'échelle | Différée | Coûts réels et choix de distribution | NOT DECIDED |

### 9.1 Règles de séquencement

- P9-R2 peut être traité comme correctif technique isolé ; il ne valide pas à lui seul la conformité P9.
- Les lots P9 juridiques et d'effacement doivent avancer en parallèle de la préparation technique, mais aucune interprétation juridique ne doit être décidée par défaut par le développeur.
- La qualité IA ne doit pas être optimisée avant d'avoir sécurisé les photos et les autorisations de traitement.
- Le moteur « À revoir » peut être conçu sur données synthétiques et tentatives certifiées, sans attendre la refonte esthétique.
- L4 interne peut commencer sur appareils de développement avec données synthétiques ; aucune famille externe avant le verrou P9.
- Le modèle publicitaire reste différé tant que le canal de distribution n'est pas choisi.
- Une seule mission Vibe active à la fois ; toute préparation indépendante doit rester hors des fichiers/branches de la mission active.

## 10. Tableau de traçabilité avec la veille

| Élément de la veille | Destination roadmap | Résultat attendu |
|---|---|---|
| Protection de l'enfant et design non manipulateur | Phases 3, 5, 6 | pas de pression, publicité ou mécanique punitive |
| Onboarding et accès invité | Phases 1, 3 | accès simple, limites et information compréhensibles |
| Confidentialité, SDK, fournisseurs et transferts | Phases 1, 2, 5, 6 | inventaire et contrôles vérifiables |
| Création photo et qualité de génération | Phases 1, 3 | photos assainies, quiz exacts et adaptés |
| Révisions espacées et mesure de l'apprentissage | Phase 3 | recommandations utiles et non culpabilisantes |
| Tableau de bord parent | Phase 3 | indicateurs lisibles et correctement interprétés |
| Accessibilité et design | Phase 4 | interfaces inclusives et lisibles |
| Tablettes et appareils | Phases 2, 4, 6 | validation physique L4 |
| Modèle économique et plateformes | Phases 5, 6 | monétisation compatible avec les canaux |
| Support, signalement et incidents | Phases 3, 6 | correction, retrait et gestion des incidents |

## 11. Éléments explicitement non ajoutés comme exigences immédiates

Pour éviter de transformer chaque pratique concurrente en fonctionnalité obligatoire :
- pas de classement public ou entre enfants ;
- pas de séries quotidiennes punitives, perte de progression ou notifications insistantes ;
- pas de réseau social, messagerie ou partage public de profils enfants ;
- pas de multiplication des formats d'exercices avant fiabilisation du QCM photo ;
- pas de personnalisation algorithmique opaque ni de profilage commercial ;
- pas de refonte totale de Flamme sans analyse et décision ;
- pas de publicité choisie avant la stratégie de distribution ;
- pas de lancement famille/public sur la seule base des tests L1-L3.

Ces exclusions sont des garde-fous de périmètre, pas des décisions irréversibles sur toutes les évolutions futures.

## 12. Sources de référence à maintenir liées

- Référentiel de veille concurrentielle : `research/VEILLE-CONCURRENTIELLE-FLAMQUIZ-20261229.md` (sections 1 à 22).
- Registre des décisions : `project/DECISIONS.md` sur sa branche documentaire de référence ; ne pas créer un second registre.
- Spécification et faisabilité P9 : documents `compliance/P9-*.md` sur la branche de préparation dédiée.
- Rapports M166 à M170 : rapports de mission et commits des branches respectives.
- Les règles Apple App Store Review Guidelines et Google Play Families doivent être relues à la date du choix du canal ; elles évoluent et ne sont pas figées dans cette roadmap.



---

## 13. Compléments de conception — moteur pédagogique autonome et adaptatif

> Compléments de l'étude de conception. Ils structurent les besoins sans transformer les pistes non arbitrées en décisions. Les décisions validées dans le registre des décisions priment en cas de divergence.

### 13.1 Qualité pédagogique et autonomie
- L'autonomie de l'enfant est le comportement nominal : l'application contrôle, corrige, régénère ou retire automatiquement les questions douteuses lorsque cela est possible.
- L'intervention adulte reste exceptionnelle : risque sérieux ou situation impossible à résoudre automatiquement. Aucune relecture parentale habituelle des quiz/révisions.
- Le nombre de questions est adaptatif : privilégier un quiz plus court et fiable plutôt que compléter artificiellement un nombre cible. Huit questions ne constituent pas une règle absolue.
- Contrôler séparément justesse, absence d'autre réponse défendable, fidélité au support, exactitude de l'explication, niveau et adéquation du contenu.
- Une IA évaluatrice aide au triage mais ne constitue pas seule une preuve de validité.
- Les questions incertaines sont corrigées, régénérées ou retirées avec un budget de réparation borné. En cas d'incertitude persistante, ne pas inventer.
- Un signalement enfant déclenche une vérification, pas une invalidation aveugle ni une culpabilisation.
- Les erreurs de la question ou du support ne sont jamais imputées à l'enfant dans ses statistiques.

### 13.2 Mémoire pédagogique et révisions
- Séparer les réponses brutes immuables des interprétations pédagogiques révisables.
- Ne pas conclure à une difficulté persistante à partir d'une erreur isolée ; rechercher plusieurs observations fiables, sur des formulations et contextes différents.
- Distinguer observation, hypothèse et décision pédagogique. Une estimation du moteur n'est ni un diagnostic ni un profil psychologique.
- N'alimenter la mémoire qu'avec des questions dont la validité est établie ; exclure les questions invalidées des statistiques certifiées tout en conservant l'historique et les récompenses déjà acquises selon les décisions existantes.
- Modéliser les notions et prérequis sans imposer une progression linéaire ni bloquer automatiquement l'enfant.
- Développer progressivement les révisions : réactivation, reformulation et transfert. Éviter la répétition exacte comme seule preuve de maîtrise.
- Une révision manquée ne crée aucune dette, pénalité ou perte de récompense. Limiter les recommandations par session et privilégier une recommandation principale.
- L'enfant peut refuser une recommandation et poursuivre une autre activité ; ne jamais afficher de retard ou culpabiliser.
- La maîtrise est une estimation fondée sur plusieurs preuves (réussite différée, diversité, transfert, aide), pas un simple taux de bonnes réponses.
- Préserver une place pour la découverte facultative, sans confondre contenu du cours, programme scolaire et approfondissement externe.

### 13.3 Sources, référentiels et versionnement
- Distinguer le support fourni par l'enfant, le contexte pédagogique, les référentiels officiels et les connaissances générales ; une source externe ne remplace pas automatiquement le cours.
- Associer les correspondances de programme à une juridiction, un référentiel/version, une matière, un niveau, une compétence et une date d'effet.
- Le niveau déclaré est un contexte pour les nouveaux contenus, pas une preuve d'âge ni une mesure automatique de maîtrise. Ne pas introduire de date de naissance pour résoudre ce problème.
- Conserver le contexte de niveau et de programme au moment de chaque tentative ; changer le niveau ne réécrit pas les résultats historiques et ne mélange pas les statistiques entre niveaux.
- Autoriser l'exploration de notions en avance ou hors programme ; adapter l'explication plutôt que bloquer le contenu.
- Versionner séparément carte de notions, sources, correspondances de programme, générateur, modèle, prompt, validateur et formats d'exercices.
- Pour chaque contenu complémentaire : conserver source, date de vérification, version et niveau de confiance. Ne pas faire d'une recherche web libre une dépendance de la V1.
- Vérifier les droits et licences des référentiels et ressources.

### 13.4 Explications, erreurs et Flamme
- Contrôler les explications indépendamment de la réponse correcte ; elles doivent expliquer le raisonnement plutôt que répéter la bonne option.
- Prévoir des explications adaptées et des indices progressifs si le format le permet.
- Une correction immédiate brève et une explication plus complète en fin d'activité restent une piste à tester en UX.
- Flamme reste un compagnon pédagogique encadré, principalement écrit et scénarisé/contextuel ; pas de conversation libre non contrôlée ni de collecte de données personnelles nécessaire.
- Toute explication alternative, audio, découverte ou nouveau format doit être évalué comme fonctionnalité distincte avant planification.

### 13.5 Observabilité et amélioration continue
- Distinguer la validité d'une question, d'une leçon, d'une notion, d'une source et d'une version de générateur ; appliquer la quarantaine au périmètre le plus précis.
- Suivre les anomalies par matière, niveau, type de question, modèle, prompt et validateur, avec minimisation et agrégation des données.
- Construire un corpus permanent de tests synthétiques ; chaque anomalie confirmée ajoute un cas de non-régression.
- Mesurer séparément exactitude, ambiguïté, fidélité, explications, adaptation du niveau, répétition, signalements confirmés et réussite différée/transfert.
- Ne pas interpréter un taux de réussite élevé comme une preuve de qualité. Les statistiques agrégées ne doivent pas devenir du profilage commercial ou psychologique des enfants.

### 13.6 Résilience et simplicité
- Une panne IA ne doit ni perdre le travail saisi, ni prétendre qu'un nouveau quiz a été généré ; les quiz existants restent jouables.
- Un fournisseur alternatif n'est activé que s'il a été validé pour la tâche et le niveau de qualité requis.
- Les fonctions secondaires (animations, recommandations, découvertes, statistiques enrichies) ne doivent jamais empêcher l'accès au quiz, aux résultats ou à la progression.
- Regrouper les erreurs techniques corrélées pour éviter de multiplier les messages à l'enfant ou les notifications au parent.
- Prévoir l'arrêt ciblé d'une version de générateur, d'une source ou d'une fonction IA défectueuse, sans supprimer les données pédagogiques valides.

## 14. Distribution web-first — clarification
La stratégie retenue est de publier d'abord une URL web/HTML responsive, directement utilisable sur téléphone, tablette et ordinateur, sans installation obligatoire. Une PWA est facultative si elle apporte un bénéfice démontré. Une application native ne sera envisagée que si Flam'Quiz trouve son public et que des besoins concrets le justifient. Le backend, les règles métier, la progression et le moteur pédagogique restent indépendants de la présentation. Cette clarification prévaut sur toute formulation antérieure faisant de la PWA une première étape obligatoire.

## 15. Clarifications de parcours déjà décidées
- Espace invité : un seul profil enfant et un seul appareil avant rattachement à un compte adulte ; multi-profils et synchronisation multi-appareils après rattachement.
- L'espace invité ne s'expire pas automatiquement à court terme ; les données locales non rattachées peuvent être perdues si l'appareil est perdu.
- Le rattachement adulte nécessite la confirmation réelle de l'adresse e-mail par Supabase avant attribution des droits parentaux ; une adresse saisie ou un paiement ne prouve pas l'autorité parentale.
- Le changement de niveau en invité est possible ; les historiques restent associés à leur contexte et les statistiques ne mélangent pas les niveaux.
- Aucune validation parentale habituelle des questions ou des révisions ; autonomie de l'enfant prioritaire.
- La conformité P9 reste un verrou préalable à toute bêta avec de vraies familles ou traitement réel de photos d'enfants.

## 16. État de travail P9 — mise à jour après rapports
- P9-R1 : investigation de faisabilité livrée et validée.
- P9-R2 : assainissement photo implémenté et L1/L2/L3 validés ; L4 non exécuté. Ne vaut pas conformité P9 globale.
- P9-R3 : investigation livrée ; suppressions Auth directes et SQL directes échouent sur les dépendances FK, tandis qu'une purge ordonnée fonctionne. Des résidus locaux navigateur subsistent après suppression serveur. L'effacement bout en bout reste à concevoir et implémenter ; L4 non exécuté.
- P9-R4 : investigation livrée par Vibe sur `vibe/p9-r4-pre-auth-gates-634a74`, HEAD `911b8ec3421cfa1a36df43a6ae1c809785571c47`, CI `52513092642` réussie (15/15 steps). Elle confirme que le clic « Découvrir sans compte » déclenche `POST /auth/v1/signup` puis l'enrôlement appareil avant le formulaire profil ; la session persistée est restaurée sans contrôle P9 ; un appel backend direct peut déclencher une génération IA simulée et débiter le quota sans preuve de finalité. Aucun registre de finalités, notices, consentements ou retraits n'existe. Les refus P9/retraits/anciennes versions de règles ne sont pas exécutables sur cette baseline. L1 backend 60/60, runtime 79/79, photo 23/23, L2 33/33, L3 32 réussites/0 échec/1 skip ; parcours intégrés 23 réussites/0 échec/1 skip. Le skip concerne B1 autoconfirmation ; un échec legacy M159 reste documenté hors périmètre. Aucun L4 ; compatibilité R3+R4 non démontrée. Aucun changement applicatif, migration, PR, merge ou déploiement. **Statut : investigation livrée ; conception et implémentation technique autorisées par le propriétaire, en préparation sur une branche dédiée.**
- P9 global : toujours bloquant pour les tests avec de vraies familles, la bêta externe et l'ouverture publique. Aucun résultat technique ne vaut validation juridique.

## 17. Lots issus de l'étude — destination indicative
| Lot | Contenu | Destination | Statut |
|---|---|---|---|
| PED-01 | Observation/hypothèse/décision et fiabilité des preuves | Phase 3 | À spécifier |
| PED-02 | Prérequis et graphe de notions sans progression bloquante | Phase 3 | À concevoir |
| PED-03 | Révisions sans dette, espacées, reformulées et transférées | Phase 3 | À planifier après qualité IA |
| PED-04 | Découvertes facultatives et séparation cours/référentiel/source | Phase 3 | À étudier |
| PED-05 | Versionnement curriculum, compétences et contexte historique | Phase 3 | À spécifier |
| PED-06 | Explications adaptatives et indices progressifs | Phase 3 | À tester/concevoir |
| PED-07 | Signalement enfant, quarantaine granulaire et retours qualité | Phases 1 et 3 | Partiellement spécifié |
| PED-08 | Corpus synthétique, métriques qualité et non-régression | Phase 3 | À préparer |
| OPS-01 | Dégradé IA, fournisseur validé, arrêt ciblé et erreurs regroupées | Phases 1 et 2 | À spécifier |

Ces lots ne doivent pas être lancés tous ensemble. Ils sont des unités futures de conception ; leur ordre dépend des missions Vibe réellement terminées et des dépendances de sécurité.

## 18. Règle de gestion du registre de conception
Le registre maître conserve les identifiants, descriptions, états, origines et liens vers décisions, spécifications, missions et preuves. La roadmap ne contient que les lots planifiables, leurs dépendances, priorités et critères de sortie ; elle ne recopie pas les centaines de réflexions une à une. Les idées non adoptées restent à l'étude ou à décider et ne deviennent pas des exigences. Un point implémenté n'est pas déclaré testé sans preuve ; un test réussi n'est pas une validation produit. Les mises à jour documentaires ne doivent jamais bloquer une mission de développement indépendante.


### Complément P9-R4 — séquencement d'implémentation

L'investigation R4 est terminée et le propriétaire a autorisé les travaux techniques. La mission préparatoire P9-R5 porte d'abord sur la primitive d'effacement invité et le nettoyage local, sur une base issue de R4, en réintégrant les preuves R3 sans fusionner les branches divergentes. Elle ne crée aucun parcours utilisateur de suppression et ne tranche pas les durées, exceptions ou preuves à conserver. Les travaux suivants traiteront le moteur de finalités versionné, le contrôle avant création/restauration Auth et les contrôles backend sur chaque opération. Les états `not_configured` doivent refuser par défaut ; `not_required` ne peut être activé que par une décision explicite et versionnée. La compatibilité R3+R4 sera testée dans une même branche et une même CI. Aucun traitement réel ni activation famille ne découle de ces travaux.


### Mission préparatoire P9-R5

La mission d'implémentation technique de l'effacement invité est préparée sur `prep/p9-r5-guest-erasure-implementation-20261229`, depuis le HEAD final R4 `911b8ec3421cfa1a36df43a6ae1c809785571c47`. Document : `missions/P9-R5-IMPLEMENTATION-EFFACEMENT-INVITE.md`. Elle exige stack locale jetable, données synthétiques, primitive serveur interne non exposée aux utilisateurs, nettoyage navigateur après succès serveur, rollback/idempotence/isolation du témoin et non-régression R2/R3/R4/M170. Les questions juridiques de conservation et l'activation d'un parcours public restent hors périmètre.

### Préparation P9-R6 — contrôles avant authentification et avant traitement

Une architecture indépendante est préparée sur `prep/p9-r6-pre-auth-architecture-20261229`, commit `5055186dae49a839644a2e76a804ee3e54323e18`, document `compliance/P9-R6-ARCHITECTURE-CONTROLES-AVANT-AUTH.md`. Elle détaille la découverte locale sans identité distante, l'inventaire des requêtes tierces, un registre de finalités versionné, les contrôles avant création/restauration de session, les vérifications backend avant toute mutation/appel IA/débit quota, le retrait, les sessions persistées, l'outbox offline et l'intégration avec l'effacement R5.

**Statut : architecture préparée, non implémentée.** R6 ne doit pas démarrer sur les mêmes fichiers que R5. Après livraison et revue R5, reprendre cette architecture sur le HEAD réel R5. Les finalités, bases légales, textes d'information, acteurs habilités et durées restent non configurés tant que les arbitrages nécessaires ne sont pas obtenus. Aucun test technique ne vaut validation juridique.

### Complément R6 — inventaire statique du graphe réseau et des routes

L'inventaire vérifié du runtime et du backend est publié sur `prep/p9-r6-pre-auth-architecture-20261229` :
- `compliance/P9-R6-INVENTAIRE-APPELS-ET-POINTS-DE-CONTROLE.md`, dernier commit de la branche documentaire R6 : `d2050a4841c0f029d00ef47bb0fd792c7085c786`.
- Les fichiers étudiés sur R4 incluent le boot, la configuration, Supabase Auth, le runtime, le client API, l'authentification backend et le routeur HTTP. Inventaire statique, sans changement applicatif.
- Constat critique ajouté à R6 : la route IA lit/parcourt actuellement le corps JSON (jusqu'à 18 MiB) avant l'authentification backend. La future porte doit précéder la réception/lecture du corps quand le protocole le permet, et impérativement précéder tout stockage, provider, mutation et débit de quota. L'upload client doit lui aussi attendre le contrôle.
- Les polices Google Fonts sont demandées depuis le document HTML avant le démarrage du JavaScript ; elles doivent figurer dans l'inventaire des tiers et faire l'objet d'un choix explicite (ressource système/locale ou autre solution validée).
- L'inventaire n'est pas encore un audit réseau dynamique exhaustif : service workers, Storage, logs, backups, webhooks et services tiers doivent être vérifiés après R5 sur le HEAD réel.

**Statut : analyse statique documentée ; aucun code applicatif modifié.** R5 reste la seule mission Vibe active. L'inventaire sera revalidé après R5 avant de figer le prompt d'implémentation R6.

### Complément R5/R6 — stockage navigateur et outbox legacy

Lecture complémentaire du jeu iframe `runtime-app/public/legacy/index.html` et du runtime moderne :
- Le jeu legacy utilise une base IndexedDB par couple `[userId, profileId]`, nommée `flamquiz-sync-<scope>`, avec stores `operations` et `meta` (pas seulement un store nommé `outbox`). Les opérations peuvent être rejouées au retour réseau, au retour de page et au changement de visibilité.
- Clés localStorage repérées : device ID, intention de conversion, session quiz, génération IA en attente, projection certifiée et cache PIN ; plusieurs sont profil-scopées, d'autres sont globales à l'origine ou à la session Auth.
- Ne jamais faire de nettoyage global `localStorage.clear()`, supprimer toutes les bases IndexedDB ou déconnecter aveuglément une session qui aurait changé pendant l'effacement. La suppression doit être ciblée et protéger un autre compte/profil sur le même navigateur.
- Le dépôt contient un `sw.js` historique, mais aucun enregistrement de service worker n'a été repéré dans le runtime moderne ou l'iframe examinés. L'E2E M169 confirme que le reload complet hors ligne échoue en l'absence de service worker ; les données et outbox locales survivent néanmoins.
- R5/R6 doivent vérifier les connexions IndexedDB concurrentes, listeners de replay, changement de session pendant purge et anciennes registrations/caches du domaine réel.

Inventaire détaillé : `compliance/P9-R6-INVENTAIRE-APPELS-ET-POINTS-DE-CONTROLE.md`, branche `prep/p9-r6-pre-auth-architecture-20261229`, commit `7927838f21bc6e70d2ac7b1215327fbe0775ad70`.

**Statut :** analyse statique documentée ; aucun code applicatif modifié. R5 reste la seule mission Vibe active. Ces constats seront vérifiés sur son HEAD final avant de figer les critères d'acceptation R6.

Complément M153 : le bridge de complétion possède une seconde famille IndexedDB, distincte du stockage documentaire legacy :
- `flamquiz-m153-l2:<installationId>:<familyId>:<profileId>`, stores `meta`, `outbox`, `receipts`, `cacheSnapshot`, `conflicts`, `quarantine`.
- Elle coexiste avec `flamquiz-sync-<userId/profileId>`, stores `operations`, `meta`.
- L'effacement doit purger les deux bases ciblées, empêcher leurs mécanismes de rejeu et préserver les bases d'un compte témoin.

Inventaire détaillé mis à jour sur la branche R6, commit `56a0669f6fc7b31118bca9ad15f8e592422df108`. Aucun changement applicatif. R5 demeure l'unique mission Vibe active.

Limite de couverture Supabase : la configuration locale désactive Google OAuth, Storage, Realtime, Edge Runtime et Analytics, et utilise un SMTP local. Les tests locaux ne prouvent pas l'absence de transferts/services correspondants dans une configuration hébergée. Avant ouverture réelle, inventaire distinct de la configuration de production effective requis (providers Auth, SMTP, buckets/policies, fonctions, logs, analytics et IA), sans exposer de secrets.

Détail dans l'inventaire P9-R6, commit `6955de283803e8f6edcc0d93e41dcad55732d12d`.


### Complément R6 — matrice des contrôles par opération

Une matrice d'implémentation a été établie en lecture seule contre les routes réelles de la baseline R4 :
- Document : `compliance/P9-R6-MATRICE-CONTROLES-PAR-OPERATION.md`, branche `prep/p9-r6-pre-auth-architecture-20261229`, commit `3be7461e4f21f84a057993af2ca66d8ae9e985bf`.
- Elle couvre découverte, création d'identité invitée, enrôlement appareil, bootstrap, conversion adulte, famille/profils, documents, quiz, PIN, génération IA, quotas, complétions, lectures, révocations et rejeu outbox.
- Constat transversal : de nombreuses routes lisent le corps JSON avant authentification ; pour l'IA, le corps de 18 MiB est lu avant l'autorisation du profil. La conception cible authentifie et contrôle d'abord à partir des en-têtes/paramètres, puis lit le corps, tout en conservant les validations métier et contrôles atomiques.
- Précision : le handler ne peut empêcher les octets d'atteindre le serveur au niveau transport. Le client doit bloquer avant l'envoi de la photo ; le serveur doit bloquer avant buffering, parsing, stockage, fournisseur, mutation et débit de quota, avec limites ingress.
- Les endpoints de logout/révocation doivent rester accessibles même si les traitements pédagogiques sont bloqués.

**Statut : matrice technique préparatoire publiée ; aucune modification applicative.** R5 reste l'unique mission Vibe active. La matrice devra être revalidée contre son HEAD final avant implémentation R6.


### Complément R6 — courses concurrentes et reprise

Contrat préparatoire publié sur `prep/p9-r6-pre-auth-architecture-20261229` : `compliance/P9-R6-COURSES-CONCURRENTES-ET-REPRISE.md`, commit `f9f1c4511983dca9af6c8594eed9b21879bf8271`.
- Définit les invariants de concurrence entre retrait, mutation PostgreSQL, génération IA, révocation, changement de compte, replay outbox et purge R5.
- Introduit la notion de point de linéarisation pour les mutations transactionnelles ; distingue explicitement les appels fournisseur, qui ne peuvent pas être annulés par un rollback PostgreSQL.
- Recommande un protocole outbox scope-immuable, vérification de session avant chaque envoi, revalidation serveur, idempotence et arrêt du replay en cas de refus.
- Propose des états conceptuels d'opération et une matrice de tests avec barrières déterministes pour provoquer les courses.
- Les politiques de retrait, quota réservé, appels déjà transmis, conservation et preuves restent ouvertes ; aucun choix juridique n'est présumé.

**Statut : contrat de concurrence préparé, non implémenté.** À intégrer après R5 et revalider sur son HEAD final. Aucun code applicatif modifié ; R5 reste l'unique mission Vibe active.


### Complément R6 — flux externes et cycle de vie des données

Inventaire technique préparatoire publié sur `prep/p9-r6-pre-auth-architecture-20261229` : `compliance/P9-R6-FLUX-EXTERNES-ET-CYCLE-DE-VIE-DONNEES.md`, commit `f94084643c674da4b17893bc8751109cf941f3b3`.
- Le code R4 `backend/src/ai.js` confirme le transfert direct des images base64 et du prompt vers le fournisseur configuré (Anthropic/OpenAI). La validation d'image et la normalisation d'erreurs sont présentes ; la rétention, région, entraînement, sous-traitants et suppression fournisseur ne sont pas prouvés par le code examiné.
- Les identités et tokens passent par Supabase Auth ; les données métier utilisent PostgreSQL. La configuration réelle du projet hébergé, logs Auth, sauvegardes/PITR, journaux de plateforme et éventuels Storage/CDN n'ont pas été audités.
- Le document distingue preuves observées, zones non inspectées et exigences de preuve. L'absence de fichier ciblé n'est jamais présentée comme preuve d'absence de service.
- Prévoit tests canaris de logs, inventaire Storage, preuve d'absence d'appel fournisseur en cas de refus, contrôle des artefacts CI et vérification contractuelle des fournisseurs.

**Statut : inventaire partiel du code, pas audit de production ni conformité juridique.** À compléter avec la configuration d'hébergement et les contrats réels avant toute ouverture externe.


### Complément R6 — observabilité minimale et protection des données en transit

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-OBSERVABILITE-ET-PROTECTION-TRANSIT.md` (commit `33cb9a2bfe27df3fda827ceb25628fc85e6e1dbd`).
- Constat confirmé dans la baseline R4 : la route de génération IA lit et bufferise jusqu'à 18 MiB de JSON avant de vérifier identité/session/appareil/profil. Les mutations et l'appel fournisseur restent postérieurs à l'autorisation, mais le refus arrive trop tard pour protéger le serveur de la réception et du buffering du corps.
- Exigence future : préautorisation avant lecture du corps volumineux, limite streaming sur octets réellement reçus, maintien des contrôles transactionnels après lecture, limite/timeout ingress et tests de transfert lent, corps tronqué, révocation pendant lecture et abandon client.
- Protections déjà observées : réponses API `no-store`, `nosniff`, erreurs internes génériques ; client API avec `credentials: omit`, `cache: no-store`, `redirect: error`.
- Le endpoint `/health` expose des compteurs globaux en mémoire. Ils ne sont pas individuels mais leur exposition publique est à reconsidérer ; distinguer santé minimale et métriques internes.
- Contrat de logs proposé : aucun token, photo, prompt, réponse IA brute, contenu pédagogique, pseudonyme, payload ou identifiant stable dans les logs ordinaires ; tests canaris de non-fuite et audit des logs d'ingress/plateforme.

**Priorité :** correction pré-buffering et vérification des journaux/configurations réels avant génération réelle ou exposition à des familles. Analyse statique uniquement ; aucune infrastructure de production ni politique juridique de rétention n'a été validée.


### Complément R6 — artefacts CI, secrets de build et en-têtes web

Contrôle du dépôt et du workflow R4 publié dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-CI-ARTEFACTS-ET-EN-TETES-WEB.md` (commit `834f9660b7cdf4c65d55b788204b4c54bae0617b`).
- Le workflow R4 a des permissions `contents: read`, utilise un fournisseur IA local simulé et des clés synthétiques, détruit sa stack Supabase jetable et publie des TAP/JSON de preuve.
- L'artefact ne fixe pas explicitement sa rétention ; les TAP/JSON copiés ne passent pas par la même routine de sanitation que les logs de diagnostic d'échec. Exigence : rétention explicite, sanitation uniforme, détection canari et exclusion des dumps/logs/configurations sensibles.
- Les `.gitignore` backend/runtime excluent les `.env` et sorties de build ; les exemples de config utilisent une clé publishable de remplacement. Cela ne remplace pas un secret scanning du dépôt, de l'historique et des artefacts.
- Le fichier suivi `_headers` ne déclare que `Cache-Control: no-cache` ; CSP/HSTS/Referrer-Policy/Permissions-Policy ne sont pas prouvées par ce fichier. Contrôler les en-têtes réellement servis en préproduction.
- Aucun réglage GitHub, artefact historique, domaine hébergé ou en-tête effectif de production n'a été inspecté.

**À réaliser avant ouverture :** audit des artefacts/actions, secret scanning, vérification des en-têtes servis et politique de rétention explicitement décidée.


### Complément R6 — audit transversal CI

Audit statique des 16 workflows de la baseline R4 publié dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-AUDIT-TRANSVERSAL-CI.md` (commit `110837cc8ba950f413209d47aaf16bbe15fae74a`).
- Plusieurs workflows déclarent `contents: read`, utilisent des stacks locales jetables et des clés IA factices ; le serveur n'écrit explicitement que des événements de démarrage/réconciliation dans la console, sans journaliser les corps ou tokens dans le handler examiné.
- M166/M167/M168/M169 archivent aussi les logs backend/Vite complets ; la plupart des workflows ne fixent pas explicitement la rétention des artefacts, contrairement à M159 (14 jours).
- Certains workflows n'affichent pas de bloc `permissions` ; les droits effectifs dépendent alors des paramètres par défaut du dépôt/organisation.
- Recommandations : permissions minimales partout, rétention explicite, sanitation et scan canari uniformes, réduction des logs archivés, inspection des artefacts réels et usage de `npm ci` pour runtime-app si lockfile présent.
- Audit limité aux YAML et au code versionné : aucun artefact de run, paramètre GitHub, secret du dépôt ou journal hébergé n'a été inspecté.


### Précision R6 — configuration Supabase locale et revues de rétention existantes

Après lecture de `backend/supabase/config.jsonc` et des migrations M159–M170-B2 de la baseline R4, le document `P9-R6-FLUX-EXTERNES-ET-CYCLE-DE-VIE-DONNEES.md` a été complété (commit `06ec860d9fa897204ef46e2a6fa4e6026224fb46`). La configuration locale désactive Storage, Analytics, Realtime et Edge Runtime ; les migrations examinées ne déclarent aucun bucket ni politique Storage. Cela décrit uniquement la stack locale versionnée et ne prouve rien sur un projet hébergé. Les revues `P9-REVUE-SCHEMA-M168-M170-RETENTION.md` et `P9-VERIFICATION-TECHNIQUE-RETENTION-IA-ET-SUPPRESSION.md` restent les références pour les champs métier, quotas, conversions et cascades ; R6 les complète sans les dupliquer.


### Complément R6 — sanitation photo à la frontière serveur

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-SANITATION-PHOTO-COTE-SERVEUR.md` (commit `e3eb45798ed2e0682fb3e7a2e8e5695ca6651aac`).
- P9-R2 prouve que le parcours navigateur normal réencode les photos en nouveau JPEG et retire le marqueur EXIF/GPS synthétique testé avant transmission.
- Limite identifiée dans `backend/src/ai.js` R4 : le serveur vérifie MIME/signature/taille/dimensions mais transmet au fournisseur les octets base64 reçus ; il ne décode/réencode pas et ne retire donc pas les métadonnées d'un appel API direct ou d'un client modifié.
- Exigence de défense en profondeur : canonisation côté serveur, limites mémoire/pixels/temps, suppression EXIF/IPTC/XMP, validation des octets de sortie et transmission exclusive de l'image réencodée. Échec = aucun provider, aucune réservation/dépense de quota.
- P9-R2 reste validée dans son périmètre navigateur ; la sanitation serveur n'est ni implémentée ni testée. Lot distinct à planifier après R5/R6, sans élargir la mission R5.


### Précision R6 — police tierce au démarrage

L'inspection exacte de `runtime-app/index.html` et `runtime-app/public/legacy/index.html` confirme deux chargements directs de Nunito depuis `fonts.googleapis.com`, ainsi que des `preconnect` vers Google Fonts/gstatic dans le shell runtime. Le document `P9-R6-FLUX-EXTERNES-ET-CYCLE-DE-VIE-DONNEES.md` a été complété (commit `1146dfef7721683b294ccd7232b72819fe9c0094`). Option recommandée : auto-héberger localement les fichiers Nunito après vérification de licence, retirer les requêtes externes et prouver sous Chromium l'absence de contact Google Fonts, sans altérer l'interface ni le mode hors ligne. Non implémenté.


### Complément R6 — inventaire exact des clés navigateur pour l'effacement

Le document `P9-R6-INVENTAIRE-APPELS-ET-POINTS-DE-CONTROLE.md` a été complété (commit `2328a7a3deec5ca4f80edc6d794566b0c5c7a248`) avec les clés localStorage exactes (`flamquiz.device-id.v1`, `flamquiz.guest-conversion-intent.v1`, `flamquiz.ai-pending.<profileId>`, `flamquiz.quiz-session.v1.<profileId>`, `flamquiz.pin.v1.<profileId>`) et le nom de base IndexedDB M153 scoped. Le pending IA persiste une empreinte SHA-256 du prompt+images, un generationId et une date, pas le contenu brut. Le nettoyage R5 doit supprimer uniquement le scope ciblé, fermer les onglets/connexions et préserver toutes les autres familles/profils ; aucune suppression globale du navigateur.


### Complément R6 — frontière de configuration publique et secrets

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-CONFIGURATION-PUBLIQUE-ET-SECRETS.md` (commit `4e2a52153af73305383d28311e5dafce0360f1ff`). Le générateur CI observé construit une allowlist de champs publics et refuse les clés Supabase secrètes/JWT non anon ; le parseur runtime restitue aussi un objet allowlisté. Limite : le JSON brut est téléchargé avant validation, donc un secret présent dans le fichier serait déjà exposé ; la liste noire de noms est partielle et le pipeline de déploiement réel n'a pas été inspecté. Exigence : allowlist stricte à la génération, contrôle des propriétés supplémentaires, scan du JSON brut et de `dist/` avant publication, secrets serveur exclusivement côté backend.


### Complément R6 — contrat réel des données envoyées au fournisseur IA

Cartographie publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-CONTRAT-DONNEES-FOURNISSEUR-IA.md` (commit `28b9718ff097ec6b6e43289acbddb2fb07be11bf`). Le corps fournisseur contient prompt client, images base64/data URL et instruction système ; il ne contient pas directement les identifiants famille/profil/génération, l'e-mail ou le chapitre. Le niveau scolaire apparaît dans le prompt libre du parcours actuel, tandis que le niveau autoritaire reste côté serveur. Risque : un client modifié peut soumettre un prompt libre jusqu'à 12 000 caractères, qui sera transmis au prestataire. Exigences avant données réelles : prompt construit côté serveur depuis une allowlist de paramètres, destination HTTPS/hostname strictement autorisée, sanitation photo côté serveur, tests canaris de non-fuite et qualification contractuelle complète du fournisseur. La génération adaptative doit remplacer la consigne historique « exactement 8 questions ».


### Complément R6 — inventaire des destinations réseau

Inventaire statique publié dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-INVENTAIRE-DESTINATIONS-RESEAU.md` (commit `b176517ff47215ed4ad8bf454016187166a90635`). Destinations fixes visibles : Google Fonts côté navigateur ; Anthropic/OpenAI côté backend selon configuration. API et Supabase sont dynamiques via `runtime-config.json`. Les manifestes directs n'affichent pas de SDK analytics/crash reporting dédié, sans prouver l'absence de télémétrie transitive ou plateforme. Exigence : capture CDP sur la build finale, parcours complets, allowlist des destinations, contrôle des redirections, comparaison avec finalités et sous-traitants réels.


### Complément R6 — session navigateur et protection XSS

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-SESSION-NAVIGATEUR-ET-XSS.md` (commit `0c4e660faeef0f29b03f09cf37d895fa8f334d17`). Le client Supabase active `persistSession`, `autoRefreshToken` et `detectSessionInUrl` ; le runtime ne fournit pas d'adaptateur de stockage personnalisé, et P9-R3 avait observé un résidu de session/token local après effacement. Le bearer est envoyé en en-tête, pas dans l'URL. Un script same-origin peut néanmoins agir au nom de la session persistée : audit des sinks DOM, CSP mesurée puis renforcée, protections d'iframe, révocation serveur et tests multi-onglets/refresh/OAuth sont requis. Une architecture BFF/cookie HttpOnly reste une option à étudier, pas une décision ni un changement à imposer à R5.


### Précision R6 — revue préliminaire des sinks HTML

Le document `P9-R6-SESSION-NAVIGATEUR-ET-XSS.md` a été complété (commit `910a923cac54a4e0c16874a8405fa6b44c8ce583`) : les parcours ciblés du shell runtime échappent les valeurs dynamiques interpolées et utilisent `textContent` pour les données profil/progression ; les sinks HTML repérés dans le legacy semblent surtout alimentés par fragments SVG/HTML constants et valeurs numériques/palettes. Aucun flux direct évident de contenu distant vers HTML non échappé n'a été repéré dans cet échantillon, mais le grand script legacy n'a pas fait l'objet d'un audit exhaustif. Tests XSS canaris sur tous les champs contrôlables et messages iframe restent requis.


### Complément R6 — minimisation des champs libres de profil enfant

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-CHAMPS-PROFIL-ET-MINIMISATION.md` (commit `7688ad049b6809be18b1c28224335985ca5c5968`). Les champs dédiés date de naissance, nom de famille, adresse, téléphone, e-mail et école de l'enfant sont absents, mais `displayName` reste une chaîne libre de 80 caractères, validée uniquement par type/longueur/trim. Un enfant ou parent peut y saisir involontairement une donnée personnelle. Ajouter une consigne « prénom ou pseudo, sans nom complet/école/coordonnées », normalisation/contrôle de caractères proportionné et vérifier l'absence de transmission IA/logs. Une limite plus courte est une décision produit à prendre, pas une réduction silencieuse.


### Complément R6 — sauvegardes, journaux et résidence Supabase (documentation officielle, 29/12/2026)

Étude publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-SUPABASE-SAUVEGARDES-LOGS-RESIDENCE.md` (commit `57542e2bcb41969dc5401dc8c3f8d0fda54af036`). Les documents Supabase consultés indiquent des backups quotidiens sur plans payants (7 j Pro, 14 j Team, jusqu'à 30 j Enterprise), pas de backup quotidien managé sur Free, et des rétentions de logs API/base de données de 1 j Free, 7 j Pro, 28 j Team, 90 j Enterprise. La région sélectionnée héberge DB/Auth/Storage/backups principaux, mais certains logs, télémétrie, support et métadonnées peuvent être traités ailleurs ; la sélection régionale n'est pas une garantie d'exclusivité géographique. Point critique : une restauration antérieure peut réintroduire des données effacées après le backup. Avant réouverture après restauration, prévoir un mécanisme indépendant de réapplication des effacements postérieurs (registre minimal ou procédure équivalente), dont la conservation doit elle-même être juridiquement cadrée. Aucun plan, région, contrat ou projet hébergé n'a été choisi/créé.


### Complément R6 — comparaison actuelle des politiques de conservation OpenAI / Anthropic

Comparaison publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-COMPARAISON-RETENTION-OPENAI-ANTHROPIC.md` (commit `c77d8e347a64997c900eba4b99223fd8d9fbbd05`). OpenAI API : les journaux d'abus peuvent contenir prompts/réponses et sont conservés jusqu'à 30 jours par défaut ; ZDR/MAM exigent une approbation. Le code Flam'Quiz utilise Chat Completions sans fixer explicitement `store` : ajouter `store: false` pour ne pas dépendre du réglage d'API call logging (cela ne supprime pas les abuse logs). Anthropic Messages : le contenu n'est pas conservé par défaut au repos pour les fonctionnalités standard qui n'en ont pas besoin ; certains modèles couverts exigent 30 jours, et des contenus signalés peuvent être conservés jusqu'à 2 ans même sous certains dispositifs ZDR. Les deux fournisseurs excluent l'entraînement commercial par défaut sauf autorisation/opt-in, mais cela ne signifie pas absence de rétention. Aucun fournisseur n'est approuvé ; vérifier modèle, compte, DPA, régions, sous-traitants et exceptions avant activation.


### Précision fournisseur IA — exception de conservation pour les images

Le document comparatif OpenAI/Anthropic a été complété (commit `6377acf8eed452ba26fc7bebf12e121fda25dc4e`). La documentation OpenAI précise que les images/fichiers envoyés à `/v1/chat/completions` sont analysés pour détecter les contenus pédosexuels ; si le classificateur signale un contenu potentiellement concerné, l'image peut être conservée pour examen humain même sous ZDR/MAM/Private Retention with PSP. La sanitation EXIF n'élimine pas ce cas. Consignes photo sans personne, recadrage et contrôle de pertinence réduisent le risque sans garantir l'absence de cette exception. La documentation Anthropic permet également une rétention jusqu'à 2 ans dans certains cas de contenu signalé. Aucune promesse de conservation zéro absolue ne doit être faite.


### Complément R6 — chaîne d'approvisionnement et reproductibilité CI

Audit statique publié dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-CHAINE-APPROVISIONNEMENT-ET-REPRODUCTIBILITE-CI.md` (commit `184c0f47b288973ced1f04aaa2126b02a4a34a2b`). Écart concret : backend possède un `package-lock.json` et utilise `npm ci`, mais `runtime-app/` n'a pas de lockfile commité et plusieurs workflows utilisent `npm install`; les dépendances transitives de l'application peuvent donc varier entre exécutions. Priorité : créer le lockfile depuis les versions directes actuelles, vérifier les diffs/tests puis remplacer les installations CI par `npm ci`, sans mise à jour automatique. Les workflows utilisent `actions/checkout@v4`, `setup-node@v4`, `upload-artifact@v4` plutôt que des SHA complets ou un lockfile d'actions ; aucun `.github/workflows/actions.lock` ni `.github/dependabot.yml` n'a été repéré. Durcir ensuite l'intégrité CI, versions Node et surveillance npm. Aucun scan de vulnérabilité ni modification de workflow/code n'a été effectué.


### Complément R6 — classification des données hors ligne

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-CLASSIFICATION-DONNEES-HORS-LIGNE.md` (commit `a483d0f740bc14cff2cac048a98f9b822b468d37`). Le stockage legacy IndexedDB conserve des snapshots JSON complets de documents stars/quiz et des opérations offline, avec conflits/révisions. Le filtre `storeSafetyError` bloque les photos/binaries et certains secrets identifiés par nom de propriété, mais ne détecte pas sémantiquement une donnée personnelle insérée dans un champ texte et ne chiffre pas les snapshots au niveau applicatif. Cela ne remet pas en cause la conservation durable de l'espace invité validée ; cela impose des schémas allowlistés, des canaris de contenu, des tests d'isolation entre profils/onglets et une explication claire du risque d'accès à un navigateur partagé.


### Complément R6 — frontière de confiance PostgreSQL et couverture RLS

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-FRONTIERE-POSTGRES-RLS-PRIVILEGES.md` (commit `1e1692b688742b1935dcf999e34249d80d80fae9`). Les migrations révoquent l'accès direct `public/anon/authenticated` au schéma métier et le navigateur passe par le backend ; plusieurs tables activent RLS sans policies client, cohérent avec une API médiée par backend. Écart : `profile_badges` n'active pas explicitement RLS ni ne révoque explicitement les rôles dans sa migration M165.1, et dépend donc des privilèges par défaut historiques. Exiger un inventaire de grants effectifs après toutes migrations. Le rôle utilisé par `DATABASE_URL` n'est pas spécifié comme compte runtime minimal dans le dépôt ; séparer propriétaire/migrateur et rôle SQL runtime non-superuser, puis rejouer L3 avec ce rôle avant hébergement réel.


### Complément R6 — entrée HTTP, anti-abus, délais et endpoint santé

Analyse publiée dans `prep/p9-r6-pre-auth-architecture-20261229/compliance/P9-R6-ENTREE-HTTP-RATE-LIMITS-TIMEOUTS-HEALTH.md` (commit `a7244f400d03f01e9dec1d036acce0ad7d0deecf`). CORS est strict sur les origines configurées mais ne remplace pas l'authentification : les clients non navigateurs peuvent appeler directement l'API. Aucune limitation générale de débit par IP/session/appareil/route ni configuration explicite des timeouts HTTP n'a été repérée dans les fichiers backend examinés ; le plafond `AI_MAX_CONCURRENT` ne protège que la génération IA. Les limites éventuelles du proxy/hébergeur restent inconnues. `GET /health` est public et expose les compteurs cumulés requests/completions/errors : préférer une liveness minimale publique et des métriques détaillées protégées. Concevoir des limites par couches, sans pénaliser les familles derrière NAT ni bloquer logout/révocation/effacement.

---

## 19. Objectifs opérationnels consolidés — 29 décembre 2026

> Cette section devient le tableau de pilotage opérationnel. Elle remplace la logique d'accumulation de branches préparatoires par des objectifs séquencés, des critères de sortie et une seule version candidate d'intégration. Les statuts ci-dessous décrivent les preuves connues au 29 décembre 2026 ; ils ne valent ni fusion ni déploiement.

### 19.1 Règles de gestion des branches — décision de pilotage

- `main` reste la référence historique intacte ; `preserved/` reste strictement intact.
- M171 (`vibe/m171-adaptive-quiz-634a74`, HEAD `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`) est la référence de développement pour les lots applicatifs non-P9.
- Les branches `prep/*` ne sont plus des projets parallèles à développer indéfiniment : elles sont des contributions candidates, des preuves ou des archives à classer.
- Une seule branche d'intégration candidate durable est prévue : `integration/ai-hardening-m171-20261229`. **Elle n'est pas encore créée.** Elle devra partir de M171 exact, accueillir les lots compatibles par étapes et recevoir une CI intégrée complète après chaque lot.
- Ne pas fusionner aveuglément des branches qui touchent les mêmes fichiers. En particulier, les contributions IA qui modifient `backend/src/ai.js` ou `backend/test/ai.test.js` doivent être portées et résolues ensemble, puis testées comme un ensemble.
- Les workflows unitaires redondants des branches préparatoires ne doivent pas devenir autant de pipelines permanents. Les nouveaux tests doivent rejoindre les suites complètes existantes ; la CI M171 doit être étendue à la branche candidate.
- Les branches d'origine sont conservées comme provenance jusqu'à validation de leur apport. Ensuite, les classer : intégrée, remplacée, preuve seule, bloquée ou décision produit requise. Aucune suppression de branche sans autorisation.
- Aucun PR, merge vers `main`, déploiement ou suppression n'est implicite dans la validation technique d'un lot.

### 19.2 Inventaire consolidé des 34 branches préparatoires

L'inventaire GitHub du 29 décembre 2026 a identifié 34 branches `prep/*`, regroupées ainsi :

| Groupe | Volume | Traitement décidé |
|---|---:|---|
| IA et génération | 6 | Lot d'intégration prioritaire après stabilisation du chantier P9-R6-C.1 ; portage combiné, pas de merge aveugle |
| Progression et runtime | 8 | Portage ultérieur des tests compatibles sur M171 ; rebase/portage obligatoire pour les branches fondées sur R5 |
| Préparations et preuves M166–M170 | 12 | Conserver les preuves utiles ; ne pas réintégrer le code déjà présent dans M171 ; dédoublonner les documents au moment de la consolidation |
| P9 | 7 | Conserver comme historique et référence ; ne pas intégrer avant achèvement cohérent de R6 et arbitrages nécessaires |
| Similarité lexicale | 1 | Garder isolée ; signal de revue humaine uniquement, aucune suppression automatique d'une question |

Précisions importantes :
- Les six branches IA sont toutes fondées sur M171. Quatre modifient les mêmes fichiers de production/tests et nécessitent une résolution combinée ; deux apportent principalement des tests.
- Les branches de tests progression/runtime fondées sur R5 ont trois commits de retard par rapport à M171 : leurs tests doivent être adaptés et rejoués sur la base M171, pas fusionnés directement.
- L'ancien moteur de projection préparatoire est remplacé par le moteur actuel M165/M171 ; ne pas le substituer.
- La validation Vibe du détecteur lexical est terminée, mais son intégration reste une décision produit distincte.
- Les branches historiques visuelles et expérimentales ne sont ni à fusionner ni à supprimer en masse.

### 19.3 Objectif immédiat — P9-R6-C.1 : rendre les contrôles fiables et activables

**État : à préparer, décision d'architecture Auth validée par le propriétaire le 29 décembre 2026.**

La mission R6-C est livrée sur `vibe/p9-r6-c-auth-session-offline-634a74`, HEAD `2c4c8793ffdb81ddc5a16f72ff2c7a52d91f7336`, CI finale `52556037749`. Elle reste partiellement bloquée et n'est pas intégrée.

Décision validée pour Auth :
- retenir une saga durable, fail-closed et réconciliable plutôt que prétendre obtenir une transaction atomique entre le hook HTTP GoTrue et l'insertion dans `auth.users` ;
- chaque intention doit être liée à son opération et à l'identité attendue, à usage unique, avec états explicites et confirmation ;
- une intention incertaine ou orpheline n'autorise jamais une nouvelle création ; elle est conservée pour réconciliation contrôlée ;
- aucune autorisation ne doit être réutilisée pour plusieurs utilisateurs ;
- aucune suppression automatique d'une ancienne entrée outbox n'est autorisée par défaut.

Travaux obligatoires de R6-C.1 :
1. Implémenter et tester le cycle durable des intentions Auth : création, attente, confirmation, échec/incertitude, réconciliation et clôture idempotente.
2. Corriger l'atomicité décision P9 / mutation métier dans une même transaction PostgreSQL, avec tests L3 de concurrence, changement de règle, rollback et perte de réponse.
3. Brancher réellement le service d'autorisation dans le backend standard et déclarer/configurer le hook Supabase dans la configuration prévue ; garder le comportement fail-closed si la configuration est absente ou invalide.
4. Corriger les en-têtes CORS nécessaires aux requêtes P9 et prouver le préflight puis le parcours réel sous Chromium.
5. Compléter l'inventaire des mutations à protéger, notamment création de famille, création de profil et changement de niveau ; chaque exclusion doit être explicitement justifiée.
6. Corriger les assertions d'inventaire R3/R5 qui attendent encore 54 tables alors que R6-B.1 en a ajouté trois ; ne pas masquer les échecs.
7. Rejouer les suites ciblées et intégrées R6-B.1/R6-C, les suites L1/L2/L3 complètes et les tests de non-régression R5 ; qualifier tout échec intermittent.

**Critères de sortie R6-C.1 :**
- aucun parcours Auth standard ne contourne le contrôle serveur ;
- aucune mutation métier protégée ne peut être validée sur une décision périmée ou non atomique ;
- une intention Auth orpheline ne peut être réutilisée et peut être réconciliée sans ambiguïté ;
- les parcours navigateur passent les contrôles CORS ;
- les anciennes outbox sont conservées et mises en attente tant qu'une politique sûre n'est pas décidée ;
- CI L1/L2/L3 verte, sans échec masqué ni skip nouvellement introduit ;
- aucun secret réel, règle juridique fictive ou activation de production.

### 19.4 Objectif suivant — terminer le périmètre P9-R6 avant R6-D

Après R6-C.1, établir la clôture du socle R6 : revoir R6-A, R6-B, R6-B.1 et R6-C comme une chaîne cohérente, vérifier les contrats et la compatibilité des branches, puis réaliser les contrôles transversaux manquants.

R6-D n'est pas commencée. Elle ne doit pas être lancée avant la stabilisation de R6-C.1. Son périmètre à cadrer séparément porte sur les opérations non encore couvertes (conversion adulte, génération IA/fournisseurs et effacement), avec contrôles avant traitement, autorisation serveur, gestion des erreurs et absence de fuite ou de consommation indue. Aucun comportement juridique ou finalité ne doit être inventé.

La clôture technique R6 ne vaut pas conformité P9. Avant tout usage réel avec des enfants, restent notamment nécessaires : arbitrage des finalités et bases légales, notices et preuves appropriées, durées de conservation, contrats et transferts des prestataires, politique d'anciennes outbox, sauvegardes/logs, anti-abus, revue juridique/DPO si nécessaire et validation L4.

### 19.5 Objectif d'intégration applicative — réduire les branches à une version candidate

Après stabilisation du lot prioritaire P9-R6-C.1, reprendre les contributions préparatoires non-P9 dans l'ordre suivant, sur **la même branche candidate** :

**Lot I — IA et génération (6 branches)**
- réunir validation Base64 stricte, limites de longueur et de terminaison des sorties, taille/UTF-8 des réponses HTTP, extraction sûre des formes OpenAI/Anthropic, frontières d'erreurs fournisseurs et normalisation M171 ;
- résoudre les chevauchements de `backend/src/ai.js` et `backend/test/ai.test.js` dans une implémentation cohérente ;
- intégrer les tests dans la suite backend complète et étendre la CI M171 ;
- critères : backend complet vert, tests combinés verts, aucun secret/corps sensible dans les erreurs, aucun débit de quota sur refus/erreur technique, aucun changement non prévu de routes/Auth/schéma/outbox/P9.

**Lot II — progression et runtime (8 branches)**
- porter sur M171 les tests de calendrier/fuseau, récompenses, séries quotidiennes, calcul des récompenses, intégrité du catalogue, génération runtime config et protocole d'horodatage ;
- écarter le moteur de projection ancien remplacé par M165/M171 ;
- vérifier la parité entre le runtime et le legacy iframe lorsque le protocole est modifié ;
- critères : suites backend/runtime/application complètes vertes, tests Chromium de reprise/session adaptés et L3 si le contrat de session ou les effets backend sont touchés.

**Lot III — intégration de bout en bout**
- exécuter la CI complète sur la branche candidate : backend L1, runtime L1, application L1, Chromium L2, Supabase/PostgreSQL L3 et parcours intégrés ;
- vérifier que les rapports, commits et fichiers correspondent réellement aux apports retenus ;
- classer chaque branche préparatoire d'origine sans la supprimer.

Les lots P9 ne sont pas importés dans cette branche avant clôture de la chaîne R6 et validation spécifique de leurs dépendances. Leur intégration éventuelle fera l'objet d'un portage explicite, jamais d'un merge automatique de branches divergentes.

### 19.6 Objectifs après stabilisation technique

Une fois les lots précédents validés :
1. terminer les vérifications transversales P9 et obtenir les arbitrages juridiques/produit manquants ;
2. réaliser les tests L4 sur appareils physiques et connexions réelles ;
3. effectuer la revue visuelle et UX sur captures et parcours représentatifs, sans refonte arbitraire ;
4. organiser une bêta privée uniquement après validation des critères de conformité, sécurité, continuité et support ;
5. préparer ensuite seulement les décisions d'ouverture publique et de modèle économique.

### 19.7 Tableau de pilotage — état et prochain résultat attendu

| Axe | État au 29/12/2026 | Prochain résultat vérifiable |
|---|---|---|
| Référence historique | `main` et `preserved/` à protéger | Aucun changement |
| Référence développement | M171 identifié | Base exacte conservée |
| P9-R6-A | Livrée, rapport revu | Référence de contrat |
| P9-R6-B | Livrée, tests L1 | Intégration uniquement dans la chaîne P9 complète |
| P9-R6-B.1 | Livrée, L3 PostgreSQL réel | Garanties transactionnelles préservées |
| P9-R6-C | Livrée, partiellement bloquée | R6-C.1 corrige les blocages listés |
| P9-R6-D | Non commencée | Cadrage après R6-C.1 |
| Lot IA préparatoire | 6 branches candidates | Un lot cohérent sur la branche candidate |
| Lot progression/runtime | 8 branches candidates | Tests portés et rejoués sur M171 |
| Similarité lexicale | Revue technique terminée, décision produit non prise | Rester isolée comme signal de revue |
| Conformité P9 | Non démontrée | Aucun test famille/public avant clôture juridique et technique |
| L4 | Non exécuté | Campagne appareils physiques avant bêta |

**Règle de progression :** aucun lot suivant ne commence tant que le précédent n'a pas un rapport, un diff contrôlé, une CI complète adaptée à son périmètre, ses limites explicites et un statut clair (validé, bloqué ou différé). Les tâches indépendantes peuvent être préparées sans créer une nouvelle branche de développement concurrente.

### 19.8 Objectif produit — accueil fonctionnel de Flam’Quiz

**Décision produit :** créer un véritable écran d'accueil fonctionnel, avant le chantier de finition esthétique. Cet écran doit permettre au propriétaire du projet de visualiser concrètement les fonctionnalités déjà intégrées et celles qui seront raccordées au fil des lots.

L'accueil n'est pas une maquette décorative ni un nouveau prototype isolé : il appartient au parcours réel de l'application et doit réutiliser les composants, états et services existants lorsqu'ils sont disponibles.

**Principes à respecter**
- Partir de l'accueil et de l'expérience existants de la baseline M136/M138 ; préserver les éléments utiles et ne pas repartir de zéro.
- Conserver les repères déjà présents, notamment Flamme, la baguette magique et les étoiles, sans figer maintenant une nouvelle direction graphique.
- Ne pas confondre présence visuelle et fonctionnalité : un élément non raccordé doit être clairement identifié comme indisponible/en attente, jamais présenté comme opérationnel.
- Ne pas ajouter de fausses données, de progression fictive, de boutons inertes ou de parcours simulés.
- Respecter les décisions déjà prises pour les profils enfant, l'espace invité, les comptes parentaux, le PIN, la progression certifiée et le fonctionnement hors ligne.
- L'esthétique détaillée, les animations avancées et la direction artistique finale seront traitées dans une étape dédiée après validation de la structure fonctionnelle.

**Éléments fonctionnels à rendre visibles selon leur disponibilité réelle**
1. Entrée dans l'espace enfant et profil actif ; changement de profil selon les droits et règles existants.
2. Accès clair au lancement d'un quiz et à la création d'un quiz à partir d'une photo, avec état réel du quota et des erreurs.
3. Progression pédagogique : niveau, leçons, chapitres et reprise, uniquement à partir des données certifiées disponibles.
4. Récompenses : étoiles, badges et série quotidienne, sans attribuer de récompenses fictives.
5. Historique/résultats et reprise d'une session lorsque ces fonctions sont raccordées.
6. État de connexion/synchronisation compréhensible, sans demander à l'enfant de résoudre des conflits techniques.
7. Accès parent ou rattachement adulte lorsque le parcours correspondant est disponible, sans exposer de fonctions parentales à l'enfant.

**Livraison attendue**
- Un écran d'accueil intégré au runtime de référence, accessible depuis le parcours réel de démarrage.
- Les éléments présentés sont raccordés aux services et données existants ; les fonctions non encore intégrées sont explicitement signalées dans l'environnement de développement et ne simulent aucune réussite.
- Une vérification de chaque action visible : navigation, lancement quiz, profil, progression, récompenses, reprise et états hors ligne selon les capacités déjà disponibles.
- Captures d'écran de référence sur petit écran mobile et grand écran, pour préparer la revue esthétique ultérieure.
- Tests L1/L2 et tests d'intégration nécessaires pour démontrer que l'accueil n'a pas régressé les parcours existants.

**Ordre de réalisation**
- Préparer d'abord une cartographie concise des éléments réellement disponibles dans M136/M138 et M171, de leurs services et de leurs états ; réutiliser les décisions déjà validées.
- Définir la structure fonctionnelle et les états de l'accueil avant de modifier le style.
- Implémenter l'accueil sur la branche candidate d'intégration, sans modifier `main` ni `preserved/`, et sans créer une branche prototype concurrente.
- Faire valider le parcours et la visibilité des fonctionnalités ; reporter les choix esthétiques détaillés à la revue UX dédiée.

**Statut :** objectif adopté ; cartographie et implémentation à planifier. Aucun nouvel écran n'est déclaré livré par cette inscription dans la roadmap.


---

## 20. Mise à jour de pilotage et registre des régressions — 29 décembre 2026 (soir)

> Cette section fait foi pour l'état opérationnel postérieur aux sections 19.3–19.7. Elle corrige les statuts devenus obsolètes sans réécrire l'historique des décisions et rapports précédents. Les branches restent séparées : aucune fusion, PR ou mise en production n'est implicite.

### 20.1 État P9-R6 actualisé

| Lot | État vérifié / rapporté | Référence | Suite |
|---|---|---|---|
| R6-A | Livré | branche `vibe/p9-r6-a-pre-auth-contract-634a74` | conserver comme contrat |
| R6-B | Livré | branche `vibe/p9-r6-b-decision-engine-634a74` | vérifier dans la chaîne intégrée |
| R6-B.1 | Livré, L3 PostgreSQL réel | branche `vibe/p9-r6-b1-postgres-repository-634a74` | conserver les garanties transactionnelles |
| R6-C | Livraison et rapport final reçus | `vibe/p9-r6-c-completion-634a74`, commit applicatif `721ccda5d369acb742d4fc6b540949404b7fc9ff`, rapport `deed61cf8969b0c33f9b64c9fba08fd0b9a6abcd` | vérifier la compatibilité dans la chaîne R6 complète |
| R6-D-A | Livré | `vibe/p9-r6-d-a-conversion-family-634a74`, HEAD `85bf097fc7b0544c24d405184fba103e9af8a2c5`, commit applicatif `0ffd321005d7b23d6750754cda7d61991524e9d4`, CI applicative `52573764152` et CI HEAD documentaire `52574335256` réussies | conserver comme base de D-B |
| R6-D-B | Mission transmise à Vibe, en attente de livraison/rapport final | branche attendue `vibe/p9-r6-d-b-ai-generation-634a74`, base D-A `85bf097fc7b0544c24d405184fba103e9af8a2c5` | ne pas modifier ses fichiers ni lancer de mission concurrente |

La mission D-B porte sur le raccordement technique de la génération IA au contrôle P9 : autorisation serveur, réservation et consommation atomiques, idempotence, publication/finalisation, incertitude et reprise. Elle ne constitue pas le moteur de qualité pédagogique des questions.

**Correction explicite :** les formulations antérieures « R6-D non commencée » et « cadrage de R6-D après R6-C.1 » sont historiques et ne décrivent plus la situation. D-A est livrée et D-B est en cours. Cela ne signifie pas que P9 est globalement conforme : les arbitrages juridiques, durées, prestataires/transferts, effacement complet, protections opérationnelles et validation L4 restent à démontrer.

### 20.2 Contrôle des contributions indépendantes de ChatGPT

| Contribution | État CI observé | Conclusion |
|---|---|---|
| `prep/quiz-session-cas-retry-20261229` | run `52605906859` terminé avec succès ; run de progression associé `52605906748` également réussi | correctif CAS/clear vérifié par CI sur sa branche ; aucun portage/merge autorisé ou effectué |
| `prep/auth-refresh-recovery-20261229` | run `52606100187` en échec : 105/106 tests runtime réussis | contribution non validée ; ne pas intégrer en l'état |

Pour la branche Auth, les deux nouveaux tests passent : persistance du refresh token tourné avant le hook de restauration P9 et classification d'une réponse HTTP 2xx malformée comme résultat incertain/réessayable. L'unique échec est un test préexistant dans `runtime/test/p9-gate.test.js` qui attend encore l'ancien `access_token` après restauration P9 incertaine. Cette assertion est en tension avec le nouvel ordre de persistance ; il faut arbitrer le contrat et ajouter une preuve de reprise réelle avant de déclarer le correctif validé. Ne pas modifier ce test pendant D-B si Vibe touche à cette frontière Auth.

### 20.3 Registre des régressions et risques encore ouverts

- **Session de quiz / CAS :** le scénario où un `clear()` ancien ne doit pas écraser une session distante plus récente est couvert dans la branche préparatoire et sa CI est verte. Le comportement doit être rejoué sur la future branche candidate intégrée, avec le backend réellement utilisé.
- **Refresh Auth :** le comportement de rotation du refresh token avant restauration P9 reste non validé globalement tant que le test 105/106 n'est pas réconcilié et que les scénarios d'interruption/reprise ne sont pas prouvés.
- **P9 / génération IA :** D-B est la mission active. Ne pas conclure à l'absence de fuite, de débit indu ou de double publication avant ses tests L1/L2/L3 avec PostgreSQL/Auth réels et fournisseur contrôlé.
- **Stockage offline :** les snapshots JSON peuvent contenir des données personnelles introduites dans des champs texte ; les filtres par nom de propriété ne sont pas une protection sémantique ni un chiffrement. Les schémas allowlistés, tests canaris et limites d'accès au navigateur partagé restent à traiter.
- **PostgreSQL / RLS :** l'activation RLS et les privilèges effectifs de `profile_badges` doivent être vérifiés après toutes migrations ; le rôle SQL runtime minimal, distinct du rôle migrateur/propriétaire, doit être défini et testé.
- **Entrée HTTP / anti-abus :** limites générales de débit et timeouts par couche restent à spécifier/tester ; `AI_MAX_CONCURRENT` ne couvre que la génération IA. Les métriques détaillées de `/health` doivent être protégées ou réduites.
- **Sauvegarde / effacement / conformité :** aucune validation globale de restauration indépendante, d'effacement couvrant tous systèmes, ni de conformité P9 juridique n'est acquise par les succès CI de lots isolés.
- **L4 :** aucun test navigateur/appareil physique ne doit être assimilé à une preuve L1/L2/L3 ; la campagne sur appareils réels reste à planifier avant bêta.

### 20.4 Ordre de travail actualisé

1. Laisser Vibe terminer D-B et contrôler son rapport, son diff et ses CI avant tout nouveau lot sur les mêmes frontières.
2. Corriger/qualifier le contrat de refresh Auth dans une mission distincte après D-B, avec tests d'interruption, token tourné, restauration P9 incertaine, redémarrage et session persistée.
3. Établir une revue transversale de toute la chaîne R6-A → R6-D-B : compatibilité des contrats, transactions, hooks Auth, révocation, migrations, RLS/grants, concurrence, redémarrage et reprise.
4. Mettre à jour le registre maître des décisions et la matrice de preuves après vérification des livraisons.
5. Préparer ensuite le chantier autonome de qualité pédagogique IA, distinct de la fiabilité technique D-B : corpus synthétique, exactitude, ambiguïté, adéquation au niveau, retrait des items douteux et mesure des erreurs.
6. Reprendre les axes continuité/export/effacement, accueil fonctionnel, accessibilité et L4 selon leurs dépendances ; aucun lancement famille/public avant les verrous P9.

**Règle d'audit continu :** une CI verte prouve uniquement les scénarios exécutés sur le commit testé. Pour chaque lot, conserver commit exact, branche, suites exécutées, résultat, scénarios absents et risques résiduels. Toute CI rouge reste visible et bloque la qualification de la contribution ; ne jamais corriger un test en affaiblissant une garantie sans décision explicite.

### 20.5 Vérifications complémentaires — intégration M171 et accueil (29 décembre 2026)

Ces constats proviennent d'une lecture directe des fichiers de la branche `integration/progression-hardening-m171-20261229` et de comparaisons GitHub. Ils ne constituent pas une validation d'intégration ni une autorisation de fusion.

**Génération adaptative — écart d'interface confirmé**
- Le backend M171 accepte des quiz de 1 à 8 questions. Les tests backend couvrent ensemble les longueurs 1 à 8 (tests adaptatifs et tests de normalisation des bornes).
- Dans `runtime-app/public/legacy/index.html`, `questionsValides(q, generated=true)` rejette encore toute génération dont la longueur n'est pas exactement 8. Le validateur des quiz déjà enregistrés accepte, lui, une plage de 1 à 50.
- Le pont `runtime/src/claude-compat.js` transmet la génération et sa `documentRevision` sans imposer lui-même huit questions. L'écart se situe donc dans la validation du parcours legacy, pas dans le transport du pont.
- La branche d'intégration M171 ne modifie pas ce fichier legacy : aucun test UI de bout en bout ne démontre encore l'acceptation des longueurs adaptatives.
- **Suite requise :** corriger uniquement le contrat de validation des quiz générés (plage 1–8 cohérente avec le serveur, et zéro question toujours refusée), puis ajouter des tests UI/Chromium pour 1, 2, 3, 4, 5, 6, 7 et 8 questions, y compris affichage du score, navigation et complétion. Ne pas modifier les règles des exercices fixes du catalogue qui utilisent d'autres compteurs.

**Accueil — expérience existante mais pas encore native au shell**
- `runtime-app/src/main.js` crée l'espace enfant dans un shell runtime qui charge `/legacy/index.html` dans une iframe. Il existe donc déjà une expérience d'accueil enfant fonctionnelle héritée, mais pas encore un écran d'accueil natif au shell.
- Le shell affiche séparément un panneau de progression certifiée à partir de la projection serveur.
- Dans l'accueil legacy, le niveau est encore dérivé localement de `stars.total` et l'objectif/état de Flamme lit les données locales `stars`. Cela peut diverger du panneau certifié lorsque la projection serveur et le document local ne sont pas au même état.
- **Suite requise :** décider d'un contrat unique de données d'accueil exposant la dernière projection serveur certifiée, conservée hors ligne, et faire consommer ce contrat par les indicateurs du shell et de l'accueil enfant. Ne pas supprimer l'accueil legacy ni afficher des données locales comme certifiées.

**État de la mission P9-R6-D-B**
- À la date de cette vérification, les recherches de branches distantes par les préfixes `p9-r6-d-b` et `d-b-ai` ne renvoient pas de branche publiée. Cela ne permet pas de conclure que Vibe a arrêté son travail ou qu'aucun état local n'existe.
- La frontière D-B reste réservée à Vibe : aucune modification concurrente du backend P9, de l'authentification ou de la génération IA protégée n'est entreprise. Attendre le rapport et vérifier la branche/HEAD effectivement livrés avant de reprendre l'intégration.

**Comparaisons de branches observées**
- `integration/progression-hardening-m171-20261229` est en avance de 20 commits sur `vibe/m171-adaptive-quiz-634a74`, sans commit en retard dans la comparaison effectuée. Cette avance ne prouve pas à elle seule que le parcours enfant adaptatif est complet.
- `docs/roadmap-enrichie-veille-20261229` est une branche documentaire distincte, en avance de 36 commits sur `main`, sans commit en retard au moment de la comparaison. Cette mise à jour reste confinée à cette branche ; `main` et `preserved/` ne sont pas modifiés.

**Ordre de travail indépendant pendant D-B**
1. Préparer et tester le correctif UI adaptatif sur une base d'intégration existante, après vérification qu'il ne touche aucun fichier réservé par Vibe ; pas de nouvelle branche prototype.
2. Préparer le contrat de projection d'accueil et ses tests de parité offline/online sans toucher aux routes P9 de Vibe.
3. Ne qualifier ni l'accueil ni l'intégration adaptative de terminés avant preuves Chromium et cohérence des données certifiées.

