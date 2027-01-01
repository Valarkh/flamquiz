# M189 — finalisation des blocages M188

## Statut : NON TERMINÉE

M189 ne lève pas encore les trois points de manière complète :

| Point | État initial | État après les travaux locaux |
|---|---|---|
| Fournisseur IA externe réel | BLOQUÉ — aucun secret utilisable accessible | **BLOQUÉ** — aucune génération réelle tentée |
| Build Cloudflare Workers | BLOQUÉ — journal et configuration inaccessibles | **BLOQUÉ** — cause exacte toujours non démontrée |
| Hygiène des logs CI | Exposition confirmée dans le run M188 | Correctif M169 implémenté localement ; **validation CI M189 en attente** ; 17 autres workflows à auditer |

Aucun test simulé n'est présenté comme une validation du fournisseur réel. Aucun build local n'est présenté comme un build Cloudflare. Aucun déploiement ni merge n'a été effectué.

## 1. Références Git et périmètre

- Dépôt : `Valarkh/flamquiz`.
- Base exacte : `5e26793c84e598a7e26b111402796ff60bebf768` (HEAD M188).
- Branche créée : `vibe/m189-finalisation-47ef92`.
- Worktree : `/workspace/github__Valarkh__flamquiz/.worktrees/m189`.
- Commit de correction CI : `bd5da1d30922f1e814cada9aaf7f13665632adf4`.
- Diff de code `5e26793..bd5da1d` : un fichier, 50 insertions, 20 suppressions.
- SHA-256 de ce diff de code : `bfc9ffe19ae4d561cb207004053e048e6d9e2c9882d912dcc415079380ab601d`.
- Base de PR prévue : `integration/progression-hardening-m171-20261229`.

Le SHA du commit final de reportage et le SHA-256 du diff complet sont consignés dans l'en-tête de la PR M189. Les inscrire dans ce fichier modifierait leur propre empreinte ; les valeurs de code ci-dessus restent séparées pour éviter toute ambiguïté.

Sont restés inchangés : `main`, `preserved/`, la branche M188, la PR #73, les PR #69, #70, #71, #72 et #74, le lecteur historique en iframe, les quotas et les règles métier offline.

## 2. Mission 1 — fournisseur IA réel

### Mécanisme vérifié

- `backend/src/server.js` lit `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` et `AI_BASE_URL` côté serveur.
- `backend/src/ai.js` accepte uniquement `openai` ou `anthropic`, exige une clé et un modèle, puis contrôle les erreurs HTTP, le format, les timeouts et la structure du quiz.
- Le navigateur ne reçoit pas de clé fournisseur : `runtime/src/config.js` accepte seulement `ai.provider = "unconfigured"` ou `"server"`.
- Les workflows M168/M169 utilisent une clé factice et un endpoint loopback `127.0.0.1:43330` : il s'agit d'un fournisseur simulé à la frontière HTTP.

### Disponibilité des secrets

Contrôles effectués sans lire ni afficher de valeur :

- `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` : absents du processus local.
- Requêtes Studio `list_my_connectors` pour `openai`, `anthropic`, `cloudflare` et `AI provider` : aucun connecteur fournisseur utilisable ; seuls des connecteurs de messagerie non authentifiés sont retournés par la recherche large.
- `GET /repos/Valarkh/flamquiz/actions/secrets` : **HTTP 403** `Resource not accessible by integration`. L'instruction GitHub associée interdit de contourner ce refus ; aucun inventaire de secrets n'a été obtenu.
- Aucun token/account ID Cloudflare, configuration Wrangler ou exécutable `wrangler` n'est disponible localement.

### Procédure sécurisée requise

Un administrateur doit configurer dans un environnement serveur chiffré, jamais dans le dépôt ou une conversation :

- `AI_PROVIDER=openai` ou `anthropic` ;
- `AI_API_KEY` via le magasin de secrets de la plateforme ;
- `AI_MODEL` ;
- `AI_BASE_URL` uniquement si un endpoint compatible est nécessaire ;
- les variables backend/Supabase requises par le parcours intégré ;
- côté navigateur, uniquement une configuration publique avec `ai.provider=server`, sans clé fournisseur.

