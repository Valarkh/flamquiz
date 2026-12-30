# ROADMAP.md — Feuille de route Flam’Quiz

> **Statut :** feuille de route actualisée à partir des livraisons, audits et décisions vérifiés au 30 décembre 2026.  
> **Référence technique de suivi :** branche `integration/progression-hardening-m171-20261229`, HEAD `d1afa598833cdd3856f8c8b394199bf963b55f84` ; dernier commit applicatif A09 `c4d85a0fe2662b9af05ad273956eed0a2339c22c`. CI HOME-NATIVE `52797926393` et Progression/runtime `52797926399` réussies ; la conformité P9 globale reste ouverte.  
> **Attention :** cette référence n'est pas une déclaration de conformité P9 globale ni une validation de lancement.

Cette roadmap distingue les fonctionnalités livrées, les intégrations en cours, les validations encore nécessaires et les objectifs futurs. Une fonctionnalité présente dans le code ou couverte par un test isolé n'est pas automatiquement considérée comme terminée.

## 1. État synthétique au 30 décembre 2026

| Domaine | État actuel | Ce qui reste à faire |
|---|---|---|
| Référentiel et gouvernance | En consolidation | Synchroniser les documents avec les livraisons et faire valider les décisions encore ouvertes. |
| Runtime et architecture native | Base avancée | Poursuivre l'intégration fonctionnelle ; ne pas revenir aux limites de l'ancien prototype. |
| Authentification et profils | Partiellement implémentés et testés | Terminer les parcours parent/famille/appareils et les validations réelles. |
| Persistance et progression | Base serveur et parcours majeurs testés | Compléter les tests de restauration, conflits, multi-appareils et audit P9 global. |
| Hors ligne | Plusieurs parcours validés | Compléter les scénarios appareils réels, cache, reprise et révocation. |
| Génération IA | Fiabilisation avancée | Finaliser l'intégration pédagogique, fournisseur réel, supervision et coût. |
| Catalogue pédagogique | Navigation native intégrée, 56 références affichées | Produire et valider les contenus réels ; génération par leçon non activée. |
| Accueil enfant natif | Première intégration livrée | Terminer le parcours de bout en bout et raccorder les fonctionnalités restantes. |
| Espace parental | Fondations partielles | Construire et intégrer le véritable espace parent. |
| Design, Flamme et accessibilité | À reprendre après intégration | Harmoniser l'expérience et tester sur appareils représentatifs. |
| Bêta familiale et lancement | Non démarrés | Tests physiques, conformité, bêta privée et autorisation explicite. |

## 2. Livraisons techniques confirmées

Les éléments suivants ont des preuves de code et/ou de CI identifiées. Cette liste ne vaut pas validation globale de P9.

