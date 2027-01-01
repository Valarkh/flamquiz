# M187 — audit du parcours photo natif

## Statut

**M187 EST NON TERMINÉE.** Le parcours natif de création est implémenté et validé avec le fournisseur HTTP simulé de la CI, les vrais services Auth/API/PostgreSQL et Chromium. La validation avec un fournisseur réel configuré reste **BLOCKED**. Le check Cloudflare reste **FAIL** et le comportement de production reste **BLOCKED**. La PR #71 demeure ouverte, draft et non fusionnée.

## Suivi opérationnel M188

- [Rapport M188 — levée des blocages opérationnels](../m188/RAPPORT-AUDIT.md) : diagnostic fournisseur et Cloudflare sur une branche dédiée. Ce lien ne change pas le statut historique de M187, qui reste **NON TERMINÉE**.

- Branche : `vibe/m185-offline-c4823e`.
- Base de travail M187 : `abd02f7d8804408dbd8e8febc27ef9c65629aadc` (M186-A).
- Commit de code validé par le run cité ci-dessous : `4cc46fbc85e4c1590ecfdad53e8c970694256e29`.
- Commits M187 : `7000a29690246a1b646d76fbb44302917d05a329`, `4cc46fbc85e4c1590ecfdad53e8c970694256e29`, puis le commit de reportage et captures.
- Base de la PR : `integration/progression-hardening-m171-20261229`.
- Aucun merge, aucun déploiement, aucune réécriture d’historique.

## Architecture livrée

1. `runtime-app/src/native-photo.js` ajoute le formulaire natif de sélection de 1 à 3 photos, les aperçus en mémoire, le retrait, la validation groupée, l’anti-double-clic, les erreurs enfant, le résultat avant lancement et la récupération.
2. `runtime-app/public/shared/image-sanitizer.js` partage le contrôle fail-closed JPEG/PNG/WebP : type et taille source, dimensions et pixels décodés, réencodage JPEG, limite de 1600 px et de 4 Mio, signature de sortie et fermeture du bitmap. L’ancien chemin legacy réexporte ce module sans dupliquer son implémentation.
3. Le contrôleur réutilise `createClaudeCompatibility(...).use("sample").json(...)`, le runtime, le registre idempotent et les quotas existants. Aucun second service de génération n’est créé.
4. Le champ additif `expectedQuestionCount: 8` est limité au nouveau parcours natif. Il participe au fingerprint client et au hash serveur. Les appels qui ne le fournissent pas conservent le contrat adaptatif M171 de 1 à 8 questions et leurs anciens hashes.
5. Le backend demande explicitement 8 questions dans ce mode, puis refuse tout autre nombre. Les choix distincts, l’index unique de bonne réponse, l’explication et l’astuce restent validés par les contrats existants.
6. Les photos et leurs object URLs ne sont pas persistées. Seul le couple `generationId`/fingerprint utilise l’enregistrement pending existant, scopé par profil. La reprise effectue un GET scopé ; elle ne relance pas automatiquement un POST.
7. Un changement de profil invalide la génération, avorte le contrôleur, révoque les URLs et bloque les réponses tardives. Le retour réseau appelle uniquement la récupération GET. Une demande purement hors ligne est refusée avant la création du pending.
8. La création photo n’utilise aucune iframe. Le lecteur de quiz historique existant, lui, utilise toujours `ensureNativeIframe()` et `/legacy/index.html?...&native=1`. Il n’a pas été remplacé par un second lecteur sans arbitrage produit.

## Matrice de comportement et preuves

