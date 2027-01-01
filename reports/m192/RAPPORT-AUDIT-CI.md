# M192 — Audit global des workflows et de la CI

## Verdict : PARTIELLE

L’inventaire réel, la matrice de couverture, l’architecture cible et trois corrections actives sont livrés. Les contrôles statiques locaux passent. En revanche, la CI du SHA final n’a pas encore été observée à la rédaction de ce rapport, plusieurs suites restent absentes des workflows actifs et des arbitrages produit/structurels demeurent ouverts. Ce verdict ne valide ni M190, ni un fournisseur IA externe, ni Cloudflare, ni un appareil physique.

## 1. État initial et périmètre

- Dépôt : `Valarkh/flamquiz`.
- Branche : `vibe/m192-ci-audit-47ef92`.
- Base exacte : `706d16cac0ec87155ecb0871be1529f07fafe049`.
- Base commune : `integration/progression-hardening-m171-20261229`.
- Nombre réel de workflows audités : **21**, et non 17.
- Aucun code applicatif, règle métier, test métier, seuil ou corpus pédagogique n’a été modifié.
- `main`, `preserved/`, les branches sources et les autres PR n’ont pas été modifiés.

Documents détaillés :

- [Inventaire des workflows](INVENTAIRE-WORKFLOWS.md) ;
- [Matrice de couverture](COUVERTURE-TESTS.md) ;
- [Architecture CI cible](ARCHITECTURE-CIBLE.md) ;
- [Préparation M193/M194/M195](PREPARATION-M193-M195.md).

## 2. Constats principaux

1. Seuls `home-native-v1.yml`, `m169-offline-resilience.yml` et `progression-hardening-m171.yml` couvrent nativement les PR vers la branche d’intégration.
2. Les deux jobs de M169 étaient limités par une allowlist aux branches M185 et M190 : une autre PR d’intégration pouvait donc ne pas exécuter cette couverture.
3. HOME arrêtait ses tests intégrés au premier échec ; un échec M175 masquait l’exécution des scénarios suivants.
4. Avant M192, 17 fichiers écrivaient dans `$GITHUB_ENV`. Après correction de HOME, **16 workflows historiques** le font encore. M169 utilisait déjà un fichier protégé.
5. Aucun job ne déclare `needs`. Neuf jobs déclarent un timeout de 45 ou 60 minutes. Seuls M159 et Runtime Validation déclarent des filtres de chemins. Aucun `continue-on-error` n’a été trouvé.
6. Les workflows historiques sont largement redondants et généralement limités à d’anciennes branches ou au dispatch manuel ; ils ne constituent pas une preuve sur une nouvelle PR.

## 3. Corrections réalisées

### 3.1 Déclenchement M169

Fichier : `.github/workflows/m169-offline-resilience.yml`.

Suppression des deux conditions de job qui limitaient `l1-l2` et `l3-e2e` aux branches `vibe/m185-offline-c4823e` et `vibe/m190-integration-47ef92`. Les déclencheurs `pull_request` vers `integration/progression-hardening-m171-20261229` et les jobs existants sont conservés. Aucun test n’est supprimé, ignoré ou rendu optionnel.

### 3.2 Protection de l’environnement HOME

Fichier : `.github/workflows/home-native-v1.yml`.

- La sortie brute de `supabase stack status --env` n’est plus copiée dans `$GITHUB_ENV`.
- Elle est capturée dans `/tmp/home-native-supabase.raw` avec `umask 077`, filtrée sur les noms `A-Z0-9_`, encodée avec `printf %q`, puis placée dans `/tmp/home-native-supabase.env` en mode `0600`.
- `set +x` désactive le traçage Bash avant toute capture ou lecture du fichier, afin de ne pas journaliser les valeurs en cas de debug de step.
- Le fichier brut est supprimé après conversion ; le cleanup `always()` recharge le fichier protégé si présent, puis supprime les fichiers raw/env/status après restauration de l’environnement nécessaire à l’arrêt de la stack.
- Les alias loopback et `REVISION_OFFLINE_PUBLIC_KEYRING` sont écrits dans ce fichier protégé au lieu de `$GITHUB_ENV`.
- Seuls les steps consommateurs sourcent le fichier. Le step d’alias affiche uniquement les **noms** des variables locales, jamais leurs valeurs.