- M166 : parcours E2E réel avec Chromium, GoTrue et PostgreSQL, 6/6.
- M167 : validations runtime, backend, Chromium et régressions intégrées.
- M168 : fiabilisation de la génération IA, validation stricte des réponses et reprise.
- M169 : résilience hors ligne et reprise, avec limites du shell offline documentées.
- P9-R6-C, P9-R6-B.1 et P9-R6-D-B.2 : travaux serveur transactionnels, concurrence, verrouillage et leases livrés et testés sur leurs périmètres respectifs. Leur conformité globale reste soumise à l'audit de l'ensemble des routes et parcours.
- HOME-NATIVE-V1 / NATIVE-HOME-P9-INTEGRATION : accueil natif, navigation, données de profil, quiz, progression, sessions et génération photo raccordés progressivement.
- Catalogue : raccordé à l'accueil enfant natif par Vibe ; API profil-scopée, navigation matière → chapitre → leçon, recherche et cache hors ligne par profil/niveau. Les 56 entrées (33 en 6e, 23 en Seconde) restent des références, pas des leçons complètes.
- A02/A03 : le client vérifie l'enveloppe M153 complète (scope externe/interne et SHA-256) avant d'utiliser une projection serveur ; le validateur vérifie tout le schéma de progression v1. Le cache hors ligne est présenté comme une copie locale non revalidée, jamais comme une projection certifiée. Le serveur DEC-035 contrôle aussi data.familyId et data.profileId, même si le digest étranger est recalculé.
- A05 : `quizId` conserve un seul `chapterId` à travers toutes ses versions ; un déplacement de chapitre renvoie `QUIZ_CHAPTER_IMMUTABLE`. Les anciennes versions pouvant rester jouables hors ligne, un déplacement exige une nouvelle identité `quizId`. Les métadonnées legacy sans chapitre explicite conservent le chapitre canonique serveur.
- A14 : purge invitée étendue aux caches natifs des quiz et du catalogue, avec tests démontrant que les caches des autres profils sont conservés.
- A01 : jointure des tentatives et opérations corrigée pour isoler deux profils d'une même famille utilisant le même operation_id ; scénario PostgreSQL L3 réussi.
- A04 : journal local de progression filtré par profil et normalisé ; seules les entrées explicitement pending, non confirmées et structurellement valides sont fusionnées. Une tentative confirmée est remplacée par la ligne serveur, qui reste autoritaire pour le total d'étoiles. Test L3 PostgreSQL dédié.
- A07/A08 : une session de quiz étrangère est rejetée avant attribution du profil courant ; un clear ne remplace plus, dès la première lecture, une session distante strictement plus récente. Tests runtime et L3 de fraîcheur/CAS.
- A09 : correctifs étendus dans `c4d85a0` : invalidation propagée jusqu'aux frontières réseau des mutations PIN/conversion, gardes après attentes dans les retours parentaux et de conversion, protection des snapshots et opérations natives tardifs, synchronisation des complétions annulable avant `server.send` avec fermeture différée du store. Preuves sur HEAD `d1afa59` : runtime L1 118/118, Chromium L2 76/76 (dont suppression PIN parentale tardive), test `dispose()`/outbox réussi ; L3 intégré et M166/M169 réussis. **Clôture A09 non prononcée** : l'audit A15 sur l'ancien SHA `e007815` refusait la clôture ; contre-vérification indépendante du HEAD actuel encore nécessaire.
- D01 : le contrôle d'appareil actif de `e007815` a été renforcé dans `80f6753` par l'association explicite de la session et la preuve OTP réelle pour le callback, avec verrou de compte en premier. HOME-NATIVE `52797926393` inclut les tests L3 M170-B1 : 44 réussites, 0 échec, 1 scénario conditionnel ignoré ; mauvais appareil, cross-account, second JWT du même compte sans preuve OTP, callback OTP et révocation du device pendant une lecture concurrente couverts. **Clôture D01 non prononcée** : ancien callback après renvoi à spécifier/tester ; audit indépendant requis.
- D03-A/D03-B : arbitrages propriétaire validés le 30 décembre 2026. Le test L3 M170-B1 d'auto-révocation invitée (logout, revoke-all, appareil ciblé, isolation cross-account) a réussi sur `52796554165`. Le succès du provisioning familial est testé ; la preuve du rollback atomique de `POST /family` reste à ajouter.
- A06 : synchronisation du PIN distant et invalidation du vérificateur local durcies. Le risque résiduel après double échec de stockage suivi d'un redémarrage hors ligne est explicitement accepté pour préserver la continuité pédagogique.
- A11 : intégrité du document IA protégée par document_content_hash, contrôle avant écriture côté compatibility layer et backend ; seules les évolutions autorisées de best sont acceptées. Les générations historiques sans empreinte restent volontairement fail-closed.
- A12 : identité des générations et validation des enveloppes completed durcies ; le pending est préservé en cas d'identité ambiguë. Un HTTP 404 pendant un retry peut laisser une intention en attente, comportement conservateur à arbitrer séparément si nécessaire.

### Dernière validation connue

Sur le commit applicatif précédent `425b09194d33032121dde7c4a1119f810d7cad52` :

