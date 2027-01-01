# M192.1 — Sécurité CI, couverture effective et fiabilisation des preuves

## 1. Identification et verdict

- Dépôt : `Valarkh/flamquiz`.
- Branche : `vibe/m192-1-ci-security-47ef92`.
- Base exacte : `5e98303e783e5ba8717c425a2fd782646b51a0ba` (M192, PR #84).
- PR M192.1 : `PR_PENDING`.
- SHA du code soumis à la CI : `CODE_SHA_PENDING`.
- SHA final de la branche, documents inclus : `FINAL_SHA_PENDING`.
- Verdict à cette étape : **PARTIELLE**.

Motif du verdict partiel, indépendamment des tests locaux verts :

1. les preuves CI du SHA final et l’inspection de leurs artefacts sont encore `CI_PENDING` ;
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
| Tests sanitizer | 9/9 |
| Tests lanceur de commandes | 3/3 |
| Tests gates M170 | 6/6 |
| Tests statiques workflows | 4/4 |
| Total ciblé final | **22/22, 0 skip** |
| Backend complet final | **241/241, 0 skip** |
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

Le premier B1 normal a échoué sur l’ancien locator iframe, puis a été rejoué avec succès après la correction documentée. Les autres scénarios n’ont pas été modifiés par cette correction. Une agrégation unique finale reste à confirmer par la CI du SHA livrée.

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

## 8. CI du SHA livrée et inspection des preuves

`CI_PENDING`

Cette section doit recevoir, sans écraser les résultats locaux :

- les jobs et conclusions du SHA de code ;
- les URL des runs ;
- les résumés TAP et skips ;
- le résultat du scan des logs et artefacts texte ;
- la revue visuelle des images ;
- la correspondance des manifestes avec le SHA/run ID/tentative.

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

État actuel : **PARTIELLE**, en attente des preuves CI et avec le risque historique documenté en section 9.
