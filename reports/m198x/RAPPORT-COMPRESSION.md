# M198.X — Benchmark comparatif de compression des photos Mistral

## 1. Verdict

**OPTIMISATION NON VALIDÉE — AJUSTER.**

Le profil B (1280 px, JPEG 0,82) réduit réellement le poids des images et les tokens d’entrée dans cet échantillon, avec une latence typique favorable. Ces gains ne suffisent pas à promouvoir B comme profil définitif : des choix équivalents rendent trois quiz ambigus, une astuce est factuellement fausse, huit appels ont expiré et le cas à trois photos n’a produit aucune réponse exploitable. La CI globale est également rouge sur l’assertion L2 historique de dimensions.

Conserver **A (1600 px, JPEG 0,85) comme référence de secours**. Corriger les ambiguïtés de choix, fiabiliser les timeouts et le parcours à trois photos, arbitrer la non-régression L2, puis refaire un benchmark séparé avec une autorisation de budget explicite.

| Critère | Résultat mesuré |
|---|---:|
| Appels réels autorisés et tentés | 36/36 |
| Réponses HTTP 200 | 28/36 |
| Timeouts à 60 s | 8/36 |
| Passes automatiques initiales | 9/36 |
| Passes automatiques après réévaluation hors ligne | 25/36 |
| Réussites finales après revue manuelle Vibe non indépendante | 24/36 (66,67 %) |
| Réussites finales parmi les HTTP 200 | 24/28 (85,71 %) |
| Paires A/B HTTP 200 complètes | 13/18 |
| Pertes de qualité B démontrées dans les paires complètes | 0 |
| Preuves de qualité manquantes | 5 paires |

Les 24 réussites finales ne sont pas une validation pédagogique humaine indépendante ni une validation de production. Les huit timeouts sont des **preuves manquantes**, pas des échecs pédagogiques démontrés.

## 2. Identification, périmètre et gouvernance

| Élément | Valeur |
|---|---|
| Dépôt / branche | `Valarkh/flamquiz` / `test/mistral-eu-auth-20270102` |
| SHA du code effectivement mesuré | `cde2f144c11fa781eb5a7560daff4ab015f26a02` |
| SHA initial du candidat B | `4a826a76b28a430ed73127011403e34f6dbd0cf5` |
| SHA de référence du compresseur A | `99a16cc114b82749b8ae431baf01f40d9df7d790` |
| SHA-256 de `backend/src/ai.js` | `336d9a9fbe49cf96c2555914ddbaf00d42aa9b190921f65280336d2ca2a89c8c` |
| Commit initial du benchmark | `cde2f144c11fa781eb5a7560daff4ab015f26a02` — `test(photo): add Mistral compression benchmark` |
| SHA du présent addendum | Consigné dans le commit de livraison et la réponse finale ; un fichier ne peut pas contenir son propre SHA |

Les sources du compresseur A et B sont identiques hors `MAX_IMAGE_DIMENSION` et `JPEG_QUALITY`. L’adaptateur réel est `createQuizGenerator` dans `backend/src/ai.js`. Aucun paramètre de compression n’a été changé pendant les mesures. `main`, `preserved/`, le parcours utilisateur, les quotas M201 et les validateurs de production n’ont pas été modifiés. Aucun merge ni déploiement n’est effectué.

## 3. Protocole reproductible

