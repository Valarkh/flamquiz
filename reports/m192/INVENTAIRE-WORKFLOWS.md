# M192 — Inventaire exhaustif des workflows

Base auditée : `706d16cac0ec87155ecb0871be1529f07fafe049`.

Nombre réel de fichiers : **21** (et non 17).

Avant M192, **17 fichiers** contenaient des écritures `$GITHUB_ENV` ; après les corrections actives M192, **16 workflows historiques** en contiennent encore. Ce constat ne doit pas être confondu avec l’ancien décompte approximatif de 17 workflows.

## Conventions de lecture

- « Ancienne branche » signifie que le `push` est limité à une branche de mission historique ; `workflow_dispatch` reste généralement disponible.
- Aucun job ne déclare de `needs` : les jobs multiples sont déjà parallélisables. La plupart des workflows n’ont toutefois qu’un job aux steps séquentiels.
- Les durées ne sont documentées que pour les trois runs M190 effectivement mesurés. Aucune durée n’est inventée pour les autres workflows.
- « Env brut » signale une écriture de sortie Supabase ou d’alias dans `$GITHUB_ENV`, avec risque d’exposition si le debug de step est actif.

## Inventaire des 21 workflows

| # | Workflow | Déclencheurs, branches et filtres | Jobs / dépendances | Suites exécutées | Risques, redondance et parallélisation |
|---:|---|---|---|---|---|
| 1 | `ai-hardening-m171-integration.yml` | Push `vibe/integration-ai-hardening-m171-20261229-634a74`, dispatch ; aucun filtre de chemins | `validate`, seul, 60 min | L1 runtime/backend/app, L2 complet, L3 M160→B2 + P9-R3/R4/R5, intégrés M166/M168/M169/B1/B2/P9 | Env brut ; pas de PR ; boucle intégrée qui s’arrête au premier échec ; forte redondance avec HOME/M169 ; L1, L2 et L3 pourraient être des jobs parallèles. |
| 2 | `home-native-v1.yml` | Push et PR vers `integration/progression-hardening-m171-20261229`, dispatch | `validate`, seul, 45 min | L1 complets, L2 hors `p9-r2-photo`, L3 M160→M184 sélectionnée, intégrés M166/M169/M174/M175/M177/child/M178/M180/M184 | Env brut **corrigé M192** ; arrêt au premier échec intégré **corrigé M192** ; M175 rouge ; M159/P9 absents ; job unique séquentiel et redondant avec M169. Run M190 : 3 min 16 s jusqu’à l’échec. |
| 3 | `m159-l3-reconstruction.yml` | Push sur trois branches recovery/feature avec filtres `backend`, `tests/l3`, prototypes et workflow, dispatch | `l3`, seul, 60 min | Config Supabase, backend L1, M153 L1, deux L2 M157, M159 L3 via `backend/scripts/run-l3.mjs` | Pas de PR d’intégration ; double L2 volontaire pour stabilité ; M159 rouge localement ; runner L3 limité explicitement à `m159.test.js`. |
| 4 | `m160-pin-l3.yml` | Push `feature/m160-child-pin-20261228`, dispatch | `l3`, seul | Supabase réel et `tests/l3/m160.test.js` | Env brut ; pas de PR ; couverture historique seulement ; job unique non parallélisé. |
| 5 | `m163-packaging-l3.yml` | Push `feature/m163-m136-runtime-packaging`, dispatch | `l3`, seul | M160 + M163 sur Auth/PostgreSQL réels | Env brut ; pas de PR ; redondance M160 avec de nombreux autres workflows. |
| 6 | `m164-session-l3.yml` | Push `feature/m164-quiz-session-resume-20261228`, dispatch | `l3`, seul | M160/M163/M164 | Env brut ; pas de PR ; redondance historique. |
| 7 | `m165-1-1-family-revision-l3.yml` | Push `fix/m165-1-1-family-revision-20261228`, dispatch | `l3`, seul | M160/M163/M164/M165/M165.1/M165.1.1 | Env brut ; pas de PR ; redondance historique. |
| 8 | `m165-1-fidelity-l3.yml` | Push `feature/m165-1-fidelite-certification-20261228`, dispatch | `l3`, seul | M160/M163/M164/M165/M165.1 | Env brut ; pas de PR ; redondance historique. |
| 9 | `m165-progression-l3.yml` | Push `feature/m165-progression-projection-20261228`, dispatch | `l3`, seul | M160/M163/M164/M165 | Env brut ; pas de PR ; redondance historique. |
| 10 | `m166-e2e-integrated.yml` | Push `feature/m166-e2e-integrated-20261228`, dispatch | `e2e-integrated`, seul | Installation, Supabase réel, build et `m166.e2e.test.js` | Env brut ; pas de PR ; E2E dupliqué dans HOME/M169/M170/P9 ; steps séquentiels. |
| 11 | `m167-visual.yml` | Push `feature/m167-visual-integration-20261228`, dispatch | `l1-l2` et `l3-e2e`, sans `needs`, donc parallèles | L1/L2 visuels, L3 M160→M165.1.1, E2E M166 | Env brut ; pas de PR ; deux E2E à la suite dans le second job ; redondance L1/L2 avec M168/M169. |
| 12 | `m168-ai-reliability.yml` | Push `feature/m168-ai-reliability-20261228`, dispatch | `l1-l2` et `l3-e2e`, parallèles | L1/L2, L3 M160→M168, E2E M166/M168 avec fournisseur simulé loopback | Env brut ; pas de PR ; arrêt possible au premier E2E ; ne valide pas un fournisseur externe réel. |
| 13 | `m169-offline-resilience.yml` | Push `feature/m169-offline-resilience-20261229`, PR vers l’intégration (`opened`, `synchronize`, `reopened`, `ready_for_review`), dispatch | `l1-l2` et `l3-e2e`, parallèles | L1/L2 complets, L3 huit fichiers, intégrés M166/M168/M170-B2/M169/M184 | Allowlist de branches **supprimée M192** ; env protégé dès M190 ; agrégation des échecs déjà présente ; fournisseur simulé ; redondance partielle avec HOME. Run M190 : environ 2 min 20 s. |
| 14 | `m170b1-guest-identity.yml` | Push `vibe/m170b1-guest-identity-634a74`, dispatch | `validate`, seul, 60 min | L1/L2/L3 B1, intégrés M166/M168/M169/B1, puis second stack autoconfirmation | Deux écritures env brutes ; pas de PR ; deux stacks séquentielles et forte redondance ; parallélisation possible des L1/L2/L3. |
| 15 | `m170b2-guest-quota.yml` | Push `vibe/m170b2-guest-quota-634a74`, dispatch | `validate`, seul, 60 min | L1/L2/L3 B1/B2, intégrés M166/M168/M169/B1/B2, second stack autoconfirmation | Deux écritures env brutes ; pas de PR ; redondance avec B1 et M169 ; séquentiel. |
| 16 | `m171-adaptive-quiz.yml` | Push `vibe/m171-adaptive-quiz-634a74`, dispatch | `validate`, seul, 60 min | L1/L2, L3 M160→B2/P9-R3/R4/R5, intégrés en boucle | Env brut ; pas de PR ; pas de `name` de workflow ; boucle arrêtée au premier échec ; redondance AI hardening/P9-R5. |
| 17 | `p9-r2-photo-fail-closed.yml` | Push `vibe/p9-r2-photo-fail-closed-634a74`, dispatch | `validate`, seul, 60 min | L1/L2, L3 M168/B2, E2E M168/B2 avec IA simulée | Env brut ; pas de PR ; ne prouve pas le fournisseur réel ; redondance M168/M170-B2. |
| 18 | `p9-r4-pre-auth-investigation.yml` | Push `vibe/p9-r4-pre-auth-gates-634a74`, dispatch | `validate`, seul, 60 min | L1/L2, L3 M160→B2/P9-R4, E2E groupés | Env brut ; pas de PR ; commande E2E groupée arrêtée au premier échec. |
| 19 | `p9-r5-guest-erasure.yml` | Push `vibe/p9-r5-guest-erasure-634a74`, dispatch | `validate`, seul, 60 min | L1/L2, L3 M160→B2/P9-R3/R4/R5, E2E groupés | Env brut ; pas de PR ; pas de `name` ; P9-R3/R5 rouges localement ; E2E groupé avec arrêt précoce. |
| 20 | `progression-hardening-m171.yml` | Push et PR vers l’intégration | `backend-boundaries` et `runtime-config`, parallèles | Tests backend progression/récompenses/catalogue explicites, générateur de configuration et tout `runtime/test/*.test.js` | Smoke rapide utile mais pas une validation complète ; pas de L2/L3 intégré ni timeout explicite. Run M190 : environ 11 s, deux jobs verts. |
| 21 | `runtime-validation.yml` | Push `feature/runtime-independent-20261228` avec filtres runtime/app/backend/tests/workflows, dispatch | `runtime-and-app`, seul | Runtime/backend L1, build et smoke Chromium | Pas de PR d’intégration ; filtres de chemins utiles ; pas de timeout explicite ; redondance avec M159 et workflows L1. |

