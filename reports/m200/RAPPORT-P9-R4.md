# M200 — P9-R4 : restauration du parcours de révision

## 1. Verdict provisoire de ce commit

**P9-R4 est corrigé et démontré sur le SHA applicatif et de test `0186d82de491b4fb375b21c930f2abbc7072a82f`, puis sur le SHA de workflow `e540d4321f9abc9c30bf581b7521636dc88a6ad8`.** Le verdict consolidé du SHA de livraison et les runs push/pull_request seront ajoutés dans l’addendum final ; ce commit ne prétend pas encore les avoir examinés.

L’ancien échec ne venait pas d’une perte démontrée des révisions : il attendait une `iframe.game-frame` automatiquement présente dans l’accueil natif, alors que cette architecture n’expose plus cette iframe avant le lancement d’un quiz. La nouvelle couverture exerce les parcours natif et legacy réels, puis le rechargement et la réouverture hors ligne.

La CI globale n’est pas artificiellement verte : M180 et Child Path conservent leur ancienne assertion incompatible avec `GET /ai/quota`. Cet arbitrage est hors périmètre M200 et reste visible.

## 2. Références et gouvernance

- Branche : `vibe/m200-p9-r4-revisions-47ef92`.
- Base : M197 `80e34c7ac939911d60c20393ed7d0f700eef4c78`.
- Cible prévue de la PR draft : `vibe/m197-p9-r2-photo-47ef92`.
- SHA applicatif/test avec parcours hors ligne complet : `0186d82de491b4fb375b21c930f2abbc7072a82f`.
- SHA du workflow ciblé examiné : `e540d4321f9abc9c30bf581b7521636dc88a6ad8`.
- `main`, `preserved/`, M197, M199 et les autres branches sources n’ont pas été modifiés.
- Aucun merge, aucun déploiement, aucune suppression de test, aucun skip ajouté et aucune réécriture d’historique.
- Aucun fichier applicatif de `runtime-app/src/`, `runtime/src/` ou `backend/src/` n’a été modifié dans M200.

## 3. Diagnostic initial

### 3.1 Reproduction sur la baseline

