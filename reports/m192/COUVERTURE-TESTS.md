# M192 — Matrice de couverture des tests

Base : `706d16cac0ec87155ecb0871be1529f07fafe049`, avec les corrections de déclenchement M192 sur M169.

La matrice distingue :

- **Actif PR** : workflow déclenché sur une PR vers `integration/progression-hardening-m171-20261229` ;
- **Historique** : présence dans un workflow limité à une ancienne branche ou au dispatch manuel ;
- **Arbitrage** : exclusion ou incompatibilité qui ne doit pas être transformée en faux vert.

## 1. Suites unitaires et L2

| Famille | Couverture actif PR | Couverture historique / limite |
|---|---|---|
| `runtime/test/*.test.js` | HOME, M169 et Progression par glob | Tous les fichiers présents sont couverts par le glob, y compris offline auth, suppression et révisions. |
| `backend/test/*.test.js` | HOME et M169 via `npm run test:unit` | Progression exécute aussi un sous-ensemble explicite progression/récompenses/catalogue. |
| `runtime-app/test/unit/*.test.js` | HOME et M169 par glob | Le générateur de configuration est également couvert par Progression. |
| `runtime-app/test/*.test.js` (L2 top-level) | M169 via `npm run test:e2e`, désormais sur toute PR d’intégration | HOME exclut `p9-r2-photo.e2e.test.js` ; M169 le couvre. Avant M192, l’allowlist laissait les autres branches sans cette couverture. |
| Prototypes M153 | HOME inclut `prototype-local/m153-quiz-completion/test/offline.test.js` | M159/Runtime Validation couvrent d’autres suites prototypes sur leurs branches historiques. |

## 2. Tests intégrés Chromium

| Test | Actif PR après M192 | Historique / décision |
|---|---|---|
| `m166.e2e.test.js` | HOME + M169 | Nombreux workflows historiques. |
| `m168.e2e.test.js` | M169 | AI hardening, M168, M170, M171, P9-R2/R4/R5 ; fournisseur simulé, pas réel. |
| `m169.e2e.test.js` | HOME + M169 | M170/P9 historiques. |
| `m170b1.e2e.test.js` | **Absent** | Présent dans M170-B1/B2 et P9-R4/R5 historique ; trou actif à arbitrer/planifier. |
| `m170b2.e2e.test.js` | M169 | M170-B2 et P9 historiques. |
| `m174-curator.e2e.test.js` | HOME | Pas de doublon actif M169. |
| `m175.e2e.test.js` | HOME, **rouge** | GET `/ai/quota` contre ancienne assertion zéro `/ai` ; arbitrage produit requis. |
| `m177.e2e.test.js` | HOME | Exécuté après M175 seulement depuis M192 grâce à l’agrégation des échecs. |
| `child-path.e2e.test.js` | HOME | Idem. |
| `m178.e2e.test.js` | HOME | Idem. |
| `m179.e2e.test.js` | **Absent intentionnellement** | `reports/m180/RAPPORT-FINAL.md:168` documente le retrait du E2E IA M179 au profit de M180 ; son L3 reste actif. Ne pas le réactiver sans arbitrage. |
| `m180.e2e.test.js` | HOME | Remplace le parcours de révision M179 dans HOME. |
| `m184.e2e.test.js` | HOME + M169 | Scénario combiné M190 validé sur le SHA M190. |
| `p9-r3.e2e.test.js` | **Absent** | AI hardening/M171/P9-R5 historique seulement. |
| `p9-r4.e2e.test.js` | **Absent** | P9-R4/P9-R5 historique seulement. |
| `p9-r5.e2e.test.js` | **Absent** | AI hardening/M171/P9-R5 historique seulement. |

## 3. Tests L3 Auth/PostgreSQL

### 3.1 Présents sur les workflows actifs

HOME exécute :

```text
m160, m163, m164, m165, m165_1, m165_1_1, m168, m170b1,
 m172, m173, m174, m175, m176, m177, m178, m178-catalogue,
 m179, m180, m181, m182, m184
```

M169 exécute :

```text
m160, m163, m164, m165, m165_1, m165_1_1, m168, m184
```

### 3.2 Absents des workflows actifs

| Test | Couverture historique | Analyse |
|---|---|---|
| `tests/l3/m159.test.js` | Workflow M159 via `backend/scripts/run-l3.mjs`, anciennes branches/dispatch | Fixture `test-image` invalide et autres contrats historiques ; échec local persistant. |
| `tests/l3/m170b2.test.js` | AI hardening, M170-B2, M171, P9-R2/R4/R5 | Trou actif distinct de son E2E, qui est présent dans M169. |
| `tests/l3/p9_r3.test.js` | AI hardening, M171, P9-R5 | Inventaire et badge à réconcilier ; erreur secondaire en cascade. |
| `tests/l3/p9_r4.test.js` | AI hardening, M171, P9-R4/R5 | Couverture historique seulement. |
| `tests/l3/p9_r5.test.js` | AI hardening, M171, P9-R5 | Compteur 54/63 à réconcilier structurellement. |

## 4. Validations qui ne doivent pas être déduites des workflows

| Validation | État dans la CI auditée |
|---|---|
| Fournisseur IA externe réel | Aucun workflow ne prouve un appel externe réel ; les variables `AI_*` des workflows sont des simulations loopback. |
| Cloudflare Workers/Pages | Check externe séparé, en échec sur M190 ; ce n’est pas un job GitHub Actions du dépôt. |
| Appareil physique iOS/Android | Aucun workflow ne remplace un protocole M194 sur appareil réel. |
| Revue pédagogique humaine | Les fixtures synthétiques et les tests de contrat ne valent pas validation éditoriale. |
| Accessibilité/expérience élève réelle | Les tests visuels automatisés ne remplacent pas l’étude M195. |

## 5. Risques de faux vert à traiter en priorité

1. **Allowlist M169** : corrigée M192 ; toute PR d’intégration déclenche désormais les deux jobs.
2. **Arrêt au premier E2E HOME** : corrigé M192 ; tous les scénarios listés sont tentés et le step échoue à la fin si l’un échoue.
3. **Tests actifs manquants** : M170-B1 E2E, M170-B2 L3 et P9 E2E/L3 restent à planifier après revue de leur applicabilité.
4. **Fixtures rouges** : M159/P9-R3/P9-R5 ne doivent pas être rendues vertes en changeant seulement les compteurs ou en affaiblissant les images/badges.
5. **Exclusion M179 E2E** : intention documentée M180, à conserver jusqu’à arbitrage explicite.
6. **Absence de manifeste de couverture** : un nouveau fichier de test peut encore être ajouté sans qu’aucun workflow ne l’exécute. L’architecture cible prévoit un audit de couverture à chaque PR.
