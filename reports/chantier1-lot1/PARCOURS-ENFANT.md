# Chantier 1 / Lot 1 — Cartographie du parcours enfant

## Statut

Ce document cartographie le parcours sur la base initiale `98a0f242be4699320b7ccece4c16affaee8152c2` et les corrections ciblées du lot. Les commits distants `b571a31` et `83b24f5`, sans chevauchement avec ce lot, ont été intégrés par fast-forward avant livraison. Il ne déclare pas le parcours enfant terminé : aucune leçon pédagogique réelle n’a été validée et publiée pendant ce lot.

## 1. Parcours et responsabilité des composants

| Étape | Composant réellement utilisé | Source de données | Comportement et erreurs | Couverture et fixtures |
|---|---|---|---|---|
| Profil | `openProfileFlow`, `renderPinEntry`, `enterChildSpace` dans `runtime-app/src/main.js` | `familySnapshot.data.profiles`, Auth Supabase, profils PostgreSQL | Profil actif et PIN vérifié ; refus d’un profil inactif, d’un PIN faux ou d’une ouverture obsolète après changement de profil | `pin.e2e.test.js`, `home-native.e2e.test.js`, M166/M170 ; monde simulé en L2, Auth et PostgreSQL réels en intégré |
| Accueil enfant | Shell natif, `renderNativeContent`, `nativeProjectionPanel` | `getProfileSnapshot(..., "m153")`, `getProfileDocuments`, caches préfixés par profil | États `loading`, `fresh`, `cache`, `unavailable` distingués ; aucune valeur locale présentée comme certifiée | `home-native.e2e.test.js:302,598`, `m165-progression.e2e.test.js`, M166 ; routes simulées en L2, snapshot réel en intégré |
| Catalogue niveau → matière → chapitre → leçon | `mountNativeCatalogue`, `buildCatalogueNavigationModel`, `mountNativeCatalogueNavigation`, `catalogue-hierarchy-view.js` | `getProfileCatalogue` ; `LESSON_CATALOGUE` filtré par le niveau serveur du profil ; cache des seules leçons | Catalogue vide honnête, Entrée invalide refusée, réseau sans cache sans leçon inventée | Tests unitaires de navigation, `home-native.e2e.test.js:329-388`, M175 ; catalogue simulé en L2, endpoint réel en intégré |
| Association leçon → quiz autorisé | `resolveCatalogueLessonQuizzes`, `normalizeCatalogueQuizzesResponse` | `getProfileCatalogueQuizzes` ; `listCatalogueAuthorizedQuizzes` et validations actives PostgreSQL | Association exacte par profil/leçon/métadonnées ; refus des conflits, doublons, contenu non publié ou révoqué ; aucune autorisation officielle en cache | `m173`, `m174`, `m175` L3, `home-native.e2e.test.js:408-516`, `child-path.e2e.test.js` |
| Quiz privés « Mes quiz » | `normalizeQuizDocuments`, `nativeQuizButton` | Documents du profil et versions immuables `quiz_versions` ; cache privé explicitement étiqueté | Documents illisibles ignorés sans suppression ; isolation par profil ; reprise hors ligne privée conservée | `home-native.e2e.test.js:430,516`, M166, nouveau `child-path.e2e.test.js` |
| Lancement et iframe | `startNativeQuiz`, protocole `session-protocol.js`, `ensureNativeIframe`, `play` dans `legacy/index.html` | Quiz privé validé ou quiz officiel fraîchement revalidé par `quizId + quizVersion` | Messages same-origin et profil vérifiés ; refus d’un quiz invalide, non autorisé ou impossible à revalider ; pas d’iframe dans ces cas | `home-native.e2e.test.js`, M175, nouveau `child-path.e2e.test.js` |
| Réponses et correction | `play` dans `legacy/index.html`, messages `STATE` | Index de choix du quiz immuable ; `why` et `tip` du contenu | Choix unique, score projeté des réponses, bonne réponse et explication affichées ; explication et astuce après réponse incorrecte | `m163-game.e2e.test.js`, M164 ; nouveau test intégré avec deux réponses incorrectes et explications vérifiées |
| Interruption et reprise | `createQuizSessionStore`, `pauseNativeGame`, `restoreAuthorizedOfficialSession` | Copie locale et document `session-quiz` avec CAS ; catalogue frais obligatoire pour une reprise officielle | Reprise à la question et aux réponses exactes ; contenu officiel frais utilisé et score recalculé ; session masquée si réseau indisponible et fermée si révoquée | M164/M169, tests de concurrence de session, nouveau `child-path.e2e.test.js` |
| Fin, résultat et sauvegarde | `end` dans le moteur historique, `claude-compat.completeQuiz`, `OfflineQuizCompletionCore`, `backend/src/completions.js` | Réponses et version immuable ; calcul du résultat côté serveur ; outbox durable hors ligne | Tentative et reçu idempotents ; résultat serveur ou statut `pending`/`conflict` honnête ; refus d’une version absente ou révoquée | M163, M166, M169, M175, nouveau `child-path.e2e.test.js` |
| Progression certifiée | `backend/src/progression.js`, `buildProfileSnapshots`, `validateCertifiedProgression` | `attempts`, `reward_events`, `profile_badges`, `profile_aggregates` et métadonnées immuables | Historique immutable, meilleur pourcentage conservé, seuils de leçon inchangés ; la répétition incrémente les tentatives sans franchir artificiellement les seuils | Tests unitaires de progression, M165/M166, nouveau test avec scores `2, 0, 2` et seuils 4/6 non franchis |
| Révocation et hors ligne | `listAuthorizedRecords`, `getCatalogueOfficialQuizForCompletion`, revalidation native | Registre officiel et validations courantes, verrouillés à la complétion | Variante entière masquée dès qu’une question n’est plus valide ; nouvelle complétion refusée ; historique conservé ; reprise officielle fermée | M173/M174/M175 et nouveau `child-path.e2e.test.js` |

