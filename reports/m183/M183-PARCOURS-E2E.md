# M183 — Parcours de bout en bout et résultats

- **Base testée :** `6b1be45a22837bd2140772a947c9cbb13e3f2873` + diff M183, commité sous `68f45e8df077455cd300563a37a205fac5949275` pour les correctifs, tests et déclencheurs CI.
- **Branche :** `vibe/m183-operationalisation-c4823e`.
- **Environnement :** Node `v22.24.0`, Chromium Playwright `1.66.1`, Supabase native jetable et PostgreSQL/Auth réels en loopback.
- **Données :** exclusivement synthétiques. Les comptes utilisent des identités de test et les contenus portent des marqueurs `TEST SYNTHÉTIQUE`.
- **IA :** fournisseur HTTP simulé pour les tests de génération. Aucun appel à un véritable fournisseur et aucune dépense.

Les statuts suivent la grille de la mission : **VALIDÉ**, **PARTIEL**, **BLOQUÉ**, **ABSENT**, **NON TESTÉ**. Un succès avec fournisseur simulé n'est jamais présenté comme une validation du service IA réel.

## 1. Scénarios minimaux demandés

| # | Scénario | Statut | Preuve et limite |
|---:|---|---|---|
| 1 | Un parent se connecte et crée deux profils enfants | **VALIDÉ** | `integrated-m166.tap`, E2E-1 : vrais formulaire/Auth/PostgreSQL, deux profils créés par UI. `integrated-m169.tap` couvre aussi trois profils. |
| 2 | Chaque enfant peut accéder à son espace | **VALIDÉ** | `integrated-m166.tap`, `integrated-m169.tap` et `chromium-l2.tap` : ouverture des profils, changement et absence de fuite de quiz/progression. |
| 3 | Un enfant ouvre une leçon disponible | **PARTIEL** | `integrated-m175.tap` et tests HOME-NATIVE : ouverture d'une leçon synthétique et de ses quiz autorisés. Le lecteur complet des cours éditoriaux réels reste à construire. |
| 4 | Il lance et termine un quiz | **VALIDÉ** | `integrated-m175.tap` : vrai catalogue, vraie iframe, quiz terminé et résultat persisté. `integrated-child-path.tap` couvre les quiz privés et officiels. |
| 5 | Le résultat et les corrections sont accessibles | **VALIDÉ** | Nouveau test M183 dans `chromium-l2.tap` : score `2 / 3`, réponse choisie, bonne réponse, explication et astuce sans nouvelle complétion. Feedback réel également couvert par `integrated-m177.tap`. |
| 6 | La progression est correctement enregistrée | **VALIDÉ** | `integrated-m166.tap` : complétion certifiée ; `l3.tap` M165/M176 : tentatives, étoiles, badges et acquis serveur. |
| 7 | Le résultat reste cohérent après reconnexion | **VALIDÉ** | `integrated-m166.tap` E2E-3 : second contexte Chromium synchronisé ; `integrated-m169.tap` : reconnexion sans doublon. **NON TESTÉ** sur appareils physiques. |
| 8 | Une recherche retrouve un contenu disponible | **VALIDÉ** | Tests HOME-NATIVE et contrôleurs de catalogue dans `chromium-l2.tap` : titre/identifiant, accents et espaces normalisés. La recherche étendue notion/compétence reste partielle. |
| 9 | Un filtre réduit correctement les résultats | **VALIDÉ** | Filtres niveau, matière et chapitre testés dans `chromium-l2.tap`, avec réinitialisation des sélections incompatibles. Le filtre par type de contenu n'est pas implémenté. |
| 10 | Une génération IA échouée ne consomme pas le quota | **VALIDÉ — fournisseur simulé** | `l3.tap` M168 et AI hardening : source invalide, 429, 5xx, timeout, sortie tronquée et images falsifiées sans débit. **NON TESTÉ** avec un véritable fournisseur. |
| 11 | Un quiz terminé hors ligne est conservé puis synchronisé | **VALIDÉ** | `integrated-m169.tap` P1 : outbox durable, zéro SQL pendant la coupure, une seule tentative et une seule récompense après reconnexion. Le reload du shell hors ligne reste un cas partiel distinct. |
| 12 | Une suppression de profil est correctement répercutée | **ABSENT** | Aucune route backend de suppression de profil adulte et aucun contrôle UI correspondant. Aucun succès simulé n'est revendiqué. L'effacement invité P9 ne vaut pas suppression d'un profil familial. |

## 2. Cas supplémentaires exigés par l'analyse

| Cas | Statut | Preuve |
|---|---|---|
| Interruption, rechargement et reprise à la même question | **VALIDÉ** | `chromium-l2.tap`, suite M164, et `integrated-m169.tap` P0/P2. |
| Double validation / double activation | **VALIDÉ après correction** | Le test M183 échouait avant : Q2 était sautée. Le verrou `advancing` empêche désormais le second avancement. |
| Double complétion et rejeu | **VALIDÉ** | `l3.tap`, `integrated-m166.tap` E2E-5 et `integrated-m169.tap` : idempotence par opération/tentative. |
| Catalogue vide ou erreur sans cache | **VALIDÉ** | Tests HOME-NATIVE dans `chromium-l2.tap` : aucun contenu fictif inventé. |
| Autorisation officielle absente, altérée ou révoquée | **VALIDÉ** | `integrated-child-path.tap`, `integrated-m175.tap`, `integrated-m177.tap` et `integrated-m180.tap`. |
| Révision préproduite sans IA | **VALIDÉ — fixtures** | `integrated-m180.tap` : 11/11, aucune génération IA ni consommation de quota. |
| Rechargement complet du shell hors ligne | **PARTIEL** | Diagnostic M169 : `net::ERR_INTERNET_DISCONNECTED`, zéro écran applicatif disponible ; la copie locale du quiz est préservée. |

