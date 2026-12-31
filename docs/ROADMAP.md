# ROADMAP.md — Feuille de route Flam’Quiz

> **Statut :** feuille de route actualisée à partir des livraisons, audits et décisions vérifiés au 31 décembre 2026.  
> **Branche de suivi :** `integration/progression-hardening-m171-20261229`. HEAD de suivi documentaire vérifié : `127cea06c8923dd233c5eb54d1046b396c02b330` (liaison ROADMAP/DECISIONS après M178). Dernier SHA applicatif exact validé par les deux workflows CI : `4f5b5b5137b8fce52e5349be5507051aa4dde2ad` (M178). M178 est une livraison applicative de production pédagogique et de mesures ; elle ne vaut ni validation pédagogique des contenus ni conformité globale.  
> **CI M178 :** HOME-NATIVE [52950819574](https://github.com/Valarkh/flamquiz/actions/runs/52950819574) et Progression/runtime [52950819584](https://github.com/Valarkh/flamquiz/actions/runs/52950819584), toutes deux réussies sur le HEAD exact. `main` reste à `7c66278daa1d6be77b0b0ef79eaebc4660657147`. La conformité P9 globale reste ouverte.  
> **Attention :** cette référence n'est pas une déclaration de conformité P9 globale ni une validation de lancement.

Cette roadmap distingue les fonctionnalités livrées, les intégrations en cours, les validations encore nécessaires et les objectifs futurs. Une fonctionnalité présente dans le code ou couverte par un test isolé n'est pas automatiquement considérée comme terminée.

## 1. État synthétique au 31 décembre 2026

| Domaine | État actuel | Ce qui reste à faire |
|---|---|---|
| Référentiel et gouvernance | En consolidation | Synchroniser les documents avec les livraisons et faire valider les décisions encore ouvertes. |
| Runtime et architecture native | Base avancée | Poursuivre l'intégration fonctionnelle ; ne pas revenir aux limites de l'ancien prototype. |
| Authentification et profils | Partiellement implémentés et testés | Terminer les parcours parent/famille/appareils et les validations réelles. |
| Persistance et progression | Base serveur et parcours majeurs testés | Compléter les tests de restauration, conflits, multi-appareils et audit P9 global. |
| Hors ligne | Plusieurs parcours validés | Compléter les scénarios appareils réels, cache, reprise et révocation. |
| Génération IA | Chaîne de production M178 livrée et testée sur fournisseur simulé | Raccorder le parcours enfant aux révisions ; mesurer un fournisseur réel, ses coûts et sa qualité ; supervision et contrôle opérationnel. |
| Catalogue pédagogique | Navigation, registre global partagé et curation M174/M178 intégrés ; corpus documentaire réel 6e/5e présent sur la branche pédagogique, mais pas encore alimenté dans le catalogue enfant | Migrer les contenus par lots vers la branche applicative ; convertir les leçons en payloads conformes, établir les IDs canoniques 5e, documenter provenance/droits, passer la revue interne puis le circuit curateur ; ouvrir progressivement en environnement de test/bêta ; revue professionnelle avant toute ouverture publique ; recherche indexée cours/révisions à intégrer. |
| Accueil enfant natif | Première intégration livrée | Terminer le parcours de bout en bout et raccorder les fonctionnalités restantes. |
| Espace parental | Fondations partielles | Construire et intégrer le véritable espace parent. |
| Cycle famille et appareils | Fondations partielles | Terminer récupération, révocation, export, suppression, sauvegarde et restauration sur appareils représentatifs. |
| Design, Flamme et accessibilité | Chapitre 6 — planifié après les parcours fonctionnels | Adapter les écrans réels à la planche esthétique, puis tester accessibilité et responsive. |
| Bêta familiale et lancement | Non démarrés | Tests physiques, conformité, bêta privée et autorisation explicite. |

## 2. Livraisons techniques confirmées

Les éléments suivants ont des preuves de code et/ou de CI identifiées. Cette liste ne vaut pas validation globale de P9.

- M166 : parcours E2E réel avec Chromium, GoTrue et PostgreSQL, 6/6.
- M167 : validations runtime, backend, Chromium et régressions intégrées.
- M168 : fiabilisation de la génération IA, validation stricte des réponses et reprise.
- M169 : résilience hors ligne et reprise, avec limites du shell offline documentées.
- P9-R6-C, P9-R6-B.1 et P9-R6-D-B.2 : travaux serveur transactionnels, concurrence, verrouillage et leases livrés et testés sur leurs périmètres respectifs. Leur conformité globale reste soumise à l'audit de l'ensemble des routes et parcours.
- HOME-NATIVE-V1 / NATIVE-HOME-P9-INTEGRATION : accueil natif, navigation, données de profil, quiz, progression, sessions et génération photo raccordés progressivement.
- Catalogue : raccordé à l'accueil enfant natif ; navigation matière → chapitre → leçon et résolution des quiz liés à une leçon livrées. M172 puis M173 établissent une API d'éligibilité par profil et un registre éditorial global partagé : les variantes `training` autorisées sont communes à toutes les familles, tandis que documents, quiz personnels, tentatives, snapshots et progressions restent isolés par famille/profil. Les 56 entrées (33 en 6e, 23 en Seconde) restent des références, pas des leçons complètes. Les autorisations officielles exigent une preuve serveur fraîche et ne sont pas disponibles hors ligne.
- A02/A03 : le client vérifie l'enveloppe M153 complète (scope externe/interne et SHA-256) avant d'utiliser une projection serveur ; le validateur vérifie tout le schéma de progression v1. Le cache hors ligne est présenté comme une copie locale non revalidée, jamais comme une projection certifiée. Le serveur DEC-035 contrôle aussi data.familyId et data.profileId, même si le digest étranger est recalculé.
- A05 : `quizId` conserve un seul `chapterId` à travers toutes ses versions ; un déplacement de chapitre renvoie `QUIZ_CHAPTER_IMMUTABLE`. Les anciennes versions pouvant rester jouables hors ligne, un déplacement exige une nouvelle identité `quizId`. Les métadonnées legacy sans chapitre explicite conservent le chapitre canonique serveur.
- A14 : purge invitée étendue aux caches natifs des quiz et du catalogue, avec tests démontrant que les caches des autres profils sont conservés.
- A01 : jointure des tentatives et opérations corrigée pour isoler deux profils d'une même famille utilisant le même operation_id ; scénario PostgreSQL L3 réussi.
- A04 : journal local de progression filtré par profil et normalisé ; seules les entrées explicitement pending, non confirmées et structurellement valides sont fusionnées. Une tentative confirmée est remplacée par la ligne serveur, qui reste autoritaire pour le total d'étoiles. Test L3 PostgreSQL dédié.
- A07/A08 : une session de quiz étrangère est rejetée avant attribution du profil courant ; un clear ne remplace plus, dès la première lecture, une session distante strictement plus récente. Tests runtime et L3 de fraîcheur/CAS.
- A09 : correctifs étendus dans `c4d85a0` et `234df38` : gardes aux frontières réseau PIN/conversion, transitions natives, protection contre l'application tardive du cache PIN et fermeture différée du store après `dispose()`. Le commit `02edae6` ajoute un test de synchronisation interrompue pendant `server.send`, vérifiant que le store reste ouvert jusqu'à la fin de l'envoi. HOME-NATIVE `52802131953` et Progression/runtime `52802132319` réussies sur `02edae6`. **Clôture A09 non prononcée** : le garde-fou propre à l'écran appelant de `refreshFamily` doit encore être renforcé et une contre-vérification indépendante du HEAD est requise.
- D01 : le contrôle d'appareil actif et l'association explicite session/appareil sont renforcés dans `80f6753`. L'arbitrage propriétaire accepte les anciens callbacks OTP encore valides après renvoi si compte, intention, e-mail et appareil correspondent. Le scénario L3 M170-B1 teste le statut de l'ancien callback après renvoi, sa finalisation et sa relecture idempotente ; HOME-NATIVE `52802131953` et Progression/runtime `52802132319` réussies sur `02edae6`. **Clôture technique D01 encore soumise à une contre-vérification indépendante**.
- D03-A/D03-B : arbitrages propriétaire validés le 30 décembre 2026. Le test L3 M170-B1 d'auto-révocation invitée (logout, revoke-all, appareil ciblé, isolation cross-account) a réussi sur `52796554165`. Le succès du provisioning familial est testé ; la preuve du rollback atomique de `POST /family` reste à ajouter.
- A06 : synchronisation du PIN distant et invalidation du vérificateur local durcies. Le risque résiduel après double échec de stockage suivi d'un redémarrage hors ligne est explicitement accepté pour préserver la continuité pédagogique.
- A11 : intégrité du document IA protégée par document_content_hash, contrôle avant écriture côté compatibility layer et backend ; seules les évolutions autorisées de best sont acceptées. Les générations historiques sans empreinte restent volontairement fail-closed.
- A12 : identité des générations et validation des enveloppes completed durcies ; le pending est préservé en cas d'identité ambiguë. Un HTTP 404 pendant un retry peut laisser une intention en attente, comportement conservateur à arbitrer séparément si nécessaire.
- M172 : autorisation pédagogique serveur initiale du catalogue livrée sur `b506e9e963be40778c37d72f0cb2230d994d2d92` ; séparation des documents personnels, versions techniques et autorisations. Cette portée famille/profil a été remplacée par M173 avant toute alimentation réelle.
- M173 : registre éditorial global partagé livré sur `512dfc72a1e44c43b8bb8beff2c9444eef0fc231`.
- M174 : processus de curation et d'administration éditoriale intégré (soumissions privées, revue question par question, validation humaine/automatique, publication explicite, révocation, habilitations et audit). La première CI intégrée a révélé un test PIN M160 non déterministe, corrigé ensuite.
- M174.1 : correction du test PIN uniquement, sans changement fonctionnel. Vérification déterministe du format, de la relation cryptographique et de l'absence de fuite ; 21/21 campagnes M160, L3 76 réussis / 0 échec / 1 skip préexistant M170-B1. CI HOME-NATIVE [52831842060](https://github.com/Valarkh/flamquiz/actions/runs/52831842060) et Progression/runtime [52831842072](https://github.com/Valarkh/flamquiz/actions/runs/52831842072) réussies.
- M175 : premier candidat de leçon 6e « Solides et volumes », huit questions candidates ; scénario PostgreSQL multi-familles et révocation globale. Le contenu reste candidat de test, non publié. CI HOME-NATIVE [52837433869](https://github.com/Valarkh/flamquiz/actions/runs/52837433869) et Progression/runtime [52837433829](https://github.com/Valarkh/flamquiz/actions/runs/52837433829) réussies.
- M178 : chaîne de production pédagogique industrialisée. Contrat additif `contentProductionVersion: 1`, classification `SIMPLE`/`VISUEL`/`INTERACTIF` avec justification, `SIMPLE` par défaut, une seule passe IA sans appel média supplémentaire, conservation des enrichissements et empreintes média dans les versions immuables, correction curateur par nouvelle contribution/version et génération de révisions `SIMPLE` depuis une source personnelle vérifiée. API de mesures IA scopée au profil ; coûts non mesurés. Vérification sur le SHA exact : Backend L1 197/197, Runtime L1 159/159, Application L1 54/54, Chromium L2 88/88, L3 106 réussites / 0 échec / 1 skip préexistant M170-B1, intégrations 45/45, M178 intégré 6/6 ; CI HOME-NATIVE [52950819574](https://github.com/Valarkh/flamquiz/actions/runs/52950819574) et Progression/runtime [52950819584](https://github.com/Valarkh/flamquiz/actions/runs/52950819584) réussies. Mesures : fixture locale avec fournisseur HTTP simulé uniquement, sans benchmark externe ni coût facturé. Limites : révision contrôlée contre les doublons textuels exacts, pas contre toutes les paraphrases sémantiques ; source de révision actuellement relue dans le périmètre famille/profil ; classification non équivalente à une validation pédagogique, de sources ou de droits. Aucun contenu réel n'a été validé ou publié ; M177 reste en attente des validations humaines et juridiques.
- M175.1 : dossier de revue pédagogique, candidat JSON et schémas Q05/Q06. Toutes les questions restent `pending_human_review` ; aucune approbation humaine, autorisation, confirmation des droits, soumission ou publication. CI exacte M175.1 : HOME-NATIVE [52839243042](https://github.com/Valarkh/flamquiz/actions/runs/52839243042) et Progression/runtime [52839243035](https://github.com/Valarkh/flamquiz/actions/runs/52839243035), réussies. Identité canonique leçon/quiz/version/question ; versions immuables et hashes ; contributions et attestations de droits séparées ; registrateurs liés à des comptes authentifiés, permissions serveur et audit append-only ; RLS et privilèges publics fermés. Les autorisations officielles ne portent plus de famille/profil ; quiz personnels, documents, tentatives, snapshots et progression restent privés. Dix scénarios métier PostgreSQL réels couvrent deux familles, déduplication des contributions, complétions, isolation, versions, révocations, expirations et permissions. CI HOME-NATIVE [52824217685](https://github.com/Valarkh/flamquiz/actions/runs/52824217685) et Progression/runtime [52824217659](https://github.com/Valarkh/flamquiz/actions/runs/52824217659) réussies sur le SHA exact. Backend L1 175/175, runtime L1 138/138, unit 41/41, Chromium L2 86/86, L3 63 pass / 0 fail / 1 skip conditionnel préexistant M170-B1 ; M166 6/6 et M169 6/6. **Limites :** aucune autorisation ni aucun contenu existant approuvé ; pas d'interface curateur ni de routes HTTP d'administration ; amorçage initial des administrateurs par opération SQL de confiance à encadrer ; les preuves automatisées ne démontrent ni vérité ni indépendance réelle des sources, et les attestations de droits ne sont pas vérifiées juridiquement. La révocation d'une question invalide actuellement toute la variante ; politique à arbitrer. Migration M173 refusée si les tables d'autorisation M172 ne sont pas vides : précondition à vérifier avant migration d'un environnement existant. Les autorisations ne sont pas disponibles hors ligne ; le shell/lecteur legacy conserve sa limite M169. La politique d'effacement/anonymisation des contributeurs face aux journaux append-only reste à arbitrer. Aucun déploiement hébergé ; pas de conformité P9 globale.

### Dernière validation connue

Sur le HEAD M178 `4f5b5b5137b8fce52e5349be5507051aa4dde2ad` :

- HOME-NATIVE-V1 : run [52950819574](https://github.com/Valarkh/flamquiz/actions/runs/52950819574), succès ; toutes les étapes L1, L2, L3, intégrations, cleanup et artefacts sont terminées avec succès.
- Progression/runtime : run [52950819584](https://github.com/Valarkh/flamquiz/actions/runs/52950819584), succès ; runtime-config 11/11, runtime 141/141 et frontières 40/40.
- Résultats reportés sur ce SHA : Backend L1 197/197 ; Runtime L1 159/159 ; Application L1 54/54 ; Chromium L2 88/88 ; build 79 modules ; L3 106 réussites / 0 échec / 1 skip préexistant M170-B1 ; intégrations 45/45, dont M178 6/6.
- Les mesures M178 proviennent d'une fixture locale et d'un fournisseur simulé. Elles ne constituent ni un benchmark externe ni une preuve de coût fournisseur. Les deux workflows réussis ne valent pas audit global P9.
- Aucun contenu réel n'a été validé, autorisé ou publié ; M177 reste inchangé et en attente de ses validations humaines et juridiques.

Les validations antérieures ci-dessous sont conservées comme historique, et non comme dernière validation connue.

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

**État : navigation intégrée et registre officiel global partagé livrés ; processus curateur opérationnel et contenus réels encore à construire.**

Travaux livrés :
- Réutilisation des modules catalogue existants ; pas de second modèle ou contrôleur.
- Navigation native matière → chapitre → leçon et raccordement des quiz liés à une leçon.
- API `GET /profiles/:id/catalogue/quizzes` : le profil authentifié sert uniquement à contrôler l'éligibilité et le niveau ; le contenu officiel est partagé globalement et n'appartient à aucun profil.
- Séparation stricte entre quiz personnels (`profile_documents` / `quiz_versions`), contributions privées (`catalogue_contributions`) et registre officiel global (`catalogue_quiz_authorizations` / `catalogue_question_validations`).
- Identités canoniques de leçon, quiz éditorial, version et question ; nouvelle version immuable pour chaque évolution du contenu.
- Provenance et attestations de droits tracées dans des contributions privées, distinctes du payload public.
- Registrateurs liés à des comptes authentifiés, permissions vérifiées à chaque écriture et lecture, journal d'audit append-only.
- Validation par question, variantes immuables ne contenant que les questions approuvées, révocation/expiration globales ; aucun repli vers les quiz personnels.
- RLS activée et privilèges `public`, `anon`, `authenticated` révoqués sur les tables éditoriales.
- Aucun statut client tel que `pedagogicalStatus` ou `catalogueApproved` ne crée une autorisation.

À faire :
- Construire le processus opérationnel curateur : identité, habilitations, revue, attribution et audit des registrateurs. Aucune interface curateur ni route HTTP d'administration n'est livrée ; l'amorçage initial d'un administrateur reste une opération SQL de confiance à encadrer.
- Définir comment les preuves et les sources sont réellement vérifiées avant qu'un service backend de confiance enregistre une autorisation ; le contrôle automatisé actuel ne prouve ni vérité ni indépendance réelle des sources.
- Alimenter le catalogue avec des contenus réels validés, sans déclarer les contenus historiques ou les données de test approuvés.
- Vérifier la précondition de migration M173 (tables M172 d'autorisations vides) sur chaque environnement avant toute application ; aucune migration hébergée n'a été exécutée.
- Arbitrer la révocation d'une question (qui masque actuellement toute la variante), ainsi que la politique d'effacement/anonymisation des contributeurs face aux journaux append-only.
- Préserver l'isolation stricte des quiz personnels, documents, résultats, tentatives, snapshots et caches par famille/profil ; le contenu officiel seul est partagé globalement.
- Ne pas déclencher de génération IA ni consommer de quota en consultant le catalogue.

#### Recherche élève dans le catalogue (exigence produit ajoutée le 31 décembre 2026)

**État : décision produit enregistrée dans la roadmap ; conception détaillée et implémentation non commencées.**

Objectif : permettre à un élève de retrouver directement un cours ou une révision ciblée, même lorsque le catalogue contient plusieurs centaines ou milliers de contenus, sans devoir parcourir manuellement toutes les matières et tous les chapitres.

Fonctionnement attendu :
- Ajouter un champ de recherche accessible depuis l'espace catalogue enfant.
- Rechercher au minimum dans les titres, notions, chapitres, compétences, mots-clés et synonymes éditoriaux.
- Tolérer les différences simples de formulation, accents et fautes de frappe courantes ; classer les résultats par pertinence sans masquer les correspondances exactes.
- Proposer des suggestions pendant la saisie et des résultats immédiatement compréhensibles : titre, matière, niveau, chapitre et type de contenu.
- Prévoir des filtres simples : matière, niveau et type de contenu (cours, révision, puis exercices lorsque ces contenus seront disponibles).
- Présélectionner le niveau du profil enfant ; ne montrer d'autres niveaux que dans un parcours de navigation volontaire et contrôlé.
- Permettre l'ouverture directe du contenu depuis le résultat.
- Conserver en parallèle la navigation classique matière → chapitre → leçon, utile lorsque l'élève ne connaît pas le nom de la notion recherchée.
- Prévoir les états de recherche vide, sans résultat, chargement, erreur, hors ligne et reprise ; proposer des termes proches en cas d'absence de résultat.
- Garantir une interface concise, tactile, lisible et adaptée aux élèves du collège et du lycée.

Index et modèle éditorial :
- Enrichir le contrat de métadonnées des contenus avec des champs indexables : `title`, `subjectId`, `gradeId`, `chapterId`, `notionIds`, `keywords`, `synonyms`, `competencyIds`, `contentType`, `contentId`, `contentVersion`.
- Construire et mettre à jour l'index lors de la préparation, validation et publication des contenus, et non à chaque recherche.
- Utiliser un moteur de recherche local/serveur adapté au volume réel ; conserver une copie d'index cohérente avec les contenus déjà disponibles hors ligne, sans présenter comme accessibles les contenus non autorisés ou non téléchargés.
- Réutiliser les identifiants canoniques et versions immuables du catalogue ; réindexer à chaque nouvelle version et retirer de l'index les contenus révoqués ou non publiés.
- La recherche et les suggestions doivent fonctionner sans appel à une IA générative, sans génération de contenu et sans consommation de quota par recherche.

Critères d'acceptation :
- Un élève retrouve un cours par son titre, une notion, un synonyme ou un mot-clé.
- Les filtres matière/niveau/type fonctionnent et le niveau du profil est présélectionné.
- Les résultats distinguent clairement cours et révisions et ouvrent la bonne version autorisée.
- Les contenus non publiés, révoqués ou hors périmètre d'accès ne sont jamais révélés par la recherche.
- Les résultats restent cohérents avec les contenus disponibles hors ligne.
- Les tests couvrent accents, fautes simples, synonymes, requêtes sans résultat, filtres, pagination/volume, révocation, changement de version, profils/niveaux et absence d'appel IA.
- La navigation hiérarchique actuelle reste disponible en complément.

Dépendances et ordre :
1. Ajouter les métadonnées de recherche au référentiel éditorial dès la création de chaque leçon.
2. Définir le contrat d'index et la stratégie de recherche avec le catalogue partagé et les versions immuables.
3. Concevoir l'écran enfant et ses états avec le parcours catalogue.
4. Implémenter l'indexation et la recherche, puis tests de sécurité, pertinence et hors ligne.
5. Intégrer la recherche dans le parcours enfant avant la revue UI/UX globale, afin que le design final couvre réellement cette fonctionnalité.

Cette exigence ne constitue pas une fonctionnalité livrée : aucune recherche élève n'est déclarée implémentée à ce stade.

Limites actuelles :
- Les tables officielles sont vides ; aucun contenu existant n'est autorisé ni approuvé.
- La validation automatisée vérifie la structure des preuves déclarées, pas la véracité des sources ni leur indépendance effective ; l'attestation de droits est tracée mais non vérifiée juridiquement.
- Les autorisations ne sont pas mises en cache : hors ligne ou en cas d'erreur serveur, aucun quiz officiel du catalogue n'est présenté comme autorisé. Les quiz personnels et leur cache restent distincts.
- La reprise complète du shell/lecteur legacy après une coupure réelle du réseau reste une limite séparée.
- La révocation d'une question masque actuellement toute la variante ; décision de granularité à prendre avant exploitation éditoriale.
- L'effacement/anonymisation d'un compte contributeur doit être concilié avec la conservation des traces append-only.
- La génération par leçon reste désactivée tant que le processus de validation et l'alimentation éditoriale ne sont pas opérationnels.

### 3.3 Fonctions pédagogiques

À construire ou compléter après raccordement du catalogue :
- Démarrage sécurisé d'un quiz depuis une leçon.
- Association durable du quiz à la leçon, à la matière et au chapitre.
- Résultats, corrections, explications et progression.
- Difficulté adaptative et répétition espacée.
- Identification des notions à revoir.
- Recherche directe de cours et de révisions dans le catalogue, avec filtres et index éditorial préparé en amont.
- Validation pédagogique graduée, question par question : contrôle humain obligatoire pour les contenus sensibles, ambigus, complexes, contradictoires ou insuffisamment corroborés ; validation automatisée possible pour les faits simples uniquement avec sources pertinentes, fiables et réellement indépendantes, traçabilité et contrôle des réponses comme des explications.
- Historique versionné sans altération des résultats anciens.

Critères de sortie :
- Un enfant peut sélectionner son profil, consulter le catalogue, ouvrir un contenu réellement disponible, jouer, consulter son résultat et retrouver sa progression.
- Aucun contenu fictif ou non validé n'est présenté comme une leçon officielle.
- Aucun appel IA ou débit de quota involontaire.
- Parcours hors ligne préservé pour les contenus déjà disponibles.

## 7. Phase 4 — Espace parental

**État : fondations partielles ; véritable interface à intégrer.**

Travaux :
- Construire le parcours de connexion adulte et de gestion familiale.
- Afficher les profils de la famille et leurs paramètres autorisés.
- Permettre la consultation des résultats et de l'activité pédagogique, sans modifier les réponses ou résultats de l'enfant.
- Gérer les paramètres de sécurité des profils, dont le PIN, avec confirmation et réauthentification adaptées.
- Présenter clairement synchronisation, état hors ligne et erreurs de sauvegarde.
- Ne pas exposer les données d'un autre profil ; ne pas créer de messagerie ou de réseau social.

Critères de sortie :
- Un parent peut se connecter, retrouver sa famille, gérer les paramètres autorisés et consulter les informations attendues.
- Les limites de supervision sont respectées.
- Parcours parent testé avec plusieurs profils.

## 8. Phase 5 — Cycle famille, appareils et continuité opérationnelle

**État : fondations partielles ; validation de bout en bout restante.**

Ce chapitre regroupe les opérations transversales qui rendent l'application récupérable et fiable pour une famille utilisant plusieurs appareils. Il complète l'espace parental sans se confondre avec son interface.

Travaux :
- Vérifier le cycle complet compte adulte → famille → profils → appareils → sessions → révocation.
- Tester l'ajout d'un nouvel appareil et la récupération des données de la famille.
- Tester les conflits multi-appareils, multi-onglets et les synchronisations interrompues.
- Terminer export puis réimport de données représentatives.
- Démontrer la suppression d'un profil et d'un compte, avec purge des données locales et distantes selon les règles de conservation.
- Mettre en place et tester sauvegardes indépendantes, restauration complète et retour arrière.
- Tester sur appareils physiques, réseaux instables et après coupure réelle du réseau.
- Mesurer les objectifs RPO/RTO retenus : progression et résultats RPO 15 minutes ; quiz et leçons personnels 1 heure ; comptes et paramètres 1 heure ; RTO 4 heures pour incident courant et 24 heures pour incident majeur.
- Vérifier la mise à jour du shell et du cache hors ligne, sans imposer une connexion permanente pour apprendre.

Critères de sortie :
- Un compte et sa famille peuvent être récupérés sur un nouvel appareil.
- Les révocations et suppressions sont effectives et vérifiables.
- Les données sont sauvegardées et restaurables dans les objectifs retenus.
- Les conflits et interruptions sont traités sans perte silencieuse ni mélange entre profils.
- Les limites hors ligne restantes sont explicites et acceptées.

## 9. Phase 6 — UI/UX, identité visuelle, Flamme et accessibilité

**État : planifié ; à engager après stabilisation des parcours fonctionnels des chapitres 1 à 5.**

Travaux :
- Auditer les écrans réellement présents et les confronter un à un aux maquettes de référence fournies par le propriétaire.
- Inventorier les composants, illustrations, mascotte Flamme, icônes, typographies, couleurs, fonds et animations existants.
- Distinguer les éléments réutilisables, ceux à adapter et ceux à remplacer ; ne présumer d'aucune conservation artistique obligatoire.
- Construire un système visuel cohérent : couleurs, typographies, espacements, cartes, boutons, panneaux, états, navigation et règles responsive.
- Adapter les écrans de la planche aux fonctionnalités actuelles et aux parcours finalisés des chapitres précédents.
- Résoudre les incohérences entre l'accueil natif et le lecteur/les écrans historiques intégrés, sans régression fonctionnelle.
- Adapter densité, ton et présentation au public collège et lycée, sans infantilisation.
- Présenter les propositions artistiques au propriétaire pour arbitrage ; aucune direction artistique nouvelle n'est considérée comme validée avant son choix.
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

## 10. Phase 7 — Économie, publicité et maîtrise des coûts IA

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

## 11. Phase 8 — Bêta familiale, conformité et lancement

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

## PLAN IMMÉDIAT — 5 CHANTIERS À RÉSOUDRE UN PAR UN

> **Ordre de travail prioritaire.** Nous allons traiter ces cinq chantiers successivement, sans passer au suivant tant que le précédent n'a pas atteint ses critères de sortie et que son état n'a pas été vérifié. Le design doit accompagner les fonctionnalités réelles, jamais les remplacer. La refonte UI/UX intervient donc en cinquième et dernier chantier de cette séquence.

1. **CHANTIER 1 — TERMINER LE PARCOURS ENFANT**
   - Finaliser le parcours réel de bout en bout : accueil → profil → catalogue ou quiz personnel → activité → correction et explications → résultat → progression.
   - Traiter les états chargement, erreur, absence de contenu, hors ligne, interruption et reprise.
   - Ne présenter aucun contenu fictif ou non validé comme officiel.
   - **Sortie attendue :** un enfant peut réellement apprendre ou réviser, terminer une activité et retrouver une progression cohérente.

2. **CHANTIER 2 — TERMINER LE CATALOGUE PÉDAGOGIQUE ET SA CURATION**
   - Rendre opérationnels les rôles, habilitations, soumissions, revues et publications.
   - Vérifier les sources, leur indépendance, les explications, les programmes et les droits des contenus.
   - Faire examiner les questions une par une ; conserver les statuts en attente tant qu'aucune validation requise n'est acquise.
   - **Sortie attendue :** les premières leçons réelles sont traçables, correctement validées et publiables dans le catalogue partagé, sans mélanger les données privées des familles.

3. **CHANTIER 3 — TERMINER L'ESPACE PARENTAL**
   - Achever la connexion adulte et la gestion de la famille et des profils.
   - Donner accès aux résultats, à l'activité et aux paramètres parentaux prévus, sans permettre de modifier les réponses ou résultats de l'enfant.
   - Finaliser les parcours de sécurité, dont le PIN et les confirmations adaptées.
   - **Sortie attendue :** un parent peut gérer les paramètres autorisés et consulter les informations attendues de sa famille.

4. **CHANTIER 4 — TERMINER LE CYCLE FAMILLE, APPAREILS ET CONTINUITÉ**
   - Achever l'ajout et la récupération sur un nouvel appareil, la synchronisation et la révocation.
   - Démontrer export, suppression, sauvegarde indépendante et restauration.
   - Vérifier les conflits, les interruptions, les réseaux instables et la continuité hors ligne sur des appareils représentatifs.
   - **Sortie attendue :** les données familiales sont récupérables, isolées, sauvegardées et restaurables ; les limites restantes sont documentées et arbitrées.

5. **CHANTIER 5 — REFONTE UI/UX ET ADAPTATION DE LA PLANCHE ESTHÉTIQUE**
   - Partir des fonctionnalités et écrans réellement terminés dans les chantiers 1 à 4.
   - Comparer chaque écran existant à la planche esthétique fournie et présenter les adaptations visuelles nécessaires.
   - Revoir identité, composants, navigation, responsive, accessibilité, illustrations et animations ; ne rien considérer comme artistiquement validé sans le choix explicite du propriétaire.
   - **Sortie attendue :** une expérience cohérente, professionnelle et adaptée au collège/lycée, qui rend les fonctionnalités plus claires et agréables sans en masquer les limites ni se substituer à elles.

**Règle de progression :** un chantier à la fois. Pour chacun : état initial vérifié → travail ciblé → tests et preuves sur le SHA final → bilan des risques et critères de sortie → mise à jour de la roadmap → chantier suivant. Aucun lancement public n'est autorisé par l'achèvement de ces cinq chantiers à lui seul : les contrôles de bêta, sécurité, conformité et distribution restent obligatoires, ainsi que l'accord explicite du propriétaire.

---

## 12. Ordre opérationnel des prochains lots

L'ordre de réalisation suit les chapitres de cette roadmap. Le design est volontairement placé au **chapitre 6**, après la finalisation des parcours fonctionnels, de l'espace parental et du cycle famille/appareils.

1. **Stabilisation ciblée et fondations restantes (chapitres 1–2)** : reproduire et corriger les anomalies P0/P1 réellement ouvertes ; compléter les contrôles de sécurité et les preuves P9 sans relancer des audits horizontaux répétitifs sans anomalie nouvelle.
2. **Catalogue opérationnel et premiers contenus réels (chapitre 3)** : finaliser les habilitations et le processus curateur, les contrôles de sources et de droits, puis faire examiner et autoriser question par question les premières leçons candidates. Ne pas publier M175/M175.1 en l'état.
3. **Parcours enfant complet (chapitre 3)** : accueil → profil → catalogue ou quiz personnel → activité → correction → résultat → progression, sans contenu fictif.
4. **Espace parental complet (chapitre 4)** : connexion adulte, famille, consultation de l'activité et des résultats, paramètres autorisés et actions de sécurité.
5. **Cycle famille, appareils et continuité (chapitre 5)** : récupération, association/révocation, export, suppression, sauvegarde, restauration et tests sur appareils réels.
6. **UI/UX et identité visuelle (chapitre 6)** : audit des écrans réels, adaptation de la planche esthétique, cohérence native/lecteur, accessibilité et responsive. Aucun chantier de refonte globale avant cette étape, sauf correction ciblée d'un blocage d'usage.
7. **Bêta familiale (chapitre 8)** : essais avec plusieurs familles et appareils, analyse des retours et corrections prioritaires.
8. **Économie, conformité finale et lancement (chapitres 7–8)** : coûts et quotas IA, éventuelle offre Premium/publicité, conformité, exploitation et autorisation explicite de lancement.

L'ordre peut être réajusté si un défaut de sécurité, de données ou un blocage d'usage devient critique. Les lots doivent rester non concurrents : un seul intervenant modifie un ensemble de fichiers donné à la fois.

## 13. Gouvernance et règles de livraison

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

## 14. Production pédagogique — Mathématiques 5e (suivi versionné)

**État actualisé au 31 décembre 2026 :** le corpus 5e est désormais structuré en plusieurs recueils intégraux ou reconstitués, mais reste en phase de consolidation. Aucun contenu n'est déclaré validé pédagogiquement, qualifié ou publiable. Le nombre de textes complets versionnés a progressé au-delà du premier lot NC-11/16/17 ; les anciens constats d'inventaire qui ne comptaient que ces trois leçons sont historiques et ne décrivent plus seuls l'état courant.

Le registre détaillé des contenus, corrections, fusions, reclassements et contrôles restants est maintenu dans [docs/pedagogie/MATHEMATIQUES-5E-SUIVI.md](pedagogie/MATHEMATIQUES-5E-SUIVI.md).

**Lots versionnés et état de rédaction :**
- Nombres relatifs : NC-11, NC-16 et NC-17 en leçons complètes ; plusieurs reconstitutions de notions relatives complémentaires ; révisions NC01–NC05.
- Géométrie : C01–C03 et GEO-90–GEO-98 en reconstitutions éditoriales ; GEO-99/100 couverts par C01/C02 ; GEO-A07 aire du triangle. L'audit GEO-01 à GEO-100 identifie les fragments, fusions et manques. Le domaine reste incomplet : GEO-01–89 à reprendre, identifiants/fusions à harmoniser, figures, révisions et évaluations à contrôler.
- Espace et solides : ES-01 à ES-03 rédigées (perspectives, vues/empilements, patrons), avec figures et comparaison aux sources historiques à faire.
- Grandeurs, mesures et volumes : GM-01 à GM-08, 15 problèmes corrigés, 10 automatismes, 12 QCM et une évaluation sur 20 points avec corrigé. Trois problèmes GM-ET sont reconstitués à partir de données historiques partielles. Première rédaction complète du périmètre, non validée.
- Autres domaines : nombres/calculs, fractions, proportionnalité/fonctions, statistiques/probabilités et pensée informatique disposent de contenus, inventaires ou récupérations de qualité variable ; les reclassements officiels, corrections, dédoublonnages et contrôles complets restent à réconcilier dans les recueils de référence.
- Problèmes et évaluations transversales : plusieurs fragments et résultats sont récupérés, mais les sujets complets et corrigés historiques manquent encore, notamment l'évaluation finale de 20 exercices/100 points.

**Priorité active :** terminer le socle complet de mathématiques 5e avant tout audit croisé 6e/5e. Le prochain contrôle indépendant porte sur le lot grandeurs/mesures/volumes (mission Vibe M169), sans modification des fichiers sources. En parallèle, préparer la consolidation géométrie/espace et les figures, sans concurrencer Vibe sur les mêmes fichiers.

Ordre de clôture : (1) revue indépendante des lots rédigés ; (2) corrections bloquantes/importantes ; (3) harmonisation des IDs, fusions et frontières 5e/4e ; (4) figures et constructions ; (5) contrôle exhaustif des problèmes, révisions et évaluations ; (6) matrice de couverture finale et validation qualifiée. L'audit croisé 6e/5e et les métadonnées de recherche restent différés jusqu'à cette clôture.

Ordre de travail :
1. Terminer le socle complet de mathématiques 5e avant l'audit croisé 6e/5e.
2. Rassembler et relire les textes intégraux de chaque leçon, exemple, question, distracteur, correction et transfert.
3. Appliquer les reclassements officiels 4e/3e, fusionner les doublons et contrôler les calculs.
4. Vérifier exhaustivement la couverture du programme de cycle 4 2026 applicable en 5e à la rentrée 2026-2027.
5. Contrôler révisions, problèmes, automatismes et évaluation finale.
6. Distinguer revue éditoriale, corroboration indépendante, validation qualifiée et autorisation de publication.
7. Après clôture du socle 5e seulement, effectuer l'audit croisé 6e/5e et ajouter les métadonnées de recherche.

**Règle de conservation :** tout nouveau lot doit être inscrit dans le registre détaillé et reflété ici. Une production rédigée dans une conversation n'est pas considérée comme intégrée au référentiel applicatif, ni comme validée, tant que les artefacts et preuves correspondants n'existent pas.


### Audit documentaire du corpus pédagogique — 31/12/2026

Un inventaire réel des fichiers de la branche documentaire a été effectué et versionné dans `docs/pedagogie/ETAT-CORPUS-PEDAGOGIQUE.md`. Constat central : le registre 5e contient un inventaire et des résumés, mais pas les textes intégraux de la majorité des contenus. À ce jour, trois leçons intégrales 5e seulement sont dans un fichier de cours dédié (NC-11, NC-16, NC-17). Les autres identifiants, problèmes, révisions et évaluations doivent être repris/récupérés et versionnés en fichiers complets. M175/M177 sont des dossiers candidats de revue sur une leçon de mathématiques 6e « Solides et volumes », non une matière 6e complète et non validée. La suite du chantier doit prioriser la constitution des fichiers intégraux par domaine, puis le recueil de problèmes/évaluations et la matrice de couverture. Les métadonnées de recherche restent différées à l'audit croisé 6e/5e.


### Audit complet 6e/5e — correctif d’inventaire du 31/12/2026

Le document `docs/pedagogie/AUDIT-COMPLET-CORPUS-6E-5E.md` devient la référence d’état consolidée. Il réconcilie le dépôt GitHub avec les trois classeurs de la Library ChatGPT. Point de correction : quatre cours 6e et 24 questions existaient dans `FlamQuiz_referentiel_editorial_lot02.xlsx` (Library), mais n’étaient pas versionnés dans GitHub. Le classeur contient également 21 unités d’attendus et 17 parcours de cours ; ce sont des plans, pas 21/17 leçons intégrales. Le dépôt contient en plus une candidate M177 « Solides et volumes » (7 questions proposées, 1 exclue), toujours non validée et non publiée. Pour la 5e, seuls trois cours complets ont été identifiés dans des fichiers dédiés GitHub (NC-11, NC-16, NC-17) ; les autres contenus du registre et des échanges restent à versionner en intégralité. Le rapport détaille les objectifs manquants du programme 6e BO 2025, les corrections du classeur (dont l’explication de M6-DEC-01-Q05), et les règles de comptage. L’ordre convenu est maintenu : terminer le socle 5e, puis reprendre et compléter 6e/5e en audit croisé et ajouter les métadonnées de recherche.


### Récupération des travaux issus des conversations — 31/12/2026

Récupération GitHub effectuée sur la branche documentaire : les quatre cours 6e du classeur lot 02 sont désormais enregistrés dans `docs/pedagogie/mathematiques-6e/`, avec la banque de 24 questions et la cartographie complète des 17 parcours, 21 unités d'attendus et cinq séquences transversales. Les cours restent brouillons et ne couvrent pas encore tous les attendus. Les corrections connues M6-DEC-01-Q05 et M6-CAL-01-Q05 sont consignées.

Un dossier `docs/pedagogie/MATHEMATIQUES-5E-RECUPERATION-CONVERSATIONS.md` préserve les données retrouvées dans les échanges : identifiants, lots, problèmes, évaluations, révisions, réponses numériques, erreurs, fusions et reclassements. Ce dossier est un registre de récupération, pas un corpus de cours intégraux. Le suivi 5e le référence. Les textes complets absents doivent être retrouvés dans leurs conversations sources ou réécrits avant comptage comme livrables.

**Priorité inchangée :** terminer le socle complet 5e, versionner chaque lot intégral, puis reprendre la couverture 6e et réaliser l'audit croisé 6e/5e avec métadonnées de recherche. Aucun changement à `main` ni à `preserved/`.


### Récupération des révisions 5e — 31/12/2026

Le lot `M5-REV-NC01` à `NC05` a été transféré dans `docs/pedagogie/mathematiques-5e/REVISION-NOMBRES-CALCULS-NC01-NC05.md`. Contrôles effectués : NC03 Q3 avait deux bonnes réponses équivalentes ; le transfert NC05 impliquait une équation (ax+b=c) de 4e et a été reclassé/remplacé par un périmètre à dimensions connues. Le relevé `RECUPERATION-REVISION-ET-GEO-PARTIELLE.md` consigne les éléments partiels des révisions GE/DP/PR/PF/PI et des leçons géométriques retrouvées ; aucun distracteur ou texte non restitué n'a été inventé.


### Complément de récupération des révisions de géométrie — 31/12/2026

Le fichier `docs/pedagogie/mathematiques-5e/REVISION-GEOMETRIE-GE01-GE03-RECUPERATION.md` conserve les éléments exacts restitués pour GE01 (angles/parallélisme), GE02 (triangles et droites remarquables) et GE03 (solides/volumes). Les énoncés/distracteurs non récupérés restent explicitement manquants ; GE03 est soumis à un contrôle de conformité de niveau avant réutilisation.


### Lot complémentaire 5e — trois leçons relatives reconstituées

Fichier créé sur la branche documentaire : `docs/pedagogie/mathematiques-5e/LECONS-RELATIFS-RECONSTITUEES-SANS-ID-CANONIQUE.md`.

- Opposé d'un nombre relatif ;
- Distance à zéro et valeur absolue ;
- Comparaison et rangement de nombres relatifs décimaux.

Chaque leçon contient le cours, les objectifs, prérequis, un exemple résolu, une méthode, les erreurs fréquentes, cinq QCM corrigés, un transfert corrigé et un critère de maîtrise. Ce sont des **nouvelles rédactions de remplacement**, pas des transcriptions récupérées. Elles portent des identifiants sémantiques provisoires car les traces de conversation et le registre GitHub divergent sur l'attribution de NC-13/14/15. Arbitrage d'identifiants, revue indépendante et validation pédagogique restent à faire. Ne pas les compter comme contenus canoniques ou publiables.


### Révisions 5e DP01 et PR01 récupérées partiellement

Fichier : `docs/pedagogie/mathematiques-5e/REVISION-STATISTIQUES-PROBABILITES-DP01-PR01-RECUPERATION.md`.

DP01 : questions, choix, réponses et transfert récupérés ; explications détaillées et solution historique du transfert manquantes. PR01 : questions, choix, réponses, explication de Q5 et transfert récupérés ; explications Q1–Q4 et solution historique du transfert manquantes. Les corrections nouvellement rédigées sont isolées de la récupération. Statut : récupérations partielles à relire, pas de validation ni publication.


### Révisions 5e PF01 et PI01 récupérées

Fichier : `docs/pedagogie/mathematiques-5e/REVISION-PROPORTIONNALITE-ALGORITHMES-PF01-PI01-RECUPERATION.md`.

PF01 : questions, choix, réponses et transfert retrouvés ; explications historiques détaillées et solution historique du transfert manquantes. PI01 : questions, choix, réponses et transfert retrouvés ; corrigé historique développé et solution du transfert manquants. Des compléments nouvellement rédigés sont clairement séparés de la récupération. Statut : à relire, non validé, non publié.


### Récupération complémentaire — problèmes PS-21 à PS-25 (31/12/2026)
- Fichier d'archive : `docs/pedagogie/mathematiques-5e/PROBLEMES-PS21-PS25-RECUPERATION-PARTIELLE.md`.
- PS-21, PS-22, PS-24 et PS-25 : données numériques et résultats partiels consignés, avec contrôles arithmétiques ; formulations, questions et distracteurs historiques incomplets.
- PS-23 : domaines identifiés uniquement (tableau de consommation d'eau, moyenne simple, pourcentage, conversions), aucune donnée chiffrée retrouvée.
- Aucun des cinq problèmes n'est déclaré intégralement récupéré, validé ou publiable.


### Récupération PS-26 à PS-29 — 31/12/2026
- Fichier : `docs/pedagogie/mathematiques-5e/PROBLEMES-PS26-PS29-CONTENUS-RECONSTITUES.md`.
- PS-26 : programme de calcul, substitution et distributivité ; l'équation `5x+8=43` est écartée (4e) et remplacée par `5x=35`.
- PS-27 : commande de fournitures, budgets et pourcentage ; données et sept résultats recalculés.
- PS-28 : cour et parcours carré ; périmètres, aires, angles et tours recalculés ; inclusion du carré dans la cour explicitée pour justifier l'aire restante.
- PS-29 : tableau de fréquences, moyenne simple et transfert recalculés.
- Les contenus sont reconstitués à partir des traces retrouvées ; les formulations absentes ne sont pas présentées comme verbatim. Pas de validation pédagogique ou publication.


### Récupération PS-30 à PS-35 — 31/12/2026
- Archive : `docs/pedagogie/mathematiques-5e/PROBLEMES-PS30-PS35-RECUPERATION.md`.
- PS-30 : énoncé central retrouvé sur les diagonales qui se coupent en leur milieu ; conclusion parallélogramme seulement.
- PS-31 : deux parallèles et sécante, angle aigu 57°, résultats 57°/123° ; figure nécessaire pour désambiguïser.
- PS-32 : urne 3 rouges/9 bleues, remise, 30 tirages dont 8 rouges ; théorique 25 %, observé ≈26,7 % ; transfert 12/50 =24 %.
- PS-33 : rectangle A(1;2), B(6;2), C(6;5), D(1;5), échelle 10 m/unité, périmètre 160 m ; transfert à 5 m/unité : 80 m.
- PS-34 : bissectrices 86°→43°, 124°→62°, supplémentaire de 70°→110° ; transfert 138°→69°.
- PS-35 : symétrie centrale, O milieu de [AA′] et [BB′], conservation longueurs/alignement ; énoncé et questions complets à retrouver.
- Les détails manquants ne sont pas inventés ; ces archives ne valent pas validation pédagogique.

### Exercices de maîtrise EM-01 à EM-05 — récupération en attente
- Les traces historiques donnent les thèmes (divisibilité ; durées ; angles/parallélisme ; médiatrice/cercle circonscrit ; graphique de proportionnalité/cycliste) et indiquent l'existence de cinq questions avec corrigé compact pour chacun.
- Les énoncés, questions et corrigés exacts n'ont pas été restitués dans la recherche exploitable de cette reprise. Aucun fichier de contenu n'est créé à partir de simples intitulés. Pas de transfert séparé attesté.


### Précision de provenance EM-01 à EM-05 — 31/12/2026
- Une recherche de contexte antérieur a identifié une trace conversationnelle du 31/12/2026 vers 13:23 UTC (références internes c0/c1/c2) où les cinq exercices sont signalés comme intégralement rédigés : énoncé de cinq questions et corrigé pour chacun ; aucun QCM ni figure distincte n'y est signalé.
- Les domaines et transferts associés sont confirmés : EM-01 nombres/calculs/divisibilité ; EM-02 grandeurs/mesures et conversions ; EM-03 géométrie/angles et parallélisme ; EM-04 géométrie/médiatrice et cercle circonscrit ; EM-05 données/statistiques et proportionnalité/fonctions.
- Limite de récupération : la recherche de contexte n'a fourni qu'un résumé de cette trace, pas le corps des messages. Une seconde recherche ciblant explicitement les messages originaux n'a pas retrouvé la conversation. Les textes intégraux sont donc attestés comme existants dans l'historique, mais ne sont pas encore récupérés dans les fichiers du dépôt. Ne pas les reconstituer de mémoire ni déclarer leur récupération effectuée.
- Le classeur éditorial initial et le classeur lot 02 ne contiennent pas les énoncés EM recherchés dans les extraits retrouvés.


### Évaluations 5e EV-A09 à EV-A16 — récupération partielle consignée (31/12/2026)
- Archive : `docs/pedagogie/mathematiques-5e/EVALUATIONS-EV-A09-A16-RECUPERATION-PARTIELLE.md`.
- Les traces confirment l'existence des huit évaluations intégrales (énoncés, questions, corrections), mais leur corps source n'a pas été restitué. Le fichier ne contient que les résultats et corrections explicitement récupérés.
- EV-A09 : résultat corrigé 0,9 °C (et non −1,1 °C).
- EV-A10 : 48 kg ; 3/8=18 kg ; 1/4=12 kg ; utilisé30kg ; reste18kg.
- EV-A11 : Q4 corrigée pour rester au niveau 5e : 4x+7=15, x=2 ; l'ancienne résolution 4x+7=27 est de niveau4e.
- EV-A12 : parallélogramme, diagonales coupées en leur milieu ; AC8→demi-diagonale4 ; BD6→3 ; pas de conclusion rectangle.
- EV-A13 : données2,4,3,5,6 livres ; total20 ; moyenne4 ; trois élèves ont lu au moins4 livres.
- EV-A14 : 6 objets=450g ; 75g/unité ; 10=750g ; 14=1050g.
- EV-A15 : boîte40×25×20cm ; 20 000cm³=20L.
- EV-A16 : boucle 4 fois, avancer3/tourner90° ; distance12 ; rotation360° ; carré côté3.
- Pas de barème détaillé attesté ; pas de transfert distinct attesté sauf la boucle de EV-A16. Relecture pédagogique/programme non faite.
- EV-A01–A08 ne sont pas intégralement récupérées. L'évaluation transversale de 20 exercices/100 points est attestée mais son contenu intégral, son barème et son corrigé ne sont pas retrouvés. Elle reste distincte des EV-A09–A16.


### EV-A01 à EV-A08 — recherche complémentaire (31/12/2026)
- Archive : `docs/pedagogie/mathematiques-5e/EVALUATIONS-EV-A01-A08-ETAT-RECUPERATION.md`.
- Les traces conversationnelles attestent la série et son statut « à contrôler et harmoniser », mais aucun énoncé individuel, question, corrigé, barème ou transfert A01–A08 n'a été retrouvé.
- Recherche complémentaire dans la bibliothèque sur les IDs, évaluations 5e, corrigés, évaluation de 20 exercices / 100 points : résultats vers les classeurs éditoriaux initiaux/lot 02 et audit général ; aucun sujet A01–A08 localisé.
- Statut : contenu source non retrouvé. Ne pas inventer ni présenter une nouvelle rédaction comme une restauration.
- L'évaluation transversale 20 exercices / 100 points reste elle aussi attestée mais non récupérée intégralement.


### Évaluation finale 5e — 20 exercices / 100 points (récupération partielle)
- Archive : `docs/pedagogie/mathematiques-5e/EVALUATION-FINALE-20-EXERCICES-RECUPERATION-PARTIELLE.md`.
- Répartition proposée, non vérifiée sur le sujet : nombres/calculs25, géométrie25, statistiques/probabilités15, proportionnalité/fonctions20, pensée informatique5, transversal10.
- Fragments retrouvés : exercice15 statistiques (moyenne simple/effectifs/fréquences), exercice17 probabilité (une expérience/équiprobabilité/fréquence), exercice20 informatique (séquence/boucle fixe) ; corrections PS-06 et PS-09 (remplacement par 5x=35, x=7).
- Transfert M5-FIN-01 « Organiser une sortie scolaire » : 25 élèves, 8€ transport +5€ musée par élève, budget350€ ; total325€, reste25€ ; supplément2€/élève non finançable ; variante28 élèves, total364€, dépassement14€.
- Une série de 12 questions est un complément et ne remplace pas l'évaluation de 20 exercices.
- Sujet intégral, barème réel par exercice, corrections complètes non retrouvés ; ne pas déclarer l'évaluation finalisée.


### Géométrie 5e — complément et consolidation (31/12/2026)
- Archive : `docs/pedagogie/mathematiques-5e/GEOMETRIE-COMPLEMENT-QUESTIONS-ET-FUSIONS-RECUPERATION.md`.
- Clarification : le sujet autonome de géométrie à 15 questions n'a pas été retrouvé. Q5–Q8 sont quatre items partiellement récupérés d'un complément distinct de 12 questions : angles alternes-internes68° (B), triangle48°+67°→65° (B), définition de hauteur (A), prisme18cm²×7cm→126cm³ (C). Distracteurs/formulations exactes manquants ; contrôle de programme du prisme requis.
- Leçons C01 hauteurs/orthocentre, C02 médianes/aires égales, C03 parallélisme/angles : existence et structure attestées (cours, exemple, trois QCM corrigés, erreur fréquente, transfert), mais texte intégral à réinsérer depuis les conversations sources.
- A09–A11 : uniquement existence mentionnée, contenu exact non récupéré.
- Fusions/reclassements GEO consignés dans l'archive : 48/83/84 ; 64/65 ; 62/87 ; 73/89 à comparer ; 79/85 ; 59/88 séparés ; 67/68 (translation→4e) ; 69/71 ; 90–100 ; GEO-46 approfondissement ; GEO-98 hors socle ; GEO-70 à arbitrer.
- Statut : lot géométrie toujours incomplet, fusions pas encore appliquées au corpus complet.


### Géométrie 5e — C01 à C03 reconstituées (31/12/2026)
- Nouvelle archive : `docs/pedagogie/mathematiques-5e/LECONS-GEOMETRIE-C01-C03-RECONSTITUTION-EDITORIALE.md`.
- C01 hauteurs/orthocentre, C02 médianes/aires égales, C03 parallélisme/angles : les recherches attestent les textes historiques complets mais n'en restituent pas le corps. Les versions archivées sont donc des **reconstitutions éditoriales**, pas des copies verbatim.
- Chaque leçon comporte objectifs, prérequis, cours, exemple résolu, méthode, erreurs fréquentes, trois QCM corrigés, transfert et critère de maîtrise.
- À faire : contrôler le programme 5e 2026-2027, produire/vérifier les figures, vérifier propriété/réciproque, harmoniser les IDs et fusions GEO, faire valider pédagogiquement.
- GEO-90 à GEO-100 : texte intégral non récupéré ; seules les mentions de thèmes et décisions de fusion sont disponibles. Ne pas déclarer ce lot terminé.


### Mathématiques 5e — consolidation GEO-90 à GEO-100 (31/12/2026)
- Nouveau document : `docs/pedagogie/mathematiques-5e/CONSOLIDATION-GEO-90-A-100-ARBITRAGES-ET-LECONS-CIBLES.md`.
- Cartographie GEO-90 à GEO-100 et proposition de progression : famille des parallélogrammes et cas particuliers ; constructions ; aire ; triangles ; somme des angles ; médiatrices/cercle circonscrit ; hauteurs ; médianes.
- BO 2026 confronté : parallélogrammes, propriétés caractéristiques, aire, angles, triangles, constructions, médiatrices/cercle circonscrit, hauteurs et médianes explicitement présents en 5e.
- GEO-99 fusion cible avec C01 ; GEO-100 avec C02 ; GEO-50 avec C03 ; hauteur et médiane restent deux notions distinctes. GEO-98 exclut le cas du triangle rectangle inscrit dans un demi-cercle (4e).
- Textes historiques GEO-90 à GEO-100 non récupérés. Reconstitutions GEO-90 à GEO-98, fusions effectives, figures et validation pédagogique restent à produire.


### Mathématiques 5e — GEO-90 à GEO-95 rédigées en reconstitution (31/12/2026)
- Nouveau livrable : `docs/pedagogie/mathematiques-5e/LECONS-GEO-90-A-95-RECONSTITUTIONS-EDITORIALES.md`.
- Six leçons : parallélogramme, rectangle, losange, carré, construction du parallélogramme, aire du parallélogramme.
- Chaque leçon : objectifs, prérequis, cours, exemple résolu, méthode, erreurs fréquentes, 3 QCM corrigés, transfert corrigé, critère de maîtrise.
- Statut : reconstitution éditoriale nouvelle, pas récupération historique. Identifiants encore provisoires. Contrôle des figures, comparaison/fusion avec le catalogue, revue pédagogique et validation restent à faire.
- GEO-96 à GEO-98 restent à rédiger ; GEO-99/100 sont couverts par C01/C02 reconstituées et doivent être harmonisés avec les entrées historiques.


### Production géométrie 5e — GEO-96 à GEO-98 (31/12/2026)
Le fichier `docs/pedagogie/mathematiques-5e/LECONS-GEO-96-A-98-RECONSTITUTIONS-EDITORIALES.md` a été créé sur la branche documentaire. Il contient trois reconstitutions éditoriales complètes :
- GEO-96 : constructions de triangles à partir de données ;
- GEO-97 : somme des angles d'un triangle et calcul d'un angle manquant ;
- GEO-98 : médiatrices, équidistance et cercle circonscrit, sans anticiper la propriété du triangle rectangle inscrit dans un demi-cercle.
Chaque leçon comprend cours, exemple, méthode, erreurs fréquentes, trois QCM corrigés, transfert et critère de maîtrise. Ce ne sont pas des textes historiques récupérés. Les figures, l'harmonisation des identifiants, le contrôle approfondi du programme et la validation pédagogique restent à faire.

**État du lot géométrie GEO-90 à GEO-100 :** GEO-90 à GEO-98 ont désormais des versions reconstituées dans deux fichiers (GEO-90–95 et GEO-96–98) ; GEO-99/100 sont couverts par les reconstitutions C01/C02. Le lot n'est pas clos : il reste à harmoniser les fusions, vérifier les figures et la progression, confronter les textes aux attendus officiels, puis effectuer une revue indépendante. Ne pas compter les reconstitutions comme récupérations historiques ni comme contenus publiables.


### Consolidation du lot géométrie GEO-90 à GEO-100 — mise à jour 31/12/2026
- GEO-90 à GEO-95 : six reconstitutions éditoriales versionnées dans `LECONS-GEO-90-A-95-RECONSTITUTIONS-EDITORIALES.md`.
- GEO-96 à GEO-98 : trois reconstitutions éditoriales versionnées dans `LECONS-GEO-96-A-98-RECONSTITUTIONS-EDITORIALES.md`.
- GEO-99 : réutilise M5-GEO-C01 (hauteurs/orthocentre) ; GEO-100 : réutilise M5-GEO-C02 (médiane/aires égales). Ne pas créer de copies ; prévoir les alias au catalogue.
- GEO-50 réutilise M5-GEO-C03 (parallélisme/angles).
- C01–C03 et GEO-90–98 sont des reconstitutions, non des récupérations historiques. Le lot reste non validé : figures, contrôle complet du programme, arbitrage final des identifiants, revue indépendante et validation pédagogique sont requis.


### Mathématiques 5e — audit géométrie GEO-01 à GEO-100 (31/12/2026)
Le fichier `docs/pedagogie/mathematiques-5e/AUDIT-COUVERTURE-GEOMETRIE-GEO-01-A-100.md` devient le document de référence pour la couverture du domaine.
- GEO-01 à GEO-45 : inventaire global seulement ; les détails par ID et les textes intégraux ne sont pas retrouvés dans le dépôt.
- GEO-46 à GEO-89 : récupération fragmentaire ; décisions de fusion documentées mais non démontrées sur les textes originaux pour la plupart.
- GEO-90 à GEO-98 : reconstitutions éditoriales ; GEO-99/C01, GEO-100/C02, GEO-50/C03 ; GEO-A07 aire du triangle rédigé.
- GEO-97 enrichie avec la démonstration de la somme des angles. GEO-98 limité aux triangles particuliers conformément au BO.
- Priorité suivante : consolider solides/représentations, symétries, repérage, puis reprendre les textes GEO-01 à GEO-89 lorsqu'ils peuvent être retrouvés. Ne pas déclarer la géométrie terminée avant couverture complète, fusions appliquées et révisions/évaluations contrôlées.


### Production pédagogique — espace et solides 5e (31/12/2026)
Sur la branche documentaire `docs/methode-production-pedagogique`, création de `docs/pedagogie/mathematiques-5e/LECONS-ESPACE-SOLIDES-PERSPECTIVES-VUES-PATRONS.md` :
- ES-01 : perspective cavalière (cube, pavé, prisme, cylindre) ;
- ES-02 : vues de solides et empilements de cubes ;
- ES-03 : patrons du cube, pavé, prisme et cylindre.

Ce sont des reconstitutions éditoriales nouvelles, non des textes historiques récupérés. Les automatismes (reconnaissance de vues, dénombrement, cube/pavé en perspective, patron du cube) sont distingués des objectifs de construction et de liaison perspective-patron. Les identifiants ES sont provisoires. Figures, comparaison aux contenus historiques GEO-56/62/87/88 et révision GE03, audit des leçons de volumes/conversions GM, revue pédagogique et validation restent à faire. Aucun contenu n'est autorisé à la publication. Le socle mathématiques 5e demeure en cours ; l'audit croisé 6e/5e reste différé.


### Mathématiques 5e — grand lot grandeurs, mesures et volumes (31/12/2026)
Deux livrables ajoutés sur `docs/methode-production-pedagogique` :
- `docs/pedagogie/mathematiques-5e/AUDIT-GRANDEURS-MESURES-5E.md` : audit de récupération, frontières du programme et matrice de couverture.
- `docs/pedagogie/mathematiques-5e/GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md` : GM-01 à GM-08, 12 problèmes corrigés, 12 QCM de révision, une évaluation de synthèse sur 20 points et son corrigé.

Le lot couvre conversions de longueurs/aires utiles aux problèmes, volume/unité cubique/dénombrement, cube et pavé droit, prisme droit, conversions volume/capacité, aire du disque, volume du cylindre et solides composés. L'aire du triangle (GEO-A07), l'aire du parallélogramme (GEO-95) et les perspectives/patrons (ES-01 à ES-03) restent dans leurs fichiers dédiés pour éviter les doublons.

Récupération : GE03 conserve cinq questions et un transfert ; GM01–GM07 ne sont présents dans le dépôt que comme identifiants/résumés, leurs textes intégraux n'ont pas été retrouvés. Les nouveaux cours et exercices sont donc qualifiés de reconstitutions éditoriales.

Statut : première rédaction complète du périmètre, non validée et non publiable. À faire : figures, revue indépendante, contrôle complet des distracteurs, comparaison aux textes historiques GM si retrouvés, dédoublonnage et attribution des IDs canoniques. Ne pas lancer l'audit croisé 6e/5e avant la clôture du socle 5e.


#### Extension du lot grandeurs/mesures 5e — GM-ET et automatismes (31/12/2026)
Le recueil `GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md` comprend désormais 15 problèmes corrigés, 10 automatismes, 12 QCM de révision et une évaluation sur 20 points. PS-GM-13 à PS-GM-15 reconstituent à partir des données historiques partielles GM-ET01 (carton), GM-ET02 (piscine cylindrique) et GM-ET03 (cube). Les données et résultats sont conservés ; les formulations intégrales historiques ne sont pas retrouvées. Les automatismes ajoutés sont nouveaux, sans prétendre récupérer GM-A01–A10. Le statut reste non validé et non publiable.


### Mathématiques 5e — repérage, symétrie centrale et automatismes de géométrie (31/12/2026)

Nouveau fichier versionné : `docs/pedagogie/mathematiques-5e/REPERAGE-SYMETRIE-CENTRALE-ANGLES-AUTOMATISMES.md`.
- RSP-01 : repérage sur droite graduée et dans un repère orthogonal.
- RSP-02 : demi-tour/symétrie centrale, constructions et propriétés de conservation.
- RSP-03 : automatismes de vocabulaire des angles, bissectrice et symétrie axiale.
- Banque : 8 exercices/problèmes corrigés, 10 automatismes, 12 QCM corrigés et une évaluation sur 20 points.

Ce lot couvre en première rédaction les attendus de repérage, de symétrie centrale et les automatismes de géométrie du programme 5e 2026-2027. La translation reste reclassée en 4e. Ce sont de nouvelles reconstitutions, pas des récupérations historiques. Les figures, l'harmonisation avec GEO-64/65/67 et GE01, la revue indépendante et la validation pédagogique restent à faire. Aucun contenu n'est autorisé à la publication.


### Mathématiques 5e — lot statistiques, données et probabilités (31/12/2026)

Nouveaux livrables :
- `docs/pedagogie/mathematiques-5e/DONNEES-STATISTIQUES-PROBABILITES-COURS-EXERCICES.md`
- `docs/pedagogie/mathematiques-5e/AUDIT-COUVERTURE-STATISTIQUES-PROBABILITES-5E.md`

Première rédaction structurée du domaine :
- 6 leçons statistiques ST-01 à ST-06 ;
- 5 leçons probabilités PB-01 à PB-05 ;
- 20 exercices/problèmes corrigés ;
- 12 automatismes ;
- 15 QCM corrigés ;
- une évaluation sur 20 points avec corrigé et barème.

Les frontières 5e/4e sont rappelées dans le recueil et l'audit : moyenne simple uniquement, pas de moyenne pondérée/médiane/étendue, pas d'événements contraires/union/intersection formalisés ni d'expériences à deux étapes en attendus 5e. Les données DP/PR historiques ne sont récupérées que partiellement ; les nouvelles leçons sont des reconstitutions éditoriales.

**Statut :** première rédaction complète du domaine ciblé ; non validée et non publiable. Revue indépendante, harmonisation des IDs, figures et validation qualifiée restent nécessaires. Priorité suivante : finaliser un autre domaine complet en première rédaction, sans attendre la fin de toutes les validations, puis effectuer une passe transversale de corrections.


### Mathématiques 5e — lot proportionnalité et dépendances (31/12/2026)

Nouveaux livrables :
- `docs/pedagogie/mathematiques-5e/PROPORTIONNALITE-FONCTIONS-COURS-EXERCICES.md`
- `docs/pedagogie/mathematiques-5e/AUDIT-COUVERTURE-PROPORTIONNALITE-FONCTIONS-5E.md`

Première rédaction structurée :
- 7 leçons PF-01 à PF-07 ;
- 20 exercices/problèmes corrigés ;
- 12 automatismes ;
- 15 QCM corrigés ;
- une évaluation sur 20 points avec corrigé et barème.

Les pourcentages simples restent en 5e ; les augmentations/diminutions par coefficient multiplicateur restent reclassées en 4e. Les nuages de points et dépendances simples sont couverts. Les identifiants PRP doivent être harmonisés avec les archives et les graphiques doivent être produits/contrôlés.

**Statut :** première rédaction, non validée et non publiable. Revue indépendante, contrôle des graphiques, dédoublonnage des IDs et validation qualifiée restent nécessaires.


### Mathématiques 5e — fractions et calcul littéral (31/12/2026)

Nouveaux livrables :
- `docs/pedagogie/mathematiques-5e/FRACTIONS-CALCUL-LITTERAL-COURS-EXERCICES.md`
- `docs/pedagogie/mathematiques-5e/AUDIT-COUVERTURE-FRACTIONS-CALCUL-LITTERAL-5E.md`

Première consolidation :
- 12 leçons (fractions, puissances simples, expressions littérales et équations simples) ;
- 24 exercices/problèmes corrigés ;
- 12 automatismes ;
- 15 QCM corrigés ;
- une évaluation sur 20 points avec corrigé et barème.

Les frontières 5e/4e sont rappelées : irréductibilité, multiplication/division des fractions et des relatifs, équations ax+b=c sont hors socle 5e. NC42–45 sont à transférer en pensée informatique. Les textes historiques NC11/16/17 et les leçons relatives reconstituées restent distingués de cette consolidation.

**Statut :** première consolidation éditoriale, non validée et non publiable. Rapprochement historique, harmonisation des IDs, revue indépendante et validation qualifiée restent nécessaires. Prochaine priorité : terminer le bloc pensée informatique et les automatismes/problèmes relatifs, puis consolider l'ensemble du domaine nombres et calculs.


### Mathématiques 5e — pensée informatique (31/12/2026)

Nouveaux livrables :
- `docs/pedagogie/mathematiques-5e/PENSEE-INFORMATIQUE-ALGORITHMES-COURS-EXERCICES.md`
- `docs/pedagogie/mathematiques-5e/AUDIT-COUVERTURE-PENSEE-INFORMATIQUE-5E.md`

Première rédaction :
- 6 leçons PI-01 à PI-06 ;
- 20 exercices/problèmes corrigés ;
- 12 automatismes ;
- 15 QCM ;
- une évaluation sur 20 points avec corrigé et barème.

Périmètre : séquences, entrées/sorties, formules simples, prédiction, boucles à nombre fixé. Conditions et boucles conditionnelles exclues. NC42–NC45 à transférer ici.

**Statut :** première rédaction, non validée et non publiable. Contrôle du programme, fusion avec PI historiques, harmonisation des IDs et revue indépendante restent nécessaires.


### Mathématiques 5e — corrections du lot grandeurs/mesures après M169 (31/12/2026)

Le rapport indépendant M169 a été livré sur la branche documentaire (commit `345a95f979771392f5157406aff53842543d948b`) avec verdict **VALIDABLE APRÈS CORRECTIONS — NON VALIDÉ ET NON PUBLIABLE EN L'ÉTAT**. Le rapport est conservé tel quel.

Le recueil `docs/pedagogie/mathematiques-5e/GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md` a reçu les corrections ciblées M169 (commit `aee108a417b9d1d1abb8d30746d65fc3a9a632fc`) : preuve historique GM-04 Q1 clarifiée ; arrondi du disque corrigé ; volume intérieur/contenance clarifiés ; représentation de dénombrement ajoutée ; évaluation refondue à 7 exercices et 20 points avec barème analytique ; données répétées remplacées ; corrections mineures de vocabulaire, distracteurs et explications.

**Statut :** corrections M169 appliquées, mais pas de validation humaine ou de publication. Prochaines actions : audit de contrôle post-correction, création/vérification des figures utiles, harmonisation des identifiants et contrôle des dépendances ES/GEO. Le rapport M169 original ne doit pas être modifié ; le nouvel audit devra constituer un addendum distinct.


#### Seconde passe éditoriale M169 — 31/12/2026

Le recueil GM a été affiné dans le commit `33085c048a2ce292db539ea225ed302ceadf5106` : distracteurs moins répétitifs, exemples de cours différenciés des items historiques, banque de problèmes explicitement thématique plutôt que présentée comme progression stricte, et volumes composés rattachés au réinvestissement des formules officielles. L'audit de couverture est synchronisé sur 15 problèmes. Le statut reste **non validé / non publiable** ; figures réelles, audit post-correction et relecture qualifiée restent requis.


### Mathématiques 5e — fermeture rédactionnelle du bloc opératoire des relatifs (31/12/2026)

Nouveau livrable : `docs/pedagogie/mathematiques-5e/NOMBRES-RELATIFS-SOUSTRACTION-ENCHAINEMENTS-PROBLEMES.md` — commit `744fa85f4938b40a2517b76aaef258600759e8df`.

Ce lot rédige les quatre leçons NC-18 à NC-21 (soustraction, parenthèses, enchaînements, problèmes), avec 20 questions corrigées, 12 exercices/problèmes, 12 automatismes, 12 QCM et une évaluation corrigée sur 20 points avec barème. Les textes complets NC-11/16/17 restent dans leur fichier historique versionné ; opposé, distance à zéro et comparaison sont des reconstitutions éditoriales distinctes. Les contenus NC-18 à NC-21 sont eux aussi des reconstitutions, car les corps historiques intégraux ne sont pas récupérés ; IDs provisoires.

**Avancement réel :** le bloc des relatifs dispose désormais de matière rédigée pour sens/placement, opposé, distance/valeur absolue, comparaison/rangement, addition, soustraction, sommes avec parenthèses, enchaînements et problèmes. Ce bloc n'est pas encore un corpus final intégré : il reste à arbitrer les IDs, fusionner les fichiers sans perdre la provenance, dédoublonner et faire une revue indépendante/qualifiée.

**Prochaine priorité nombres et calculs :** reprendre le bloc initial NC-01 à NC-10 (opérations, priorités, divisions décimales, multiples/diviseurs, divisibilité, estimation), combler les leçons qui ne sont présentes qu'en révisions ou inventaires, puis finaliser l'intégration des fractions et du calcul littéral déjà rédigés. Maintenir les frontières 5e/4e : pas de multiplication/division des relatifs, pas de simplification irréductible, pas d'équations (ax+b=c).


### Mathématiques 5e — socle opérations et calcul (31/12/2026)

Nouveau livrable : `docs/pedagogie/mathematiques-5e/OPERATIONS-CALCULS-DIVISIBILITE-DIVISIONS-DECIMALES.md` — commit de création `827d1e38adfdf81bbdf331196b91d69a294ccd6a`, correction de la QCM R4 `187020d1f3e5f3d77924ce459ee39f6a4ad777e3`.

Dix leçons OPS sémantiques couvrent le choix des opérations, expressions numériques, priorités, enchaînements, vocabulaire, distributivité, multiples/diviseurs, divisibilité 3/9, division décimale et estimation ; s'y ajoutent 10 problèmes, 10 automatismes, 12 QCM et une évaluation de 20 points.

Les codes OPS sont provisoires pour éviter les collisions avec les identifiants NC historiques. OPS-06 devra être fusionnée avec la distributivité du calcul littéral. Le lot est une reconstitution, pas une récupération historique ; non validé, non publiable.

**Suite immédiate :** réaliser un arbitrage unique des identifiants NC historiques et des codes sémantiques pour tout le domaine nombres/calculs ; fusionner les doublons (distributivité, puissances/calcul littéral), puis combler les leçons opérations qui ne sont encore présentes qu'en révisions/inventaires. Maintenir les frontières du programme 5e/4e.


### Mathématiques 5e — compléments ciblés fractions, puissances et raisonnement (31/12/2026)

Nouveau livrable : `docs/pedagogie/mathematiques-5e/COMPLEMENTS-FRACTIONS-PUISSANCES-RAISONNEMENT.md` — création `63a9996db5368c4d10ffa4618951061b630ca0bc`, correction `ee67fdf190a3439519d821ed7b8f354c2aeea090`.

Le lot complète F-12/F-13 (calcul mental et décomposition de fractions), les carrés usuels, les expressions avec puissances, la vérification d'égalités/solutions et la production de formules. Il ajoute 16 exercices, 12 automatismes, 12 QCM et une évaluation de 20 points. Codes provisoires et contenus éditoriaux à harmoniser ; non validés, non publiables.

**Étape de consolidation suivante :** audit croisé des fichiers opérations, relatifs, fractions et calcul littéral ; vérifier les doublons, les corrections, les bornes du programme et les évaluations, puis construire un seul référentiel canonique de notions et d'identifiants pour le domaine nombres et calculs.


## 12. Construction progressive du catalogue 6e/5e — décision du 31/12/2026

**Décision produit :** ne pas attendre la fin de toutes les matières ou de tous les niveaux pour alimenter l'application. Les contenus sont produits, contrôlés en interne, intégrés par lots et rendus disponibles progressivement en environnement de test/bêta. La revue par des professionnels est organisée lot par lot et doit être achevée avant toute publication publique.

### État documentaire vérifié

- **Mathématiques 6e :** quatre cours complets du lot 02 versionnés (M6-NUM-01, M6-DEC-01, M6-FRA-01, M6-CAL-01), une cartographie de parcours et une banque de questions de lot 02 (24 questions). Ce lot est un brouillon éditorial récupéré, incomplet au regard du programme et non encore intégré au catalogue applicatif.
- **Mathématiques 5e :** corpus documentaire multi-domaines versionné : nombres/calculs, fractions/calcul littéral, relatifs, géométrie, grandeurs/mesures, statistiques/probabilités, proportionnalité/fonctions et pensée informatique, avec exercices, révisions et évaluations de complétude variable. Les reconstitutions sont explicitement distinguées des textes historiques. Le domaine nombres/calculs nécessite encore l'audit canonique des IDs et doublons.
- **Application :** le catalogue canonique M165 comporte 56 références historiques (33 en 6e et 23 en Seconde) ; il ne constitue pas un référentiel complet des nouveaux contenus. Le niveau 5e doit être ajouté avec des identifiants stables. M174 exige contribution, revue question par question, preuve de droits, habilitations et publication explicite.

### Ordre de réalisation

1. Copier/versionner dans la branche applicative l'ensemble des sources pédagogiques 6e/5e déjà produites, sans écraser les branches protégées.
2. Construire un manifeste de migration reliant chaque document, leçon, question et évaluation à son niveau, chapitre, statut éditorial, provenance et futur identifiant canonique.
3. Auditer et valider en interne chaque lot avant de le transformer en payload enfant ; commencer par les lots déjà les plus complets et réutilisables.
4. Ajouter les références canoniques de leçons manquantes (notamment 5e) sans modifier les identités historiques existantes.
5. Produire des contributions M174 conformes à M177/M178, avec droits attestés par le propriétaire ; les soumettre au curateur et conserver les décisions.
6. Rendre les lots accessibles en environnement de test/bêta après intégration technique et contrôles ; recueillir les retours professionnels sans attendre les autres lots.
7. N'autoriser la diffusion publique d'un lot qu'après revue professionnelle documentée, contrôle des droits et décision explicite du propriétaire.

### Interdictions de statut

- « Intégré au dépôt » ne signifie pas « visible dans l'application ».
- « Validé en interne » ne signifie pas « validé par un enseignant ».
- « Disponible en bêta » ne signifie pas « autorisé au public ».
- Ne pas déclarer un contenu publié tant qu'une preuve de disponibilité réelle dans l'environnement visé n'existe pas.

## 13. Audit croisé nombres et calculs 5e — 31/12/2026

Le référentiel canonique est versionné dans docs/pedagogie/mathematiques-5e/REFERENTIEL-CANONIQUE-NOMBRES-CALCULS-5E.md. Il identifie les collisions d'IDs (NC-01 à NC-04, F-04), les fusions requises (OPS-06/NC33), les reconstitutions et les gaps officiels : placement des relatifs, opérations par 10/100/1000, produits décimaux, division euclidienne, pourcentages 1/10/50 %, factorisation simple, preuve générale par calcul littéral et puissance dans une expression littérale.

Le recueil fractions/calcul littéral a été corrigé sur son décompte : 15 sections (11 fractions + 4 algèbre/puissances), et les révisions NC03/NC05 ont été nettoyées des versions invalides. Le domaine reste en audit interne ; aucun contenu 5e nombres/calculs n'est déclaré validé en interne ou publiable.
## 14. Compléments de rédaction — nombres et calculs 5e (31/12/2026)

Le fichier COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md ajoute six reconstitutions : OPS-11 (puissances de 10 et produits décimaux), REL-PLACEMENT (droite graduée), F-PCT (1/10/50 %), ALG-FACTORISER, ALG-PREUVE et ALG-POWERS. OPS-07 est étendu à la division euclidienne et à la factorisation simple d'entiers.

Les révisions NC03/NC05 ont été nettoyées ; le bilan du recueil fractions/calcul littéral est corrigé à 15 sections ; les collisions d'IDs sont documentées dans le référentiel canonique. Les nouveaux contenus restent en audit interne, pas encore validés en interne ni professionnellement.
## 15. Pensée informatique 5e — complément et harmonisation des codes

Le corpus PI est enrichi de PI-PARAMETRES-VALEURS (historique PI06) et PI-CONJECTURE (tableau/algorithme/tableur). L'ancienne section provisoire PI-06 sur les répétitions est renommée PI-REPETITION-FIXE, afin d'éviter une collision d'identifiants. Le bilan est désormais 8 sections, 30 exercices, 12 automatismes, 20 QCM et une évaluation sur 20 points. L'audit interne et le rapprochement NC42–NC45 / PI01–PI08 restent à clôturer.
## 16. Premier lot M182 de relatifs 5e — 31 décembre 2026

- 11 IDs canoniques NC11–NC21 ajoutés au catalogue applicatif comme entrées éditoriales ; 4 contenus sont préparés dans docs/editorial/batches/MATHS-5E-RELATIFS-LOT01.json (NC11, NC12, NC16, NC17).
- Le lot comprend 4 leçons, 4 ressources correctives, 24 questions candidates et 3 sources.
- Le test M182 dédié est ajouté dans backend/test/m182-real-corpus-5e-relatifs.test.js.
- Droits non confirmés ; 20 bindings de révision manquants ; aucune soumission ni publication. Les 7 autres contenus relatifs restent à migrer.
- Le catalogue applicatif contient maintenant 68 entrées : 56 historiques inchangées, 12 éditoriales (1 en 6e, 11 en 5e).
## 17. Second lot M182 de relatifs 5e préparé

Le lot 02 (NC13–NC15 et NC18–NC21) est préparé avec 7 leçons, 7 ressources correctives et 42 questions candidates. Avec le lot 01, le domaine relatif complet est représenté par 11 leçons, 11 ressources et 66 questions. Les fichiers lot02 et son test dédié sont sur la branche documentaire ; synchronisation applicative et CI restent à faire. Droits non confirmés, 55 bindings de révision manquants sur les deux lots, aucune soumission ni publication.

## 18. Support du profil 5e dans le runtime — 31 décembre 2026

- Les 11 IDs canoniques 5e sont présents dans le catalogue applicatif.
- La liste blanche API et le normaliseur natif acceptent maintenant `5e`.
- La contrainte SQL historique `profiles.level` est élargie par la migration M181 `20261231160000_m181_5e_profile_level.sql` ; le test L3 crée un profil 5e, vérifie ses 11 entrées et l'isolation inter-familles.
- Les entrées éditoriales restent au statut `referenced` : elles ne constituent pas encore des quiz autorisés ni du contenu public.


## 19. Audit structurel de provenance des lots relatifs M182 — 31 décembre 2026

- Détection de 22 champs `provenance` contenant le texte littéral `undefined` : 8 dans le lot relatif 01 et 14 dans le lot relatif 02.
- Correction à partir des `sourceIds` réellement attachés aux leçons et ressources, avec les titres exacts des sources ; aucune provenance historique n'a été inventée.
- Les tests des deux lots vérifient désormais que les champs de provenance ne contiennent plus `undefined` et mentionnent les sources.
- Le lot 6e ne présentait pas ce défaut.
- Les corrections et tests sont dans la branche documentaire à cette étape ; synchronisation applicative et CI correspondante restent à effectuer.
- Cet audit confirme une correction de traçabilité, pas une validation professionnelle des contenus.


## 20. Audit interne initial des trois lots M182 6e/5e — 31 décembre 2026

- Rapport ajouté : `docs/pedagogie/AUDIT-INTERNE-M182-LOTS-6E-5E-RELATIFS.md`.
- Contrôles de structure, unicité des IDs, sourceIds, choix/réponses, liens de remédiation ; vérification manuelle des 79 questions candidates des leçons des trois lots.
- Anomalie de provenance « undefined » corrigée dans 22 objets des deux lots relatifs et tests renforcés.
- Résultat : audit interne initial de structure/questions réussi dans le périmètre défini. Cela ne vaut pas revue pédagogique exhaustive, validation professionnelle, confirmation des droits ni autorisation de publication publique.
- Revue professionnelle désormais possible par lot, sans attendre la fin du corpus complet.
- Les mises à jour restent à synchroniser dans la branche applicative après la CI en cours sur le précédent commit.


## 25. Audit initial opérations et calculs 5e — 31 décembre 2026

- Rapport ajouté : `docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-OPERATIONS-CALCULS-5E.md`.
- Premier contrôle arithmétique et structurel des thèmes OPS-01 à OPS-11 effectué ; aucun défaut de calcul certain relevé dans les éléments contrôlés.
- Arbitrages avant M182 : fusionner OPS-06/NC33/distributivité du fichier fractions-calcul-littéral ; séparer le vocabulaire OPS-05 de la maîtrise multiples/diviseurs et quotient/reste OPS-07 ; vérifier le rattachement de l'algorithme de calcul numérique à pensée informatique ; intégrer OPS-11 sans doublons.
- 11 titres canoniques de travail sont proposés après fusion. Les IDs applicatifs ne sont pas encore enregistrés.
- Statut : premier contrôle interne favorable, consolidation et audit pédagogique exhaustif encore nécessaires ; aucune validation professionnelle, confirmation de droits, soumission ou publication.


### Identifiants canoniques proposés pour opérations 5e

Les 11 titres de travail OPS-01 à OPS-11 après fusion OPS-06/NC33 ont été passés dans la fonction applicative `makeLessonId`. Les IDs calculés sont consignés dans le référentiel canonique ; ils restent non enregistrés dans le catalogue tant que les titres et la consolidation n'ont pas été approuvés.


## 26. Consolidation effective distributivité et factorisation — 31 décembre 2026

- NC-03 du fichier fractions/calcul littéral est la leçon unique de réduction, distributivité numérique et littérale, factorisation simple par facteur commun ; six QCM, six exercices corrigés et un transfert sont présents.
- OPS-06 et ALG-FACTORISER sont devenus des renvois historiques vers NC-03 ; aucune leçon/ID distinct ne doit être créé pour NC06/NC33/NC34 historiques.
- OPS-05 a été recentré sur le vocabulaire des opérations ; OPS-07 porte multiples/diviseurs, quotient/reste euclidien et factorisation simple d'entiers.
- Le référentiel canonique annule l'ancien ID proposé pour OPS-06 et précise les correspondances NC42–NC45 vers PI-01/PI-02/PI-04/PI-05/PI-REPETITION-FIXE.
- Le rapport `AUDIT-INTERNE-OPERATIONS-CALCULS-5E.md` a été actualisé : premier contrôle arithmétique favorable, consolidations documentaires effectuées ; audit pédagogique exhaustif, validation professionnelle, droits et intégration technique restent en attente.


## 27. Premier lot M182 opérations et calculs 5e — 31 décembre 2026

- Candidat ajouté : `docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json`.
- 10 leçons autonomes (OPS-01 à OPS-05, OPS-07 à OPS-11), 10 ressources correctives, 30 questions de leçon et 10 questions de remédiation.
- OPS-06 est fusionnée dans NC-03 ; elle ne produit ni ID ni leçon M182 autonome.
- Contrôle structurel local : 20 contentIds uniques, 120 choiceIds uniques, 40 prompts uniques, sourceIds présents, une seule bonne réponse par question, 10 liens de remédiation résolus, aucune provenance « undefined ».
- Premier contrôle arithmétique favorable ; test d'import automatisé avec le catalogue applicatif en attente.
- Statut : brouillon, droits non confirmés, 30 bindings correctifs manquants, aucune soumission/publication. Revue professionnelle possible sur la version de travail.


## 26. Lot M182 opérations 5e et consolidation des IDs — 31 décembre 2026

- Lot `docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json` : 10 leçons autonomes (OPS-01 à OPS-05, OPS-07 à OPS-11), 10 ressources correctives, 35 questions de leçon et 10 questions correctives.
- OPS-06 est fusionnée dans NC-03 du corpus calcul littéral ; aucun ID ni import distinct. OPS-05 porte le vocabulaire ; OPS-07 couvre multiples/diviseurs, division euclidienne, quotient/reste et factorisation simple d'entiers.
- Les dix IDs déterministes du lot sont enregistrés dans le catalogue applicatif ; les tests dédiés et les assertions globales de cardinalité du catalogue ont été actualisés.
- Le test d'import M182 et les tests des trois autres lots M182 sont verts : CI backend/runtime 53/53 sur le commit `23d7895f081e4e8c3522a3337d1892f226800028`. Le workflow HOME-NATIVE-V1 a validé L1 ; les contrôles L2/L3 restent en cours.
- Le lot reste en brouillon : droits non confirmés, 35 bindings correctifs manquants, revue professionnelle en attente, aucune soumission ni publication.


## 27. Lot M182 fractions et calcul littéral 5e — 31 décembre 2026

- Candidat : `docs/editorial/batches/MATHS-5E-FRACTIONS-LITTERAL-LOT01.json`.
- 16 leçons canoniques : F-01 à F-11, NC-01 à NC-04 et ALG-PREUVE ; 16 ressources correctives.
- 134 questions de leçon et 16 questions correctives, soit 150 questions ; 530 choix uniques.
- F-12/F-13/F-PCT et NC-C05 à NC-C08/ALG-POWERS/ALG-FACTORISER sont fusionnés dans les leçons principales et transformés en renvois anti-doublons.
- 16 IDs calculés avec `makeLessonId`, enregistrés dans le lot et le référentiel canonique ; catalogue applicatif et test d'import à intégrer.
- Contrôle structurel local favorable : IDs uniques, sources déclarées, réponses uniques valides, liens correctifs résolus, aucune provenance « undefined ».
- Statut : brouillon, droits non confirmés, 134 bindings correctifs manquants, test de compilation/import et revue professionnelle en attente. Aucun contenu n'est soumis ou publié.