| Paramètre | Valeur |
|---|---|
| Profil A | dimension maximale 1600 px ; qualité JPEG 0,85 ; source réelle au SHA de référence |
| Profil B | dimension maximale 1280 px ; qualité JPEG 0,82 ; source réelle candidate |
| Modèle / endpoint | `mistral-small-2603` (Small 4 dans la mission) / `https://api.eu.mistral.ai/v1/chat/completions` |
| Paramètres de génération | température 0,2 ; timeout 60 000 ms ; même prompt et mêmes paramètres pour A et B |
| Corpus | 11 images synthétiques originales, 9 scénarios, dont un cas à trois photos ; aucune photo réelle ou d’enfant |
| Compression | chaque original compressé une fois dans Chromium par chaque vrai compresseur ; les mêmes JPEG A/B réutilisés dans les deux passages |
| Ordre | passage 1 A puis B ; passage 2 B puis A ; appels séquentiels, pause de 500 ms, aucun retry |
| Arrêt de sécurité | 401, 402, 403 ou 429 ; aucun de ces statuts n’est survenu |
| Vérité terrain | identifiants A/B/C visibles, réponses attendues hors prompt, champ `sourceId` comparé séparément |

Le preflight Chromium avec 36 réponses mockées vérifie la mécanique et le scan, mais **ne constitue aucune preuve réelle de tokens, de latence ou de qualité**. Les mesures ci-dessous proviennent uniquement du job réel.

## 4. Exécution et liens GitHub

