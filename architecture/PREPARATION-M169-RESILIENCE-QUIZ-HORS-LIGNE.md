# M169 — Résilience d'un quiz en cours hors ligne (préparation post-M168)

Date : 2026-12-29  
Statut : préparation technique ciblée, non normative ; aucun code applicatif modifié, aucun test supplémentaire exécuté par ChatGPT.  
Baseline exacte : M168 `feature/m168-ai-reliability-20261228`, HEAD `0aa53ce5fb3f3317887c838d9dcfc54938880ae7`, parent M167 `4bf42f48173725ec19259583e4eeb07b5c51435b`.  
Branche de préparation : `prep/m169-after-m168-20261229`, créée directement depuis le HEAD M168.  
Cette préparation ne constitue pas une mission de développement lancée.

## 1. Objectif M169

Fermer le trou de preuve entre les parcours M164 et M166 : perte réelle de connectivité **au milieu d'un quiz**, plusieurs réponses données hors ligne, sauvegarde locale fidèle, retour réseau, reprise/synchronisation sans perte ni doublon.

M169 n'est pas une refonte générale du mode hors ligne. Elle doit d'abord établir le comportement réel sur la baseline M168, puis corriger uniquement les défauts reproductibles qui empêchent la promesse de sauvegarde/reprise déjà spécifiée.

## 2. Baseline M168 relue

M168 est une livraison technique validée sur son HEAD final. Les fichiers suivants ont été consultés pour préparer M169 :

- `runtime/src/quiz-session.js` : store de session par profil, copie locale immédiate, document distant `session-quiz`, file d'écriture sérialisée, comparaison des horodatages, CAS et marqueur `cleared`.
- `runtime/src/session-protocol.js` : validation stricte du snapshot, profil, quiz, réponses, score et index de question.
- `runtime-app/src/main.js` : `enterChildSpace` restaure la session avec `session.resume()`, démarre la synchronisation des complétions en attente et la réconciliation IA M168. Le bootstrap `boot()` charge d'abord le runtime-config, crée le runtime, puis vérifie la session et charge la famille.
- `runtime/src/api-client.js` : les erreurs réseau deviennent `NETWORK_UNAVAILABLE` et les requêtes acceptent un `AbortSignal`.
- `runtime-app/test/m164-session.e2e.test.js` : tests Chromium L2 de reprise et sauvegarde locale.
- `runtime-app/test/integrated/m166.e2e.test.js` : tests Chromium + backend HTTP + GoTrue + PostgreSQL réels, dont complétion hors ligne.
- `runtime-app/test/integrated/m168.e2e.test.js` : test de la génération IA M168 et de son comportement hors ligne ; ce n'est pas un test de progression du quiz hors ligne.

M168 a ajouté la réconciliation de génération IA dans le shell, mais n'a pas remplacé le contrat de session M164 ni le store `quiz-session`. Les tests M164/M166 restent les références de non-régression à rejouer.

## 3. Couverture existante et limites précises

### M164 — L2 Chromium

Le scénario « interruption réseau » bloque les routes des documents profil, répond à Q1, vérifie la copie locale à Q2, recharge et reprend, puis resynchronise. Il ne coupe pas réellement tout le réseau du contexte Chromium : configuration, Auth et shell restent accessibles. Il prouve donc la tolérance à l'indisponibilité des documents, pas une coupure réseau générale.

### M166 — L3 intégré réel

Le scénario E2E-4 utilise `context.setOffline(true)` juste avant la complétion. Il vérifie zéro tentative SQL pendant la coupure, la présence d'une opération IndexedDB en attente, puis une seule tentative/récompense après reconnexion. Il ne coupe pas le réseau au milieu du quiz et ne vérifie pas plusieurs réponses hors ligne.

### M168 — E2E intégré IA

Le scénario hors ligne concerne la création IA : message enfant, puis réessai après retour réseau. Il ne couvre pas la sauvegarde des réponses et de la question courante d'un quiz déjà ouvert.

### Rechargement complet sans réseau

Aucun service worker ni mécanisme équivalent de cache offline du shell n'a été identifié dans le bootstrap actuel. `boot()` attend `loadRuntimeConfig()` avant de créer le runtime et de rendre les écrans. Les tests précédents ne démontrent donc pas que le shell, le runtime et l'iframe peuvent être rechargés sans réseau.

Il faut séparer explicitement :
1. API indisponible mais shell déjà chargé ;
2. perte réelle de réseau après ouverture, ressources déjà en mémoire ;
3. rechargement complet du shell alors que le navigateur est offline.

La persistance d'une session dans IndexedDB/localStorage ne prouve pas la disponibilité des ressources applicatives. Ne pas annoncer un support PWA/offline complet sans preuve.

## 4. Périmètre recommandé pour le développement

### Priorité P0 — parcours intégré « mid-quiz offline »

Ajouter un scénario E2E réel, basé sur M166, qui :

1. crée une famille et un profil via les vrais parcours Auth/UI ;
2. utilise un quiz déterministe seedé côté PostgreSQL et affiché par le vrai jeu iframe ;
3. démarre le quiz avec le réseau disponible ;
4. coupe réellement le réseau du contexte Chromium au milieu du quiz via `context.setOffline(true)` ;
5. répond à au moins deux questions supplémentaires et vérifie que l'index, les réponses et le score progressent localement ;
6. vérifie pendant la coupure qu'aucune écriture session/document, tentative, récompense ou mutation serveur ne réussit ;
7. rétablit le réseau et vérifie la resynchronisation du snapshot de session au bon profil ;
8. recharge alors que le réseau est revenu, reprend à la question exacte sans rejouer les réponses ;
9. termine le quiz et vérifie une seule tentative, une seule complétion logique et les récompenses attendues ;
10. recharge une dernière fois et vérifie qu'une session terminée n'est pas ressuscitée.