Le commit `924f4f0e8567a92d7efd51e47c0fdd5780d57be3` ajoutait uniquement les déclencheurs CI M200. Le run [M199 53224551947](https://github.com/Valarkh/flamquiz/actions/runs/53224551947) a reproduit P9-R4 **0/1**, sans skip :

```text
locator.waitFor: Timeout 40000ms exceeded.
waiting for locator('iframe.game-frame').contentFrame().getByText('Mes révisions') to be visible
```

Dans le même run : M169 8/8, M180 9/11 avec son échec quota déjà connu, Runtime 185/185, backend 219/219, application 98/98, shell M199 12/12 et Chromium historique 109/109. Preuves : [avant-924f4f0](preuves/avant-924f4f0/m199-integrated-proof-53224551947-1/).

### 3.2 DOM réel capturé avant toute correction

Le commit `c9cccff2eafd2cc96bb0a745d162c89a424fa9fe` ajoutait une capture sans modifier les assertions. Le run [M199 53224920052](https://github.com/Valarkh/flamquiz/actions/runs/53224920052) a montré :

- `screen: "child-space"` ;
- navigation native `home`, `quizzes`, `progression`, `catalogue` ;
- libellé réel `Mes quiz / Révisions` ;
- `gameFrameCount: 0` ;
- `compatibilityBridge: true` ;
- `offlineShell: "ready"` ;
- `pageErrors: []` ;
- aucun appel `/legacy/index.html` avant le timeout.

La liste était vide sur cette capture parce que `refreshNativeData()` était encore asynchrone. Cet instantané ne démontrait donc pas une perte de données. Preuves : [DOM et capture](preuves/diagnostic-c9cccff/m199-integrated-proof-53224920052-1/p9-r4-dom-before-wait.json), [image](preuves/diagnostic-c9cccff/m199-integrated-proof-53224920052-1/p9-r4-dom-before-wait.png) et [manifeste](preuves/diagnostic-c9cccff/m199-integrated-proof-53224920052-1/SHA256SUMS).

### 3.3 Matrice cause/effet

| Comportement attendu par l’ancien test | Comportement réel démontré | Cause retenue |
|---|---|---|
| Iframe legacy présente dans l’accueil natif | Aucune iframe avant le lancement ; navigation et liste natives | Attente d’architecture obsolète |
| Texte `Mes révisions` dans cette iframe | Titre natif `Mes quiz / Révisions` ; `reviews()` legacy seulement après lancement | Deux parcours à tester séparément |
| Quiz publié visible immédiatement | Publication de version seule ne crée pas de document profil | Fixture initiale incomplète pour la nouvelle assertion |
| Liste native vide = données perdues | Capture prise pendant le rafraîchissement asynchrone | Conclusion rejetée, absence de preuve de perte |

## 4. Corrections réellement effectuées

1. `75ca7989ac5aaec24278fce85a63b3ecc8de65aa` — remplacement de l’attente iframe automatique par les sélecteurs natifs réels, lancement du quiz, puis appel de `reviews()` dans la vraie iframe legacy.
2. `94865f179bcbb3b98af3ea4ebfbf736ee8686007` — création du document profil via `PUT /profiles/:id/documents/:quizId`, après publication de la version immutable. Le run précédent avait prouvé que le `POST /quizzes` renvoyait 201 mais qu’aucun `PUT /documents` n’existait.
3. `0186d82de491b4fb375b21c930f2abbc7072a82f` — ajout du rechargement hors ligne, de la fermeture/réouverture de page, de la reconnexion idempotente et d’un nouveau contexte en ligne.
4. `001ced8fe56bf912487b0c703d85d07da73fc488` — workflow ciblé M200 avec stack Supabase native jetable, sorties privées, masquage, résumés assainis et manifestes SHA-256.
5. `e540d4321f9abc9c30bf581b7521636dc88a6ad8` — conservation de 240 lignes de diagnostic assaini au lieu de 80, car la première version coupait le premier échec Child Path.

Fichiers fonctionnels et CI modifiés :

- `runtime-app/test/integrated/p9-r4.e2e.test.js` ;
- `.github/workflows/m197-p9-r2-photo.yml` ;
- `.github/workflows/m199-offline-shell.yml` ;
- `.github/workflows/m200-p9-r4-revisions.yml` ;
- `reports/m200/**`.

Points précis du test : instrumentation multi-pages à `runtime-app/test/integrated/p9-r4.e2e.test.js:51`, ouverture native à `:242`, liste métier à `:250`, fixture document à `:401`, appel legacy réel à `:448`, rechargement hors ligne à `:492`, réouverture à `:507` et nouveau contexte à `:562`.

## 5. Couverture fonctionnelle démontrée

| Scénario | Assertion réelle | Résultat sur `0186d82` |
|---|---|---|
| Accueil natif | Titre `Mes quiz / Révisions`, bouton du quiz et titre métier | Réussi |
| Lancement natif | `iframe.game-frame canvas[role="img"]` après clic | Réussi |
| Legacy supporté | Appel réel de `reviews()`, titre `Mes révisions` et quiz dans `#app` | Réussi |
| Retour et navigation interne | Pause, abandon, accueil puis retour à la liste | Réussi |
| Completion hors ligne | `pending`, `NETWORK_UNAVAILABLE`, `localDurable: true`, 0 tentative SQL | Réussi |
| Rechargement hors ligne | Réponse 200 `fromServiceWorker: true`, `navigator.onLine === false`, quiz restauré | Réussi |
| Fermeture/réouverture hors ligne | Page fermée puis nouvelle page dans le même contexte Chromium, réponse du worker et quiz restauré | Réussi |
| Reconnexion | Synchronisation manuelle répétée, exactement 1 tentative SQL | Réussi |
| Nouveau contexte en ligne | `storageState` après synchronisation, quiz toujours présent, toujours 1 tentative | Réussi |
| Erreurs JavaScript | `pageErrors: []` sur tous les contextes | Réussi |

La réouverture hors ligne M200 est une **fermeture de page dans le même contexte Chromium**, pas un redémarrage du processus navigateur. M199 couvre séparément le redémarrage persistant du shell, mais pas la restauration métier des révisions dans ce scénario. Aucun appareil physique n’a été utilisé.

Preuves après correction : [artefact intégré complet](preuves/apres-0186d82/m199-integrated-proof-53225987627-1/), notamment [rechargement hors ligne](preuves/apres-0186d82/m199-integrated-proof-53225987627-1/p9-r4-native-revisions-offline-reload.png), [réouverture hors ligne](preuves/apres-0186d82/m199-integrated-proof-53225987627-1/p9-r4-native-revisions-offline-reopen.png) et [preuves navigateur](preuves/apres-0186d82/m199-integrated-proof-53225987627-1/p9-r4-browser-evidence.json).

## 6. Résultats avant/après

| SHA / run | P9-R4 | Autre résultat pertinent |
|---|---:|---|
| `924f4f0` — [53224551947](https://github.com/Valarkh/flamquiz/actions/runs/53224551947) | 0/1, iframe absente | M169 8/8 ; M180 9/11 |
| `c9cccff` — [53224920052](https://github.com/Valarkh/flamquiz/actions/runs/53224920052) | 0/1, DOM capturé | Diagnostic sans changement d’assertion |
| `75ca798` — [53225242833](https://github.com/Valarkh/flamquiz/actions/runs/53225242833) | 0/1, bouton natif absent | Fixture sans document profil démontrée |
| `94865f1` — [53225562642](https://github.com/Valarkh/flamquiz/actions/runs/53225562642) | **1/1** | Parcours natif/legacy et offline historique verts ; M180 seul rouge |
| `0186d82` — [53225987627](https://github.com/Valarkh/flamquiz/actions/runs/53225987627) | **1/1** | Rechargement/réouverture hors ligne verts ; M180 seul rouge |
| `e540d43` — [53226429530](https://github.com/Valarkh/flamquiz/actions/runs/53226429530) | **1/1** | M166 6/6 ; Child Path 1/5 à cause du quota, 0 skip |

Aucun test n’a été supprimé ou transformé en skip. Le test P9-R4 reste un seul test de bout en bout, avec davantage d’assertions fonctionnelles.

## 7. Non-régression sur `0186d82de491b4fb375b21c930f2abbc7072a82f`

Runs push : [M197 53225987746](https://github.com/Valarkh/flamquiz/actions/runs/53225987746), **success**, et [M199 53225987627](https://github.com/Valarkh/flamquiz/actions/runs/53225987627), **failure** uniquement parce que le job intégré conserve M180.

| Suite | Résultat | Skips |
|---|---:|---:|
| P9-R2 natif | 13/13 | 0 |
| P9-R2 legacy | 6/6 | 0 |
| Application | 98/98 | 0 |
| M168 L3 | 30/30 | 0 |
| M168 E2E | 8/8 | 0 |
| M170-B2 | 2/2 | 0 |
| Runtime | 185/185 | 0 |
| Backend | 219/219 | 0 |
| Chromium historique | 109/109 | 0 |
| Shell M199 | 12/12 | 0 |
| M169 | 8/8 | 0 |
| P9-R4 | 1/1 | 0 |
| M166, run ciblé `e540d43` | 6/6 | 0 |
| Build Vite | réussi, assets `index-CDKWmaZ8.js` et `index-BtGku1Sm.css` | — |

Échecs conservés et non masqués :

- **M180** : 9/11, ancienne assertion attendant aucun appel `/ai` alors que l’application consulte `GET /ai/quota` ;
- **Child Path** : 1/5, mêmes assertions finales `entry.aiRequests === []` sur `GET /ai/quota` aux lignes 366, 404 et 479. Les étapes fonctionnelles précédentes s’exécutent, et le sous-test « aucune génération IA » passe. La suite complète reste néanmoins rouge et n’est pas déclarée validée.

Preuves : [M197 photo](preuves/apres-0186d82/m197-photo-proof-53225987746-1/), [M197 intégré](preuves/apres-0186d82/m197-integrated-proof-53225987746-1/), [M199 unitaires](preuves/apres-0186d82/m199-unit-proof-53225987627-1/), [shell](preuves/apres-0186d82/m199-shell-proof-53225987627-1/), [historique](preuves/apres-0186d82/m199-historical-l2-proof-53225987627-1/) et [ciblage e540d43](preuves/ciblage-e540d43/m200-revisions-proof-53226429530-1/).

## 8. Sécurité et intégrité des preuves

À la préparation de ce commit :

- 78 fichiers texte scannés avec les motifs Supabase, JWT, clés privées, tokens GitHub, URL avec identifiants et affectations sensibles : **0 finding** ;
- 105/105 entrées des manifestes SHA-256 d’origine vérifiées avec `sha256sum -c` ;
- captures native relues visuellement : quiz présent avec mention `Hors ligne · derniers quiz synchronisés` ;
- les TAP intégrés bruts et les fichiers d’environnement restent dans le répertoire privé éphémère du runner ; seuls les résumés et diagnostics assainis sont publiés ;
- le nouveau workflow n’utilise ni `npx supabase start` brut ni `$GITHUB_ENV`.

Registres : [manifeste global SHA-256](preuves/SHA256SUMS) et [vérification de sécurité](preuves/verification-securite.json).

Limites : les journaux privés détruits avec le runner, les binaires PNG non analysés par le scanner texte et les éventuels journaux Cloudflare externes ne sont pas couverts par ce scan. Cela ne démontre pas une absence globale de fuite hors du périmètre examiné.

## 9. Limites et points hors périmètre

1. **M180 et Child Path / quota : NON ARBITRÉS.** Aucun comportement GET/POST et aucun test de quota n’a été modifié.
2. **Contrat IA 1–8 questions et fallback strict à 8 : NON TRAITÉ**, réservé à M198.
3. **Fournisseur IA externe réel : NON VALIDÉ.** Les suites utilisent des fixtures et simulateurs loopback.
4. **Cloudflare : NON TRAITÉ dans M200.**
5. **Appareil physique : NON VALIDÉ.** Les preuves sont Chromium sur runners GitHub.
6. **Redémarrage du navigateur hors ligne avec révisions métier : NON DÉMONTRÉ dans M200.** Seuls le rechargement et la réouverture de page hors ligne sont démontrés ici ; le redémarrage persistant M199 concerne le shell.
7. **Authentification Google, synchronisation de suppression et corpus pédagogique : non modifiés.**

## 10. Addendum du SHA de livraison

À compléter après les runs push et pull_request du SHA de livraison. Un fichier ne peut pas contenir le SHA de son propre commit sans modifier ce SHA ; le SHA final et les liens de runs seront donc aussi consignés dans la description de la PR et le bilan de livraison.
