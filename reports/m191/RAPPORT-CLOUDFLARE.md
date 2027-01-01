# M191 — Diagnostic du build Cloudflare Workers

## Verdict : BLOQUÉE

Le build Cloudflare `c394b462-ea2b-482c-b0b1-771579915a4e`, associé au SHA M190 `706d16cac0ec87155ecb0871be1529f07fafe049`, est bien identifié. En revanche, son journal complet, sa commande, son répertoire de travail et sa configuration d’exécution ne sont pas accessibles dans l’environnement de cette session.

La cause racine n’est donc **pas démontrée**. Aucun correctif de configuration n’a été appliqué sur une hypothèse et aucun succès Cloudflare n’est revendiqué.

## 1. Référence Git

- Branche : `vibe/m191-cloudflare-47ef92`
- Base exacte : `706d16cac0ec87155ecb0871be1529f07fafe049`
- Worktree : `/workspace/github__Valarkh__flamquiz/.worktrees/m191`
- PR M190 de référence : #82, inchangée
- Déploiement : aucun
- Merge : aucun

## 2. Preuve du check Cloudflare

L’API GitHub `check-runs` du SHA final retourne :

- application : `cloudflare-workers-and-pages` ;
- check run ID : `164631854674` ;
- statut : `completed` ;
- conclusion : `failure` ;
- `external_id` : `c394b462-ea2b-482c-b0b1-771579915a4e` ;
- `head_sha` : `706d16cac0ec87155ecb0871be1529f07fafe049` ;
- `output.text` : `null` ;
- `annotations_count` : `0`.

La sortie ne contient que le titre, le build ID et les liens dashboard. Elle ne contient ni étape en échec, ni commande, ni message d’erreur, ni fichier impliqué.

Lien fourni par GitHub : [page Cloudflare du build c394b462…](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/c394b462-ea2b-482c-b0b1-771579915a4e).

## 3. Accès et limites rencontrés

Contrôles effectués sans afficher de valeurs sensibles :

- aucune variable d’environnement `CLOUDFLARE_*` ou `CF_*` dans le processus ;
- aucun exécutable `wrangler` ou `cloudflared` ;
- aucun connecteur Cloudflare disponible dans les connecteurs de la session ;
- aucun fichier Wrangler suivi dans l’arbre M190 ;
- inventaire des secrets GitHub Actions refusé avec **HTTP 403 — `Resource not accessible by integration`**.

Ce refus n’a pas été contourné par une autre route, un autre repository ou un autre outil. Les rapports M188/M189 indiquent également un accès dashboard HTTP 403 pour des builds antérieurs. Ces éléments historiques ne sont pas présentés comme une nouvelle tentative d’accès M191.

### Informations admin requises pour débloquer

Dans un canal sécurisé, un administrateur Cloudflare doit fournir :

1. le journal complet du build `c394b462-ea2b-482c-b0b1-771579915a4e` ;
2. la commande exacte de build et le répertoire racine ;
3. le répertoire de sortie attendu ;
4. le `package.json` et le lockfile effectivement utilisés ;
5. la configuration Wrangler/Pages/Workers applicable ;
6. les **noms** des variables requises et le moment d’injection de `runtime-config.json`, sans communiquer leurs valeurs dans le dépôt ou la conversation ;
7. un accès en lecture seule permettant de rejouer un build de validation, sans autorisation de déploiement.

## 4. Examen de l’arbre livré

### 4.1 Deux structures de build différentes

La racine ne contient pas de `package.json`. Son `index.html` redirige vers `FlamQuiz-vivante.html` et le fichier `_headers` applique une politique de cache à ce shell historique.

L’application native possède son propre manifeste :

- `runtime-app/package.json` ;
- script `build: vite build` ;
- configuration `runtime-app/vite.config.js` ;
- sortie `runtime-app/dist` ;
- version de Vite : `vite@7.2.2` ;

Le backend possède `backend/package.json` et `backend/package-lock.json`. En revanche, aucun `runtime-app/package-lock.json` n’est suivi dans l’arbre M190. Si Cloudflare utilise `npm ci` dans `runtime-app`, l’absence de lockfile serait un problème ; la commande réelle étant inconnue, ce point reste un **risque de configuration**, pas une cause attribuée.

### 4.2 Piste `ENOENT`, non retenue comme cause racine

Commande réellement exécutée sur la branche M191 :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m191
npm run build
```

Résultat : **exit 254**, `npm error code ENOENT`, lecture impossible de `/workspace/github__Valarkh__flamquiz/.worktrees/m191/package.json`.

Ce résultat est reproductible, mais il ne prouve pas que Cloudflare exécute `npm run build` à la racine. Il ne justifie donc ni l’ajout d’un manifeste racine, ni une redirection artificielle vers `runtime-app`.

### 4.3 Activation du service worker

`runtime-app/vite.config.js` évalue `__FLAMQUIZ_APP_SHELL_ENABLED__` au chargement de la configuration Vite, selon la présence de `public/runtime-config.json` à cet instant.

Conséquence à vérifier en production :

- une injection effectuée après le chargement de Vite pourrait produire un build dont le worker n’est pas enregistré ;
- le moment réel d’injection Cloudflare est inconnu ;
- ce risque n’est pas présenté comme la cause du build en échec et l’architecture d’activation n’a pas été modifiée.

## 5. Builds locaux réellement exécutés

Installation sans création de lockfile :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m191/runtime-app
npm install --no-package-lock --no-audit --no-fund
npm run build
```

Résultat : **succès, 88 modules transformés**.

Deuxième forme, depuis la racine :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m191
npm --prefix runtime-app run build
```

Résultat : **succès, 88 modules transformés**.

Journaux locaux de session :

- `/tmp/m191-root-build.log` ;
- `/tmp/m191-vite-build.log` ;
- `/tmp/m191-vite-prefix-build.log`.

L’avertissement Vite sur un chunk supérieur à 500 kB demeure un avertissement, pas un échec. Ces builds locaux ne sont **pas** des validations Cloudflare et ne prouvent ni la configuration distante, ni l’injection runtime, ni le rechargement offline en production.

## 6. Corrections et non-régression

**Aucun fichier applicatif, manifeste, lockfile, configuration Wrangler ou workflow n’a été modifié.** Seul le présent rapport est ajouté.

Il n’existe donc pas de régression applicative introduite par M191. Les validations M190 restent des résultats historiques distincts et ne sont pas comptées comme de nouvelles preuves M191.

## 7. Échecs résiduels et arbitrages

| Point | Statut | Action requise |
|---|---|---|
| Journal du build `c394b462…` | BLOQUÉ | Fournir le log complet via un accès admin sécurisé. |
| Étape et message d’erreur Cloudflare | BLOQUÉ | Identifier la commande et l’étape réelles. |
| Répertoire racine/sortie et lockfile | BLOQUÉ | Confirmer la configuration Pages/Workers effective. |
| Cause racine | BLOQUÉ | Ne pas choisir entre `ENOENT`, lockfile ou injection runtime sans preuve. |
| Build Cloudflare de validation | BLOQUÉ | Rejouer après correction démontrée, sans déploiement. |
| Injection `runtime-config.json` | NON VALIDÉE | Documenter son contenu public et son moment d’injection. |
| Fournisseur IA externe réel | HORS PÉRIMÈTRE M191 | Préparé séparément dans M193, aucune consommation payante. |

## Conclusion

**M191 est BLOQUÉE** : le check et le build sont identifiés avec précision, ainsi que plusieurs risques de configuration, mais l’accès nécessaire à la cause racine et à une validation Cloudflare réelle manque. Toute correction serait actuellement spéculative.