| Exigence | Statut | Preuve |
|---|---|---|
| Photo valide, génération native et exactement 8 questions | PASS | M168 scénario 1 : publication SQL, document de 8 questions, quiz joué 8/8 ; capture `m168-native-photo-result.png`. Fournisseur simulé à la frontière HTTP, pas fournisseur réel. |
| Fichier corrompu, échec `createImageBitmap`, échec `toBlob` | PASS | Chromium L2 tests 85 et 86, dans le total 99/99 ; tests unitaires du sanitizer dans App 89/89. |
| Plusieurs photos dont une invalide, aucun envoi partiel | PASS | Chromium L2 test 87 : bouton désactivé, aucun POST, aucun pending, aucune erreur de page ni nom de fichier dans le message. |
| Sélection, aperçu, retrait et maximum 3 photos | PASS | Tests unitaires `native-photo.test.js` et formulaire réel dans Chromium L2. |
| Réponse fournisseur invalide pour le contrat exact-8 | PASS | M168 scénario 7 : `failed_final/AI_QUIZ_INVALID`, aucun débit, aucun document affichable et aucune version immuable. Le même scénario prouve qu’un appel M171 sans le champ accepte toujours 2 questions, les joue 2/2 et les récupère. |
| Erreur retryable et retry sans double consommation | PASS | M168 scénario 3 : même `generationId`, un nouvel appel explicite seulement, échec non débité ; test unitaire avec le vrai adaptateur de compatibilité. |
| Quota invité : 3 générations, épuisement, échec non consommateur et replay | PASS | M170-B2 2/2 avec Chromium, backend et PostgreSQL réels : solde 3→2→1→0, échec sans débit, refus à zéro sans appel fournisseur et replay idempotent sans nouvel appel. |
| Concurrence et absence de double génération | PASS | L3 M168 concurrence dans le total 41/41, anti-double-clic unitaire, M168 retry et M170-B2 replay. |
| Isolation entre familles et profils | PASS | M168 scénario 6 refuse le GET croisé ; test unitaire de pending profil A invisible pour profil B ; suites L3 d’isolation 41/41. |
| Changement de profil pendant une génération | PASS | Chromium L2 test 44 et test unitaire de réponse tardive : aucune application au second profil, URLs révoquées, aucun pending du second profil. |
| Rechargement et récupération | PASS | M168 scénario 2 sans nouvel appel fournisseur ; tests unitaires de récupération completed/running/outcome_unknown/failed_retryable et de réponse tardive après destruction. |
| Demande hors ligne et retour réseau | PASS | M168 scénario 5 : refus sans pending ni appel, aucune génération automatique au retour, puis un seul retry explicite. |
| Offline, reprise de quiz, synchronisation unique et absence de résurrection | PASS | M169/M185 8/8 : rechargement complet, configuration et données restaurées, score 3/3, zéro écriture SQL pendant la coupure, outbox durable, exactement une tentative et une récompense après reconnexion. |
| Fournisseur IA réel configuré de bout en bout | BLOCKED | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` et `AI_BASE_URL` sont absents de l’environnement, en ne contrôlant que leur présence. Les simulations loopback ne sont pas présentées comme une validation réelle. |
| Aucun legacy/iframe sur tout le parcours, lecteur compris | BLOCKED | La création est native sans iframe, mais le lecteur historique existant reste en iframe. Une réécriture du lecteur exigerait un arbitrage et une mission distincts. |
| Build et rechargement offline en production Cloudflare | BLOCKED | Le build local et les deux builds CI réussissent, mais les paramètres Cloudflare et l’injection de `runtime-config.json` ne sont pas accessibles. |
| Scénario I / suppression parentale M184 | BLOCKED | M184 n’est pas présent dans la base `6b1be45a22837bd2140772a947c9cbb13e3f2873` ; aucune copie artificielle et aucune modification de la PR #70. |

## Résultats locaux exécutés dans cet environnement

```bash
cd /workspace/github__Valarkh__flamquiz/.worktrees/m185-delivery/runtime
npm run check && npm test
# 175 tests, 175 réussites, 0 échec, 0 ignoré

cd /workspace/github__Valarkh__flamquiz/.worktrees/m185-delivery/backend
npm run check && npm run test:unit
# 213 tests, 213 réussites, 0 échec, 0 ignoré