Une fois cet accès disponible, la validation devra porter sur une génération réelle de huit questions, les choix et corrections, les erreurs et timeouts, l'absence de publication partielle, l'idempotence des retries, la consommation de quota et l'absence de secrets dans les logs. Ces contrôles restent **BLOQUÉS** ici.

### Preuves unitaires, non réelles

Sur le HEAD M189 :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m189/backend
node --test --test-concurrency=1 \
  test/ai-provider-error-boundaries.test.js \
  test/ai.test.js test/m171-adaptive.test.js
# 45 tests, 45 réussites, 0 échec, 0 ignoré
```

Ces tests utilisent des doubles contrôlés. Ils couvrent notamment les erreurs fournisseur, le contrat exact-8 et l'adaptatif M171 ; ils ne prouvent ni un appel externe, ni un débit réel, ni une idempotence chez un fournisseur réel.

## 3. Mission 2 — Cloudflare Workers

### Preuves accessibles sur le HEAD M188

- Le check `Workers Builds: flamquiz` du HEAD `5e26793` est en échec.
- Nouveau build observé : `7cb1b407-f028-4425-9522-70b03351fa75`.
- Build initial suivi par M188 : `df59c43b-3a9e-42f0-9b2d-7fa240703281`.
- La sortie GitHub ne contient que l'identifiant et le lien du build ; `annotations_count` vaut zéro et aucun journal de commande n'est fourni.
- Lien du nouveau build : [Cloudflare Workers Builds](https://dash.cloudflare.com/e9d2be022e731238ac1c5abb18772323/workers/services/view/flamquiz/production/builds/7cb1b407-f028-4425-9522-70b03351fa75).
- L'accès dashboard déjà mesuré par M188 retourne **HTTP 403**. Aucun contournement n'a été tenté.

### Reproduction locale, candidat non prouvé

Sur l'arbre M189 encore identique au HEAD M188 :

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m189
npm run build
# exit 254
# npm error code ENOENT
# npm error path .../.worktrees/m189/package.json
# Could not read package.json
```

La racine ne contient ni `package.json` ni configuration Wrangler. Si Cloudflare exécute `npm run build` à la racine, cette erreur serait explicable. **La commande Cloudflare réelle et ses logs étant inaccessibles, ce candidat n'est pas attribué aux builds `df59c43b` ou `7cb1b407`.** Aucun `package.json` racine ni changement d'architecture n'a été ajouté pour masquer cette hypothèse.

### Correctif et validation Cloudflare

**Aucun correctif Cloudflare n'est justifié par les preuves accessibles.** Le build Cloudflare réel n'a pas pu être rejoué et aucun succès de production n'est déclaré. Il manque le journal complet, la commande, le répertoire de build, les variables d'injection et le `package.json` effectivement utilisé. Ces éléments doivent être fournis par un administrateur Cloudflare dans un canal sécurisé.

## 4. Mission 3 — hygiène des logs et secrets CI

### Exposition confirmée dans le run M188