Cette correction ne prétend pas assainir les 16 workflows historiques encore concernés.

### 3.3 Agrégation des échecs intégrés HOME

Les neuf commandes intégrées M166, M169, M174, M175, M177, child-path, M178, M180 et M184 sont toutes tentées. Un accumulateur `status` conserve tout échec et le step sort en échec à la fin. Aucun résultat n’est converti en succès et aucun scénario n’est retiré.

## 4. Preuves exécutées dans l’environnement M192

| Contrôle | Commande / méthode | Résultat |
|---|---|---|
| Inventaire YAML | Parsing PyYAML de tous les fichiers `.github/workflows/*.yml` et `*.yaml` | **21/21 YAML analysés** |
| Syntaxe Bash | Extraction de chaque step `run`, remplacement des expressions `${{ … }}` par un jeton inerte, puis `bash -n` | **233/233 blocs valides** |
| Assertions structurelles | Script Python sur les jobs et le texte des workflows | `needs=0`, `timeouts=9`, filtres de chemins M159/Runtime seulement, `continue-on-error=[]` |
| Hygiène active | Recherche de `$GITHUB_ENV` et de `github.event.pull_request.head.ref` | Absents de HOME et M169 ; **16** fichiers historiques restants |
| Parsing d’environnement | Fixture purement synthétique avec guillemets, espaces, URL, ligne invalide et nom non conforme ; exécution du même parsing et des alias avec traçage initialement activé puis `set +x` | **RÉUSSI**, mode `600`, valeurs absentes du trace et non affichées |
| Permissions | `stat -c '%a'` sur le fichier synthétique | **600** |
| Diff | `git diff --check` | **RÉUSSI** |

Journal local de ces contrôles : `/tmp/m192-final-static.log`. Ce chemin est une preuve de session, pas un artefact GitHub.

Limites de ces preuves : `bash -n` et le parsing YAML ne remplacent pas `actionlint`, une exécution GitHub Actions ou les suites applicatives. `actionlint` n’est pas installé dans l’environnement.

## 5. Couverture active et trous restant ouverts

Après correction M169, les suites L1/L2/L3 et E2E déjà listées dans HOME/M169/Progression restent celles documentées dans la matrice. Les trous suivants ne sont **pas** corrigés par cette livraison :

- `runtime-app/test/integrated/m170b1.e2e.test.js` : absent des workflows actifs ;
- `tests/l3/m170b2.test.js` : absent des workflows actifs, bien que son E2E soit présent dans M169 ;
- `tests/l3/m159.test.js`, `p9_r3.test.js`, `p9_r4.test.js`, `p9_r5.test.js` : couverture historique seulement ;
- `runtime-app/test/integrated/p9-r3.e2e.test.js`, `p9-r4.e2e.test.js`, `p9-r5.e2e.test.js` : couverture historique seulement ;
- `runtime-app/test/integrated/m179.e2e.test.js` : exclusion intentionnelle documentée par M180, pas une omission à réactiver automatiquement.

Aucun nouveau test n’a été ajouté uniquement pour remplir la matrice : l’applicabilité et les contrats historiques doivent d’abord être arbitrés.

## 6. Analyses M175, M159, P9-R3 et P9-R5

Ces constats proviennent du diagnostic M190 sur la base commune ; ils n’ont pas été relancés comme nouvelles validations M192.

### M175

Le test intégré attend encore zéro appel `/ai`, alors que Chromium observe `GET /profiles/<profile-id>/ai/quota`, sans nouvelle ligne `ai_generations`. La lecture de quota et une génération POST sont des contrats différents. **Arbitrage requis** : autoriser explicitement le GET de quota tout en interdisant les générations, ou modifier le produit après décision. Aucun des deux côtés n’a été changé.

