# P9-R5 — Implémentation technique de l'effacement d'un espace invité

**Type :** mission Vibe d'implémentation technique, données exclusivement synthétiques et Supabase local jetable.  
**Autorisation :** le propriétaire a autorisé les travaux techniques ordinaires dans le périmètre P9 déjà étudié.  
**Branche de préparation :** `prep/p9-r5-guest-erasure-implementation-20261229`.  
**Branche de travail Vibe demandée :** `vibe/p9-r5-guest-erasure-implementation-634a74`.  
**Base exacte imposée :** commit P9-R4 final `911b8ec3421cfa1a36df43a6ae1c809785571c47` (branche `vibe/p9-r4-pre-auth-gates-634a74`).  
**Périmètre :** transformer les constats P9-R3 en capacité technique interne et testable, sans encore créer un parcours public de suppression ni choisir les règles juridiques de conservation.

## 1. Pourquoi cette base et cette méthode

P9-R3 et P9-R4 sont deux branches d'investigation divergentes. P9-R3 part d'une baseline plus ancienne et ajoute principalement rapport, inventaire et tests ; P9-R4 descend de P9-R2 final et ajoute le rapport et les tests R4. Ne pas fusionner aveuglément les branches.

La base R4 imposée contient déjà P9-R2 final et ses tests, ainsi que les tests R4. Depuis cette base, porter/adopter les artefacts R3 utiles en les adaptant :
- `reports/P9-R3-RAPPORT-EFFACEMENT-INVITE-20261229.md`
- `compliance/P9-R3-PREPARATION-EFFACEMENT-INVITE.md`
- `tests/p9-r3/schema.mjs`
- `tests/l1/p9_r3_inventory.test.js`
- `tests/l3/p9_r3.test.js`
- `runtime-app/test/integrated/p9-r3.e2e.test.js`
- workflow P9-R3, après revue de son isolation et de son nettoyage.

Les rapports d'investigation sont des preuves historiques ; ne pas réécrire leurs conclusions ni modifier leurs branches.

## 2. Objectif

Construire et tester une capacité d'effacement technique d'un espace invité qui :
1. vérifie strictement que l'identité ciblée est encore une identité invitée et n'a pas été convertie en compte adulte ;
2. supprime atomiquement les données serveur appartenant à cette identité, y compris les références logiques et tables immuables ;
3. ne touche jamais un autre invité, une autre famille, un compte parent ou des données non rattachées à la cible ;
4. révoque effectivement l'accès serveur de l'ancien JWT ;
5. permet, après confirmation serveur uniquement, le nettoyage des données locales Flam'Quiz du navigateur concerné ;
6. ne laisse pas une outbox ou une ancienne session ressusciter des données après reconnexion ;
7. est idempotent et sûr en cas de répétition ou de concurrence ;
8. reste non accessible aux utilisateurs tant que les règles d'acteur, de demande, de conservation et les obligations d'information ne sont pas validées.

## 3. Périmètre autorisé

- Développement et tests sur Supabase local jetable, PostgreSQL local et Chromium/Playwright.
- Données générées par les tests uniquement ; provider IA simulé uniquement.
- Migration SQL et fonction interne de purge si nécessaire, avec permissions strictement minimales.
- Utilitaire de nettoyage navigateur limité aux espaces de stockage détenus par Flam'Quiz.
- Tests L1/L2/L3 et workflow CI dédié, sans secrets réels.
- Rapport de livraison décrivant précisément les comportements prouvés et non prouvés.

## 4. Interdictions et limites

- Aucun projet Supabase distant, aucune donnée réelle d'enfant, aucun fournisseur IA réel, aucune dépense ni secret réel.
- Aucun endpoint public, bouton de suppression, parcours parent/enfant ou activation de suppression en production dans cette mission.
- Ne pas décider qui peut légalement demander la suppression, quelles données doivent être conservées, les délais de conservation, les exceptions, les journaux, les sauvegardes ou les prestataires.
- Ne pas supprimer les traces anti-abus ou preuves réglementaires par défaut : leur régime doit rester explicitement non configuré tant que le responsable de traitement et son conseil ne l'ont pas arbitré.
- Ne pas inventer de base légale, de consentement, de majorité ou d'autorité parentale.
- Ne pas modifier le modèle d'identité M170, les règles de conversion B1/B2, les quotas, le PIN, la progression, les règles de récompenses, ni les comportements offline hors nécessité démontrée.
- Aucun changement de `main`, `preserved/`, fusion, PR, déploiement, suppression de données distantes ou modification d'hébergement.
- Ne pas déclarer P9 conforme ni l'application prête à une bêta familiale.