## Constats transversaux

1. **Déclenchement** : seuls HOME, M169 et Progression couvrent nativement les PR vers la branche d’intégration. Les 18 autres fichiers sont historiques ou manuels.
2. **Dépendances** : aucun `needs` n’est déclaré. Les workflows à deux jobs sont déjà parallèles ; les workflows à job unique exécutent tout séquentiellement.
3. **Filtres de chemins** : seulement M159 et Runtime Validation en déclarent. Les autres exécutions ne sont pas optimisées par nature de changement.
4. **Faux verts potentiels** : allowlist M169, exclusion L2 HOME, tests historiques non déclenchés, arrêts au premier échec et l’absence de matrice consolidée. Aucun `continue-on-error` n’a été trouvé dans les 21 fichiers.
5. **Secrets** : 17 fichiers contenaient `$GITHUB_ENV` avant M192 ; HOME est corrigé, il en reste 16. M169 utilise déjà un fichier mode 0600. Le debug GitHub global reste un sujet admin, pas un correctif YAML suffisant.
6. **Durées/redondances** : M190 a mesuré environ 11 s pour Progression, 2 min 20 s pour M169 et 3 min 16 s pour HOME jusqu’à son échec. Les suites L1/L2 et plusieurs E2E sont dupliquées ; une consolidation par shards est préférable à l’ajout de nouveaux workflows monopostes.
7. **Timeouts** : neuf workflows déclarent 45 ou 60 minutes ; les autres n’ont pas de timeout explicite.