- HOME-NATIVE-V1 : run [52788287897](https://github.com/Valarkh/flamquiz/actions/runs/52788287897), succès.
- Backend L1 : 170/170 ; Runtime L1 : 116/116 ; Application unit L1 : 40/40.
- Chromium L2 : 75/75 ; PostgreSQL L3 : 41/41.
- M166 : 6/6 ; M169 : 6/6.

Sur `e007815f3018b2447212ca082122b1cd94566c31` :

- Progression/runtime : run [52789720077](https://github.com/Valarkh/flamquiz/actions/runs/52789720077), succès.
- HOME-NATIVE-V1 : run [52789720209](https://github.com/Valarkh/flamquiz/actions/runs/52789720209), échec au test Chromium `m165-1-certified.e2e.test.js` (« opération pending signalée »). Les étapes PostgreSQL L3, M166 et M169 ont été ignorées ; aucune preuve L3 de ce run ne peut être revendiquée.
- A09 : tests de transitions concurrentes et d'annulation des mutations PIN obsolètes inclus dans le périmètre validé ; la clôture indépendante reste à confirmer.
- `main` demeure sur `7c66278daa1d6be77b0b0ef79eaebc4660657147`. Aucune fusion ni PR.

La réussite de cette CI ne constitue pas une preuve exhaustive de couverture des routes ni une conformité globale P9.

## 3. Phase 0 — Référentiel et gouvernance

**État : en cours.**

Objectif : maintenir une source commune, actuelle et vérifiable pour le propriétaire, ChatGPT et Vibe.

Travaux :
- Synchroniser roadmap, décisions, architecture, fonctionnalités et rapports après chaque livraison significative.
- Séparer clairement les décisions validées, propositions, risques acceptés et inconnues.
- Maintenir les règles de coordination, d'autorisation et de protection de `main` et `preserved/`.
- Associer les déclarations de statut à un commit, un test, une CI ou un rapport.

Critères de sortie :
- Documents cohérents et relus.
- Statuts datés et rattachés à des preuves.
- Aucune conformité globale déclarée sans audit complet.

## 4. Phase 1 — Fondations techniques, sécurité et infrastructure

**État : avancé, mais non clôturé. Priorité critique.**

Travaux réalisés :
- Runtime et services applicatifs structurés.
- Authentification, profils et isolation côté serveur développés.
- Opérations transactionnelles, snapshots, progression et récompenses développés.
- Contrôles de génération IA, idempotence, quotas et récupération renforcés.
- Plusieurs tests réels avec PostgreSQL, GoTrue et Chromium.

Travaux restants :
1. Terminer l'audit P9 global : couverture de toutes les routes, décisions et exceptions.
2. Vérifier le cycle complet compte adulte → famille → profil → appareil → révocation.
3. Vérifier les procédures d'export, suppression, purge et restauration.
4. Confirmer l'hébergement, les environnements, les sauvegardes et les responsabilités de chaque prestataire.
5. Compléter les tests de sécurité et les scénarios multi-appareils.
6. Arbitrer les limites connues de reprise IA et des données historiques sans empreinte.
7. Documenter les procédures d'exploitation et de retour arrière.

Critères de sortie :
- Isolation et autorisations démontrées sur les parcours complets.
- Routes serveur couvertes par une matrice explicite.
- Export, purge, sauvegarde et restauration réellement testés.
- Risques résiduels acceptés ou corrigés.
- Aucune confusion entre succès de CI et conformité globale.

## 5. Phase 2 — Fiabilité, persistance et continuité

**État : avancé sur les parcours principaux ; validation opérationnelle restante.**

Travaux réalisés :
- Persistance serveur et opérations idempotentes.
- Progression et récompenses avec séparation des profils.
- Reprise des générations IA et conservation des intentions en cas d'incertitude.
- Parcours de quiz hors ligne et synchronisation différée.
- Tests de concurrence et de reprise sur les périmètres livrés.

Travaux restants :
- Tester sauvegarde indépendante et restauration complète.
- Vérifier export puis réimport de données représentatives.
- Tester les conflits multi-appareils et multi-onglets.
- Compléter les scénarios de suppression et purge de toutes les données locales et distantes.
- Tester sur appareils physiques et réseaux instables.
- Mesurer les objectifs RPO/RTO retenus : progression et résultats RPO 15 minutes ; quiz et leçons personnels 1 heure ; comptes et paramètres 1 heure ; RTO 4 heures pour incident courant et 24 heures pour incident majeur.
- Vérifier les mises à jour du shell et du cache hors ligne.

Décision produit à préserver :
- L'apprentissage hors ligne reste prioritaire.
- Une révocation de sécurité qui ne peut pas être persistée doit produire un état d'erreur explicite ; elle ne doit pas être présentée comme appliquée.
- Ne pas imposer une connexion réseau au démarrage ni bloquer globalement l'enfant à cause d'une panne Internet.

Critères de sortie :
- Sauvegarde/restauration démontrées.
- Erreurs critiques explicites.
- Reprise et synchronisation testées sur appareils représentatifs.
- Risques hors ligne résiduels documentés.

## 6. Phase 3 — Parcours enfant et fonctions pédagogiques

**État : en cours d'intégration. Priorité produit immédiate.**

### 3.1 Accueil enfant natif

Déjà raccordé progressivement :
- Accueil natif et sélection de profil.
- Quiz disponibles et sessions en pause.
- Progression et récompenses issues des services existants.
- Création photo et suivi de génération sur le parcours intégré.

À terminer :
- Parcours complet et cohérent depuis l'accueil jusqu'à l'activité, aux résultats et à la progression.
- États vides, chargement, erreur, mode hors ligne et reprise.
- Navigation claire entre accueil, catalogue, quiz et progression.
- Non-régression du changement de profil et des sessions interrompues.

### 3.2 Catalogue pédagogique

**État : navigation intégrée ; contenu pédagogique à compléter.**

Travaux :
- Réutiliser les modules catalogue déjà livrés ; ne pas créer un second modèle ou contrôleur.
- Navigation intégrée à l'accueil natif ; ne pas créer un second modèle ou contrôleur.
- API serveur filtrée par niveau de profil ; navigation matière → chapitre → leçon et recherche testées.
- Isolation profil/famille testée en PostgreSQL L3 ; cache local scindé par profil et niveau.
- Chaque entrée est explicitement une référence ; l'interface indique qu'aucun contenu complet n'est encore fourni.
- Ne pas déclencher de génération IA ni consommer de quota en consultant le catalogue.

Limite actuelle :
- La génération par leçon reste désactivée tant que lessonId, subjectId et les références nécessaires ne sont pas transportés, persistés et vérifiés de bout en bout.

### 3.3 Fonctions pédagogiques

À construire ou compléter après raccordement du catalogue :
- Démarrage sécurisé d'un quiz depuis une leçon.
- Association durable du quiz à la leçon, à la matière et au chapitre.
- Résultats, corrections, explications et progression.
- Difficulté adaptative et répétition espacée.
- Identification des notions à revoir.
- Validation humaine des contenus officiels et contrôle des contenus IA.
- Historique versionné sans altération des résultats anciens.

Critères de sortie :
- Un enfant peut sélectionner son profil, consulter le catalogue, ouvrir un contenu réellement disponible, jouer, consulter son résultat et retrouver sa progression.
- Aucun contenu fictif ou non validé n'est présenté comme une leçon officielle.
- Aucun appel IA ou débit de quota involontaire.
- Parcours hors ligne préservé pour les contenus déjà disponibles.

## 7. Phase 4 — Espace parental et famille

**État : fondations partielles ; véritable interface à intégrer.**

Travaux :
- Construire le parcours de connexion adulte et de gestion familiale.
- Afficher les profils de la famille et leurs paramètres autorisés.
- Permettre la consultation des résultats et de l'activité pédagogique, sans modifier les réponses ou résultats de l'enfant.
- Gérer les paramètres de sécurité des profils, dont le PIN, avec confirmation et réauthentification adaptées.
- Gérer rattachement des appareils, sessions et révocations.
- Prévoir export, suppression de profil et suppression de compte.
- Présenter clairement synchronisation, état hors ligne et erreurs de sauvegarde.
- Ne pas exposer les données d'un autre profil.
- Ne pas créer de messagerie ou de réseau social.

Critères de sortie :
- Un parent peut se connecter, retrouver sa famille, gérer les paramètres autorisés et consulter les informations attendues.
- Les limites de supervision sont respectées.
- Parcours parent testé avec plusieurs profils et appareils.

## 8. Phase 5 — Interface, Flamme, accessibilité et internationalisation

**État : à reprendre après stabilisation des parcours fonctionnels.**

Travaux :
- Harmoniser l'interface native et ses composants.
- Réutiliser les éléments utiles de l'ancien accueil, notamment Flamme, la baguette magique et les étoiles.
- Ne pas conserver les anciens mécanismes incompatibles avec l'architecture actuelle.
- Revoir hiérarchie visuelle, lisibilité, navigation tactile et états de l'interface.
- Vérifier les animations de Flamme sans refondre son rig sans analyse.
- Respecter la réduction des animations.
- Tester contraste, tailles, lecteurs d'écran et alternatives textuelles.
- Vérifier performances et superpositions sur appareils modestes.
- Séparer langue d'interface et programme scolaire du pays.

Critères de sortie :
- Parcours enfant et parent visuellement cohérents.
- Validation sur plusieurs tailles d'écran et appareils.
- Accessibilité et performances vérifiées.
- Aucune animation ne gêne la compréhension ou l'apprentissage.

## 9. Phase 6 — Économie, publicité et maîtrise des coûts IA

**État : conception cible, réalisation ultérieure.**

Travaux :
- Mesurer les coûts réels de génération par modèle et tâche.
- Comparer les fournisseurs selon qualité, coût, latence, confidentialité et réversibilité.
- Centraliser les appels IA, quotas et plafonds.
- Garantir qu'une erreur technique ne consomme pas de tentative.
- Définir les prix et quotas Premium après mesure.
- Prévoir des publicités discrètes et non personnalisées uniquement hors activités pédagogiques.
- Réserver paiement et abonnement aux adultes.
- Séparer strictement les données pédagogiques des prestataires publicitaires.

Critères de sortie :
- Coûts mesurés et maîtrisés.
- Quotas résistants aux abus.
- Confidentialité des enfants préservée.
- Parcours gratuit et Premium compréhensibles.

## 10. Phase 7 — Bêta familiale, conformité et lancement

**État : non démarré.**

Travaux :
- Tests privés sur plusieurs appareils et profils.
- Bêta fermée avec un groupe limité de familles.
- Analyse des retours sur bugs, pédagogie, explications, ergonomie et accessibilité.
- Audit de sécurité et restauration.
- Vérification RGPD/CNIL, DSA, consentements, sous-traitants, transferts et conservation.
- Évaluer la nécessité d'une AIPD/DPIA.
- Vérifier droits sur marque, nom, logo, contenus et ressources.
- Préparer support, signalements, gestion des incidents et suppression.
- Vérifier retour arrière et compatibilité des données.
- Obtenir l'accord explicite du propriétaire avant ouverture publique.

Critères de sortie :
- Aucun défaut bloquant connu.
- Continuité et restauration démontrées.
- Obligations applicables traitées.
- Retours de bêta analysés et corrections prioritaires effectuées.
- Autorisation explicite du propriétaire.

## 11. Ordre opérationnel des prochains lots

1. **Anomalies restantes et audit P9** : traiter A09/A10/A13, compléter la matrice de toutes les routes et faire réauditer les corrections A04/A07/A08.
2. **Génération pédagogique par leçon** : transporter, persister et valider lessonId, subjectId et chapterId de bout en bout ; ne pas activer avant les preuves.
3. **Parcours enfant complet** : accueil → profil → catalogue/quiz → jeu → résultats → progression, sans contenu fictif.
4. **Espace parental** : tableau de bord d'activité/résultats, puis paramètres autorisés et actions serveur manquantes.
5. **Cycle famille et appareils** : récupération, révocation, export, suppression et restauration.
6. **UI/UX et Flamme** : passe esthétique cohérente sur les parcours fonctionnels.
7. **Appareils physiques et bêta familiale**.
8. **Économie, conformité finale et lancement**.

L'ordre peut être réajusté si un défaut de sécurité ou de données devient bloquant. Les lots doivent rester non concurrents : un seul intervenant modifie un ensemble de fichiers donné à la fois.

## 12. Gouvernance et règles de livraison

- Réutiliser les branches existantes ; ne pas créer de branche préparatoire sans nécessité démontrée.
- `main` et `preserved/` restent intouchables sans autorisation explicite.
- Aucun merge, PR, déploiement, suppression, modification de secrets ou de services hébergés sans autorisation explicite.
- Ne pas modifier un lot pendant qu'une CI correspondante est en cours.
- Ne pas lancer deux missions concurrentes sur les mêmes fichiers ou parcours.
- Vibe livre directement sur GitHub ; éviter les archives ZIP/TAR comme relais.
- Vérifier chaque livraison : HEAD, diff, tests, CI, rapport et limites.
- Une CI verte prouve uniquement les scénarios exécutés.
- Ne jamais déclarer P9 globalement conforme sans couverture de toutes les routes, décisions, exceptions et scénarios nécessaires.
- Mettre à jour cette roadmap après les livraisons significatives, en indiquant date, commit et preuves.
