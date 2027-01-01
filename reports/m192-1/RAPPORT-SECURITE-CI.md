# M192.1 — Sécurité CI, couverture effective et fiabilisation des preuves

## 1. Identification et verdict

- Dépôt : `Valarkh/flamquiz`.
- Branche : `vibe/m192-1-ci-security-47ef92`.
- Base exacte : `5e98303e783e5ba8717c425a2fd782646b51a0ba` (M192, PR #84).
- PR M192.1 : [#85 — M192.1 — sécurité CI et preuves M170](https://github.com/Valarkh/flamquiz/pull/85), ouverte en draft.
- SHA du code soumis à la CI et aux inspections détaillées : `2e7bf67f3b9cf6e690cce1eff64f840259689e9c`.
- SHA final de la branche, documents inclus : publié dans le corps de la PR #85 et dans le compte rendu de livraison après le commit documentaire. Un rapport versionné ne peut pas contenir de manière stable le hash de son propre commit final ; ce SHA est donc distingué du SHA de code ci-dessus plutôt que de l’inventer.
- Verdict final : **PARTIELLE**.

Motifs du verdict partiel, indépendamment des tests locaux et des contrôles de sécurité verts sur le SHA de code :

1. HOME reste rouge sur cinq scénarios intégrés qui demandent les arbitrages produit M175/M177/parcours enfant/M178/M180, et le check Cloudflare du SHA de code échoue sans journal accessible dans cet environnement ;
2. 17 workflows historiques déclenchables manuellement contiennent encore un démarrage Supabase brut et 16 écrivent dans `$GITHUB_ENV`. Leur migration massive est hors du périmètre demandé ; le risque résiduel est documenté en section 9 et empêche de déclarer toute exposition historique supprimée.

Ce rapport ne valide ni un fournisseur IA externe réel, ni Cloudflare, ni les contrats produit M175/M180, ni la réconciliation fonctionnelle M159/P9.

## 2. Périmètre livré

### Workflows et configuration

- `.github/workflows/home-native-v1.yml`
- `.github/workflows/m169-offline-resilience.yml`
- `.github/workflows/progression-hardening-m171.yml`
- `backend/package.json`

### Utilitaires et tests ajoutés

- `backend/scripts/ci-log-sanitizer.mjs`
- `backend/scripts/ci-command.mjs`
- `backend/scripts/check-m170-coverage.mjs`
- `backend/test/ci-log-sanitizer.test.js`
- `backend/test/ci-command.test.js`
- `backend/test/check-m170-coverage.test.js`
- `backend/test/ci-workflows.test.js`

### Tests existants adaptés à des incompatibilités démontrées

- `tests/l3/m170b1.test.js`
- `runtime-app/test/integrated/m170b1.e2e.test.js`
- `runtime-app/test/integrated/m169.e2e.test.js` (captures dirigées vers les répertoires de preuves configurés)

### Rapports

- `reports/m192-1/RAPPORT-SECURITE-CI.md`
- `reports/m192-1/PREPARATION-M196.md`

Sont exclus du commit : `node_modules/`, `dist/`, `runtime-app/package-lock.json` généré localement, `runtime-config.json`, `backend/supabase/supabase.lock`, les leases Supabase, les captures temporaires, les fichiers `.env` et les journaux bruts.

## 3. Analyse des fuites détectées

### 3.1 Fuite M192 reproduite et traitée

Le job M169 L3/E2E de M192 exécutait `npx supabase start` directement. Sa sortie contenait une clé secrète locale et une clé publishable locale. Le problème ne venait pas de `$GITHUB_ENV`.

Le nouveau lanceur :

1. capture stdout/stderr dans un fichier brut privé mode `0600` ;
2. n’imprime que la version expurgée ;
3. conserve le code de sortie et le signal de l’enfant ;
4. produit des métadonnées avec SHA-256 de la sortie expurgée, résumé TAP final et contexte `GITHUB_SHA`, workflow, run ID et tentative.

Sur l’ancien journal M192, le sanitizer a trouvé deux valeurs de clés brutes. Après traitement :

```text
historical_raw_key_values=2
sanitized_key_patterns_remaining=0
historical_values_still_present=0
historical_log_second_pass_idempotent=OK
```

Les valeurs elles-mêmes ne sont pas reproduites dans ce rapport.

### 3.2 Portée des clés historiques

Le journal expurgé conserve les indices non sensibles suivants :

```text
Project URL = http://127.0.0.1:54321
Target: local stack (127.0.0.1:54322)
historical_raw_key_patterns_remaining=0
historical_jwt_patterns_remaining=0
```

Les clés exposées appartenaient donc à la stack Supabase locale jetable du runner. Aucune réutilisation sur un environnement distant n’a été démontrée. Aucune rotation n’a été effectuée. Si une même valeur a été réutilisée hors de ce runner, elle doit être révoquée/rotée par son propriétaire ; ce point ne peut pas être vérifié depuis le dépôt.

### 3.3 Couverture générale du masquage

`ci-log-sanitizer.mjs` traite notamment :

- noms avec tirets, underscores, casse camelCase, préfixes et suffixes : `service_role_key`, `service-role-key`, `SUPABASE_SERVICE_ROLE_KEY`, `anon-key`, etc. ;
- affectations, messages d’erreur, JSON imbriqué et tableaux ;
- tables de sortie Supabase, JWT, Bearer/Basic, cookies, URL avec identifiants et blocs de clés privées ;
- valeurs entre guillemets sur plusieurs lignes et continuations avec antislash ;
- tokens contenant des caractères spéciaux.

Le masquage est idempotent. Les diagnostics loopback non sensibles restent lisibles. Le `pass` numérique TAP n’est pas confondu avec un mot de passe.

Les artefacts texte sont réécrits en mode `0600`, les répertoires en `0700`. Les extensions inconnues font échouer la publication. Les images sont copiées avec le marqueur `binary-copied-review-required` : elles ne sont jamais considérées comme assainies sans revue visuelle. `proof-manifest.json` lie chaque fichier à son SHA-256 et au contexte CI.

## 4. Corrections des workflows actifs

### 4.1 Sorties et artefacts

Les trois workflows actifs n’utilisent plus de `tee` brut ni de démarrage Supabase direct. Les commandes sensibles passent par `ci-command.mjs`. Les uploads :

- utilisent uniquement les répertoires assainis ;
- portent `${{ github.run_id }}-${{ github.run_attempt }}` ;
- ont `if: always()` ;
- ont `if-no-files-found: error`.

L’ancien sanitizer Python inline de HOME a été supprimé. Les fichiers de variables locales restent protégés et seuls leurs noms sont imprimés.

### 4.2 Agrégation et codes de sortie

HOME conserve neuf scénarios intégrés indépendants. Chaque commande met à jour `status=1` sans empêcher les suivants, puis le step termine avec `exit "$status"`. Chaque TAP possède ses métadonnées. Un échec n’est donc ni masqué ni transformé en succès.

M169 conserve ses suites existantes et sépare `l1-l2`, `l3-e2e` et `m170b1-autoconfirm`.

### 4.3 Traçabilité du SHA de tête et isolation des fixtures

La première série d’artefacts a démontré un défaut réel : les six manifestes enregistraient le SHA de merge de la PR au lieu du SHA de tête. Le commit `7eca53d444312ac801cb0d122854449517401e1c` ajoute donc `CI_HEAD_SHA` et `CI_MERGE_SHA` dans les trois workflows et les enregistre séparément.

La CI de ce correctif a ensuite révélé que les fixtures du lanceur laissaient les variables réelles `CI_HEAD_SHA`/`CI_MERGE_SHA` prendre le pas sur leur `GITHUB_SHA` synthétique. Le commit `2e7bf67f3b9cf6e690cce1eff64f840259689e9c` vide ces deux variables dans l’environnement enfant des fixtures. La reproduction avec des valeurs externes volontairement conflictuelles passe ensuite : **23/23** tests ciblés et **242/242** tests Backend.

Sur la série CI finale du SHA de code, les six manifestes contiennent bien `headSha=2e7bf67f3b9cf6e690cce1eff64f840259689e9c`, le bon `runId`, `runAttempt=1`, et séparément `mergeSha=7b61c8057119f9bd29d95fa2920405ef5a84a17e`.

## 5. Couverture M170 avant/après

| Validation | Avant M192.1 | Après modification |
|---|---|---|
| B1 L3 mode normal | Présent dans HOME, sans gate de scénario | Exécuté et contrôlé dans HOME |
| B1 E2E mode normal | Non exécuté par les workflows d’intégration | Ajouté à M169 avec gate |
| B1 L3/E2E autoconfirmation | Workflows historiques dupliqués, non déclenchés sur la PR | Job M169 isolé, configuration temporaire restaurée, gates dédiés |
| B2 L3 | Workflow historique non déclenché sur la PR | Ajouté au L3 M169 avec gate zéro skip |
| B2 E2E | Déjà présent | Conservé, avec gate explicite des deux scénarios |
| Preuves | Artefacts parfois optionnels | TAP, métadonnées, manifeste et artefacts obligatoires même en échec |

`check-m170-coverage.mjs` refuse :

- un résultat absent ou un TAP en échec ;
- un scénario requis non exécuté ;
- un skip complémentaire absent ;
- un skip supplémentaire ;
- un skip sans justification textuelle.

### Adaptation B1 justifiée

Le premier ajout du E2E normal a révélé une attente legacy : le test cherchait « Mes révisions » dans `iframe.game-frame`. L’accueil enfant natif actuel affiche « Mes quiz / Révisions » hors iframe (`runtime-app/src/main.js:2370-2378`) et les suites natives validées utilisent `.native-hero`.

Le test conserve tout son parcours invité, niveau, refus parental, reprise et conversion OTP. Seul le locator est remplacé par `.native-hero` et `[data-native-nav="quizzes"]`, avec une assertion qu’aucune iframe n’est ouverte avant le lancement d’un quiz.

Le mode autoconfirmation a aussi démontré que `conversionStatus refuse un appareil révoqué...` exige un lien `email_change` impossible lorsque les confirmations sont désactivées. Ce test normal-only est maintenant skippé avec une raison explicite en mode autoconfirmation. Les autres skips B1 portent également une raison. Aucun filtre de noms de tests n’est utilisé pour masquer la suite.

## 6. Résultats exécutés dans le nouvel environnement

Toutes les sorties ci-dessous proviennent de commandes réellement exécutées dans ce travail M192.1. Elles ne reprennent pas les anciens résultats M192 comme nouvelles preuves.

### 6.1 Statique et unitaires

| Contrôle | Résultat |
|---|---:|
| Tests sanitizer | 8/8 |
| Tests lanceur de commandes et contexte SHA | 5/5 |
| Tests gates M170 | 6/6 |
| Tests statiques workflows | 4/4 |
| Total ciblé final, y compris avec variables CI externes conflictuelles | **23/23, 0 skip** |
| Backend complet final, dans les mêmes conditions | **242/242, 0 skip** |
| Runtime avec test offline historique | **203/203, 0 skip** |
| Application unitaire | **95/95, 0 skip** |
| YAML | **21 parsés** |
| Blocs Bash | **249 vérifiés avec `bash -n`** |
| `git diff --check` | Réussi |

Commandes représentatives :

```bash
cd backend
npm run check
node --test --test-concurrency=1 \
  test/ci-log-sanitizer.test.js \
  test/ci-command.test.js \
  test/check-m170-coverage.test.js \
  test/ci-workflows.test.js
npm run test:unit

cd ../runtime
npm run check
node --test --test-concurrency=1 \
  test/*.test.js \
  ../prototype-local/m153-quiz-completion/test/offline.test.js

cd ../runtime-app
node --test --test-concurrency=1 test/unit/*.test.js
npm run build
npm run test:e2e
```

Les commandes de test sensibles ont été encapsulées par `ci-command.mjs` ; les formes ci-dessus documentent la commande enfant exacte.

### 6.2 Build et Chromium

- Premier build tenté sans dépendances application : échec environnemental `vite: not found`, aucun test L2 compté.
- Après `npm install --no-audit --no-fund` et `npx playwright install chromium` :
  - build sans `public/runtime-config.json` : **88 modules transformés**, réussite ;
  - Chromium L2 complet sur preview `127.0.0.1:4173` : **99/99, 0 skip** ;
  - build intégré avec configuration loopback : **88 modules transformés**, réussite.

### 6.3 L3 réel Auth/PostgreSQL

Stack native jetable, migrations réelles, variables dans des fichiers mode `0600`.

| Suite | Résultat |
|---|---:|
| HOME L3 complet, exécuté avant l’ajout final des raisons de skip | **143 réussites, 1 skip, 0 échec sur 144** |
| B1 L3 normal rejoué sur la version finale | **3 réussites, 1 skip justifié sur 4** |
| B1 L3 autoconfirmation rejoué sur la version finale | **2 réussites, 2 skips justifiés sur 4** |
| B2 L3 | **6/6, 0 skip** |

Le gate B1 normal est vert sur la version finale. Le gate autoconfirmation attend désormais deux skips documentés : le parcours normal et le test qui requiert le lien `email_change`.

### 6.4 Parcours intégrés réels Chromium/backend/Auth/PostgreSQL

| Scénario | Résultat |
|---|---:|
| M166 | **6/6** |
| M168, fournisseur simulé loopback | **8/8** |
| M169/M185 | **8/8** |
| M184/M190 ciblé | **1/1** |
| B2 E2E | **2/2, 0 skip** |
| B1 E2E normal final | **1 réussite, 1 skip justifié sur 2** |
| B1 E2E autoconfirmation final | **1 réussite, 1 skip justifié sur 2** |

Le premier B1 normal a échoué sur l’ancien locator iframe, puis a été rejoué avec succès après la correction documentée. Les autres scénarios n’ont pas été modifiés par cette correction. La CI du SHA de code confirme ensuite l’agrégation M169 et ses trois jobs ; les échecs intégrés HOME restant sont détaillés en section 8 sans être masqués.

Un premier rejeu isolé de M169 a échoué parce que ses trois noms de profils fixes étaient déjà présents dans la base du passage précédent (6 profils comptés au lieu de 3). Après réinitialisation de la stack jetable, le rejeu final avec la configuration du workflow a réussi **8/8** et produit six captures dans le répertoire configuré. La revue visuelle confirme le retour du shell avec les trois profils et le quiz à 3/3. Certains clichés nommés « reconnected » montrent encore le bandeau de synchronisation pendante au moment de la capture : ils ne sont donc pas présentés comme une preuve visuelle de reconnexion ; cette dernière repose sur les assertions TAP/SQL, pas sur le nom du fichier.

Les modes normal et autoconfirmation ont utilisé des stacks distinctes. La stack autoconfirmation temporaire a été détruite ; la configuration suivie du dépôt n’a pas été modifiée.

## 7. Préparation M159/P9 et arbitrages préservés

Le rapport [`PREPARATION-M196.md`](./PREPARATION-M196.md) contient les mesures réelles :

- M159 : 0/1 sur le test inchangé, puis cinq incompatibilités successives identifiées par diagnostic hors dépôt ;
- P9-R3 : 1/5, inventaire 23 contre 32 tables, badge non produit faute de `lessonId`, cascade et FK de suppression ;
- P9-R5 : 6/7, inventaire réel 63 tables, 68 FK, 33 lignes de triggers et 8 fonctions, avec sémantique de comptage à définir.

Aucun seuil, compteur ou résultat attendu M159/P9 n’a été modifié.

Sont également inchangés et soumis à arbitrage produit distinct :

- la consultation `GET /ai/quota` face aux anciennes assertions interdisant tout appel `/ai` ;
- l’enregistrement du service worker M185 face à l’ancien contrat M180.

## 8. CI et inspection des preuves

### 8.1 Exécutions du SHA de code `2e7bf67f3b9cf6e690cce1eff64f840259689e9c`

| Workflow | Run | Résultat exact |
|---|---|---|
| HOME-NATIVE-V1 | [53173474671](https://github.com/Valarkh/flamquiz/actions/runs/53173474671) | **ÉCHEC** uniquement à l’étape des scénarios intégrés ; Backend, Runtime, Application, build/L2, L3, gates B1, nettoyage et upload réussissent |
| Progression and runtime hardening tests | [53173474720](https://github.com/Valarkh/flamquiz/actions/runs/53173474720) | **SUCCÈS** : `runtime-config` et `backend-boundaries` |
| M169 résilience hors ligne | [53173474731](https://github.com/Valarkh/flamquiz/actions/runs/53173474731) | **SUCCÈS** : `l1-l2`, `l3-e2e` et `m170b1-autoconfirm` |

Le check externe [Workers Builds: flamquiz](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/a6b8f09b-3f95-4e90-b3c2-6b7d6475ecf3) est **EN ÉCHEC** sur ce SHA, build `a6b8f09b-3f95-4e90-b3c2-6b7d6475ecf3`. L’API GitHub ne fournit que l’identifiant du build, sans journal ; aucun accès Cloudflare permettant de lire la cause n’est disponible ici. Cloudflare reste donc **BLOQUÉ/NON VALIDÉ**, sans cause inventée et sans déploiement tenté.

### 8.2 Résumés TAP et skips du SHA de code

| Suite | Résultat |
|---|---:|
| HOME Backend / Runtime / Application | **242/242**, **203/203**, **95/95** |
| HOME Chromium L2 applicable | **90/90** |
| HOME L3 | **143 réussites, 1 skip justifié, 0 échec sur 144** |
| HOME M166 / M169 / M174 / M184 | **6/6**, **8/8**, **7/7**, **1/1** |
| HOME M175 | **4 réussites, 2 échecs sur 6** |
| HOME M177 | **7 réussites, 2 échecs sur 9** |
| HOME parcours enfant | **1 réussite, 4 échecs sur 5** |
| HOME M178 | **4 réussites, 2 échecs sur 6** |
| HOME M180 | **0/1** |
| Progression Runtime L1 / générateur / boundaries | **185/185**, **15/15**, **55/55** |
| M169 Runtime L1 / Backend / Application / Chromium L2 | **185/185**, **242/242**, **95/95**, **99/99** |
| M169 L3 réel | **54/54, 0 skip** |
| M169 M166 / M168 simulé / M169 | **6/6**, **8/8**, **8/8** |
| M169 B1 E2E normal | **1 réussite, 1 skip justifié sur 2** |
| M169 B2 E2E / M184-M190 | **2/2**, **1/1** |
| B1 autoconfirmation L3 | **2 réussites, 2 skips justifiés sur 4** |
| B1 autoconfirmation E2E | **1 réussite, 1 skip justifié sur 2** |

Les cinq groupes HOME en échec conservent leur visibilité. M175, M177, le parcours enfant et M178 rencontrent la consultation `GET /ai/quota` face à leurs anciennes assertions interdisant tout appel `/ai` ; M180 rencontre le contrat d’enregistrement du service worker. Ces résultats ne sont ni réattribués à M192.1 ni corrigés sans arbitrage produit.

Tous les skips des artefacts ont une justification textuelle. Ils correspondent exclusivement au mode autoconfirmation absent en mode normal, au parcours normal absent en mode autoconfirmation et au lien `email_change` inexistant lorsque les confirmations sont désactivées. Aucun skip sans motif n’a été trouvé.

### 8.3 Artefacts, journaux et revue visuelle

Les six artefacts uploadés ont été téléchargés et inspectés :

- **100 fichiers texte** : 41 JSON, 30 TAP et 29 logs ; **54 PNG** ; aucune extension inconnue ;
- six manifestes couvrant **148 fichiers de charge utile**, avec SHA-256 et taille revérifiés : **aucune divergence** ;
- tous les contextes sont rattachés au bon SHA de tête, au bon run ID et à `runAttempt=1`, avec le SHA de merge distinct ;
- aucun motif de clé Supabase, JWT, token GitHub/Google/Stripe/OpenAI/Slack, clé privée, URL avec identifiants, Bearer/Basic ou cookie non expurgé n’a été détecté ; une seconde passe du sanitizer est idempotente sur les 100 fichiers texte ;
- les six journaux de jobs GitHub ont été capturés en fichiers bruts mode `0600`, puis expurgés avant lecture. Le scan ciblé ne trouve aucune correspondance sensible dans les versions brutes ou expurgées de ces six jobs ;
- huit images pertinentes ont été revues visuellement : shell natif restauré avec trois profils, quiz hors ligne à **3/3**, invité hors ligne, résultat photo natif à **huit questions** (fournisseur simulé), réconciliation de suppression M184 et rendu mobile 360×640. Aucun secret visible n’a été relevé dans ces huit captures.

Les 46 autres images n’ont pas été revues individuellement ; elles restent marquées `binary-copied-review-required` et ne sont pas déclarées assainies par le scan texte. Surtout, les captures `m185-d-reconnected.png` et `m185-b2-reconnected.png` de cette série montrent encore un bandeau de synchronisation pendante/hors ligne. Elles ne prouvent donc **pas visuellement** la reconnexion ; celle-ci repose sur les assertions TAP/SQL des tests réussis, pas sur le nom des fichiers.

Les audits locaux sont conservés hors du dépôt dans `/tmp/m192-1-final-artifact-audit.json` et `/tmp/m192-1-final-job-log-audit.json` ; ils ne contiennent que des comptages et métadonnées, pas les journaux bruts.

### 8.4 Distinction avec le SHA documentaire final

Le commit qui ajoute les présentes conclusions documentaires produit un SHA final différent de `2e7bf67…`. Ses checks sont suivis séparément et leurs résultats sont publiés dans le corps de la PR #85 puis dans le compte rendu de livraison. Ils ne sont pas confondus avec les inspections détaillées ci-dessus, qui portent explicitement sur le SHA de code. Le hash final n’est pas auto-déclaré à l’intérieur du fichier dont le commit le modifie.

## 9. Workflows non exécutés et risque historique résiduel

Seuls les trois workflows modifiés sont déclenchés par la PR d’intégration. Les 18 autres workflows n’ont pas été exécutés sur cette branche.

Démarrage Supabase brut encore présent dans 17 workflows historiques :

```text
ai-hardening-m171-integration.yml
m159-l3-reconstruction.yml
m160-pin-l3.yml
m163-packaging-l3.yml
m164-session-l3.yml
m165-1-1-family-revision-l3.yml
m165-1-fidelity-l3.yml
m165-progression-l3.yml
m166-e2e-integrated.yml
m167-visual.yml
m168-ai-reliability.yml
m170b1-guest-identity.yml
m170b2-guest-quota.yml
m171-adaptive-quiz.yml
p9-r2-photo-fail-closed.yml
p9-r4-pre-auth-investigation.yml
p9-r5-guest-erasure.yml
```

`$GITHUB_ENV` reste présent dans 16 workflows :

```text
ai-hardening-m171-integration.yml
m160-pin-l3.yml
m163-packaging-l3.yml
m164-session-l3.yml
m165-1-1-family-revision-l3.yml
m165-1-fidelity-l3.yml
m165-progression-l3.yml
m166-e2e-integrated.yml
m167-visual.yml
m168-ai-reliability.yml
m170b1-guest-identity.yml
m170b2-guest-quota.yml
m171-adaptive-quiz.yml
p9-r2-photo-fail-closed.yml
p9-r4-pre-auth-investigation.yml
p9-r5-guest-erasure.yml
```

Ces workflows sont pour la plupart limités à d’anciennes branches et à `workflow_dispatch`, mais ils restent déclenchables. Leur présence empêche de déclarer le risque historique supprimé.

### Proposition de migration progressive

1. **Socle simple L3** : `m160`, `m163`, `m164`, `m165-1-1`, `m165-1`, `m165`. Remplacer d’abord les sorties directes par le lanceur, puis les fichiers `$GITHUB_ENV` par un fichier protégé, sans changer les tests.
2. **Intégrés** : `m166`, `m167`, `m168`. Ajouter la même protection aux logs backend/Vite et aux artefacts avant de retirer `$GITHUB_ENV`.
3. **Stacks natives multi-jobs** : `ai-hardening`, `m171`, `p9-r2`, `p9-r4`, `p9-r5`, `m170b1`, `m170b2`. Migrer après preuve du modèle M169, en évitant d’activer des suites dupliquées et en préservant la restauration des configurations autoconfirmation.
4. **M159** : traiter la fuite de sortie indépendamment de la réconciliation fonctionnelle M196, afin de ne pas mélanger sécurité et arbitrages de fixtures.
5. Pour chaque fichier : exécuter le workflow sur son SHA exact, scanner logs/artefacts, vérifier les skips, puis seulement retirer l’ancien mécanisme. Ajouter un contrôle statique qui empêche une régression.

Aucune migration massive n’a été effectuée sans ces validations.

## 10. Recommandations et continuité

- **M193** : préparer le protocole fournisseur réel, les secrets, quotas, erreurs, coûts et replis. Aucun achat ou appel payant sans autorisation explicite. Les tests M168/B2 actuels restent simulés.
- **M194** : préparer le protocole sur appareils physiques ; ne pas confondre Chromium CI et validation matérielle.
- **M195** : préparer la recherche pédagogique sans modifier le corpus sans audit.
- **M196** : utiliser `PREPARATION-M196.md` pour réconcilier M159/P9, puis exécuter le L3 complet.
- **Sécurité historique** : planifier la migration par groupes ci-dessus avant de prétendre à une couverture globale.

## 11. Critère de clôture

M192.1 ne pourra être déclarée **VALIDÉE** que si :

- les validations de sécurité requises sont exécutées sur le SHA final ;
- les logs et artefacts de cette livraison ne fuient aucune valeur ;
- les gates M170 prouvent les scénarios attendus et leurs skips justifiés ;
- les risques résiduels historiques sont soit corrigés, soit explicitement acceptés dans un verdict qui ne prétend pas à une suppression globale.

État final : **PARTIELLE**. Les validations de sécurité et les gates M170 du SHA de code sont exécutés et leurs artefacts inspectés, sans fuite détectée dans le périmètre examiné. La mission ne devient pas VALIDÉE, car le risque des workflows historiques demeure, HOME conserve des échecs soumis à arbitrage produit et Cloudflare reste en échec sans journal accessible. Aucun merge ni déploiement n’a été effectué.
