# M198.X — protocole de benchmark A/B

## Identité figée

- Branche : `test/mistral-eu-auth-20270102`.
- Profil A : source réelle de `runtime-app/public/shared/image-sanitizer.js` au SHA `99a16cc114b82749b8ae431baf01f40d9df7d790`, avec `MAX_IMAGE_DIMENSION = 1600` et `JPEG_QUALITY = 0.85`.
- Profil B : même source au SHA de tête du benchmark, avec `MAX_IMAGE_DIMENSION = 1280` et `JPEG_QUALITY = 0.82`.
- Le script refuse de continuer si le code du compresseur diffère ailleurs que dans ces deux constantes, si l’adaptateur `backend/src/ai.js` a changé depuis la référence ou si le HEAD ne correspond pas à `GITHUB_SHA`.
- Adaptateur utilisé pour les deux profils : `createQuizGenerator` de `backend/src/ai.js`, modèle `mistral-small-2603`, endpoint EU par défaut, température 0,2 et timeout 60 secondes.

## Corpus et vérité terrain

`cases.json` contient neuf scénarios : calcul, fractions/exposants et petits caractères, français dense, tableau/schéma, inclination, flou, faible contraste, cadrage serré et trois photos. `generate_corpus.py` produit uniquement des images synthétiques, généralement de 2400×1800 pixels ; le cas cadré serré conserve ses dimensions réellement rognées de 1740×870 pixels.

Les réponses attendues ne sont pas présentes dans les prompts. Les identifiants A, B et C sont visibles sur les fiches. Les questions doivent retourner ces identifiants dans un champ `sourceId` supplémentaire, capturé dans la réponse brute sans modifier le validateur backend.

Les mêmes octets originaux sont traités par les deux vrais compresseurs dans Chromium. Les fichiers JPEG A et B sont ensuite conservés et réutilisés à l’identique pour les deux passages, avec leurs dimensions, poids et SHA-256.

## Exécution et budget

Le workflow est uniquement déclenchable manuellement (`workflow_dispatch`), sans trigger `push`. Le preflight Chromium exécute 36 réponses entièrement mockées sans clé. Le job réel ne démarre que si ce preflight réussit **et** si l’entrée `allow_real_generation` est explicitement cochée ; toute exécution réelle exige une autorisation de budget distincte.

Le job réel est limité à :

```text
9 scénarios × 2 profils × 2 passages = 36 appels
```

Les appels sont séquentiels, sans retry automatique. L’ordre est A puis B au premier passage, B puis A au second pour limiter un biais d’ordre. Une réponse 401, 402, 403 ou 429 arrête immédiatement la matrice. Les autres erreurs et timeouts sont enregistrés sans être masqués.

Commandes reproduites par le workflow :

```bash
M198X_DRY_RUN=1 M198X_PASSES=2 M198X_MAX_CALLS=36 \
  node runtime-app/test/m198x/benchmark.mjs

M198X_ALLOW_REAL_GENERATION=1 M198X_PASSES=2 M198X_MAX_CALLS=36 \
  node runtime-app/test/m198x/benchmark.mjs
```

La seconde commande nécessite le secret `MISTRAL_API_KEY` dans l’environnement GitHub `mistral-test`. Elle ne doit pas être utilisée avec une clé locale ou dans un environnement de production. Les 36 appels du run `53339569761` constituent le budget déjà consommé pour ce benchmark ; la réévaluation et le rapport ne relancent aucune génération.

## Preuves et revue

Les artefacts contiennent :

- `protocol.json` : SHA, empreintes des sources et paramètres ;
- `compression.json` : dimensions, poids et SHA-256 des images ;
- `images/` : originaux et versions A/B effectivement envoyées ;
- `results.json` et `results.csv` : usage, latence, erreurs et contrôles ;
- `raw/` : réponses fournisseur brutes synthétiques ;
- `differences.json` : contenus A/B par passage ;
- `review-input.md` : support de revue pédagogique manuelle non indépendante ;
- `report-auto.md` : tableaux automatiques, sans verdict pédagogique final ;
- `security-scan.json` et `SHA256SUMS` : scan et empreintes.

`PENDING_MANUAL_REVIEW` ne signifie pas « qualité validée ». La pertinence des distracteurs, la cohérence des explications, les inventions éventuelles et les pertes A/B doivent être examinées dans les réponses brutes avant de recommander le profil B. Une revue par Vibe est manuelle mais non indépendante ; elle ne remplace pas une validation humaine externe.

Tests locaux sans API :

```bash
node --test runtime-app/test/m198x/quality.test.mjs
node --check runtime-app/test/m198x/benchmark.mjs
python3 runtime-app/test/m198x/generate_corpus.py \
  runtime-app/test/m198x/cases.json /tmp/m198x-corpus
```