## 5. Étape A — intégrer et rejouer les preuves R3/R4

Avant de modifier le code :
1. comparer la base imposée aux deux branches d'investigation ;
2. porter les tests R3 sur la base R4, en adaptant les imports/fixtures sans réduire leur couverture ;
3. rejouer les tests R2, R3, R4, M170-B1/B2 et les suites L1/L2/L3 pertinentes ;
4. confirmer que les tests R3 ne supposent pas un schéma antérieur ou un comportement incompatible avec R2 ;
5. inventorier à nouveau les tables, colonnes, FK, actions de suppression, triggers, fonctions, références logiques et données navigateur ;
6. conserver le témoin invité strictement inchangé dans tous les tests de purge.

Aucun échec legacy hors périmètre ne doit être masqué ou corrigé sans justification ; le rapport doit distinguer les échecs préexistants.

## 6. Étape B — purge serveur interne, atomique et fail-closed

Concevoir puis implémenter une primitive interne de purge, idéalement transactionnelle en base si les contraintes Supabase le permettent.

Exigences minimales :
- Verrouiller l'identité cible avant toute mutation.
- Vérifier côté serveur que `account_identities.kind = 'guest'`, que l'identité n'a pas été convertie et qu'elle correspond au périmètre mono-famille/mono-profil actuellement garanti.
- Refuser par défaut toute cible absente de la table d'identités, adulte, convertie, ambiguë, partagée ou incohérente.
- Traiter les FK bloquantes observées dans R3 dans le bon ordre, notamment `reward_events`, `receipts`, `conflicts`, `attempts`, puis l'identité Auth ; vérifier les références logiques sans FK et les cascades restantes.
- Utiliser le mécanisme de purge des triggers d'immutabilité uniquement dans la transaction et avec le privilège serveur approprié. Ne jamais rendre ce mécanisme accessible à `anon` ou `authenticated`.
- Une erreur à n'importe quelle étape doit provoquer un rollback complet : pas de suppression partielle.
- Une répétition doit produire un résultat stable et explicite, sans supprimer une autre identité.
- Préserver l'isolation du compte témoin et vérifier toutes les FK après purge.
- L'ancien access token doit être refusé par le backend après succès.
- Ne pas journaliser UUID, JWT, e-mail, nom de profil, image, prompt ou données enfant.

Ne pas créer de route publique d'effacement. La primitive doit rester inaccessible aux rôles client ; seuls les tests locaux et un appel interne de confiance peuvent l'utiliser. Si le choix d'une fonction SQL SECURITY DEFINER est retenu, fixer un search_path sûr, qualifier les objets, révoquer EXECUTE à PUBLIC/anon/authenticated et accorder uniquement au rôle de service nécessaire. Documenter les limites et faire tester les permissions.

## 7. Étape C — nettoyage navigateur après confirmation serveur

Construire un utilitaire explicite, testable et limité aux données Flam'Quiz :
- session Supabase locale correspondant au projet ;
- `flamquiz.device-id.v1` ;
- `flamquiz.guest-conversion-intent.v1` ;
- états de génération en attente `flamquiz.ai-pending.*` ;
- sessions de quiz et projections certifiées locales ;
- bases IndexedDB M153 et legacy, leurs stores/outbox et opérations en attente ;
- données PIN du profil supprimé, si présentes ;
- caches et Service Workers uniquement s'ils appartiennent explicitement à Flam'Quiz.

Ne jamais vider tout `localStorage`, toutes les bases IndexedDB ou les caches d'autres applications/origines. Identifier les noms et clés réels dans le code avant de coder. L'utilitaire doit être idempotent et gérer les échecs de suppression de base/store.

Règle d'ordre :
- aucune donnée locale n'est effacée avant la confirmation d'un effacement serveur réussi ;
- hors ligne ou en cas d'échec serveur, ne pas annoncer une suppression terminée et ne pas effacer le seul moyen de terminer la demande ;
- après succès serveur, nettoyer localement puis vérifier qu'aucune outbox ne peut être resynchronisée ;
- si le nettoyage local échoue partiellement, afficher/retourner un état explicite « serveur supprimé, nettoyage local incomplet », sans prétendre à un effacement complet.

