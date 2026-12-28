# Préparation M169 — Résilience d'un quiz en cours hors ligne

Date : 2026-12-28  
Statut : préparation ciblée, non normative ; aucun code applicatif modifié, aucun test supplémentaire exécuté.  
Baseline d'observation : M167 `4bf42f48173725ec19259583e4eeb07b5c51435b`.  
Cette préparation devra être rebasée/revalidée après M168 avant toute mission de développement.

## 1. Pourquoi ce chantier

M164 prouve la sauvegarde et la reprise de session, y compris un scénario L2 où les routes de documents sont indisponibles, la page est rechargée, la session locale est reprise, puis resynchronisée.

M166 prouve un scénario L3 avec réseau navigateur réellement coupé au moment de la complétion : aucune écriture serveur pendant la coupure, outbox IndexedDB durable, puis une seule tentative/récompense après retour réseau.

Ces preuves sont utiles mais ne couvrent pas encore le même scénario : **perte réelle de connectivité pendant un quiz, progression de plusieurs questions hors ligne, fermeture/rechargement, reprise hors ligne, puis synchronisation unique**.

## 2. Couverture existante vérifiée dans le code

### M164 — L2 Chromium

Fichier : `runtime-app/test/m164-session.e2e.test.js`.

Le test « interruption réseau : sauvegarde locale, rechargement, reprise hors ligne puis resynchronisation » :
- démarre un quiz et répond à Q1 ;
- intercepte les routes `/profiles/*/documents**` pour les faire échouer ;
- vérifie que la session locale indique Q2 ;
- recharge la page alors que les routes de documents restent bloquées ;
- reprend le quiz à Q2 ;
- retire l'interception, répond à la suite et vérifie une seule opération de complétion.

Limite : ce test simule l'indisponibilité des endpoints documents, pas une coupure réseau générale du contexte Chromium. Les routes Auth, configuration et shell ne sont pas toutes soumises à une indisponibilité réelle.

### M166 — L3 intégré

Fichier : `runtime-app/test/integrated/m166.e2e.test.js`.

Le test « M166 E2E-4 : hors ligne réel » :
- répond aux questions en ligne ;
- appelle `context.setOffline(true)` juste avant la fin ;
- termine le quiz hors ligne ;
- vérifie l'absence de tentative SQL et la présence d'une opération IndexedDB en attente ;
- remet le réseau, attend la synchronisation, et vérifie une seule tentative et une seule récompense.

Limite : la coupure intervient à la complétion, pas au milieu du quiz. Le parcours ne prouve donc pas encore plusieurs réponses et une reprise après rechargement pendant une coupure réseau générale.

### Contrat de session M164

Fichier : `runtime/src/session-protocol.js`.

Le snapshot actif contient le quiz complet, la question courante, le score et toutes les réponses. La validation du snapshot est stricte et permet une restauration fidèle sans télécharger les questions à nouveau. C'est une bonne base pour le parcours hors ligne.

## 3. Distinctions à préserver dans les prochains tests

Ne pas confondre ces trois situations :

1. **API indisponible, application encore accessible** : la page et les ressources statiques chargent, mais les appels backend échouent.
2. **Perte de réseau après ouverture de l'application** : les ressources déjà chargées restent en mémoire, le navigateur est offline, les appels réseau échouent.
3. **Rechargement complet en mode offline** : le navigateur doit retrouver le shell, le runtime et le jeu sans réseau. Cela suppose un mécanisme de cache/offline des ressources statiques (service worker ou mécanisme équivalent) qui n'est pas démontré par M164/M166.

Ne pas prétendre que le cas 3 est couvert simplement parce que le quiz et son snapshot sont présents dans IndexedDB/localStorage. La persistance des données et la disponibilité des ressources applicatives sont deux propriétés distinctes.

## 4. Audit ciblé à faire avant implémentation

Sur la baseline M168 acceptée, identifier :
- la stratégie de mise en cache des ressources statiques et la présence éventuelle d'un service worker ;
- la persistance du runtime-config et sa disponibilité hors ligne ;
- les conditions de bootstrap du shell et d'accès à l'espace enfant sans requête réseau ;
- la source de vérité de la session active : copie locale, document serveur et outbox ;
- la manière dont la reconnexion déclenche la synchronisation ;
- le traitement d'un conflit de révision ou d'un snapshot serveur plus récent ;
- le comportement lorsque le parent n'est plus authentifié hors ligne ;
- les limites de durée de conservation et de taille de session locale.

