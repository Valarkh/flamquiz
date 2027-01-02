# Roadmap technique opérationnelle Flam’Quiz

> **État de référence : 2 janvier 2027.** Cette roadmap vise une application réellement exploitable en test familial puis en bêta privée. Elle ne confond pas livraison sur branche, intégration, test automatisé, essai réel et mise en production.

## 1. Position actuelle

**Verdict : socle technique avancé, mais application non encore opérationnelle en environnement réel.** Les parcours importants disposent de livraisons et de preuves automatisées ; il reste à consolider les branches, valider les services hébergés, tester les appareils physiques et effectuer une bêta contrôlée.

### Références et séparation des états

- Branche d'intégration observée : `integration/progression-hardening-m171-20261229`, SHA `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- Branche de consolidation P9 : `fix/p9-r3-r5-schema-modernization-20270102`, SHA `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52`. Elle contient les corrections P9-R3/R5 et l'archivage final. La dernière exécution intégrale P9 a porté sur le code SHA `9544cdcfb5b6cc4fbf1243ba09bc5cff8f6fab99`; le code testé avant le commit documentaire final est `02047cecca0763b89f243d828576890b1534cd36`.
- La comparaison GitHub constate 52 commits d'avance de la branche P9 sur la branche d'intégration observée. Cela ne vaut pas fusion ni validation de l'ensemble des modifications.
- Les PR #87 à #91 sont ouvertes en brouillon et empilées : M199 → M197 → M200 → M201 → M198 (les bases exactes figurent dans GitHub). Les PR #70 à #75 et #82 à #86 sont également des éléments de l'historique de travail à examiner selon dépendances. Aucun merge n'est présumé.
- `main` reste à `7c66278daa1d6be77b0b0ef79eaebc4660657147` et doit rester intact.

## 2. Socle déjà livré et preuves existantes

| Domaine | Livré / démontré | Limite à ne pas masquer |
|---|---|---|
| Runtime et accueil natif | Accueil, navigation, profils, quiz, sessions, progression et raccordements successifs ; tests unitaires et Chromium sur plusieurs lots | La preuve automatisée n'est pas un essai d'usage familial réel |
| Persistance / progression | Backend Supabase local, Auth GoTrue et PostgreSQL réels utilisés dans des E2E ; isolation et invariants testés sur les périmètres M166/M171 et suivants | Pas de service hébergé de production ni restauration complète testée sur sauvegarde externe |
| Hors ligne | M169 reprise/synchronisation ; M180 révisions préproduites avec grants signés 24 h ; M181 cycle de vie/rotation ; M199 shell versionné, rechargement et réouverture hors ligne | Ne pas assimiler shell disponible à toutes les données disponibles ; fenêtre de révocation jusqu'à synchronisation ; secrets hébergés et appareils physiques non testés |
| Génération IA | M168 durcissement ; M198 contrat adaptatif 1–8 ; GET quota read-only et POST génération séparés via M201 | Fournisseur IA externe réel, secrets, coûts et qualité en conditions réelles non validés |
| Quota | M201 : une unité par génération réussie, indépendamment du nombre de questions ; GET ne consomme pas | Contrôle opérationnel et facturation fournisseur réels à mettre en place |
| Photo native / legacy | M197 : chemins séparés, validations d'images et protections ; tests ciblés réussis sur les runs dédiés | Appareils physiques, diversité des formats et qualité d'usage à tester |
| Révisions | M200 : parcours natif et legacy distingués, navigation et reprise hors ligne documentées | À vérifier dans le build final consolidé et sur appareils réels |
| Suppression profil enfant | M184/M190 : autorisation parentale, transaction, rollback, tombstone et purge multi-contexte testés | Sauvegardes externes, rétention, profil lié au contenu partagé et appareils physiques restent à traiter |
| P9-R3 / P9-R5 | **Clôturé sur branche dédiée** : L1 2/2, L3 R3 5/5, L3 R5 7/7, E2E R3 1/1, E2E R5 2/2, runtime 201/201 ; 24 artefacts authentifiés, manifeste original 23/23, manifeste global 64/64, scans sans finding | Les preuves sont celles des SHA P9 identifiés ; la branche n'est pas fusionnée dans l'intégration et aucun workflow n'a été déclenché par le commit d'archivage |
| Catalogue technique | Registre partagé M173, curation M174, production M178, ressources de révision M180, import/compilateur M182 | Le pipeline ne transforme pas un brouillon en contenu officiel ; droits, revue humaine, bindings et publication restent nécessaires |

### Réserves transversales

- CI globale non déclarée verte : les workflows ciblés peuvent réussir tandis que des suites historiques ou des workflows transversaux restent rouges. Les rapports M197–M201 et les rapports P9 doivent être lus par SHA et par workflow.
- Aucun hébergement de production n'est configuré/validé à ce stade. Cloudflare a été retiré du projet ; ne pas le réintroduire par défaut.
- OAuth Google réel non validé sur appareil et configuration fournisseur.
- Pas de fournisseur IA externe réel utilisé dans les validations recensées.
- Pas de test complet sur appareils physiques représentatifs.
- Sauvegarde externe, restauration, export et rétention doivent être éprouvés dans un environnement contrôlé.
- Aucun déploiement, aucune bêta familiale et aucune mise en production ne sont déclarés.

## 3. Plan d'exécution priorisé

### T0 — Consolider la chaîne Git et les preuves

