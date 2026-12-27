# AUDIT-PR-INTEGRATION-20261227 — état des PR et risques d’intégration

- **Date :** 27/12/2026.
- **Méthode :** inspection GitHub en lecture seule (métadonnées PR, diff, comparaison de branches, commentaires Cloudflare).
- **Périmètre :** PR ouvertes #61 à #66, avec lecture ciblée des changements #63, #65 et #66.
- **Aucune modification de code, branche, PR, configuration ou déploiement. Aucun merge effectué.**
- **Référentiel :** branche documentaire `docs/memoire-centrale-flamquiz-20261227`.

## 1. État observé des PR

| PR | Branche source | Cible | Fichiers | Avance/retard par rapport à main observé | Constat |
|---|---|---|---:|---:|---|
| #61 Docs V3–V7 | `vibe/docs-revision-complete-v3-v7-236795` | main | 8 | non relevée / -9 | Brouillon ; changements documentaires substantiels ; base PR plus ancienne que la tête main comparée. |
| #62 Coordination M96 | `vibe/m96-collaboration-ab27fb` | main | 3 | non relevée / -9 | Brouillon ; documents de coordination ; tests déclarés mais non rejoués dans cet audit. |
| #63 M111/M113 | `feature/M111-fiabilite-produit` | main | 19 | +6 / -9 | Brouillon ; changements applicatifs + tests/rapports ; candidate principale mais risques de synchronisation P0 non levés. |
| #64 Audit Vibe M112 | `vibe/m112-environnement-vibe-b6438e` | main | 1 | — | Brouillon ; rapport documentaire isolé. |
| #65 En-têtes HTTP | `chore/security-headers-baseline` | main | 1 | +1 / -9 | Brouillon ; ajoute seulement X-Content-Type-Options et Referrer-Policy. |
| #66 Accessibilité | `fix/a11y-report-dialog` | feature/M111 | 1 | +14 / -9 vs main | Brouillon ; base sur un ancêtre de la tête PR #63 ; ne pas traiter comme une modification isolée de 128 lignes sans tenir compte de son historique. |

Les PR #63 et #65 ont la même base de main observée (commit `3d308181c296189312715cf034ff3c847c3ab3d5`). Les PR #61 et #62 ont été créées sur une base antérieure (`ce83d5f...`) ; leur comparaison avec main indique également un retard de 9 commits. Les nombres exacts d’avance de #61/#62 ne sont pas établis dans le relevé résumé et ne sont donc pas affirmés ici.

GitHub signale les PR #63, #65 et #66 comme techniquement mergeables au niveau du calcul de conflits au moment de la lecture. Cela ne vaut pas validation fonctionnelle, sécurité, CI ou autorisation de fusion. Toutes les six PR examinées sont encore en brouillon.

## 2. PR #63 — défauts bloquants de synchronisation confirmés dans le code client

Le diff montre une file locale IndexedDB, des révisions locales, des signatures, des tentatives de synchronisation et une détection de conflit. Ces mécanismes améliorent la conservation locale, mais ne fournissent pas encore une protection serveur contre les écritures concurrentes.

Constats statiques :
- `syncLocalOperationLocked()` envoie `col.doc(documentId).set(value)` sans comparaison atomique de révision serveur (pas de CAS démontré dans le code client).
- L’opération est marquée `remoteConfirmed: true` après résolution de la promesse `.set()`. La sémantique réelle d’accusé de réception du runtime Claude reste à vérifier.
- La détection de conflit dans `readSnapshot()` intervient à la réception d’un snapshot après écriture ; elle ne protège pas en amont une écriture concurrente contre l’écrasement du document distant.
- `PROFIL='p1'` reste codé en dur. Le nom de la base IndexedDB inclut userId + profil, mais la collection distante reste `data/users/<userId>` : l’isolation serveur par profil n’est pas démontrée.
- `syncCenter()` affiche les états et permet de réessayer les écritures, mais aucune interface complète de choix/résolution entre deux versions en conflit n’a été trouvée dans le diff inspecté.
- Quiz et étoiles sont toujours des documents distincts ; l’atomicité d’une fin de partie entre ces documents n’est pas démontrée.
- `acknowledgeSnapshot()` supprime les opérations locales du même document jusqu’à la révision reconnue. Les interactions avec des opérations anciennes en conflit nécessitent une vérification dédiée avant de considérer le mécanisme sûr.
- Les tests annoncés par la PR sont Node/fixtures/simulations ; pas de preuve de vrai backend, navigateur avec IndexedDB native, deux appareils ou tests multi-comptes.