Aucune hypothèse de service worker, de PWA ou de support offline complet ne doit être introduite sans preuve dans le code actuel.

## 5. Matrice de tests proposée

### L1 — logique et persistance

- Snapshot complet sérialisé/désérialisé avec toutes les réponses et le bon index.
- Rejet d'un snapshot tronqué, corrompu, d'un autre profil ou d'une version inconnue.
- Une session `cleared` ou abandonnée ne ressuscite jamais.
- Rejeu idempotent des écritures de session et gestion des conflits CAS.
- Redémarrage/recréation du store local : état de session cohérent.

### L2 — Chromium

- Couper le réseau au milieu du quiz, répondre à plusieurs questions, vérifier la progression locale après chaque réponse.
- Recharger alors que le navigateur reste offline : distinguer échec du shell et reprise réussie depuis les ressources locales.
- Si le shell ne peut pas se recharger offline, documenter précisément la limite ; ne pas la masquer avec des routes Playwright encore accessibles.
- Si le shell peut se recharger offline, vérifier Q courante, réponses, score, profil et quiz exacts.
- Rétablir le réseau et vérifier la resynchronisation sans doublon.
- Recharger à nouveau après synchronisation et vérifier qu'aucune session active n'est recréée.
- Changer de profil hors ligne : ne jamais exposer la session du profil précédent.

### L3 — Chromium + backend HTTP + GoTrue + PostgreSQL réels

- Commencer un quiz seedé, couper réellement le réseau au milieu, répondre à plusieurs questions et vérifier zéro écriture serveur pendant la coupure.
- Recharger offline uniquement si le mécanisme de cache des ressources le permet.
- Revenir en ligne et vérifier la session persistée, la complétion unique, la tentative unique et les récompenses uniques.
- Injecter une réponse réseau perdue ou un conflit contrôlé et vérifier le comportement de réconciliation.
- Redémarrer le backend pendant que la session est en attente ; vérifier la reprise après retour du service.
- Vérifier isolation famille/profil et absence d'écriture sur un autre profil.

## 6. Critères d'acceptation

- Aucune réponse déjà donnée n'est perdue lorsque le contrat promet une sauvegarde locale.
- Aucun quiz ne redémarre de lui-même à Q1 si une session active complète existe.
- Aucun score ni réponse n'est attribué à un autre profil.
- Aucune complétion, tentative ou récompense n'est créée côté serveur pendant la coupure.
- Après reconnexion, une seule complétion est appliquée, même après reload/retry.
- Une session terminée ou abandonnée n'est jamais ressuscitée.
- Le comportement du rechargement intégral offline est explicitement établi : pris en charge avec preuves, ou non pris en charge et présenté honnêtement.
- Les quiz déjà téléchargés et disponibles restent jouables selon les capacités offline réellement démontrées.

## 7. Périmètre et gouvernance

- Aucun changement sur la branche M168 active.
- Aucun changement de `main`, de `preserved/` ou des contrats PIN/progression/récompenses.
- Pas de mise en place d'un service worker ou d'une stratégie PWA sans audit et décision explicite de périmètre.
- Pas de migration destructive, déploiement, fusion, PR ou dépense.
- Réutiliser les tests M164/M166 et ajouter uniquement les scénarios manquants.
- La branche de préparation doit être rebasée/revalidée sur le HEAD M168 accepté avant lancement de M169.

## 8. Verdict préparatoire

Les briques de persistance locale et de synchronisation existent déjà et sont testées séparément. Le trou de preuve le plus clair est le parcours intégré : perte réelle de réseau au milieu d'une partie, plusieurs réponses offline, puis reload et reprise.

La question du rechargement complet offline est distincte : elle dépend de la disponibilité du shell et des ressources statiques, et doit être tranchée par l'audit plutôt que supposée.

**M169 ne doit pas devenir une refonte offline générale.** Son premier objectif est de fermer ce trou de preuve avec un scénario E2E intégré ciblé et des correctifs limités aux défauts réellement constatés.