### M159

La fixture `images: ['test-image']` est incompatible avec la validation data-URL existante (`400 !== 200`). D’autres incompatibilités historiques existent : classification de production, ordre mélangé des choix et immuabilité du chapitre. Il ne faut ni affaiblir la validation d’image ni corriger seulement la première assertion.

### P9-R3

L’inventaire omet huit tables `catalogue_*` de base et `profile_deletions` M184. Le badge attendu est absent ; l’erreur ultérieure `Cannot set properties of undefined (setting 'after')` est en cascade. Tables et politique d’acquisition des badges doivent être réconciliées avant toute modification.

### P9-R5

Le désaccord structurel observé est `63 !== 54`. Remplacer simplement le compteur attendu par 63 sans réconcilier tables, clés étrangères, triggers et fonctions serait un masquage.

## 7. Tests non exécutés et raison

- Suites Runtime, backend, application, Chromium L2, L3 et E2E complètes : **non relancées localement dans M192**, car aucun fichier d’exécution applicatif n’a changé ; leur preuve doit venir des workflows sur le SHA poussé.
- CI GitHub du SHA final : **non observée à la rédaction initiale de ce rapport**.
- Fournisseur IA externe réel : **BLOQUÉ**, secrets/accès sécurisé indisponibles ; les simulations loopback ne sont pas une validation réelle.
- Cloudflare Workers : **hors périmètre M192**, traité séparément dans M191 ; aucun succès local Vite n’est assimilé à Cloudflare.
- Appareil physique : **non exécuté**, protocole seulement préparé pour M194.
- Revue pédagogique humaine : **non exécutée**, protocole seulement préparé pour M195.

Les résultats M190 (Runtime 203/203, backend 219/219, application 95/95, Chromium ciblé 99/99, L3 ciblée 48/48, etc.) sont des références historiques sur `706d16c…`, pas des résultats M192.

## 8. Fichiers modifiés

```text
.github/workflows/home-native-v1.yml
.github/workflows/m169-offline-resilience.yml
reports/m192/RAPPORT-AUDIT-CI.md
reports/m192/INVENTAIRE-WORKFLOWS.md
reports/m192/COUVERTURE-TESTS.md
reports/m192/ARCHITECTURE-CIBLE.md
reports/m192/PREPARATION-M193-M195.md
```

## 9. Arbitrages et travaux restants

1. Contrat M175 : lecture GET de quota versus interdiction historique de tout appel `/ai`.
2. Applicabilité et réparation structurelle de M159 et P9-R3/R4/R5, sans affaiblir les validations.
3. Planification de M170-B1 E2E, M170-B2 L3 et des E2E P9 dans les shards actifs.
4. Confirmation de l’exclusion M179 E2E au profit de M180.
5. Migration ou retrait coordonné du service actif des 16 workflows historiques utilisant `$GITHUB_ENV`.
6. Implémentation progressive de l’architecture à shards, du manifeste de couverture et des rapports consolidés rattachés au SHA.
7. Observation de chaque check sur le SHA final et vérification qu’aucun scénario requis n’est silencieusement absent.

## 10. SHA et preuves CI

- SHA de base audité : `706d16cac0ec87155ecb0871be1529f07fafe049`.
- SHA final de branche et liens des runs : consignés dans la PR M192 après push ; ils ne doivent pas être déduits des runs M190.
- À la rédaction locale : **aucun run CI M192 revendiqué**.

## 11. Préparation des missions suivantes

M193, M194 et M195 sont uniquement préparées dans [PREPARATION-M193-M195.md](PREPARATION-M193-M195.md). Aucun appel fournisseur payant, aucun achat, aucun test sur appareil physique et aucune modification du corpus n’a été réalisée.

## Conclusion

**M192 = PARTIELLE.** Les corrections actives sont minimales et statiquement vérifiées, mais la mission ne sera validée qu’après exécution des workflows sur le SHA final, revue des artefacts et traitement ou arbitrage explicite des trous de couverture et échecs historiques.
