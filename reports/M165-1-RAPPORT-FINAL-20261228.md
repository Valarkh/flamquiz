# M165.1 — Fidélité historique et certification de la progression — Rapport final

Date : 2026-12-28. Mission unique active. Aucun merge, aucune PR, aucun déploiement.

## 1. Identification

- Branche de départ : `feature/m165-progression-projection-20261228`.
- **SHA parent exact** : `aaf79f6890c80249d5a14173a32efcf7e4ef72d2` (HEAD M165 avec rapport).
- Branche de livraison : `feature/m165-1-fidelite-certification-20261228` (poussée seule).
- HEAD final code/tests : `86b82c7`, puis le présent rapport commité séparément.
- `main` intact ; `preserved/M136-M138/` intact (non touché).

## 2. Arbitrage 1 — Badges : progression courante et acquisition définitive

- **Migration** `20261228060000_m165_1_fidelity.sql` : table `flamquiz.profile_badges` (clé primaire famille/profil/badge, liste blanche des 19 ids, `attempt_id` d'acquisition, `acquired_at`).
- **Acquisition serveur en transaction** : dans `completeQuiz`, après insertion de la tentative et du reward event, les `eligibleBadges` (base `current`) non déjà acquis sont insérés dans `profile_badges` — **même transaction**, `on conflict do nothing` (idempotent).
- **Moteur** : `badges projetés = acquis persistants ∪ éligibles courants` (reproduit `unlock()` historique) ; `eligibleBadges` et `acquiredBadges` exposés séparément. Un badge acquis n'est **jamais retiré**, même après reset 30 jours. Aucun badge n'est attribué sur la seule base `everBest`.
- Preuves : L1 (`progression-acquired.test.js` 4/4 : conservation sans activité, reset sans perte, absence de rétro-attribution, ordre/déduplication) ; L3 réel (q1 puis e3 acquis en table, reset simulé 40 jours → `eligibleBadges` sans e3 mais `badges` avec e3, profil sans acquisition serveur → **aucun** badge rétroactif malgré everBest 8).

## 3. Arbitrage 2 — Niveau courant du profil contrôlé serveur

- **Migration** : `profiles.level text not null default '6e'` avec contrainte `in ('6e','Seconde')` (miroir de `BANK`).
- **Route** `POST /profiles/:id/level` : parent authentifié + appareil, liste blanche, **CAS** sur `profile_aggregates.revision` (409 si obsolète), incrément de révision.
- **Création de profil** : `level` optionnel dans la liste blanche (défaut `6e`).
- **Anti-falsification** : `normalizeQuiz` **ignore `body.level`** et impose le niveau lu en base ; `updateQuizMetadata` préserve le niveau d'origine via `levelOverride` réservé serveur. Preuve L3 : publication avec `level:'6e'` client sur profil `Seconde` → stocké `Seconde`.
- **Compteurs isolés par niveau** : `buildProfileRows` filtre les tentatives du moteur sur `quiz_versions.level = profiles.level` et le catalogue sur ce niveau ; `history`/`rewardEvents` conservent **tous** les niveaux. Preuve L3 : passage 6e→Seconde → `metrics.quiz = 0`, catalogue 23 leçons `seconde.*`, historique inchangé, badges acquis conservés.
- **Runtime/UI parent** : `createProfile(..., level)`, `setProfileLevel`, snapshot famille avec `level`, sélecteur de niveau à la création et bouton « Changer le niveau » par profil (preuve L2).

## 4. Arbitrage 3 — Écrans du jeu sur projection certifiée

- **Pont** : `db.onSnapshot` délivre désormais `progression` (lue via `getProfileSnapshot m153`) avec les documents ; hors ligne, aucune valeur locale de substitution.
- **Jeu** : `certifiedProgression()` / `setCertifiedProgression()` avec **cache localStorage par profil** (dernière projection synchronisée) ; `stats()`/`explored()` lisent la projection certifiée d'abord ; `unlock()` **n acquiert plus aucun badge local** ; `badges()` affiche la note « Projection certifiée serveur — dernière synchronisation : … » et, si des opérations sont pendantes, « N opération(s) en attente de confirmation serveur : les récompenses correspondantes ne sont pas encore certifiées » ; sans projection, mention explicite « valeurs locales et non certifiées ».
- **Fin de quiz** : les « Nouveau badge » affichés sont la **différence de projection certifiée** avant/après complétion (plus de badge local auto-attribué).
- Preuves L2 (4/4) : écran badges = 2/19 serveur malgré 3 badges locaux forgés et 999 étoiles locales ; message pending distinct ; rechargement hors ligne → dernière projection restaurée ; espace parent niveau.

## 5. Tests exécutés

- **L1** : backend **33/33** (29 M165 + 4 acquired) ; runtime **54/54**. `check` OK.
- **L2 Chromium réel** : M165.1 **4/4** + non-régression **16/16** (pin 4, m163-game 2, m164-session 6, m165-progression 2, runtime-app 2).
- **L3 CI réelle** : run `52324761286` **success 6/6** — M160, M163, M164, M165 (non-régression complète, isolation familiale, idempotence, intégrité `completedQuizIds`/`bestPercentByQuiz`/`chapterAverages`/`starsTotal`) + **M165.1 ×2** (acquisition permanente/niveau/anti-falsification/idempotence ; absence de rétro-attribution everBest).

## 6. Migration : risques documentés (appliquée en CI uniquement)

- Ajout de colonne `profiles.level` avec défaut `6e` : les profils existants sont réputés `6e` ; si un profil existant était en Seconde, un ajustement manuel sera nécessaire (à inventorier avant toute application en production).
- Nouvelle table `profile_badges` sans impact sur les tables existantes ; les triggers d'immuabilité (attempts, operations, reward_events, receipts, quiz_versions) sont **respectés** — le vieillissement 30 jours des tests est simulé par INSERT de tentatives datées, jamais par UPDATE/DELETE.
- **Comportement produit assumé** : les profils ayant un historique antérieur à M165.1 ne reçoivent **pas** de badges rétroactifs (arbitrage validé) ; ils rééligibiliseront par de nouvelles activités. Les tentatives dont `quiz_versions.level` est NULL sont exclues des compteurs de niveau (donnée non certifiée).

## 7. Limites restantes

1. L2 = backend simulé ; L3 = sans navigateur. Jonction Chromium + backend réel toujours ouverte.
2. Liste de niveaux fixe (`6e`, `Seconde`) : tout nouveau niveau exige migration + catalogue + liste blanche.
3. Cache de projection certifiée en localStorage par appareil/profil (données pédagogiques, non sensibles) ; pas de L4 appareils réels.
4. Le vieillissement 30 jours est simulé en L3 par des INSERT datés (documenté), pas par une horloge injectable de bout en bout.

## 8. Confirmations

Trois arbitrages implémentés, testés et cohérents backend/runtime/interface. `main` intact, aucune fusion de branche préparatoire, aucun déploiement, aucun secret ou service distant modifié, sources M136/M138 préservées, preuves M165 préservées (non-régression L1/L2/L3 verte).
