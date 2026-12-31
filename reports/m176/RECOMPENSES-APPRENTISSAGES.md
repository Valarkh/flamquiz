# M176 — Aligner les récompenses sur les apprentissages

## Cadre et décision livrée

- Branche : `integration/progression-hardening-m171-20261229`.
- Base de travail : `56e53879942d68eb1119712585aa614a7d3db7b6`.
- Aucun changement sur `main` ou dans `preserved/`.
- Aucune migration, réécriture d’historique, publication, fusion ou déploiement.
- Les seuils pédagogiques existants et les règles M173/M174/M175 ne sont pas modifiés.

La politique livrée distingue trois états qui étaient auparavant mélangés :

1. **acquis historique** : ligne `flamquiz.profile_badges` ou événement `reward_events` déjà persisté ;
2. **éligible pédagogique courant** : seuil de leçon atteint dans la projection, mais pas encore acquis ;
3. **nouvelle acquisition** : franchissement d’un seuil pédagogique lors de la complétion transactionnelle courante.

Les anciennes valeurs locales `stars.badges` ne sont pas promues en acquis serveur : elles peuvent être forgées et ne constituent pas une preuve. Elles restent stockées et sont explicitement présentées comme non certifiées lorsqu’aucune projection exploitable n’existe.

## Cartographie avant / après

| Mécanisme | Avant | Après M176 |
|---|---|---|
| Étoiles de complétion | `1 + bonus >= 75 % + bonus de record`, avec une limite quotidienne | `0` pour toute nouvelle complétion ; `recordBonus: false` |
| Records | Pouvait donner une étoile supplémentaire | `newRecord` reste une donnée historique, sans récompense |
| Anciens badges de volume | `q1`, `q10`, `q50` éligibles puis acquis | Aucune nouvelle éligibilité ni acquisition ; les acquis existants restent projetés |
| Anciens badges de fréquence | `j5`, `j30`, `r1`, `r10`, `r30` | Aucune nouvelle éligibilité ni acquisition |
| Anciens badges de score/record | `p1`, `p10`, `u1`, `u10` | Aucune nouvelle éligibilité ni acquisition |
| Anciens badges d’étoiles | `s25`, `s100` | Aucune nouvelle éligibilité ni acquisition ; les anciennes étoiles restent comptées dans l’historique |
| Badges pédagogiques | Éligibles et mélangés aux acquis dans `badges` | `eligibleBadges` et `acquiredBadges` sont stricts ; `badges` ne contient que les acquis persistants |
| Acquisition transactionnelle | Tous les éligibles courants pouvaient être insérés à chaque complétion | Comparaison avant/après ; sont ignorés les badges déjà acquis ou déjà éligibles avant la tentative |
| Flamme et série | `currentStreak`, `lostDays`, récupération par quiz bonus | `currentStreak: 0`, `lostDays: 0` ; seule la dernière activité informative est conservée |
| Combo | Compteur, meilleur combo et animation « en série » | Supprimés des parcours enfant |
| Objectif quotidien | Objectif de quiz, révision du jour et pression de maintien | Révision libre, sans objectif quotidien ni série à préserver |
| Niveau par étoiles | Niveau calculé tous les 10 étoiles | Supprimé ; les étoiles sont libellées « historiques » |
| Personnalisation par révisions | Nouveaux paliers avatar/couleur selon `metrics.rev` | Tiers serveur à `0`, plus d’incrément local `stars.rev` ; les choix déjà effectués sont conservés |
| Tentatives et événements | Historiques persistants | Inchangés ; aucune suppression ou réécriture |

### Seuils pédagogiques conservés à l’identique

| Badge | Métrique | Seuil inchangé |
|---|---|---:|
| `e3` | leçons explorées | 3 |
| `em` | leçons de maths explorées | 10 |
| `ef` | leçons de français explorées | 7 |
| `ea` | leçons explorées | 33 |
| `ex` | leçons maîtrisées | 33 |

Les seuils de leçon restent également inchangés : exploration à `4`, maîtrise à `6`, base `current`/`ever` et réinitialisation du meilleur score courant après `30` jours. Cette dernière règle pédagogique historique n’efface aucun badge déjà acquis et ne crée aucune perte de flamme ou de combo.

