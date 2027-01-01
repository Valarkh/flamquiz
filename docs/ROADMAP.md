# ROADMAP.md — Feuille de route Flam’Quiz

> **Statut :** feuille de route actualisée à partir des livraisons, audits et décisions vérifiés au 1er janvier 2027.  
> **Branche de suivi :** `integration/progression-hardening-m171-20261229`. Dernier SHA applicatif M181 validé par les deux workflows CI à la rédaction de cette note : `f2650a75f591c446c41d2e911cbef7efe4e1fea7`. M182 lui succède sur la même branche avec un format éditorial versionné, un validateur/compilateur de lots et un binding en deux temps vers M174/M180 ; son SHA final et ses preuves CI sont consignés dans la livraison Git et `reports/m182/RAPPORT-FINAL.md`. Ces livraisons ne valent ni validation pédagogique des contenus ni conformité globale.
> **CI M181 :** HOME-NATIVE [52972640806](https://github.com/Valarkh/flamquiz/actions/runs/52972640806) et Progression/runtime [52972640813](https://github.com/Valarkh/flamquiz/actions/runs/52972640813), toutes deux réussies sur le HEAD exact `f2650a75f591c446c41d2e911cbef7efe4e1fea7`. `main` reste à `7c66278daa1d6be77b0b0ef79eaebc4660657147`. La conformité P9 globale reste ouverte.
> **Attention :** cette référence n'est pas une déclaration de conformité P9 globale ni une validation de lancement.

Cette roadmap distingue les fonctionnalités livrées, les intégrations en cours, les validations encore nécessaires et les objectifs futurs. Une fonctionnalité présente dans le code ou couverte par un test isolé n'est pas automatiquement considérée comme terminée.

## 1. État synthétique — base documentaire au 31 décembre 2026 (complétée au §30)

| Domaine | État actuel | Ce qui reste à faire |
|---|---|---|
| Référentiel et gouvernance | En consolidation | Synchroniser les documents avec les livraisons et faire valider les décisions encore ouvertes. |
| Runtime et architecture native | Base avancée | Poursuivre l'intégration fonctionnelle ; ne pas revenir aux limites de l'ancien prototype. |
| Authentification et profils | Partiellement implémentés et testés | Terminer les parcours parent/famille/appareils et les validations réelles. |
| Persistance et progression | Base serveur et parcours majeurs testés | Compléter les tests de restauration, conflits, multi-appareils et audit P9 global. |
| Hors ligne | Parcours existants et révisions M180 à autorisation signée, bornée à 24 h ; contrat de rotation M181 implémenté et testé localement | Tester la rotation avec des secrets et appareils réels, exercer les procédures administrateur et documenter la fenêtre résiduelle entre synchronisations. |
| Génération IA | Production M178 et révision enfant M179 livrées ; le nouveau parcours enfant M180 utilise des ressources préproduites sans IA | Fournir des ressources réelles autorisées ; mesurer les autres générations sur fournisseur réel, leurs coûts et leur qualité ; supervision et contrôle opérationnel. |
| Catalogue pédagogique | Navigation, registre global, curation M174/M178 et import M182 outillés ; 49 fichiers pédagogiques/méthode synchronisés dans la branche applicative ; premier lot M182 6e structuré (4 leçons, 4 ressources correctives, 28 questions) ; référentiel canonique nombres/calculs 5e et compléments de rédaction présents | Rejouer/terminer la CI après ajout de la première référence 6e ; poursuivre l'audit interne ; créer les IDs canoniques 5e et le premier lot M182 5e ; obtenir l'attestation de droits du propriétaire, les bindings de ressources et les revues M174 indépendantes ; revue professionnelle avant toute diffusion publique. |
| Accueil enfant natif | Parcours natif et révisions préproduites M180 testés avec fixtures synthétiques | Raccorder des contenus réels validés et terminer les fonctionnalités restantes ; ne pas assimiler les fixtures à une leçon officielle. |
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
- M179 : révisions enfant raccordées au moteur legacy sur `4dc10a1bd195cb3defe5b1e50ac6d58074634c2f`, avec sources personnelle/officielle vérifiées, provenance `revisionOf`, reprise et séparation de la progression. Cette version historique générait encore les questions par IA après acceptation. CI HOME-NATIVE [52954902633](https://github.com/Valarkh/flamquiz/actions/runs/52954902633) et Progression/runtime [52954902629](https://github.com/Valarkh/flamquiz/actions/runs/52954902629) réussies. M180 remplace ce mécanisme dans le nouveau parcours enfant, sans supprimer l'API historique hors de ce parcours.
- M180 : révisions préproduites et sans IA à la demande. Contrat `revisionResourceContractVersion: 1`, liens question/notion/compétence/ressource, route de résolution profil-scopée, matérialisation privée idempotente et conservation des médias/feedback/transferts M177. Aucune ressource absente ne déclenche de fallback IA. Le hors ligne exige un grant Ed25519 liant profil, versions, questions et empreintes, avec expiration maximale de 24 h ; une révocation reçue purge le cache sans effacer l'historique. Preuves locales finales : Backend 197/197, Runtime Home 167/167, Runtime second workflow 149/149, Application 56/56, Chromium L2 88/88, L3 124 réussites/0 échec/1 skip préexistant, intégrations 56/56 dont M180 11/11, frontières 40/40. Limites : fixtures synthétiques seulement, shell parent hors ligne non résolu, fenêtre de révocation entre synchronisations, anciens tests photo/P9 non verts documentés dans le rapport. Aucun contenu réel validé ou publié ; SHA final et CI dans la livraison Git.
- M181 : rotation et cycle de vie des autorisations hors ligne M180, contrat `revisionKeyringContractVersion: 1` additif et sans migration SQL. États `active`/`previous`/`retired`/`revoked`, `keyId` SHA-256 DER SPKI conservé, grâce `previous` explicite bornée à 24 h, endpoint public `no-store`, version monotone, tombstone anti-retour arrière et purge sélective des caches. Les configurations legacy M180 restent compatibles ; le build intégré utilise maintenant une entrée publique seule et un scan de canarie privée. Preuves locales : Backend 197/197, Runtime 153/153 et Runtime HOME 171/171, Application 64/64, Chromium L2 88/88, L3 130 réussites/0 échec/1 skip préexistant, intégrations 56/56, frontières 40/40 ; M180 Chromium 11/11 en mode legacy et 11/11 en mode versionné. Limites : aucune rotation avec secrets hébergés ou appareils physiques, révocation hors ligne seulement à la prochaine synchronisation dans la limite du grant de 24 h, trousseau non signé comme journal transparent. Aucun contenu pédagogique n'a été modifié, soumis ou publié. SHA final et CI dans la livraison Git et `reports/m181/RAPPORT-FINAL.md`.
- M182 : intégration industrialisée du catalogue préproduit. Contrat `editorialImportContractVersion: 1`, format éditorial complet, compilateur fail-closed et CLI local sans réseau/IA/soumission/publication, contrôle des références et versions, SIMPLE par défaut journalisé, binding M180 en deux temps après publication manuelle de la ressource, additions M174 préservées dans les hashes et le détail curateur. Preuves locales : Backend 206/206, Runtime HOME 187/187, Runtime second workflow 169/169, Application 64/64, Chromium L2 88/88, L3 136 réussites/0 échec/1 skip préexistant, intégrations 56/56, frontières 40/40. Limites : aucun contenu réel de 5e ni entrée canonique de 5e, pas de nouveau lecteur de cours enfant, paraphrases sémantiques non détectées, `single-choice` uniquement, enveloppe maximale 64 Kio, grants hors ligne déjà signés soumis aux règles M180/M181 existantes. SHA final et CI dans la livraison Git et `reports/m182/RAPPORT-FINAL.md`.
- M175.1 : dossier de revue pédagogique, candidat JSON et schémas Q05/Q06. Toutes les questions restent `pending_human_review` ; aucune approbation humaine, autorisation, confirmation des droits, soumission ou publication. CI exacte M175.1 : HOME-NATIVE [52839243042](https://github.com/Valarkh/flamquiz/actions/runs/52839243042) et Progression/runtime [52839243035](https://github.com/Valarkh/flamquiz/actions/runs/52839243035), réussies. Identité canonique leçon/quiz/version/question ; versions immuables et hashes ; contributions et attestations de droits séparées ; registrateurs liés à des comptes authentifiés, permissions serveur et audit append-only ; RLS et privilèges publics fermés. Les autorisations officielles ne portent plus de famille/profil ; quiz personnels, documents, tentatives, snapshots et progression restent privés. Dix scénarios métier PostgreSQL réels couvrent deux familles, déduplication des contributions, complétions, isolation, versions, révocations, expirations et permissions. CI HOME-NATIVE [52824217685](https://github.com/Valarkh/flamquiz/actions/runs/52824217685) et Progression/runtime [52824217659](https://github.com/Valarkh/flamquiz/actions/runs/52824217659) réussies sur le SHA exact. Backend L1 175/175, runtime L1 138/138, unit 41/41, Chromium L2 86/86, L3 63 pass / 0 fail / 1 skip conditionnel préexistant M170-B1 ; M166 6/6 et M169 6/6. **Limites :** aucune autorisation ni aucun contenu existant approuvé ; pas d'interface curateur ni de routes HTTP d'administration ; amorçage initial des administrateurs par opération SQL de confiance à encadrer ; les preuves automatisées ne démontrent ni vérité ni indépendance réelle des sources, et les attestations de droits ne sont pas vérifiées juridiquement. La révocation d'une question invalide actuellement toute la variante ; politique à arbitrer. Migration M173 refusée si les tables d'autorisation M172 ne sont pas vides : précondition à vérifier avant migration d'un environnement existant. Les autorisations ne sont pas disponibles hors ligne ; le shell/lecteur legacy conserve sa limite M169. La politique d'effacement/anonymisation des contributeurs face aux journaux append-only reste à arbitrer. Aucun déploiement hébergé ; pas de conformité P9 globale.

### Repères de validation

Sur le HEAD M179 `4dc10a1bd195cb3defe5b1e50ac6d58074634c2f` :

- HOME-NATIVE-V1 [52954902633](https://github.com/Valarkh/flamquiz/actions/runs/52954902633) et Progression/runtime [52954902629](https://github.com/Valarkh/flamquiz/actions/runs/52954902629) réussis sur le SHA exact.
- Les résultats locaux M179 sont conservés dans `reports/m179/RAPPORT-FINAL.md`. Ils démontrent le raccordement technique avec fixtures, pas une validation pédagogique.

Pour M180, les résultats locaux finaux sont consignés ci-dessus et dans `reports/m180/RAPPORT-FINAL.md`. Le SHA `9f9c0af4249cdea4cf561452e1a52b70fafc1609` a été validé par HOME-NATIVE [52968490278](https://github.com/Valarkh/flamquiz/actions/runs/52968490278) et Progression/runtime [52968490255](https://github.com/Valarkh/flamquiz/actions/runs/52968490255). Pour M181, les preuves locales sont distinguées des workflows sur le SHA final dans `reports/m181/RAPPORT-FINAL.md` et la livraison Git. Pour M182, les preuves locales et les limites sont consignées dans `reports/m182/RAPPORT-FINAL.md` ; le SHA final et les deux workflows sur ce SHA sont rapportés dans la livraison Git.

Sur le HEAD historique M178 `4f5b5b5137b8fce52e5349be5507051aa4dde2ad` :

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


## 14. Intégration progressive du corpus pédagogique 6e/5e — 31 décembre 2026

### Décision de production

Le catalogue doit être alimenté par lots. La relecture professionnelle est organisée au fil de l'eau et reste obligatoire avant publication publique ; elle ne bloque pas la construction du corpus ni les essais en environnement privé. La validation interne, l'intégration au dépôt, la disponibilité en bêta et la publication publique sont quatre états distincts. La méthode et la taxonomie complète figurent dans docs/METHODE-PRODUCTION-PEDAGOGIQUE.md.

### Migration documentaire effectuée

- Commit e7087c3bee48fdc1d2b540cd3b993a2365a747ab : 47 documents de pédagogie migrés depuis la branche documentaire vers la branche applicative, sans écrasement de fichiers existants. Le lot comprend les sources et audits de mathématiques 5e, les révisions/évaluations récupérées, les quatre cours 6e du lot 02, la banque de 24 questions et la cartographie de parcours.
- Les documents sont maintenant versionnés avec le code applicatif, mais leur présence dans GitHub ne signifie pas qu'ils sont déjà visibles dans l'application.

### Premier lot M182 préparé

- Commit fd991c46c9e2c7822f001c81fe73f49430d651bf : ajout de docs/editorial/batches/MATHS-6E-LOT02.json et d'un test backend dédié.
- Le lot contient 4 leçons candidates (M6-NUM-01, M6-DEC-01, M6-FRA-01, M6-CAL-01), 4 ressources correctives et 28 questions au total (24 questions récupérées et 4 questions de consolidation).
- Une nouvelle identité canonique éditoriale a été ajoutée pour les nombres entiers 6e : 6e.maths.nombres-et-calculs.nombres-entiers. Les 56 identités historiques restent conservées ; la nouvelle entrée est marquée catalogueType=editorial pour ne pas fausser les seuils historiques de badges.
- M6-CAL-01-Q05 a été reformulée pour demander explicitement si le résultat de Sami est correct, sans changer le résultat mathématique 2,96.
- Le test d'import M182 du lot a réussi lors de la CI HOME-NATIVE run 53009161823 ; la CI globale de ce SHA a néanmoins échoué sur l'ancienne assertion de cardinalité du catalogue (57 au lieu de 56). Les assertions backend et runtime ont ensuite été adaptées pour séparer les 56 entrées historiques des ajouts éditoriaux. Le nouveau HEAD doit être revalidé par les deux workflows ; aucune réussite globale n'est revendiquée à ce stade.

### Statut éditorial et technique réel

- Les 4 leçons et 4 ressources sont encore en statut éditorial draft.
- Les droits sont explicitement non confirmés ; aucune attestation n'a été fabriquée.
- Les bindings des ressources correctives n'existent pas encore, car ils doivent provenir d'une publication réelle M174. Les 24 questions sources sont donc bloquées pour soumission tant que ces bindings ne sont pas établis.
- Le lot n'a été ni soumis, ni autorisé, ni publié. Il est prêt pour une revue interne plus approfondie, puis pour la préparation des étapes M174 dès que le propriétaire aura confirmé les droits et que les ressources auront suivi le circuit de publication requis.
- Aucun contenu 5e n'a encore d'identité canonique M182 dans le catalogue applicatif. Les identifiants 5e seront créés après l'audit croisé des fichiers, la résolution des doublons et l'harmonisation des codes provisoires ; aucune référence historique ne sera réécrite.

### Prochain ordre de travail

1. Obtenir une CI verte sur le HEAD qui contient les ajustements des assertions historiques (backend et runtime).
2. Achever l'audit canonique du domaine nombres/calculs 5e : rapprochement des leçons historiques, reconstitutions, révisions et exercices ; résolution des doublons et frontières 5e/4e ; identifiants stables.
3. Ajouter les entrées canoniques 5e et préparer un premier lot M182 nombres/calculs 5e.
4. Convertir les autres domaines 5e et les parcours 6e restants en lots M182 indépendants, puis les intégrer progressivement.
5. Organiser la revue professionnelle par lot et ne permettre la publication publique qu'après validation documentée, droits confirmés et autorisation explicite.

Aucune modification de main, fusion, PR ou déploiement n'a été effectué dans cette livraison.


## 15. Synchronisation du corpus 6e/5e et compléments éditoriaux — 31 décembre 2026

- Commit e6ffd696766139f35b891d3917a4ee01f4d928f5 : synchronisation de 49 fichiers de méthode et de pédagogie depuis la branche documentaire. Les 10 différences comprennent les nouveaux référentiels/compléments et les corrections des contenus existants. Le document docs/ROADMAP.md de la branche applicative reste spécifique à cette branche et n'a pas été écrasé par la roadmap documentaire.
- Mathématiques 5e : ajout du référentiel canonique nombres/calculs ; résolution documentée des collisions NC-01 à NC-04 et F-04 ; 6 compléments de rédaction (OPS-11, REL-PLACEMENT, F-PCT, ALG-FACTORISER, ALG-PREUVE, ALG-POWERS) ; OPS-07 complété avec division euclidienne ; révisions NC03/NC05 nettoyées.
- Pensée informatique 5e : 8 sections de cours, 30 exercices, 12 automatismes, 20 QCM de révision et une évaluation sur 20 points ; ajout des paramètres/valeurs et des conjectures par algorithme/tableur ; collision historique PI06/provisoire PI-06 traitée par renommage sémantique.
- Les contenus 5e sont désormais versionnés dans la branche applicative mais ne disposent pas encore d'un lot M182 ni d'IDs canoniques applicatifs. Le domaine relatif est le prochain lot à canonicaliser après audit interne croisé.
- Le lot M182 6e reste en brouillon avec droits non confirmés et ressources correctives non liées par bindings ; aucune soumission ni publication publique n'a eu lieu.
- Les corrections de tests sur la conservation des 56 identités historiques et l'ajout de la première entrée éditoriale 6e sont en cours de validation CI. Le test de compilation M182 du lot 6e a réussi ; ne pas revendiquer une CI globale verte avant la fin du workflow HOME-NATIVE.



## 16. Synchronisation applicative du corpus pédagogique et validation CI — 31 décembre 2026

### Livraison documentaire

- Commit `acd501b9cce7c461773086ed10278a25e040c703` : synchronisation de **54 fichiers** depuis `docs/methode-production-pedagogique` vers la branche applicative, sans toucher à `main`. Les fichiers comprennent les documents de méthode, les audits, les cours/reconstitutions/révisions/évaluations 5e, les quatre cours et la cartographie 6e, les trois lots éditoriaux M182 et les deux tests d'import des lots relatifs 5e.
- Les contenus 6e et 5e sont maintenant réunis et versionnés avec le code applicatif. Cette synchronisation documentaire ne constitue ni une soumission M174, ni une autorisation de diffusion publique, ni une activation de tous les quiz dans l'interface.

### Lots M182 présents dans la branche applicative

| Lot | Leçons | Ressources | Questions de leçon | Questions de révision | Total |
|---|---:|---:|---:|---:|---:|
| Mathématiques 6e — lot 02 | 4 | 4 | 24 | 4 | 28 |
| Mathématiques 5e — relatifs lot 01 | 4 | 4 | 20 | 4 | 24 |
| Mathématiques 5e — relatifs lot 02 | 7 | 7 | 35 | 7 | 42 |
| **Total** | **15** | **15** | **79** | **15** | **94** |

### Preuves de CI sur le commit synchronisé

- Workflow « Progression and runtime hardening tests », run `53016046445` : succès ; jobs `runtime-config` et `backend-boundaries` verts.
- Workflow « HOME-NATIVE-V1 », run `53016046529` : succès ; job `validate` vert.
- Ces résultats valident les suites effectivement exécutées sur ce SHA. Ils ne remplacent pas une revue pédagogique par un professionnel, une confirmation de droits ou les autorisations nécessaires à la mise à disposition publique.

### État et prochaines étapes

- Les lots éditoriaux restent des candidats de travail ; revue professionnelle à organiser par lot, droits à confirmer et bindings des ressources correctives à créer selon le circuit M174.
- Le niveau 5e est pris en charge par la migration M181 et le catalogue de références, mais les contenus 5e restent référencés et non autorisés à la soumission publique.
- Poursuivre la conversion des domaines 5e restants et des parcours 6e en lots M182 indépendants, puis intégrer chaque lot au runtime et à l'interface avec ses propres tests.
- Maintenir une distinction explicite entre : rédigé, audit interne effectué, prêt pour revue professionnelle, validé par un professionnel, droits confirmés, autorisé, disponible en bêta privée et publié au public.

Aucune modification de `main`, fusion, PR ou déploiement n'a été effectuée.


## 17. Correction de provenance et audit interne M182 — 31 décembre 2026

- Le contrôle CI du commit précédent `0055692d02ff55a33378fc1b706d8767794f2699` est terminé avec succès : Progression/runtime run `53036480869` et HOME-NATIVE-V1 run `53036480904`.
- Synchronisation des dernières corrections depuis la branche documentaire : les deux lots relatifs 5e M182, leurs deux tests renforcés, le suivi 5e, le registre de récupération, le registre de revue professionnelle, le référentiel canonique nombres/calculs 5e, le rapport d'audit interne initial et le complément OPS-11 corrigé.
- L'audit M182 couvre trois lots (6e lot 02, 5e relatifs lots 01 et 02), soit 15 leçons, 15 ressources correctives, 79 questions de leçon et 15 questions correctives. Les 79 questions de leçon ont fait l'objet d'une vérification manuelle des réponses et corrections dans le périmètre défini par le rapport.
- Une anomalie de traçabilité a été corrigée : 22 champs de provenance des lots relatifs 5e contenaient « undefined » (8 dans le lot 01, 14 dans le lot 02). Les libellés sont reconstruits à partir des sourceIds réellement attachés ; les tests refusent désormais ces libellés défectueux.
- Cette synchronisation et les tests automatisés ne constituent pas une validation professionnelle exhaustive. Les lots restent en brouillon, droits non confirmés, bindings correctifs en attente, non soumis et non publiés.
- La branche `main` reste inchangée ; aucune fusion, PR ou déploiement n'est effectué.


## 18. Consolidation pédagogique du bloc opérations 5e — 31 décembre 2026

- Consolidation documentaire réalisée : NC-03 réunit réduction, distributivité numérique et littérale, factorisation simple, six questions, six exercices corrigés et un transfert. OPS-06 et ALG-FACTORISER sont des renvois, sans ID distinct. OPS-05 est recentré sur le vocabulaire ; OPS-07 porte multiples/diviseurs, quotient/reste euclidien et factorisation simple d'entiers.
- Les correspondances NC42–NC45 vers PI-01/PI-02/PI-04/PI-05/PI-REPETITION-FIXE sont documentées ; la couverture exacte des exercices reste à confirmer dans l'audit pédagogique croisé.
- La source OPS comporte 35 questions de leçon après fusion (OPS-01 à OPS-05, OPS-07 à OPS-11). Le lot M182 OPS importe les 35 questions et ajoute 10 questions correctives, soit 45 questions.
- Le lot comprend 10 leçons autonomes et 10 ressources correctives. Les IDs sont déterministes et enregistrés dans le catalogue runtime par la mise à jour suivante.
- Le test `backend/test/m182-real-corpus-5e-operations.test.js` vérifie compilation, IDs, 20 candidats, 45 questions, unicité des IDs, provenance, bindings manquants et absence de soumission/publication.
- Statut : premier contrôle arithmétique favorable ; audit pédagogique exhaustif, revue professionnelle, droits et bindings restent en attente. Aucun contenu n'est soumis ou publié.
- La CI précédente sur le commit `596bd8c6a150885250b8823de0f936d9a84b1709` était verte ; la mise à jour courante déclenche une nouvelle CI.


## 19. Lot M182 fractions et calcul littéral 5e — 31 décembre 2026

- Candidat synchronisé : `docs/editorial/batches/MATHS-5E-FRACTIONS-LITTERAL-LOT01.json` — 16 leçons, 16 ressources correctives, 134 questions de leçon et 16 questions correctives (150 questions, 530 choix).
- Les 16 IDs canoniques sont enregistrés dans le catalogue backend. Le catalogue comprend désormais 37 leçons 5e et 94 leçons au total.
- Le test `backend/test/m182-real-corpus-5e-fractions-litteral.test.js` vérifie compilation, IDs, 32 candidats, 92 questions, unicité des IDs, provenance, bindings manquants et absence de soumission/publication.
- Le workflow backend inclut ce test avec les autres lots M182 ; la version enrichie à 134 questions de leçon passe 54/54 tests backend/runtime. Le workflow HOME-NATIVE-V1 run `53045101755` est entièrement vert sur ce commit : L1, Chromium L2, L3 réels, backend/application intégrés et suites M166/M169/M174/M175/M177/M178/M180.
- Statut : brouillon, droits non confirmés, 134 bindings correctifs manquants, revue professionnelle en attente, aucune soumission ni publication.


## 29. Lot M182 opérations et calculs 5e — 1er janvier 2027

- Synchronisation de 12 fichiers depuis la branche documentaire, commit `5d139e1b3393eeaa04d2fbac750765c72bd16e60` : lot JSON, test automatisé, sources pédagogiques consolidées, référentiel canonique, audits et registres de suivi/revue.
- Lot : 10 leçons autonomes, 10 ressources de remédiation, 35 questions de leçon et 10 questions correctives.
- Premier audit interne : structure et 45 questions contrôlées ; aucun défaut de calcul ou réponse correcte contradictoire détecté dans ce passage. Rapport `docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-LOT-OPERATIONS-M182-5E.md`.
- Test ajouté : `backend/test/m182-real-corpus-5e-operations.test.js`. Les deux workflows CI doivent réussir sur le HEAD final avant de conclure à l'intégration technique.
- Statut pédagogique : `draft`, droits non confirmés, bindings correctifs en attente, audit pédagogique exhaustif et revue professionnelle en attente. Aucun contenu soumis ou publié.
- `main` reste inchangé.

## 30. Mise à jour de pilotage — 1er janvier 2027

### État technique de l'application

Les PR techniques restent des propositions non fusionnées. Aucune fusion ni aucun déploiement n'est autorisé par cette mise à jour.

| Chantier | Référence vérifiée | État au 1er janvier 2027 | Prochaine action |
|---|---|---|---|
| M183 | PR #69 | Ouverte, non fusionnée | Poursuivre la validation de l'opérationnalisation et vérifier les preuves sur le HEAD exact. |
| M184 | PR #70 | Ouverte, non fusionnée | Terminer les scénarios de suppression de profil et les tests dépendants, notamment le scénario I signalé dans le suivi M187. |
| M185 / M187 | PR #71, branche `vibe/m185-offline-c4823e`, HEAD M187 communiqué `47e6564fb827dc1a058824a86215f62289ac7bc6` | Tests de non-régression principaux réussis ; M187 reste NON TERMINÉE | Obtenir la validation réelle du fournisseur IA et du build Cloudflare ; clarifier le périmètre produit « sans iframe » ; résoudre la dépendance M184. |
| M188 | PR #73, branche `vibe/m188-operational-47ef92`, HEAD `5e26793c84e598a7e26b111402796ff60bebf768` | L1/L2/L3 réussis sur le périmètre documenté ; deux blocages externes persistent | M189 doit prouver une génération avec fournisseur IA réel et un build Cloudflare réussi ; sécuriser les logs CI et vérifier l'exposition potentielle de variables. |
| Consolidation nombres/calculs 5e | PR #72, branche documentaire | Brouillon ouvert, non fusionné | Continuer la contre-vérification du corpus et maintenir les statuts de validation explicites. |
| Géométrie 5e | PR #74, branche `docs/maths-5e-geometry-figures-assessment-20270101` | Brouillon ouvert, non fusionné ; évaluation 20 points et premières planches SVG ajoutées | Vérifier les SVG géométriquement, enrichir les exercices réellement manquants et compléter la revue disciplinaire. |

**Règle de lecture CI :** les tests M168 sur fournisseur simulé ne valent pas une validation IA externe. Les tests Chromium/L3 réussis en CI ne valent pas une validation Cloudflare de production. Les statuts « testés » restent limités au périmètre et au SHA explicitement documentés dans chaque rapport.

### État pédagogique et ordre de travail

Le chantier pédagogique avance en parallèle de l'opérationnalisation technique ; il ne doit pas attendre la fin de M189.

1. **Mathématiques 5e — terminer le socle complet.** Les 37 leçons canoniques nombres/calculs et leurs quatre lots structurés existent ; les 260 questions principales ont passé un contrôle structurel, mais les audits disciplinaires et la revue exhaustive des distracteurs/corrigés ne sont pas clos. Géométrie et grandeurs disposent de sources substantielles, mais les supports visuels et certains exercices progressifs manquent encore. Statistiques/probabilités, proportionnalité/fonctions et pensée informatique doivent être harmonisés dans le registre global. Les évaluations structurées restent à compléter.
2. **Géométrie/grandeurs 5e.** Vérifier les planches SVG ajoutées dans PR #74 ; ajouter une progression d'aires de figures composées sans doublonner GEO-95 ; finaliser les représentations solides (vues, perspectives, patrons) et les figures de triangles/quadrilatères. Refaire une contre-vérification ciblée de GM-01 à GM-08 après les corrections M169 ; ne pas réécrire les huit leçons.
3. **Consolidation nombres/calculs 5e.** Reprendre les frontières de programme, les fusions et les doublons, puis contrôler les exercices, révisions, problèmes et évaluations en reliant chaque item à un attendu officiel.
4. **Mathématiques 6e.** Après clôture du socle 5e, effectuer la revue croisée 6e/5e prévue : conformité au BO 2025, progressivité, doublons, frontières de cycle et corrections. Les quatre cours et 24 questions du lot 02 restent des brouillons incomplets ; ne pas les présenter comme un corpus 6e achevé.
5. **Intégration pédagogique applicative.** Récupérer les vrais identifiants de publication M174 pour les `quizId`/`quizVersion` et compléter les `resourceBindings` M180 manquants (284 références recensées pour les lots 5e/6e concernés). Ne jamais inventer ces identifiants. Soumettre les lots à la curation seulement après contrôles et droits confirmés.
6. **Revue professionnelle et publication.** Préparer des dossiers par lot ; la validation interne ne remplace pas la revue d'un professionnel de l'enseignement. Aucun lot ne devient public sans validation documentée, droits confirmés et autorisation explicite.

### Jalons et critères de clôture

- **M189 technique :** fournisseur IA externe réellement exercé, build Cloudflare réellement réussi, logs sans secrets et non-régression sur le HEAD final. Si l'accès externe manque, le statut reste bloqué.
- **Maths 5e complète en interne :** toutes les leçons, exercices, problèmes, révisions et évaluations reliés au programme ; corrigés recalculés ; doublons résolus ; figures vérifiées ; anomalies restantes consignées. Cela ne vaut pas validation enseignante.
- **Maths 6e revue croisée :** seulement après stabilisation du socle 5e, sans retarder les tests techniques de l'application.
- **Bêta familiale :** ne pas la déclarer prête sur la seule base de CI ; elle exige les parcours réels famille/appareils, la récupération/restauration, les contrôles de confidentialité et des tests sur appareils représentatifs.

Cette mise à jour est documentaire : elle ne modifie ni `main`, ni `preserved/`, ni les branches Vibe. Les PR #69 à #73 restent hors de cette branche de travail.