**Décision proposée :** ne pas fusionner #63 dans main en l’état. Conserver la branche comme candidate de travail, mais traiter les risques CAS, identité/profil, confirmation distante, conflits et atomicité avant une fusion applicative.

## 3. PR #65 — portée limitée

Le diff ajoute uniquement :
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`

au bloc global `/*` du fichier `_headers`. Le fichier main actuel ne contient que les règles `Cache-Control: no-cache` globales et pour `/sw.js`.

Ces deux en-têtes sont des améliorations de base, mais cette PR ne constitue pas une politique de sécurité complète : aucune CSP, politique de permissions, ni preuve de validation des en-têtes réellement servis n’est apportée par le diff. La configuration d’hébergement et le déploiement effectif restent à vérifier.

**Décision proposée :** candidate à une revue indépendante et à des tests d’en-têtes sur une preview fiable, sans la présenter comme une résolution globale de la sécurité.

## 4. PR #66 — accessibilité et périmètre réel

Le diff modifie la fenêtre de signalement : sémantique dialog/modal, libellés, annonce de statut, fermeture Escape, piège Tab et restauration du focus. Il inclut aussi des changements plus larges de gestion des animations de la mascotte selon `prefers-reduced-motion`.

La branche cible est `feature/M111-fiabilite-produit`, avec une base `c78749c...` qui est un ancêtre de la tête actuelle de #63 (`6bcb179...`). La PR doit donc être évaluée avec sa dépendance M111 et son historique, pas fusionnée séparément dans main.

**Décision proposée :** conserver #66 derrière la stabilisation de #63, puis tester clavier, lecteur d’écran et préférence de réduction des animations dans un vrai navigateur.

## 5. Cloudflare — échec transversal

Les commentaires du bot Cloudflare consultés signalent un build échoué et aucun déploiement pour les têtes des PR :
- #63 : `6bcb179...`
- #65 : `e6d55e3...`
- #66 : `ae405d6...`
- #61 : `9dae614...`
- #62 : `16952f0...`
- #64 : `bbecef5...`

Le fait que les PR documentaires #61, #62 et #64 échouent également rend plausible un problème de configuration/intégration Cloudflare commun plutôt qu’une régression spécifique à M111. Cela ne prouve pas la cause racine. Les journaux détaillés Cloudflare restent nécessaires. Aucun run GitHub Actions n’a été retourné par la recherche ciblée de workflows pour ces SHA ; cela ne signifie pas qu’aucun autre contrôle n’existe.

**Décision proposée :** traiter le pipeline Cloudflare comme un blocage transversal d’hébergement/preview, séparé de la validation fonctionnelle du code. Ne pas déclencher de nouveau build ou déploiement sans autorisation.

## 6. Ordre d’intégration recommandé

1. PR #64 : revue documentaire isolée ; décider si son rapport doit être intégré à main ou rester dans la mémoire centrale.
2. PR #65 : revue des en-têtes et validation sur une preview dont le pipeline est fiable.
3. PR #63 : garder comme branche de travail ; corriger les défauts de synchronisation et d’identité/profil, puis tests backend/navigateur/multi-appareils.
4. PR #66 : réexaminer après stabilisation de sa base M111 et tests d’accessibilité réels.
5. PR #61 et #62 : arbitrage documentaire séparé ; réconcilier leur base ancienne et éviter de mélanger cette documentation historique avec la mémoire centrale actuelle.

## 7. Limites de cet audit

- Audit statique GitHub uniquement ; aucun code exécuté.
- Aucun test navigateur, appareil, backend, service Claude ou hébergement réel.
- Aucun journal détaillé Cloudflare consulté.
- Aucun merge, push, changement de branche, mise à jour de PR, modification de configuration ou déploiement.
- Les défauts P0 déjà connus restent ouverts jusqu’à preuve de correction et de validation réelle.
