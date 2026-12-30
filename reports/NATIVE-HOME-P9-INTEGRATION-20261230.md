# NATIVE-HOME-P9-INTEGRATION — consolidation et validation

- **Date :** 2026-12-30
- **Dépôt :** `Valarkh/flamquiz`
- **Branche réutilisée :** `vibe/p9-r6-d-b-ai-generation-634a74`
- **HEAD final de la livraison applicative :** `394d8a150b8e92c6e1203ecc36b13157c25d954c`
- **Dernier commit applicatif :** `394d8a150b8e92c6e1203ecc36b13157c25d954c` — `fix: rétablir le quota dans l’espace invité`
- **Statut :** livraison applicative validée par la CI `52653898275` (`success`). Cette validation ne constitue pas une déclaration de conformité P9 globale.

## 1. Stratégie de consolidation

La branche D-B est conservée comme base. Les branches ont pour base commune `08df85c36545fa3aeea0a17e5a79b44fe066d678` et étaient divergentes de 24 commits D-B / 26 commits M171. Un portage global dans un sens ou dans l’autre supprimerait soit l’accueil natif, soit les fichiers P9.

Le portage est donc sélectif :

- accueil natif, caches certifiés et vues M171 ;
- protocole START/HOME et validation stricte des quiz/session ;
- adaptations natives des tests M166 et M169 ;
- création photo native raccordée au pont `sample.json` et au runtime P9 existants ;
- conservation du prompt D-B à 8 questions et de la réconciliation IA ;
- aucun remplacement global de `main.js`, aucun portage backend M171 et aucune fusion ou cherry-pick massif.

Les versions de paquets des deux branches sont alignées. L’incompatibilité est contractuelle, pas une incompatibilité de versions.

## 2. Garanties conservées

- Aucun changement dans `backend/`, `runtime/src/runtime.js`, `runtime/src/claude-compat.js`, `runtime/src/p9-gate.js`, les migrations ou l’implémentation B.2.
- Aucun changement de `main`, de `preserved/`, de M171, de HOME-NATIVE-V1 ou des missions terminées.
- M168 conserve son correctif de cycle de vie et ses assertions métier. M170 conserve ses assertions SQL, quota et fournisseur.
- Le vrai catalogue historique M165 et les tests fail-closed P9-R2 sont conservés. Les tests legacy ouvrent explicitement une iframe autonome de test ; l’accueil applicatif natif n’en réintroduit pas.
- La création native utilise 1 à 3 images JPEG/PNG/WebP de 4 Mio maximum, toutes assainies en JPEG avant l’unique appel. Les noms de fichiers et les data URLs ne sont pas journalisés.
- Le `generationId` durable du pont existant est réutilisé. Les états `accepted`, `running`, `outcome_unknown` et une récupération indisponible bloquent une nouvelle intention. `failed_retryable` permet une reprise explicite avec le même identifiant.
- Le quiz et le quota affichés sont actualisés depuis le serveur. Les réponses de quota sont ignorées si le profil actif a changé.
- Aucun fournisseur IA réel n’est utilisé dans les tests.

## 3. Résultats locaux obtenus

Exécution séquentielle sur une seule stack Supabase native jetable avec Auth et PostgreSQL réels :

| Suite | Résultat |
|---|---:|
| Backend L1 | 124/124 |
| Runtime L1 | 110/110 |
| Unités application | 31/31 |
| Build Vite | succès |
| R6-C / R6-B.1 | 15/15 |
| R6-C standard | 4/4 |
| D-B principal | 7/7 |
| D-B multiprocessus, scénarios A–E | 18/18 |
| Legacy L3 | 28 réussites, 0 échec, 1 skip |
| D-A | 7/7 |
| R5 | 7/7 |

Le skip local est `M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP`, dans les conditions OTP non disponibles. Il est conservé et explicitement rapporté.

La preuve B reste distincte : la finalisation présente `operation_advisory_lock_match:true`, `advisory_locks:2` et `p9_rule_locks:3` ; le heartbeat indépendant présente `advisory_locks:0`.

Le Chromium local n’a pas été lancé : les bibliothèques système requises, dont `libglib-2.0.so.0`, sont absentes. Ce blocage n’est pas présenté comme une réussite. Les validations Chromium sont exécutées sur le runner GitHub.

Après l’arrêt du serveur standard et la destruction de la stack locale, les ports 4173, 43229, 43231, 43330, 54320, 54321, 54322 et 54324 sont fermés. Seuls d’anciens processus zombies sans socket subsistent ; aucun signal n’a été envoyé à PID 1 et aucune limite cgroup n’a été modifiée.