**Statut : en cours — priorité immédiate.**

1. Faire une revue de dépendances des PR ouvertes, en particulier #87–#91 et leurs bases empilées.
2. Comparer les têtes et les fichiers entre branche d'intégration, branche P9 et PR ; identifier les changements réellement nouveaux, les recouvrements et les éventuels conflits.
3. Faire rejouer sur une base candidate unique les workflows pertinents : HOME-NATIVE, progression/runtime, M197 photo, M199 shell, M200 révisions, M201 quota, M198 IA, M171/P9.
4. Conserver les échecs historiques sans les masquer ; séparer les échecs résolus, les échecs de test obsolètes et les vrais défauts.
5. Produire une matrice unique `fonctionnalité → commit → SHA testé → workflow → résultat → réserve`.

**Sortie :** une branche candidate cohérente, tests applicables verts, échecs restants qualifiés. Toute fusion effective reste soumise à l'autorisation du propriétaire.

### T1 — Valider l'environnement hébergé et les fournisseurs

**Statut : à faire — dépendance externe.**

1. Choisir l'hébergement applicatif/API et la région ; préférence UE.
2. Créer les environnements distincts test/préproduction/production.
3. Configurer Supabase hébergé (Auth, PostgreSQL, Storage si requis), RLS, migrations et secrets via gestionnaire sécurisé.
4. Configurer et tester Google OAuth sur appareils réels ; vérifier le refus de liaison silencieuse de comptes.
5. Choisir le fournisseur IA et exécuter un protocole contrôlé : succès, erreurs, timeout, retry, coûts, quota et absence de double débit.
6. Configurer stockage des médias, sauvegardes, rétention, alertes et journalisation sans secrets.
7. Tester export, suppression, restauration et reprise après incident avec données synthétiques.

**Sortie :** environnement de préproduction documenté, fournisseurs réellement connectés, procédures de sauvegarde/restauration démontrées et coûts connus.

### T2 — Vérifier les parcours familiaux de bout en bout

**Statut : partiellement livré en automatisation ; essai réel à faire.**

- Création/connexion parent par e-mail et mot de passe.
- Connexion Google OAuth et récupération de compte.
- Création, changement et suppression de profils enfants ; PIN facultatif et blocage progressif.
- Deux appareils utilisant le même compte parent ; ajout/révocation d'appareil et réconciliation.
- Création/lecture d'un quiz, photo, génération IA, reprise, correction, résultat, étoiles et progression.
- Hors ligne : ouverture, quiz publié, fin de quiz, fermeture/réouverture, retour réseau et synchronisation.
- Suppression d'un profil : confirmation, refus hors ligne/non autorisé, purge et absence de résurrection.
- Export et restauration selon politique décidée.

**Sortie :** protocole d'acceptation exécuté sur au moins deux appareils physiques représentatifs, avec captures et résultats, sans perte de données ni contournement de sécurité.

### T3 — Finaliser le produit enfant et parent

**Statut : à faire / à préciser après essais réels.**

- Vérifier que l'espace parent couvre réellement abonnement (lorsqu'il sera activé), gestion des profils, suppression et consultation des résultats/activité autorisée.
- Vérifier l'absence de fonction parentale non prévue (réinitialisation des résultats, surveillance intrusive).
- Faire la revue UI/UX sur captures de l'application actuelle : hiérarchie, lisibilité, navigation, retours, animations, états d'erreur, responsive et accessibilité.
- Corriger uniquement les problèmes observés, sans refaire l'identité visuelle ni lancer des prototypes redondants.

**Sortie :** parcours enfant et parent utilisables, responsive, accessibles sur les tailles ciblées et conformes aux décisions produit.

### T4 — Bêta familiale contrôlée

**Statut : non démarré.**

- Définir les familles/appareils testeurs et le périmètre de données.
- Préparer consentement, information vie privée, support et procédure incident.
- Activer uniquement les fonctionnalités réellement validées.
- Instrumenter erreurs et disponibilité sans profilage publicitaire.
- Recueillir retours, corriger les blocages, puis décider explicitement de l'ouverture.

**Sortie :** rapport bêta, anomalies triées, décisions de lancement documentées.

## 4. Définition de « plan technique clôturé »

Le plan de construction technique est clôturé quand :
- la branche candidate consolidée est cohérente et les workflows applicables sont verts ;
- les parcours parent/enfant/quiz/progression/hors ligne/suppression passent de bout en bout ;
- l'environnement de préproduction hébergé et les fournisseurs sont opérationnels ;
- Google OAuth, IA réelle, sauvegarde/restauration et export/suppression ont été testés ;
- au moins deux appareils physiques représentatifs ont passé le protocole ;
- les réserves restantes sont mineures, documentées et acceptées.

La clôture du plan technique **ne signifie pas** production publique immédiate : la bêta et la décision de lancement restent des étapes séparées.

## 5. Règle anti-emballement

- Ne pas relancer un audit complet d'une fonctionnalité déjà validée sans changement de code, changement d'environnement ou anomalie reproductible.
- Ne pas créer de nouvelle mission de modernisation pour une amélioration non bloquante.
- Regrouper les correctifs par parcours et par couche.
- Toute mission doit produire un résultat testable et un rapport de clôture sur SHA exact.
- Les validations externes et appareils réels sont des étapes nécessaires, pas des prétextes pour reprendre indéfiniment le code déjà couvert.