Le mécanisme doit être testé avec un contexte navigateur cible et un contexte témoin ; le contexte témoin ne doit subir aucune modification.

## 8. Étape D — compatibilité avec P9-R4

Cette mission ne met pas encore en place le registre de finalités R4. Elle doit toutefois préparer la compatibilité :
- inventorier les futurs enregistrements éventuels de règles, notices, preuves et retraits comme catégories à arbitrer ;
- ne pas les créer ni décider s'ils doivent être supprimés ou conservés ;
- documenter un point d'extension pour que la future implémentation R4 traite les données de finalité selon une politique de conservation approuvée ;
- ne pas confondre effacement de données pédagogiques, révocation de session, retrait d'une finalité et conservation de preuves ;
- conserver le constat R4 : un JWT et un appareil valides ne constituent pas une preuve P9.

## 9. Tests obligatoires

### L1 / SQL
- inventaire du schéma exhaustif et manifeste actualisé ;
- identité invitée peuplée avec les relations actuellement disponibles ;
- suppression ordonnée réussie ;
- rollback complet forcé au milieu de la purge ;
- refus compte adulte, invité converti, identité ambiguë, cible absente et cible partagée ;
- répétition idempotente ;
- appels concurrents sur la même cible ;
- compte témoin strictement identique avant/après ;
- zéro ligne scopée restante selon la portée retenue, zéro FK orpheline, références logiques vérifiées ;
- permissions : anon/authenticated ne peuvent pas appeler la primitive ;
- ancien JWT refusé après purge.

### L2 / navigateur
- session Auth, device ID, sessions quiz, projections, clés d'attente et IndexedDB réellement créés ;
- nettoyage du contexte cible après confirmation serveur ;
- aucun nettoyage avant succès serveur ;
- erreur serveur/offline : données locales préservées et statut non terminé ;
- échec partiel du nettoyage correctement rapporté ;
- contexte témoin et données non Flam'Quiz conservés ;
- aucune opération outbox ne ressuscite le profil après reconnexion.

### L3 / intégré
- stack Supabase locale réelle + PostgreSQL/Auth + backend + Chromium ;
- parcours complet synthétique : création invité, peuplement, purge interne, révocation, nettoyage local ;
- témoin invité conservé ;
- R2 photo fail-closed, R4 tests de constat, M170-B1/B2 et non-régressions maintenus ;
- tests de confidentialité des artefacts : aucun secret, JWT, e-mail, UUID brut ou donnée de profil dans les artefacts exportés ;
- workflow CI détruit toujours sa stack jetable même en cas d'échec.

### L4
Pas d'appareil physique dans cette mission. Marquer explicitement L4 non exécuté et préparer les scénarios nécessaires, sans prétendre qu'ils sont validés.

## 10. Critères d'acceptation

La mission est réussie uniquement si :
1. la primitive serveur est atomique, restreinte et idempotente ;
2. les comptes témoins et données hors cible restent inchangés ;
3. toutes les références et contraintes inventoriées sont couvertes par des tests ;
4. l'ancien token ne peut plus accéder aux données ;
5. le navigateur cible ne peut plus rejouer l'outbox après confirmation de purge ;
6. aucun stockage tiers ou témoin n'est supprimé ;
7. les suites R2/R3/R4/M170 concernées passent sans régression ;
8. les limites juridiques, prestataires, logs, sauvegardes et L4 sont explicitement conservées.

## 11. Rapport final attendu

Fournir :
- branche, HEAD final, parent exact, commits ;
- liste des fichiers/migrations/fonctions/permissions modifiés ;
- inventaire des tables/FK/triggers et justification de l'ordre de purge ;
- résultats L1/L2/L3 avec commandes et run CI ;
- preuve rollback, idempotence, concurrence, isolation du témoin et ancien token ;
- preuve de nettoyage navigateur et traitement des erreurs partielles ;
- limites non démontrées (L4, logs, sauvegardes, prestataires, autres appareils, autorité de la demande, rétention légale) ;
- confirmation qu'aucune donnée réelle, secret, service distant, PR, merge ou déploiement n'a été utilisé.

**Ne pas déclarer P9 conforme. Ne pas rendre l'effacement accessible aux familles.** Cette mission livre une primitive technique locale et testée ; l'activation d'un parcours utilisateur dépendra de décisions de conservation, d'acteur et de conformité qui restent à valider.