cd /workspace/github__Valarkh__flamquiz/.worktrees/m185-delivery/runtime-app
node --test --test-concurrency=1 test/unit/*.test.js
# 89 tests, 89 réussites, 0 échec, 0 ignoré
npm run build
# 87 modules transformés, build réussi
```

Vérifications ciblées supplémentaires : Runtime génération/runtime **34/34**, Backend contrat adaptatif/générations/M178 **26/26**. `git diff --check` et les `node --check` des fichiers modifiés passent. Le scan des chemins modifiés ne trouve aucun pattern de clé privée, token GitHub, secret Supabase ou champ de service privé.

Le build local produit `dist/app-sw.js` avec le cache `flamquiz-app-shell-3d2849eaa891ba8c` et précharge `./shared/image-sanitizer.js`. La configuration ignorée préexistante est loopback et conservée ; ce contrôle ne prouve pas l’injection Cloudflare.

Limites locales : `docker info` échoue, donc pas de PostgreSQL local ; Chromium ne démarre pas car `libglib-2.0.so.0` est absent. Ces validations sont exécutées sur les runners GitHub à la place, sans mocks de remplacement.

## CI exécutée sur le commit de code `4cc46fb`

Run automatique `pull_request/synchronize` : [53150982878](https://github.com/Valarkh/flamquiz/actions/runs/53150982878). Aucun dispatch manuel.

| Contrôle | Statut | Résultat exact |
|---|---|---|
| Runtime CI | PASS | 175/175, 0 échec, 0 ignoré. |
| Backend unitaire CI | PASS | 213/213, 0 échec, 0 ignoré. |
| Application unitaire CI | PASS | 89/89, 0 échec, 0 ignoré. |
| Backend L3 Auth/API/PostgreSQL | PASS | 41/41, 0 échec, 0 ignoré. |
| Builds Vite CI | PASS | 87 modules dans chacun des deux jobs. |
| Chromium L2 | PASS | 99/99, 0 échec, 0 ignoré, dont les trois anciens scénarios photo et le changement de profil pendant une génération. |
| M166 intégré | PASS | 6/6. |
| M168 intégré | PASS | 8/8 avec le parent, 0 échec. |
| M170-B2 quotas intégré | PASS | 2/2. |
| M169/M185 intégré | PASS | 8/8. |
| Run GitHub Actions global | PASS | Jobs `l1-l2` et `l3-e2e` réussis. |
| Check `Workers Builds: flamquiz` | FAIL | Build `2925791c-9691-4faf-aa7e-77c013557685` ; la sortie disponible ne donne ni commande ni cause. Le check échouait déjà sur la base M186-A, sans preuve que la cause actuelle soit identique. |

Artefacts de ce run :

- [TAP Chromium L2 — artefact 18405623635](https://github.com/Valarkh/flamquiz/actions/runs/53150982878/artifacts/18405623635).
- [TAP intégrés et captures — artefact 18406282077](https://github.com/Valarkh/flamquiz/actions/runs/53150982878/artifacts/18406282077).

La capture native a été inspectée : elle montre le formulaire HTML, les contraintes d’image, « Quiz prêt : 8 questions validées » et le bouton « Faire le quiz », sans iframe de création ni secret visible. Les six captures M185 de rechargement/reconnexion sont conservées dans le même artefact.

## Corrections après le premier run

- Le run [53149977026](https://github.com/Valarkh/flamquiz/actions/runs/53149977026) a montré que `quiz_id` est réservé dans le registre avant la réponse fournisseur, même pour une génération ensuite refusée. L’assertion qui attendait `null` était donc incorrecte. Elle est remplacée par des preuves plus fortes : absence de `profile_documents` et de `quiz_versions` pour cet identifiant, absence de débit et absence de nouvelle génération completed.
- Le nouveau test L2 de réponse tardive utilisait par erreur la configuration `unconfigured`, donc aucun POST ne pouvait arriver et son attente pouvait rester bloquée. Seul ce test utilise maintenant `provider: "server"`, avec un timeout de 30 s. Les autres fixtures conservent leur configuration.
- Le push correctif `4cc46fb` a annulé automatiquement l’ancien run par la concurrence. Les résultats ci-dessus proviennent du run de remplacement complet, pas d’une reprise partielle présentée comme verte.

## Fichiers M187

- `.github/workflows/m169-offline-resilience.yml`
- `backend/src/ai-generations.js`
- `backend/src/ai.js`
- `backend/test/ai-generations.test.js`
- `backend/test/m171-adaptive.test.js`
- `runtime-app/public/legacy/image-sanitizer.js`
- `runtime-app/public/legacy/revision-legacy-sw.js`
- `runtime-app/public/shared/image-sanitizer.js` — nouveau
- `runtime-app/src/main.js`
- `runtime-app/src/native-photo.js` — nouveau
- `runtime-app/src/styles.css`
- `runtime-app/test/home-native.e2e.test.js`
- `runtime-app/test/integrated/m168.e2e.test.js`
- `runtime-app/test/integrated/m170b2.e2e.test.js`
- `runtime-app/test/p9-r2-photo.e2e.test.js`
- `runtime-app/test/runtime-app.e2e.test.js`
- `runtime-app/test/unit/native-photo.test.js` — nouveau
- `runtime/src/claude-compat.js`
- `runtime/src/runtime.js`
- `runtime/test/m168-ai-generation.test.js`
- `runtime/test/runtime.test.js`
- `reports/m187/RAPPORT-AUDIT.md` — nouveau

Le workflow affecte aussi `HOME_NATIVE_ARTIFACT_DIR` au répertoire d’artefacts afin que les captures mobile/desktop de l’accueil natif soient publiées au prochain run.

## Protections et limites restantes

- `main` et `preserved/` ne sont pas modifiés. Les PR #69, #70 et #72 ne sont pas éditées. La PR #71 reste draft et non fusionnée.
- Aucun test n’est supprimé, ignoré ou neutralisé. Les anciens scénarios sont réécrits contre le vrai formulaire natif tout en conservant leurs assertions fail-closed, réseau, SQL, quota et confidentialité.
- Aucun secret, jeton, photo réelle ou contenu personnel réel n’est ajouté au diff ou aux rapports. Les profils et leçons des tests sont synthétiques.
- La validation avec le fournisseur réel, la production Cloudflare, l’interprétation « aucun iframe » pour le lecteur et le scénario I/M184 empêchent de déclarer M187 terminée.
- Le run automatique du commit final de reportage est référencé dans la PR #71 ; il ne change pas les résultats de code déjà établis sur `4cc46fb`.

**Recommandation : livraison technique utilisable pour revue, mais M187 NON TERMINÉE en attendant les preuves réelles et les arbitrages explicitement listés.**