Ne pas utiliser `page.route` pour simuler l'indisponibilité réseau dans ce scénario P0 : le test doit utiliser le mode offline réel de Chromium. Les routes de diagnostic peuvent rester dans des tests unitaires/L2 séparés.

### Priorité P1 — complétion entièrement hors ligne

Réutiliser/étendre le scénario M166 existant sans le dupliquer inutilement : démarrer et progresser dans le quiz, couper le réseau avant la dernière réponse, terminer hors ligne, vérifier l'outbox durable et zéro écriture SQL, rétablir le réseau, puis vérifier une seule tentative/récompense. Le but est de vérifier que la session locale terminée et l'outbox de complétion restent cohérentes ensemble.

### Rechargement alors que le navigateur est toujours offline

Le tester séparément comme diagnostic de capacité. Si le shell échoue à se recharger faute de ressources/configuration, consigner le résultat et la limite exacte. Ce n'est pas un critère bloquant P0 et ne doit pas être « corrigé » par des routes Playwright encore accessibles.

Aucune introduction de service worker, PWA, cache applicatif ou changement d'architecture de bootstrap dans M169 sans constat précis, conception dédiée et autorisation de périmètre.

## 5. Contrats et invariants à protéger

- Le snapshot de session appartient toujours au profil d'origine ; aucune session ne peut être présentée ou synchronisée pour un autre profil.
- La copie locale doit être enregistrée avant toute tentative de synchronisation distante.
- Les réponses déjà validées, l'index courant et le score doivent être restaurés à l'identique.
- Un snapshot distant plus récent ne doit jamais être écrasé par une copie locale obsolète ; conserver le CAS et la règle de révision.
- Une session `cleared` ou abandonnée ne doit jamais ressusciter, même après reconnexion ou reload.
- Une coupure réseau ne doit créer aucune tentative/récompense serveur ; la complétion différée doit rester idempotente.
- Après reconnexion, une seule complétion, tentative et attribution de récompense doivent être visibles en SQL.
- La reprise ne doit jamais contourner le PIN, l'authentification parentale, l'enrôlement appareil ou les frontières famille/profil.
- Les changements M168 de génération IA, de quota et de récupération IA ne doivent pas être régressés.

## 6. Matrice de preuve attendue

### L1 — logique/persistance

- Snapshot complet sérialisé/désérialisé ; index, réponses et score exacts.
- Snapshot corrompu, incomplet, version inconnue ou d'un autre profil refusé.
- Session `cleared`/abandonnée jamais restaurée.
- Écritures sérialisées et CAS préservés en cas de conflits.
- Une session active locale reste disponible si la requête distante échoue avec `NETWORK_UNAVAILABLE`.

### L2 — Chromium

- Mode offline réel après chargement de l'application.
- Plusieurs réponses et snapshots locaux pendant la coupure.
- Reconnexion puis rechargement/résolution fidèle de la session.
- Aucun doublon après reprise.
- Diagnostic distinct du reload complet encore offline.
- Régression M164 complète.

### L3 — intégré réel

- Chromium + shell + iframe + runtime + backend HTTP + GoTrue + PostgreSQL réels.
- Mode offline réel du contexte navigateur, sans mock Auth/API/backend.
- SQL vérifiant l'absence d'écriture pendant la coupure, puis unicité de tentative/récompense après reconnexion.
- Régression des scénarios M166 et M168.
- Aucun fournisseur IA réel, aucune clé réelle, aucun appel externe ni dépense.

## 7. Critères d'acceptation et rapport

M169 est acceptable si :
- le parcours P0 est reproductible en CI ;
- aucune réponse n'est perdue sur le parcours pris en charge ;
- la progression et le score sont fidèlement restaurés ;
- aucune écriture serveur ne se produit pendant le mode offline ;
- une seule complétion/tentative/récompense est créée après reconnexion ;
- l'isolation profil/famille et les règles PIN restent intactes ;
- les tests M164, M166 et M168 passent sans affaiblissement d'assertions ;
- le rechargement complet encore offline est décrit honnêtement comme pris en charge ou non pris en charge.

Le rapport final doit préciser pour chaque scénario : niveau L1/L2/L3, service réel ou simulé, mécanisme de coupure, étapes exactes, preuves SQL/IndexedDB, nombres de tests, SHA de code, SHA final, parent, run CI final et limites restantes.

## 8. Gouvernance

- Branche de développement dédiée créée depuis le HEAD M168 exact ; ne pas modifier la branche M168.
- Aucun changement sur `main`, `preserved/` ou les sources legacy historiques hors correctifs strictement nécessaires et additifs.
- Aucun merge/PR, déploiement, service externe, secret réel, appel IA réel ou dépense.
- Pas de service worker/PWA ni de refonte offline générale dans ce périmètre.
- Ne pas affaiblir les tests existants pour obtenir un vert ; expliquer tout ajustement de déterminisme.
- Une seule mission Vibe active à la fois ; rapport final attendu avant validation et suite.

## 9. Verdict préparatoire

Les briques de sauvegarde locale, de reprise fidèle, d'outbox et de synchronisation existent déjà. Le manque principal est un parcours intégré qui coupe réellement le réseau **pendant** le quiz et observe plusieurs réponses avant reconnexion.

Le rechargement complet lorsque le navigateur est toujours offline est un sujet différent : le bootstrap actuel ne démontre pas que les ressources du shell sont disponibles sans réseau. M169 doit mesurer cette limite, pas promettre ni construire implicitement une PWA.

**M169 doit fermer le trou de preuve mid-quiz avec des changements ciblés, pas devenir une refonte générale du mode hors ligne.**