### Acquisition pédagogique

Seuls `e3`, `em`, `ef`, `ea` et `ex` peuvent être nouvellement acquis. Lors d’une complétion, le backend lit la projection avant insertion de la tentative, puis la projection après insertion. Un badge n’est inséré que s’il est nouvellement éligible et n’était ni acquis ni déjà éligible auparavant. Cela empêche :

- une attribution rétroactive sur `everBest` ;
- une attribution tardive parce qu’un ancien seuil était déjà franchi ;
- une attribution par simple répétition sans nouvelle progression ;
- une double attribution lors d’un rejeu idempotent.

## Affichages enfant et hors ligne

- Le shell natif affiche « badges acquis » et « étoiles historiques », sans flamme ni série quotidienne.
- Le jeu legacy ne contient plus les mécanismes de combo, perte/récupération de flamme, niveau par étoiles ou cadeaux de révision.
- Le score final, les explications, la reprise de session et la scène de fin sont conservés.
- Un badge éligible hors ligne n’est jamais présenté comme acquis.
- Sans projection certifiée, les anciennes valeurs locales sont libellées « Valeur locale historique — non certifiée » et le compteur des acquis certifiés reste à zéro.
- Lors de la première synchronisation d’un profil, les badges historiques ne sont pas annoncés comme « nouveaux » : une notification de nouveau badge exige une projection certifiée avant/après.
- Une complétion pending n’a pas de résultat confirmé ; le pont retourne `outcome: null` jusqu’à confirmation.

## Fichiers de production modifiés

- `backend/src/completions.js`
- `backend/src/progression.js`
- `runtime/src/reward-policy.js` — nouvelle politique partagée : 19 IDs, cinq badges pédagogiques et leurs seuils.
- `runtime-app/src/native-home.js`
- `runtime-app/src/main.js`
- `runtime-app/public/legacy/index.html`

Aucune table n’est modifiée. `profile_badges`, `attempts`, `operations`, `reward_events` et `profile_aggregates` conservent leur schéma et leurs données.

## Tests et fixtures modifiés ou ajoutés

### Nouveaux tests M176

- `backend/test/m176-reward-policy.test.js` — six tests : 60 quiz, 40 jours, 35 jours de révision, records, étoiles, acquis historiques, 33 leçons, répétitions, interruption et absence de nouvelles étoiles.
- `tests/l3/m176.test.js` — quatre tests avec GoTrue et PostgreSQL réels : volume/fréquence, conservation historique, acquisition `e3` au troisième franchissement, répétitions et absence de rétro-attribution.
- `runtime-app/test/unit/reward-policy.test.js` — concordance du miroir inline, absence des mécanismes combo/flamme et origine des badges acquis.
- Deux scénarios Chromium ajoutés à `runtime-app/test/m165-1-certified.e2e.test.js` : éligible non acquis hors ligne et anciennes valeurs locales non certifiées.

### Suites alignées sans suppression des témoins historiques

- `backend/test/progression-acquired.test.js`
- `backend/test/progression-calendar.test.js`
- `backend/test/progression-reward-boundaries.test.js`
- `backend/test/progression-streak-invariants.test.js`
- `backend/test/progression.test.js`
- `backend/test/reward-calculation-boundaries.test.js`
- `backend/test/rewards.test.js`
- `backend/test/snapshots-progression.test.js`
- `runtime-app/test/unit/native-home.test.js`
- `runtime-app/test/home-native.e2e.test.js`
- `runtime-app/test/m165-1-certified.e2e.test.js`
- `runtime-app/test/m165-progression.e2e.test.js`
- `runtime-app/test/integrated/m166.e2e.test.js`
- `runtime-app/test/integrated/m169.e2e.test.js`
- `tests/l3/m159.test.js`
- `tests/l3/m163.test.js`
- `tests/l3/m165.test.js`
- `tests/l3/m165_1.test.js`

Pour M166 et M165.1, les anciens badges/étoiles sont semés explicitement comme fixtures historiques. Les assertions de persistance sont ainsi conservées, tandis que les nouvelles complétions doivent produire zéro étoile et aucun ancien badge.