## 2. Raccordements défectueux démontrés avant correction

### Copie privée d’un contenu officiel

Après une tentative, le moteur historique appelait `store(quiz)` pour conserver `best`. Pour un quiz officiel, le pont tentait une mise à jour de métadonnées dans le registre privé, qui échouait, puis une opération IndexedDB `pending` conservait le quiz complet.

Preuves avant correction :

- L3 M175 : `putProfileDocument` acceptait une copie directe d’un quiz `catalogue-` au lieu de la refuser (`Missing expected rejection`).
- Chromium M175 : une opération `pending` avec `documentId: catalogue-...` était présente dans IndexedDB.

Corrections :

- le moteur ne stocke plus un quiz officiel dans les documents privés ;
- le pont runtime refuse ces écritures ;
- `putProfileDocument` répond `403 CATALOGUE_IDENTITY_RESERVED` pour une copie privée ;
- le document technique `session-quiz` reste autorisé pour la reprise, sans permettre un document de quiz privé.

### Autorisation présumée au lieu d’être revalidée

Un bouton ou une session officielle pouvait être utilisé à partir de la dernière réponse catalogue reçue, sans nouvelle preuve au moment du lancement ou de la reprise.

Corrections :

- tout lancement et toute reprise officielle demande une réponse fraîche ;
- l’identifiant et la version doivent correspondre exactement à une entrée autorisée unique ;
- le contenu frais remplace le contenu de la session et le score est recalculé ;
- l’identifiant `catalogue-` ou le scope `official` suffit à imposer cette revalidation, même si l’autre marqueur, `quizType` ou `train` a été retiré ;
- une session locale à l’énoncé altéré et privé de ces marqueurs est remplacée par le contenu officiel frais à la reprise, comme le prouve le test Chromium ;
- une réponse indisponible masque la reprise sans effacer la session ; une révocation confirmée la ferme ;
- les tentatives et progressions historiques ne sont pas supprimées.

## 3. Mocks et fixtures : distinction explicite

- `home-native.e2e.test.js` intercepte les routes Auth/API avec `makeWorld` : preuve L2 de l’interface, pas preuve backend réelle.
- `m163-game.e2e.test.js` utilise un monde simulé et une complétion hors ligne simulée.
- M166 utilise de vraies routes, Auth, PostgreSQL et Chromium, mais certaines fixtures photo sont insérées directement en SQL.
- M175 publie une fixture synthétique par le processus curateur dans une stack jetable. Cette fixture ne valide aucun contenu pédagogique réel.
- Le nouveau `child-path.e2e.test.js` n’intercepte aucun appel Auth/API applicatif :
  - le quiz privé est une fixture clairement marquée, publiée par `publishQuizVersion` puis `putProfileDocument`, donc avec les vraies structures `quiz_versions` et `profile_documents` ;
  - deux variantes synthétiques M175 servent uniquement aux tests d’autorisation et de révocation ;
  - Auth, backend HTTP, PostgreSQL, Chromium, IndexedDB et localStorage sont réels dans la stack jetable.