## 3. Régressions corrigées pendant M183

### Double activation de « Question suivante »

- **Avant :** `preuves/double-activation-avant.tap` — 0 réussite / 1 échec, `Q2 reste la question courante`, résultat `0 !== 1`.
- **Correction :** garde `if (advancing) return` avant l'incrément de l'index dans `runtime-app/public/legacy/index.html`.
- **Après :** `preuves/regressions-apres.tap` — les deux nouveaux tests passent.

### Corrections après le résultat

- **Avant :** `preuves/corrections-avant.tap` — 0 réussite / 1 échec, `details.corrections summary` introuvable.
- **Correction :** bloc `<details>` ajouté à l'écran de résultat, alimenté par le quiz et les réponses déjà en mémoire.
- **Après :** `preuves/regressions-apres.tap` et `preuves/chromium-l2.tap`. Le nombre d'appels de complétion est identique avant/après ouverture des corrections.

## 4. Résultats des exécutions finales

| Couche | Résultat | Preuve |
|---|---:|---|
| Backend L1 + `npm run check` | **212 / 212** | `preuves/backend-l1.tap` |
| Runtime L1 + `npm run check` | **187 / 187** | `preuves/runtime-l1.tap` |
| Application unit L1 | **64 / 64** | `preuves/app-l1.tap` |
| Chromium L2, nouveaux tests inclus | **90 / 90** | `preuves/chromium-l2.tap` |
| Auth/PostgreSQL L3 | **136 réussites / 0 échec / 1 skip** sur 137 | `preuves/l3.tap` ; skip préexistant M170-B1 |
| Parcours intégrés navigateur + backend réel | **56 / 56** | M166 6/6, M169 6/6, M174 7/7, M175 6/6, M177 9/9, Child Path 5/5, M178 6/6, M180 11/11 |
| Build Vite | **84 modules, succès** | `preuves/build.log` |

Liens directs : [M166](preuves/integrated-m166.tap), [M169](preuves/integrated-m169.tap), [M174](preuves/integrated-m174-curator.tap), [M175](preuves/integrated-m175.tap), [M177](preuves/integrated-m177.tap), [Child Path](preuves/integrated-child-path.tap), [M178](preuves/integrated-m178.tap), [M180](preuves/integrated-m180.tap).

Les exécutions avec commande mal délimitée ou variables d'environnement incomplètes ont été invalidées puis relancées après correction de la configuration. Elles ne sont ni comptées comme réussites ni interprétées comme des défauts produit.

## 5. Commandes des nouveaux tests

Depuis `runtime-app`, avec le preview Vite actif sur `127.0.0.1:4173` :

```sh
npm run build
node --test --test-concurrency=1 \
  --test-name-pattern='double activation|corrections restent consultables' \
  test/m164-session.e2e.test.js
```

La procédure complète L1/L2/L3/intégrée, la configuration et le reset sont dans `M183-ENVIRONNEMENT-TEST.md`.

## 6. Références CI disponibles

Sur le HEAD de base `6b1be45a…`, avant les changements M183 :

- [HOME-NATIVE-V1 — run 53053308509](https://github.com/Valarkh/flamquiz/actions/runs/53053308509) : succès.
- [Progression and runtime hardening — run 53053308439](https://github.com/Valarkh/flamquiz/actions/runs/53053308439) : succès.
- `Workers Builds: flamquiz` : échec, build Cloudflare `3801d5ae-ba00-41ef-82a4-adc46f6aa119`. GitHub ne fournit ni annotation ni cause racine ; les logs Cloudflare sont nécessaires.

Les runs M183 sur le SHA final sont référencés dans la PR de livraison. Ils ne sont pas déduits des runs de base.

## 7. Captures disponibles

Toutes représentent des fixtures synthétiques, pas des données réelles d'enfants :

- [Accueil mobile 360×640](captures/m183-mobile-accueil-360x640.png)
- [Catalogue synthétique](captures/m183-catalogue-synthetique.png)
- [Résultat d'un quiz synthétique](captures/m183-resultat-quiz-synthetique.png)
- [Corrections mobiles 360×640 ajoutées en M183](captures/m183-mobile-corrections-360x640.png)

Limites visuelles constatées : le bouton sombre de l'ancien écran de résultat peut être rogné en haut à droite et le lien du catalogue synthétique arrive près du bord inférieur. Ces défauts n'empêchent pas les parcours testés, mais restent à revoir lors du chantier UI/UX.

## 8. Conclusion de validation

Le cycle quiz complet est démontré avec des fixtures, y compris résultat, corrections, progression et synchronisation. La connexion catalogue/application est réelle et fail-closed. La couverture IA et hors ligne est significative mais ne vaut ni validation du fournisseur réel ni restauration physique. Le scénario de suppression de profil reste **ABSENT** et la bêta familiale n'est pas autorisée par ces résultats.