Run inspecté : [GitHub Actions 53153090791](https://github.com/Valarkh/flamquiz/actions/runs/53153090791).

L'analyse redactée du journal L3 établit :

- le runner affiche pour chaque step le script, `shell:` puis un bloc `env:` ; cela correspond au **step debug logging** GitHub Actions, et non à une commande `env` ajoutée par le workflow ;
- les anciennes clés JWT et plusieurs alias sont masqués par GitHub ;
- les valeurs de `SECRET_KEY` et `PUBLISHABLE_KEY` apparaissent en clair dans ce bloc. Elles ne sont pas reproduites dans ce rapport ;
- les URLs `API_URL`, `DB_URL`, `SUPABASE_URL` et `DATABASE_URL` visibles dans le contexte sont des URLs loopback ;
- le workflow exécute `npx supabase start` et `npx supabase db reset --local --yes`, sans référence à `supabase link`, à un project ref distant ou à un token d'administration Supabase.

Les valeurs exposées sont donc associées à la stack Supabase locale jetable du runner. **Aucune valeur réutilisable sur un environnement distant n'a été identifiée.** Si l'une de ces valeurs a été réutilisée ailleurs, elle doit être considérée comme compromise et faire l'objet d'une révocation/rotation. Il ne faut pas la réutiliser dans un nouvel environnement.

La documentation GitHub indique que `ACTIONS_STEP_DEBUG` est lu depuis les secrets ou variables du dépôt/de l'organisation, pas depuis un simple `env:` du workflow. La désactivation globale par un administrateur est donc recommandée en complément du correctif de code.

### Correction implémentée dans M169

Fichier modifié : `.github/workflows/m169-offline-resilience.yml`.

- Suppression de `npx supabase status -o env >> "$GITHUB_ENV"` et de toutes les écritures d'alias dans `$GITHUB_ENV` pour ce workflow.
- Capture stdout/stderr dans des fichiers temporaires protégés par `umask 077` et `chmod 600`.
- Normalisation de chaque ligne `NOM=valeur` avec `printf %q`, sans évaluer le contenu comme du shell.
- Chargement du fichier protégé uniquement dans les quatre étapes consommatrices : tests L3, génération de la configuration runtime, démarrage backend et parcours intégrés.
- Affichage des **noms** des variables uniquement, jamais de leurs valeurs.
- Suppression garantie des fichiers temporaires dans l'étape `if: always()` de nettoyage ; ils ne sont pas copiés dans les artefacts.
- Ajout de `vibe/m189-finalisation-47ef92` aux conditions des jobs `l1-l2` et `l3-e2e`, sinon la PR M189 serait ignorée.

Aucun test, seuil, script métier, quota, règle offline ou fournisseur n'a été modifié.

### Vérifications locales du correctif

- PyYAML : parsing du workflow réussi.
- `bash -n` : **21 blocs `run` valides**.
- Test synthétique avec URL contenant des caractères spéciaux et clés factices : alias validés, valeurs préservées, fichier normalisé en mode `0600`, fichier brut supprimé.
- `git diff --check` : succès.
- Scan du diff : aucun pattern de clé privée, token GitHub ou secret Supabase.

La preuve décisive reste l'inspection du **nouveau run M189** : il devra confirmer que les tests L3/intégrés passent et que les blocs de debug ne contiennent plus les valeurs Supabase. Ce run n'existe pas encore au moment de la rédaction initiale de ce rapport.

### Autres workflows inventoriés

Dix-sept autres fichiers contiennent au moins une écriture `$GITHUB_ENV` ; plusieurs écrivent explicitement des alias Supabase. Ils n'ont pas été modifiés dans ce correctif ciblé :

- `ai-hardening-m171-integration.yml`
- `home-native-v1.yml`
- `m160-pin-l3.yml`
- `m163-packaging-l3.yml`
- `m164-session-l3.yml`
- `m165-1-1-family-revision-l3.yml`
- `m165-1-fidelity-l3.yml`
- `m165-progression-l3.yml`
- `m166-e2e-integrated.yml`
- `m167-visual.yml`
- `m168-ai-reliability.yml`
- `m170b1-guest-identity.yml`
- `m170b2-guest-quota.yml`
- `m171-adaptive-quiz.yml`
- `p9-r2-photo-fail-closed.yml`
- `p9-r4-pre-auth-investigation.yml`
- `p9-r5-guest-erasure.yml`

Leur correction transverse et la désactivation du debug global restent **NON COMMENCÉES**. Le correctif M169 ne doit donc pas être présenté comme une assainissement de tous les workflows.

## 5. Mission 4 — non-régression sur le HEAD M189

### Commandes réellement exécutées localement

Les commandes ci-dessous ont été exécutées sur le commit de code `bd5da1d30922f1e814cada9aaf7f13665632adf4`. Les commits de reportage ultérieurs ne modifient que des fichiers Markdown ; aucun code applicatif ou workflow n'a changé après ces exécutions.

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m189/runtime
npm run check && npm test
# 175/175, 0 échec, 0 ignoré

cd /workspace/github__Valarkh__flamquiz/.worktrees/m189/backend
npm ci --no-audit --no-fund
npm run check && npm run test:unit
# 213/213, 0 échec, 0 ignoré

cd /workspace/github__Valarkh__flamquiz/.worktrees/m189/runtime-app
npm install --no-audit --no-fund --no-package-lock
node --test --test-concurrency=1 test/unit/*.test.js
# 89/89, 0 échec, 0 ignoré
npm run build
# 87 modules transformés, succès
```

Le test ciblé IA/M171 décrit dans la section 2 a également réussi : **45/45**.

### Tableau de statut

| Contrôle | Statut | Preuve / limite |
|---|---|---|
| Runtime | RÉUSSI | 175/175 localement sur M189 |
| Backend unitaire | RÉUSSI | 213/213 localement sur M189 |
| Application unitaire | RÉUSSI | 89/89 localement sur M189 |
| Build Vite local | RÉUSSI | 87 modules ; ce n'est pas un build Cloudflare |
| Exact 8, adaptatif M171, erreurs fournisseur | RÉUSSI avec doubles | 45/45 ciblés ; fournisseur réel BLOQUÉ |
| Quotas, idempotence, isolation, photos et sanitizer | RÉUSSI unitaire | couverts par Backend/App ; pas de nouvelle preuve externe |
| Offline M169/M185 | RÉUSSI unitaire | Runtime/App ; aucun code offline modifié |
| Chromium L2 | EN ATTENTE CI M189 | Chromium local indisponible ; résultat M188 historique : 99/99 |
| Backend L3 réel | EN ATTENTE CI M189 | Docker local indisponible ; résultat M188 historique : 41/41 |
| M166 | EN ATTENTE CI M189 | résultat M188 historique : 6/6 |
| M168 | EN ATTENTE CI M189 | résultat M188 historique : 8/8, fournisseur simulé |
| M170-B2 | EN ATTENTE CI M189 | résultat M188 historique : 2/2 |
| M169/M185 intégré | EN ATTENTE CI M189 | résultat M188 historique : 8/8 |
| Logs M169 sans valeurs Supabase | EN ATTENTE CI M189 | correctif local seul ne suffit pas |
| Fournisseur IA réel | BLOQUÉ | secrets/environnement sécurisé absents |
| Cloudflare réel | BLOQUÉ | logs, commande et accès administrateur absents |

Les résultats M188 sont une référence historique, pas une nouvelle preuve M189. Le run M188 vérifié via `gh` est [53153090791](https://github.com/Valarkh/flamquiz/actions/runs/53153090791) : jobs `l1-l2` et `l3-e2e` verts, check Cloudflare rouge.

Docker et Chromium locaux restent indisponibles dans le sandbox. Les validations Auth/API/PostgreSQL et Chromium doivent être lues dans la CI M189, pas déduites des tests unitaires.

## 6. Blocages encore ouverts et conclusion

1. **Fournisseur IA réel — BLOQUÉ** : variables et connecteur sécurisé absents ; inventaire Actions refusé en HTTP 403.
2. **Cloudflare — BLOQUÉ** : journal complet, commande et configuration inaccessibles ; aucun correctif ni succès réel démontré.
3. **Validation du correctif de logs — EN ATTENTE** : nouveau run M189 et inspection redactée nécessaires.
4. **Autres workflows — NON COMMENCÉ** : 17 fichiers à auditer/corriger et debug global à désactiver par un administrateur.
5. **Production et scénario I/M184** : hors périmètre, inchangés ; aucune validation implicite.

M189 est donc **NON TERMINÉE**. Le seul correctif technique livré ici est la protection des variables Supabase dans M169 et l'activation de la CI sur la branche M189. Les critères de clôture exigeant un fournisseur réel, un build Cloudflare réussi et une hygiène CI démontrée ne sont pas remplis.