Aucune donnée de famille réelle n’est utilisée. Aucune fixture n’est copiée dans un contenu de production.

## 4. Comportements démontrés par le nouveau test intégré

- lancement d’un quiz privé publié par les routes réelles ;
- refus d’une complétion pour un quiz inexistant ou non autorisé ;
- réponse incorrecte avec explication spécifique ;
- interruption, rechargement et reprise à la question exacte ;
- fin et sauvegarde de trois tentatives avec scores `2, 0, 2` ;
- conservation du premier résultat et du meilleur pourcentage ;
- trois tentatives sans franchir les seuils de leçon 4/6 par simple répétition ;
- lancement officiel revalidé puis refus sur un bouton devenu obsolète après révocation ;
- refus de reprise officielle hors ligne ;
- reprise officielle en ligne après rétablissement du réseau ;
- refus d’utiliser une session officielle altérée dont les marqueurs ont été retirés : seul le contenu frais est affiché ;
- fermeture de la session après révocation et absence du quiz dans le catalogue et « Mes quiz » ;
- absence de document privé ou d’opération IndexedDB copiant le quiz officiel ;
- conservation des tentatives historiques et absence d’appel IA.

## 5. Limites restantes

- Aucune vraie leçon pédagogique validée et autorisée n’est disponible : le parcours officiel réel avec du contenu pédagogique approuvé reste à prouver après revue humaine et autorisation des droits.
- La révocation n’est pas poussée en temps réel dans une iframe déjà ouverte. Les lancements, reprises, rafraîchissements et complétions sont revalidés ; une activité déjà affichée peut continuer jusqu’à son prochain contrôle, et le backend refuse sa complétion si l’autorisation a disparu.
- La création de quiz par photo/IA n’est pas couverte par ce lot et reste hors de son périmètre.
- Les preuves navigateur utilisent des contextes Chromium jetables, pas des appareils physiques ni de vraies familles.
- Une coupure survenant pendant un quiz officiel déjà autorisé peut laisser une complétion locale `pending` honnêtement étiquetée ; le serveur revalide l’autorisation lors de la synchronisation.

## 6. Vérifications locales finales

Les commandes ont été exécutées sur la branche existante avec Node.js 22, Chromium, les routes HTTP/Auth et une stack Supabase/PostgreSQL native limitée à `127.0.0.1`.

| Niveau | Résultat |
|---|---|
| Backend L1, `npm run test:unit` | 175 réussites, 0 échec |
| Runtime L1, tous `test/*.test.js` et le test offline M153 | 146 réussites, 0 échec |
| Application L1, `test/unit/*.test.js` | 47 réussites, 0 échec |
| Chromium L2 applicable du workflow, hors `p9-r2-photo.e2e.test.js` explicitement exclu par la CI | 86 réussites, 0 échec |
| L3 M160, M163, M164, M165, M165.1, M165.1.1, M168, M170-B1, M172, M173, M174 et M175 | 81 réussites, 0 échec, 1 skip préexistant M170-B1 `AUTOCONFIRM` |
| Intégré M166 | 6 réussites, 0 échec |
| Intégré M169 | 6 réussites, 0 échec |
| Intégré M174 | 7 réussites, 0 échec |
| Intégré M175 | 6 réussites, 0 échec |
| Intégré Child Path, base vierge | 5 réussites, 0 échec |

Le build Vite, les vérifications syntaxiques des fichiers modifiés et des quatre scripts inline du legacy, `backend npm run check`, `runtime npm run check` et `git diff --check` ont également réussi. La matrice intégrée finale a été rejouée après réinitialisation de la base jetable, car M166 utilise des identifiants UI fixes non rejouables sur une base déjà peuplée.

## Conclusion

Le lot corrige des ruptures techniques précises et ajoute des preuves intégrées sur les structures de production. Il ne transforme pas les fixtures en contenu réel et ne déclare ni la leçon M175 validée ni le parcours enfant globalement terminé.