## Intégration continue

- `.github/workflows/home-native-v1.yml` : ajout de `tests/l3/m176.test.js` à `Real L3 regression suites`, sans retirer les suites existantes. Les tests unitaires et L2 nouveaux sont déjà inclus par les globs du workflow.
- `.github/workflows/progression-hardening-m171.yml` : ajout de `backend/test/m176-reward-policy.test.js` aux tests de frontières.

Les liens des deux workflows sur le SHA exact sont fournis dans le message de livraison, après push. Ils ne sont pas écrits dans ce fichier afin de ne pas modifier le SHA une fois la CI terminée.

## Résultats locaux finaux

Toutes les commandes ci-dessous ont été exécutées sur le working tree livrable, avec des stacks natives Supabase jetables en loopback détruites après usage.

| Famille | Résultat |
|---|---|
| Backend `npm run check` | Succès |
| Backend `npm run test:unit` | **181/181** |
| Runtime `npm run check` + tests runtime/offline | **146/146** |
| Application `test/unit/*.test.js` | **51/51** |
| Build Vite | Succès |
| Chromium L2 exact du workflow, hors `p9-r2-photo.e2e.test.js` volontaire | **88/88** |
| L3 réelle complète avec M176 | **85 pass, 0 fail, 1 skip** sur 86 |
| Intégré M166 | **6/6** |
| Intégré M169 | **6/6** |
| Intégré M174 | **7/7** |
| Intégré M175 | **6/6** |
| Intégré Child Path | **5/5** |

Le skip L3 est le test M170-B1 `AUTOCONFIRM` déjà existant et documenté ; il n’est pas lié à M176.

La nouvelle suite unitaire M176 avait initialement produit **2 pass / 4 fail** contre l’ancien moteur, notamment les 14 anciens badges, la flamme et les étoiles. Après correction, elle passe **6/6**. Les premiers essais L2 avaient aussi détecté la suppression accidentelle du score final dans le legacy ; le score et la scène ont été rétablis, puis toute la matrice L2 a été rejouée à **88/88**.

## Limites et arbitrages restants

- Aucune nouvelle échelle d’étoiles pédagogiques n’a été inventée. Les anciens événements d’étoiles sont préservés ; les nouvelles attributions automatiques sont arrêtées. Les badges de seuils pédagogiques existants demeurent les récompenses automatiques conservées.
- Les anciens badges uniquement locaux ne peuvent pas être certifiés rétrospectivement, car ils sont indistinguables de valeurs forgées.
- Les anciens caches natifs contenant d’anciens `eligibleBadges` de volume/fréquence sont refusés par le validateur et doivent être rafraîchis depuis le serveur. Les anciens champs de flamme/tiers encore acceptés pour compatibilité ne sont plus affichés comme récompenses.
- Les choix d’avatar/couleur déjà enregistrés localement sont conservés. Les anciens paliers serveur calculés à partir des révisions n’étaient pas des acquisitions persistantes distinctes ; ils ne génèrent plus de nouveau déblocage.
- Le modèle générique `prototype-local/m153-quiz-completion` conserve sa capacité historique à lire `reward.thresholds`. Ce n’est pas une source d’acquisition serveur : dans le moteur réel, `backend/src/completions.js` remplace le résultat par `stars: 0` et `recordBonus: false`.
- La réinitialisation pédagogique historique après 30 jours et les seuils 4/6 n’ont pas été arbitrés à nouveau dans M176.
- Les captures M174 régénérées pendant les tests et les verrouillages Supabase ont été restaurés/supprimés ; ils ne font pas partie de la livraison.

## Confirmation de préservation

- Les badges présents dans `profile_badges` restent projetés même après inactivité, reset courant ou changement de niveau.
- Les anciens `reward_events`, y compris leurs étoiles et records, restent dans les snapshots et les totaux historiques.
- Les tentatives et opérations ne sont ni supprimées ni réécrites.
- Les cinq seuils pédagogiques et les règles de maîtrise sont inchangés.
- Aucune nouvelle récompense n’est liée au volume de quiz, aux jours d’activité, aux records, aux étoiles accumulées, aux révisions répétées, au temps passé, à un combo ou à une série quotidienne.