## 4. Exécutions CI et corrections démontrées

| Run | HEAD | Résultat documenté |
|---|---|---|
| [52649721118](https://github.com/Valarkh/flamquiz/actions/runs/52649721118) | `e9597f7098161672d246f7ca3dfa17fc64b63973` | L1 verts ; L2 34/56. Anciens tests attendant l’accueil iframe et erreur de reconnexion dans le nouveau test de rechargement. |
| [52651479587](https://github.com/Valarkh/flamquiz/actions/runs/52651479587) | `349299ea290af165b54f96fafb58e4ed8520e5e7` | L2 56/56 et toutes les étapes L3 vertes. M166 6/6, M169 6/6 ; M168 attendait encore l’ancien accueil et échouait 0/7. M170 non exécuté après l’arrêt. |
| [52652716955](https://github.com/Valarkh/flamquiz/actions/runs/52652716955) | `8b0aa399f1de8142d2623996a57593c87c2cfaeb` | L2 56/56. Arrêt dans R6-C/R6-B.1 sur `EADDRINUSE 127.0.0.1:43230` dans le hook, avant les assertions métier : 9 réussites, 6 échecs de hook. |
| [52653183012](https://github.com/Valarkh/flamquiz/actions/runs/52653183012) | `2cc81f8d7fbd4460602eb9e07e2ce404967d6c59` | L2 56/56 et L3 verts. M166 6/6, M169 6/6, M168 7/7. M170-B2 échoue sur le panneau de quota invité masqué ; P9-R2 intégré réussit. |
| [52653898275](https://github.com/Valarkh/flamquiz/actions/runs/52653898275) | `394d8a150b8e92c6e1203ecc36b13157c25d954c` | **success** — validation CI finale complète du HEAD applicatif ; résultats détaillés en section 5. |

Corrections depuis ces runs :

- adaptation des tests Chromium à l’accueil natif, sans suppression des assertions métier ;
- correction du test de rechargement pour utiliser la session Auth persistée ;
- ouverture legacy autonome dans les helpers M168/M170, sans modifier leurs hooks ni leurs assertions ;
- garde-fou du quota limité au profil enfant actif ou à l’espace invité dont le `data-profile-id` correspond encore, corrigeant le quota masqué avant `enterChildSpace()` sans autoriser une réponse d’un ancien profil.

La relance du run `52652716955` a été refusée par GitHub : `Resource not accessible by integration`. Aucune relance non autorisée, modification de workflow ou contournement n’est utilisé. Le présent rapport documentaire est poussé sur la branche existante pour emprunter le mécanisme push → CI déjà autorisé.

## 5. Validation CI finale

- **Run :** [52653898275](https://github.com/Valarkh/flamquiz/actions/runs/52653898275)
- **Conclusion :** `success`
- **HEAD associé :** `394d8a150b8e92c6e1203ecc36b13157c25d954c`
- **Job :** `validate`, ID `162945547323`, `success`
- **Preuves :** les 15 fichiers TAP de l’artefact `p9-r6-d-b-tap` ont été inspectés.

| Suite | Résultat final |
|---|---:|
| Backend L1 | **124/124** |
| Runtime L1 | **110/110** |
| Tests unitaires application | **31/31** |
| Chromium L2 | **56/56** |
| R6-C / R6-B.1 | **15/15** |
| R6-C standard | **4/4** |
| D-B principal | **7/7** |
| D-B multiprocessus, scénarios A–E | **18/18** |
| Legacy L3 | **28 réussites, 0 échec, 1 skip** |
| D-A | **7/7** |
| R5 | **7/7** |
| M166 intégré | **6/6** |
| M169 intégré | **6/6** |
| M168 intégré | **7/7** |
| M170 intégré | **3 réussites, 0 échec, 1 skip** |

Les deux skips OTP restent explicitement documentés et ne sont pas présentés comme des réussites :

- legacy L3 : `M170-B1 L3: autoconfirmation never grants adult rights without OTP proof # SKIP` ;
- M170 intégré : `M170-B1 Chromium+backend réel : autoconfirmation sans preuve OTP reste invitée # SKIP`.

## 6. Limites et réserves

- La CI verte du run `52653898275` valide le HEAD applicatif `394d8a150b8e92c6e1203ecc36b13157c25d954c` ; elle ne constitue pas une déclaration de conformité P9 globale.
- L4 et les essais sur appareils réels ne sont pas réalisés et restent hors périmètre.
- Aucun merge, aucune PR, aucun déploiement et aucune modification de service hébergé ou de secret n’ont été effectués.