| Run / job | SHA | Résultat exact |
|---|---|---|
| [M198.X photo compression benchmark — run 53339569761](https://github.com/Valarkh/flamquiz/actions/runs/53339569761) | `cde2f144…` | **failure** global, attempt 1 ; preflight job `165188682039` **success** ; job réel `165188927347` **failure** |
| [Mistral qualification — run 53339569686](https://github.com/Valarkh/flamquiz/actions/runs/53339569686) | `cde2f144…` | **failure** global ; job `l1-l2` `165188681505` **failure** ; job `l3-e2e` `165188681796` **success** |

Dans le run réel, `attemptedCalls: 36`, `realCallCount: 36`, `completed: true` et `stopReason: null`. Le job réel retourne un code 1 parce que le contrôle automatique initial compte 27 échecs ; cela ne signifie pas que 27 appels HTTP ont échoué. Le décompte transport est bien 28 HTTP 200 et 8 timeouts.

- [Artefact réel 18483011802](https://github.com/Valarkh/flamquiz/actions/runs/53339569761/artifacts/18483011802) — 959 204 octets ; SHA-256 du ZIP `a32bdc3a28cb64dbcac82ea8793a2865236961c8bd540548b62cd006fa1ef35a`.
- Artefact preflight mocké `18481643905`, conservé séparément et explicitement non probant pour le fournisseur réel.
- Copies versionnées : [original réel](preuves/run-53339569761-original/), [preflight mocké](preuves/run-53339569761-preflight-mocke-non-preuve/), [réévaluation hors ligne](preuves/run-53339569761-reevaluation-hors-ligne/) et [analyse appariée](preuves/analyse-appariee.json).

## 5. Mesures globales et analyse appariée

### 5.1 Poids et tokens

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids total des 11 images | 454 771 o | 325 563 o | -28.4117 % poolé |
| Réduction moyenne du poids par cas | — | — | −27.724966 % |
| Tokens d’entrée — 13 paires complètes (somme poolée) | 38685 | 29714 | -23.1899 % |
| Tokens d’entrée — 13 paires complètes — moyenne des écarts par paire | — | — | -23.1588 % |
| Tokens d’entrée — 13 paires complètes — médiane des écarts par paire | — | — | -23.2949 % |
| Tokens de sortie — 13 paires complètes (somme poolée) | 6205 | 6243 | +0.6124 % |
| Tokens de sortie — 13 paires complètes — moyenne des écarts par paire | — | — | +0.7680 % |
| Tokens de sortie — 13 paires complètes — médiane des écarts par paire | — | — | -2.5641 % |
| Tokens totaux — 13 paires complètes (somme poolée) | 44890 | 35957 | -19.8998 % |
| Tokens totaux — 13 paires complètes — moyenne des écarts par paire | — | — | -19.9081 % |
| Tokens totaux — 13 paires complètes — médiane des écarts par paire | — | — | -20.2348 % |

La réduction moyenne des tokens d’entrée par cas, sur les mesures disponibles, est de **23,076621 %**. Elle ne doit pas être confondue avec le ratio poolé des 13 paires complètes (**23,189867 %**). Les tokens de sortie ne diminuent pas sur la somme poolée : **+0,612409 %**. Aucun montant absolu n’est déduit de ces pourcentages.

### 5.2 Latence

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Médiane des latences HTTP 200 | 7 558 ms | 5 017 ms | -33.6200 % |
| Moyenne des écarts par paire complète | — | — | -27.8905 % |
| Médiane des écarts par paire complète | — | — | -28.6407 % |
| Somme poolée des 13 paires complètes | 186 585 ms | 70 591 ms | -62.1668 % |
| Moyenne par cas, toutes tentatives | — | — | -39.7181 % |
| Moyenne par cas, HTTP 200 uniquement | — | — | -31.7092 % |

La somme poolée de latence est fortement biaisée par les valeurs A de 51 045 ms et 54 562 ms. Retenir une amélioration typique d’environ **28 à 34 %**, pas une garantie. Les moyennes toutes tentatives incluent les timeouts et les moyennes HTTP 200 ont des effectifs inégaux ; elles sont secondaires par rapport aux paires complètes.

## 6. Résultats par scénario

Les tokens sont des moyennes sur les réponses HTTP 200 disponibles ; `(n)` indique le nombre de mesures d’entrée. La latence indique la moyenne de toutes les tentatives, timeouts inclus. `Réussites` est le nombre de PASS finaux sur les deux appels du profil.

| Cas | Dimensions A / B | Poids A / B (o ; écart) | Entrée A / B (n) | Sortie A / B | Total A / B | Latence A / B (ms) | Réussites A / B | HTTP 200 / timeouts A / B |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Calcul (`calcul`) | 1600×1200 / 1280×960 | 32308 / 23284 (-27.93 %) | 3032 (2) / 2325 (2) | 466 / 460.5 | 3498 / 2785.5 | 33392 / 5167 | 2/2 / 2/2 | 2/0 / 2/0 |
| Fractions, exposants et petits caractères (`fractions-exposants`) | 1600×1200 / 1280×960 | 46789 / 34303 (-26.69 %) | 3038 (2) / 2331 (2) | 519 / 531 | 3557 / 2862 | 6942 / 6193 | 0/2 / 1/2 | 2/0 / 2/0 |
| Français dense (`francais-dense`) | 1600×1200 / 1280×960 | 80100 / 56654 (-29.27 %) | 3043 (1) / 2336 (2) | 513 / 527.5 | 3556 / 2863.5 | 33093.5 / 5572.5 | 0/2 / 2/2 | 1/1 / 2/0 |
| Tableaux et schémas (`tableaux-schemas`) | 1600×1200 / 1280×960 | 61985 / 46609 (-24.81 %) | 3039 (2) / 2332 (2) | 429 / 404 | 3468 / 2736 | 4711.5 / 4648 | 2/2 / 2/2 | 2/0 / 2/0 |
| Photo légèrement inclinée (`inclinee`) | 1600×1200 / 1280×960 | 40696 / 29548 (-27.39 %) | 3034 (2) / 2327 (2) | 455 / 490 | 3489 / 2817 | 7826.5 / 4924.5 | 2/2 / 2/2 | 2/0 / 2/0 |
| Photo légèrement floue (`floue`) | 1600×1200 / 1280×960 | 29241 / 21202 (-27.49 %) | 3035 (2) / 2328 (2) | 484.5 / 511 | 3519.5 / 2839 | 7517 / 6657.5 | 2/2 / 2/2 | 2/0 / 2/0 |
| Faible contraste (`faible-contraste`) | 1600×1200 / 1280×960 | 26661 / 18685 (-29.92 %) | 3034 (1) / 2327 (2) | 467 / 482 | 3501 / 2809 | 32530.5 / 4700 | 1/2 / 2/2 | 1/1 / 2/0 |
| Cadrage serré (`cadre-serre`) | 1600×800 / 1280×640 | 23588 / 17856 (-24.30 %) | 2252 (1) / 1765 (1) | 518 / 442 | 2770 / 2207 | 57282 / 32324.5 | 1/2 / 1/2 | 1/1 / 1/1 |
| Trois photos en une génération (`trois-photos`) | 3 × 1600×1200 / 3 × 1280×960 | 113403 / 77422 (-31.73 %) | n/a (0) / n/a (0) | n/a / n/a | n/a / n/a | 60003 / 60001 | 0/2 / 0/2 | 0/2 / 0/2 |

Pour `cadre-serre`, l’original est réellement rogné à 1740×870 : A produit 1600×800 et B 1280×640. Pour `trois-photos`, les poids sont la somme des trois JPEG et les tokens sont `n/a` car les quatre appels ont expiré.

## 7. Qualité pédagogique et différences A/B

### 7.1 Résultat des 18 paires

| Classification | Nombre | Interprétation |
|---|---:|---|
| BOTH_PASS | 10 | A et B passent la revue |
| B_GAIN | 2 | B passe alors que A échoue |
| B_LOSS | 0 | B échoue alors que A passe |
| BOTH_FAIL | 1 | A et B échouent |
| MISSING_EVIDENCE | 5 | au moins un timeout, comparaison non concluante |

| Cas / passage | Appels A / B | Statuts A / B | Classification | Paire HTTP 200 complète |
|---|---:|---|---|---|
| `cadre-serre` / 1 | 15 / 16 | PASS / PASS | BOTH_PASS | oui |
| `cadre-serre` / 2 | 34 / 33 | NOT_EVALUABLE / NOT_EVALUABLE | MISSING_EVIDENCE | non |
| `calcul` / 1 | 1 / 2 | PASS / PASS | BOTH_PASS | oui |
| `calcul` / 2 | 20 / 19 | PASS / PASS | BOTH_PASS | oui |
| `faible-contraste` / 1 | 13 / 14 | PASS / PASS | BOTH_PASS | oui |
| `faible-contraste` / 2 | 32 / 31 | NOT_EVALUABLE / PASS | MISSING_EVIDENCE | non |
| `floue` / 1 | 11 / 12 | PASS / PASS | BOTH_PASS | oui |
| `floue` / 2 | 30 / 29 | PASS / PASS | BOTH_PASS | oui |
| `fractions-exposants` / 1 | 3 / 4 | FAIL / PASS | B_GAIN | oui |
| `fractions-exposants` / 2 | 22 / 21 | FAIL / FAIL | BOTH_FAIL | oui |
| `francais-dense` / 1 | 5 / 6 | FAIL / PASS | B_GAIN | oui |
| `francais-dense` / 2 | 24 / 23 | NOT_EVALUABLE / PASS | MISSING_EVIDENCE | non |
| `inclinee` / 1 | 9 / 10 | PASS / PASS | BOTH_PASS | oui |
| `inclinee` / 2 | 28 / 27 | PASS / PASS | BOTH_PASS | oui |
| `tableaux-schemas` / 1 | 7 / 8 | PASS / PASS | BOTH_PASS | oui |
| `tableaux-schemas` / 2 | 26 / 25 | PASS / PASS | BOTH_PASS | oui |
| `trois-photos` / 1 | 17 / 18 | NOT_EVALUABLE / NOT_EVALUABLE | MISSING_EVIDENCE | non |
| `trois-photos` / 2 | 36 / 35 | NOT_EVALUABLE / NOT_EVALUABLE | MISSING_EVIDENCE | non |

Les gains B sont les fractions du passage 1 (appel 3 A échoué, appel 4 B réussi) et le français du passage 1 (appel 5 A échoué, appel 6 B réussi). L’échec commun est fractions passage 2 (appels 22 A et 21 B). L’absence de `B_LOSS` dans cet échantillon ne démontre pas l’absence de risque sur d’autres images.

### 7.2 Défauts confirmés

| Appel | Cas / profil | Défaut retenu |
|---:|---|---|
| 3 | fractions, passage 1, A | Choix C : `6/4`, `1 1/2` et `3/2` valent tous 1,5 ; plusieurs réponses sont donc correctes. |
| 5 | français, passage 1, A | Astuce C factuellement fausse : « Cherche le verbe qui commence par “nous” ou se termine par “-ons” ». |
| 21 | fractions, passage 2, B | `3/2` et `6/4` cohabitent dans les choix. |
| 22 | fractions, passage 2, A | `3/2` et `6/4` cohabitent ; l’astuce les présente à tort comme deux réponses acceptables dans la même liste. |

L’appel 4 reste un PASS avec réserve rédactionnelle : `6/4` n’est pas simplifié, mais la valeur est unique, correcte et expliquée. Les 28 réponses HTTP 200 ont les bons identifiants de source et les bonnes réponses marquées après normalisation ; les défauts restants concernent principalement l’ambiguïté des choix et une astuce.

### 7.3 Contenu brut et différences

- [réponses brutes et métadonnées](preuves/run-53339569761-original/raw/) ; [résultats JSON réévalués](preuves/run-53339569761-reevaluation-hors-ligne/results-reevaluated.json) ; [CSV](preuves/run-53339569761-reevaluation-hors-ligne/results-reevaluated.csv).
- [différences A/B](preuves/run-53339569761-original/differences.json) : 18 entrées, 13 avec deux JSON bruts. Les 13 comparaisons de contenu sont toutes différentes (`contentIdentical: false`) ; les 5 autres sont incomplètes et ne prouvent aucune différence de contenu.
- [images originales et JPEG effectivement envoyés](preuves/run-53339569761-original/images/) : les aperçus A/B et leurs SHA-256 sont conservés.

## 8. Timeouts et preuves manquantes

| Appels | Scénario | Profils | Constats |
|---|---|---|---|
| 17, 18 | trois photos, passage 1 | A, B | `AI_PROVIDER_TIMEOUT` après 60 s ; aucun token ni quiz exploitable |
| 24 | français dense, passage 2 | A | timeout ; B (appel 23) est un PASS |
| 32 | faible contraste, passage 2 | A | timeout ; B (appel 31) est un PASS |
| 33, 34 | cadrage serré, passage 2 | B, A | deux timeouts ; paire non évaluable |
| 35, 36 | trois photos, passage 2 | B, A | deux timeouts ; paire non évaluable |

Aucun retry n’a été effectué. Les quatre appels du cas à trois photos ont tous expiré : aucune conclusion sur la qualité ou les tokens de ce parcours n’est possible. Les cinq paires incomplètes sont conservées comme `MISSING_EVIDENCE`.

## 9. Réévaluation hors ligne : ce qui a changé et ce qui n’a pas changé

Les résultats originaux sont conservés sans écrasement. La première passe automatique ne retenait que 9/36 réussites, notamment parce que des formulations mathématiquement équivalentes (« multiplié par », « fois », « exposant ») ne reconnaissaient pas les questions attendues. La réévaluation hors ligne :

1. normalise ces formulations dans le **validateur de benchmark uniquement** ;
2. conserve les tokens absents comme `null` au lieu de les transformer en zéro ;
3. distingue les timeouts des pertes de qualité ;
4. ajoute un contrôle plus strict d’unicité sémantique des choix, qui refuse les fractions équivalentes.

Ce traitement fait passer le contrôle automatique de 9 à 25 passes, puis la revue manuelle retire l’appel 5 pour son astuce fausse, soit 24 PASS finaux. Il ne s’agit pas d’une modification du validateur backend ni d’une suppression d’assertion de sécurité. Les 11 tests unitaires du validateur de benchmark couvrent ces cas, y compris `6/4`, `1 1/2` et `3/2`.

Commandes de reproduction hors ligne, sans appel API :

```bash
node --test runtime-app/test/m198x/quality.test.mjs
node runtime-app/test/m198x/reevaluate.mjs \
  reports/m198x/preuves/run-53339569761-original/results.json \
  /tmp/m198x-reevaluated 53339569761
python3 runtime-app/test/m198x/paired_analysis.py \
  /tmp/m198x-reevaluated/results-reevaluated.json \
  runtime-app/test/m198x/manual-review.json \
  /tmp/m198x-paired-analysis.json
```

## 10. Non-régression et limites CI

- Les étapes L1 runtime et backend du run de qualification sont en succès (`# fail 0` dans les journaux consultés) ; le build de l’application et le job `l3-e2e` sont également en succès.
- Le job L2 Chromium est **107/109, 2 échecs TAP, 0 skip**. Les deux lignes en échec sont le sous-test et son parent, pour une seule cause : `runtime-app/test/p9-r2-photo.e2e.test.js:115`, « L2 une grande image est limitée à 1600 px ».

```text
expected: { width: 1600, height: 800 }
actual:   { width: 1280, height: 640 }
```

Cette assertion historique n’a pas été modifiée pendant le benchmark. Elle doit être arbitrée avec le nouveau profil, sans la supprimer ni la transformer en skip. **La CI globale n’est donc pas verte.**

## 11. Sécurité et intégrité des preuves

- Scan du job réel : `safe: true`, **77 fichiers scannés, 0 finding**, `keyValueDisplayed: false` ; manifeste initial **78/78 entrées SHA-256 valides**.
- Scan du preflight mocké : **77 fichiers, 0 finding** ; manifeste **78/78 entrées valides**. Ce preflight reste mocké.
- Manifeste de la réévaluation hors ligne : **5/5 entrées valides**. Les manifestes locaux originaux sont conservés dans leurs dossiers respectifs.
- Le manifeste global de ce rapport et le scan consolidé sont fournis dans [preuves/SHA256SUMS](preuves/SHA256SUMS) et [preuves/verification-securite.json](preuves/verification-securite.json). Le manifeste couvre le rapport et les artefacts ; les scripts ajoutés sont scannés séparément et leurs empreintes sont consignées dans le relevé JSON. Le manifeste exclut uniquement son propre fichier et ce relevé, dont les exclusions et les compteurs sont documentés.
- Aucune valeur de clé n’est affichée dans le rapport. La clé locale invalide n’a pas été utilisée ; le run réel a utilisé uniquement le secret CI existant de l’environnement `mistral-test`.

Le scan texte ne prétend pas inspecter le contenu pédagogique des images binaires ; celles-ci sont couvertes par leurs empreintes SHA-256. Les pourcentages de consommation du compte ne sont pas convertis en coût absolu.

## 12. Limites et recommandation finale

- Échantillon limité à 9 scénarios synthétiques et 2 passages ; aucune généralisation à tous les contenus scolaires.
- Revue pédagogique manuelle réalisée par Vibe, **non indépendante** ; aucune validation par un enseignant ou un testeur humain externe.
- Aucun appareil physique, aucun déploiement et aucune validation production.
- Latence très dispersée, 8 timeouts et aucun résultat exploitable pour les trois photos.
- Les réponses mockées du preflight ne sont jamais présentées comme des mesures réelles.
- Le contrat de génération M198 et les quotas M201 ne sont pas modifiés par ce benchmark.

**Recommandation : AJUSTER, ne pas conserver B comme profil validé en l’état.** Les gains de poids et de tokens justifient de poursuivre l’optimisation, mais seulement après correction des choix équivalents, investigation des timeouts/trois photos et arbitrage explicite du test L2. Un nouveau benchmark devra recevoir une nouvelle autorisation de budget et utiliser les mêmes images et le même protocole.
