# M198 — Arbitrage du contrat de génération IA (1 à 8 questions)

## 1. Statut, verdict et gouvernance

- **Branche :** `vibe/m198-generation-contract-47ef92`.
- **Base exacte :** M201 `33650d4bf8bc5c468004249655f0e5a5e6a1a24e`.
- **Périmètre réalisé :** phases A à D uniquement — investigation, comparaison, recommandation et préparation technique.
- **Verdict de première phase : INVESTIGATION VALIDÉE.**
- **Verdict fonctionnel M198 : NON VALIDÉ / EN ATTENTE D’ARBITRAGE PRODUIT.** Aucune implémentation du contrat cible n’a été réalisée.
- **Recommandation technique, non approuvée :** option B, génération adaptative de **1 à 8 questions pour tous les nouveaux parcours IA first-party**, avec un fallback legacy soumis aux mêmes validations structurelles.

Aucun fichier applicatif, fixture existante, test historique, workflow, migration SQL ou contenu pédagogique n’a été modifié. Seuls ce rapport et ses outils/preuves sous `reports/m198/` sont ajoutés. Les branches et PR M197, M199, M200 et M201 restent intactes.Aucun merge, déploiement, suppression ou réécriture d’historique n’est effectué. `main` et `preserved/` ne sont pas modifiés.

> **Point d’arbitrage bloquant pour la phase E :** le mode exact-8 natif est un choix d’implémentation volontairement introduit par M187, postérieur au contrat adaptatif M171. Le présent rapport ne considère ni M171 ni M187 comme ayant, à lui seul, tranché la décision produit actuelle.

## 2. Sources et méthode

### 2.1 Sources primaires examinées

L’inventaire privilégie le code réellement exécuté sur le SHA de base :

- `backend/src/ai.js` : validation du JSON fournisseur, nombre de questions, structure, erreurs et appel fournisseur ;
- `backend/src/ai-generations.js` : empreinte, réservation, machine à états, publication, débit, échec et reprise ;
- `backend/src/quizzes.js` : publication générale des quiz ;
- `runtime/src/runtime.js` : transport HTTP de la génération et récupération ;
- `runtime/src/claude-compat.js` : intention pending, fingerprint, enveloppe completed et compatibilité bare quiz ;
- `runtime/src/session-protocol.js` : validation générale au démarrage et reprise de session ;
- `runtime-app/src/native-photo.js` : parcours photo natif M187 ;
- `runtime-app/public/legacy/index.html` : prompt legacy, enveloppe publiée et fallback `preparer()` ;
- `backend/src/revision-resources.js`, `runtime/src/revision-offline.js` et rapports M180 : révision déterministe sans génération IA ;
- migrations `20261228070000_m168_ai_generations.sql`, `20261230120000_m171_ai_generation_content_integrity.sql` et `20261231100000_m178_generation_measurements.sql`.

Les tests et fixtures examinés comprennent notamment `backend/test/m171-adaptive.test.js`, `backend/test/m168-corpus-validation.test.js`, `backend/test/ai-generations.test.js`, `runtime/test/m168-ai-generation.test.js`, `runtime/test/runtime.test.js`, `runtime-app/test/unit/native-photo.test.js`, `runtime-app/test/integrated/m168.e2e.test.js`, `tests/l3/m168.test.js`, `tests/l3/m170b2.test.js`, `tests/l3/m175.test.js` et `tests/l3/m180.test.js`.

### 2.2 Rapports historiques confrontés au code

- M168 `reports/M168-RAPPORT-FINAL-20261228.md` : contrat initial de huit questions et durcissements de génération.
- M171 `reports/M171-RAPPORT-FINAL-20261229.md` et `reports/M171-AI-HARDENING-INTEGRATION-20261229.md` : passage du mode par défaut à 1–8 questions.
- M187 `reports/m187/RAPPORT-AUDIT.md`, notamment lignes 19–20 : ajout volontaire et additif d’`expectedQuestionCount: 8` au seul parcours natif, avec conservation du mode adaptatif ailleurs.
- M190 `reports/m190/RAPPORT-INTEGRATION.md` au commit `706d16cac0ec87155ecb0871be1529f07fafe049` : quotas, suppression, réponses tardives et absence de POST automatique à la reconnexion.
- M192.2.3 `reports/m192-2-3/RAPPORT-INVESTIGATIONS-P9-M168-M169.md` au commit `500506cad1c2b91920ef661140dbb017ab107843` : diagnostic du fallback legacy strict et première comparaison d’options.
- M197/M200 : renvoi de la divergence à M198, sans modification du contrat.
- M201 `reports/m201/RAPPORT-QUOTA-IA.md` : quota GET/POST validé et mention du « fallback strict à 8 » à réconcilier avec les deux stricts actuellement présents.
- M175/M180 : dossiers éditoriaux et révisions préproduites ; ces parcours ne doivent pas être confondus avec une génération IA.

### 2.3 Preuves nouvelles sur le SHA de base

Commandes exécutées sans modifier les sources :

```bash
cd backend
node --test --test-concurrency=1 \
  test/m171-adaptive.test.js test/m168-corpus-validation.test.js

cd ../runtime
node --test --test-concurrency=1 \
  test/m168-ai-generation.test.js test/runtime.test.js

cd ../runtime-app
node --test --test-concurrency=1 test/unit/native-photo.test.js

cd ..
node reports/m198/outils/inventaire-fallback-legacy.mjs
```

Résultats :

| Preuve | Résultat | Artefact |
|---|---:|---|
| Backend adaptatif et corpus structurel | **19/19**, 0 échec, 0 skip | `preuves/backend-contrats.tap` |
| Runtime génération et compatibilité | **34/34**, 0 échec, 0 skip | `preuves/runtime-generation.tap` |
| Photo native unitaire | **14/14**, 0 échec, 0 skip | `preuves/native-photo-unit.tap` |
| Fonctions legacy inline non modifiées, évaluées dans Node `vm` | 0/1/2/4 refusées en mode généré ; 8 accepté ; 9 refusé | `preuves/legacy-fallback.json` |

La sonde legacy utilise uniquement des données synthétiques et évalue les fonctions extraites du HTML actuel, sans les réécrire. Elle mesure aussi les écarts structurels : questions dupliquées acceptées, champs au-delà des limites backend acceptés, classification/sources/identifiants éditoriaux non conservés par `preparer()`.

Contrôles du livrable : rejeu de la sonde strictement identique (`cmp`), JSON valides, **7/7 entrées** du [manifeste SHA-256](preuves/SHA256SUMS) vérifiées et **8 fichiers scannés, 0 finding** pour les catégories de secrets du scanner M197.

Ces tests sont des contrôles unitaires et des sondes d’investigation, **pas** une nouvelle validation L3/E2E ni une preuve avec fournisseur IA réel. Les résultats CI M201 communiqués dans la mission sont une baseline antérieure, pas des runs relancés pour ce rapport.

## 3. Inventaire des contrats actuels

### 3.1 Matrice par parcours

| Parcours | Demande et prompt | Nombre réellement accepté | Devenir du résultat | Quota / reprise |
|---|---|---|---|---|
| API standard / mode adaptatif M171 | `expectedQuestionCount` absent ; prompt système « entre 1 et 8 » | **1–8** ; 0 devient `AI_SOURCE_UNUSABLE`, 9+ est refusé | Publication immuable + document + `completed` dans une transaction | 1 unité par génération réussie, quel que soit le nombre ; doublon sans nouvel appel ni débit |
| Photo native M187 | Prompt « exactement 8 » et `expectedQuestionCount: 8` | **Exactement 8** dans backend, compat et contrôleur ; 1–7 refusés | Génération puis récupération n’acceptent que 8 ; texte UI figé à 8 | Même registre et quota ; pending fingerprint contient `questionCount:8` |
| Legacy avec enveloppe serveur publiée | Prompt legacy demandant 1–8, sans `expectedQuestionCount` | Backend **1–8** ; le contrôle client de l’enveloppe accepte actuellement 1–50 mais reçoit normalement du 1–8 | Si `documentRevision`, `quizId`, `quizVersion` sont reconnus : aucun `preparer()`, aucun appel `store()` ni nouveau mélange | Récupération du nombre réel ; pas de POST automatique au retour réseau |
| Fallback legacy bare quiz | Même prompt adaptatif, mais réponse sans enveloppe reconnue | `questionsValides(q, true)` impose **count === 8** | `preparer()` valide, mélange puis store local ; c’est le vrai « fallback strict à 8 » de M192.2.3 | Ne doit pas créer de génération hors ligne ; une intention incertaine reste à réconcilier |
| Compat runtime bare quiz historique | `expectedQuestionCount` absent | `isValidQuizForStart` général : **1–50**, 2–4 choix ; tests actuels 1, 2, 5, 7 et 8 | Accepté comme ancien format si structure générale valide | Le mode exact-8 n’est appliqué que si le champ est fourni |
| Révision IA M179 | `revisionOf`, sans nouvelles images ; pas de champ de nombre | Mode par défaut **1–8**, questions SIMPLE indépendantes | Quiz `revision`, source et scope vérifiés | Même quota et idempotence ; hors parcours enfant M180 |
| Révision M180 | Ressource corrective préproduite, pas de génération IA | Nombre issu de la ressource/version, pas de contrat IA 1–8 à lui appliquer | Matérialisation déterministe et grant offline signé | **Aucun quota IA, aucun fallback génératif** |
| Publication générale / catalogue | Payload éditorial ou quiz personnel | Backend général **1–100** ; démarrage/session et legacy général **1–50** | Versions et documents conservent le nombre réel | Ne pas aligner artificiellement ce contrat général sur celui de l’IA |

### 3.2 Backend adaptatif : comportement réellement implémenté

`backend/src/ai.js:159-212` :

- exige un objet, un titre non vide de 120 caractères maximum et un tableau `questions` ;
- retourne `questions: []` pour une source inexploitable ;
- sans champ exact, impose 1–8 ; avec le champ actuel, impose exactement la valeur attendue ;
- exige `q`, `why`, `tip`, 3 ou 4 choix non vides, un index `answer` valide ;
- refuse les choix équivalents après normalisation texte/numérique et les questions dupliquées ;
- applique des limites de longueur, génère les `choiceIds`, ajoute SIMPLE par défaut et valide les enrichissements pédagogiques via `isValidQuizForStart`.

`backend/src/ai.js:313-321` n’accepte aujourd’hui que `expectedQuestionCount === 8` lorsqu’il est fourni. Le prompt change alors pour « Produis exactement 8 questions » ; sinon il demande 1–8 sans complétion artificielle.

`backend/src/ai-generations.js:733-734` et `:306-308` répètent cette restriction. Le nombre réel est persisté dans `question_count` à la finalisation (`:467`). La colonne ne contient pas de contrainte « exactement 8 » ; la migration M178 impose seulement `question_count >= 0`.

### 3.3 Photo native : un second strict à 8, volontaire et additif

`runtime-app/src/native-photo.js` impose 8 à plusieurs niveaux :

- prompt : ligne 13 ;
- message d’erreur : ligne 36 ;
- appel `sample.json` avec `expectedQuestionCount: 8` : lignes 276–280 ;
- validation du résultat : lignes 284–287 ;
- message de succès : ligne 295 ;
- récupération après rechargement : lignes 335–342 ;
- rendu « 8 questions » : ligne 393.

`runtime/src/claude-compat.js:487-491` refuse toute autre valeur du champ et l’intègre au fingerprint. Les lignes 594–597 revérifient le nombre dans la réponse.

Le rapport M187 documente ce choix comme additif et limité au nouveau parcours natif. Le code et les tests unitaires actuels le confirment. **Il ne s’agit donc pas seulement d’un ancien fallback oublié**, mais d’une exigence native à retirer ou confirmer explicitement lors de l’arbitrage.

### 3.4 Legacy : enveloppe publiée et fallback sont deux chemins différents

Dans `runtime-app/public/legacy/index.html` :

1. Le prompt de `create()` demande 1–8 questions (`:2001`).
2. Si la réponse contient une enveloppe serveur publiée reconnue (`:2008`), le quiz est affiché sans `preparer()` et sans republication.
3. Sinon, `preparer(brut)` est appelé (`:2018`).
4. `questionsValides(q, true)` impose `count !== 8` au refus (`:1916-1922`).

La sonde nouvelle confirme sur le code actuel :

| Nombre | Mode généré `questionsValides(..., true)` | Mode général | `preparer()` |
|---:|---|---|---|
| 0 | refusé | refusé | null |
| 1 | refusé | accepté | null |
| 2 | refusé | accepté | null |
| 4 | refusé | accepté | null |
| 8 | accepté | accepté | 8 |
| 9 | refusé | accepté | null |

Le mode général à 1–50 ne doit pas être confondu avec le mode généré.

### 3.5 Écarts structurels au-delà du compteur

La divergence ne se limite pas à 1–8 contre 8 :

| Contrôle | Backend IA | Fallback legacy généré | Conséquence pour M198 |
|---|---|---|---|
| Nombre | 1–8 ou exact-8 selon champ | Exact-8 | À arbitrer |
| Choix | 3–4 | 3–4 | Déjà aligné |
| Choix équivalents | Refusés | Refusés | Protection à conserver |
| Questions dupliquées | Refusées | **Acceptées par la sonde actuelle** | À corriger si le fallback reste supporté |
| Index de réponse | Valide | Valide | Déjà aligné |
| `q` / `why` / `tip` | Obligatoires et bornés | Obligatoires, mais **limites backend non appliquées** | À aligner sans troncature silencieuse |
| Titre et choix | Bornés | **Limites backend non appliquées** | À aligner |
| `choiceIds` | Générés et cohérents | Validés s’ils existent, sinon générés | Conservé lors du mélange |
| Classification et enrichissements | SIMPLE par défaut, champs M177/M178 validés et conservés | `preparer()` **ne conserve pas** classification, `sourceRefs`, `questionId` | Ne pas affaiblir M177/M178 en relaxant seulement le compteur |
| JSON | Parsing strict, erreurs distinguées | Le fallback reçoit déjà une valeur parsée par le runtime | Conserver `AI_RESPONSE_INVALID` distinct de `AI_QUIZ_INVALID` |

La sonde mesure notamment `duplicateQuestionsGeneratedAccepted: true`, `overlongFieldsGeneratedAccepted: true`, et `classificationPreservedByPreparer: false`. Ces résultats interdisent une correction M198 limitée au seul remplacement de `count !== 8` si le fallback bare quiz demeure supporté.

### 3.6 Erreurs, quota, interruption et offline

- `extractJson()` refuse le JSON vide/invalide ; `AI_RESPONSE_INVALID` (enveloppe/JSON) reste distinct de `AI_QUIZ_INVALID` (schéma métier).
- Les fins fournisseur `max_tokens`, `length`, `content_filter` et `refusal` sont refusées. Il n’existe **aucun retry automatique ni second fournisseur de fallback**.
- Zéro question est traduit en 422 `AI_SOURCE_UNUSABLE`, sans publication ni débit. Neuf questions ou une structure invalide produisent `failed_final`, sans débit.
- Les erreurs retryables libèrent la réservation ; une annulation client pendant l’appel produit `outcome_unknown` et conserve la réservation tant que le résultat est incertain.
- Publication, document, statut `completed` et débit forment une transaction. Le quota est **par génération**, pas par question ; M201 ne doit pas être modifié.
- Une génération nouvelle exige le réseau. Le retour réseau effectue une récupération GET scopée, jamais un POST automatique.
- Le fingerprint client inclut prompt, images, révision et `questionCount:8` lorsque le champ est présent. Le hash serveur `HASH_VERSION = 1` inclut également `expectedQuestionCount` (`backend/src/ai-generations.js:37-49`).
- Les quiz courts déjà publiés sont jouables avec leur nombre réel ; les mécanismes M169/M199 et les grants M180 ne doivent pas être réécrits pour changer ce contrat.

## 4. Matrice des divergences et causes

| Constat | Preuve actuelle | Cause / qualification |
|---|---|---|
| La fixture principale M168 contient 8 questions | `provider.state.questionCount = 8`, fixtures `validQuiz()` à 8 | Fixture témoin historique, **pas** preuve que tout le backend exige 8 |
| Le backend accepte déjà les quiz courts | Tests L1/L3 M171 à 1, 2, 5, 7 et 8 ; cas 4 en retry ; E2E M168 scénario 7 à 2 via runtime | Contrat adaptatif réel et testé |
| Le natif refuse un quiz de 2 questions | Prompt, champ, contrôleur et récupération à 8 ; test M187 dédié | Exigence native M187 ultérieure, intentionnelle dans le code |
| Le fallback legacy refuse 1–7 | `questionsValides(q, true)` et sonde nouvelle | Divergence réelle uniquement sur le chemin bare quiz |
| Le fallback legacy est moins strict que le backend | Doublons/longueurs acceptés, enrichissements perdus | Risque de sécurité et de fidélité si seule la limite de nombre est relaxée |
| Le runtime bare quiz accepte le contrat général 1–50 | `isValidQuizForStart` et tests historiques | Compatibility path à distinguer des réponses du backend IA actuel |
| Les reports parlent parfois d’un seul « fallback strict » | M197/M200/M201 alors que M187 existe | Terminologie à corriger dans le nouveau document de décision, sans réécrire les rapports sources |
| M175/M180 semblent imposer des nombres | M175 fixture éditoriale à 8 ; helpers M180 paramétrés | Ce ne sont pas des contrats de génération IA ; M180 n’appelle pas l’IA |
| Les hash et pending compliquent le retrait du champ | Fingerprint client et `request_hash` serveur incluent le champ | Migration d’idempotence obligatoire, pas simple suppression de ligne |

## 5. Comparaison des options

L’évaluation ci-dessous concerne le **contrat de génération IA**. Elle ne suppose pas que tous les quiz éditoriaux historiques doivent avoir le même nombre de questions.

| Critère | Option A — 8 obligatoires | Option B — 1 à 8 partout pour l’IA | Option C — contrats distincts selon parcours |
|---|---|---|---|
| Simplicité | Règle apparente simple, mais exceptions historiques à documenter | Une règle de sortie et un fallback aligné | Règle simple seulement si la matrice des exceptions reste petite ; complexité croissante |
| Cohérence pédagogique | Risque de complétion artificielle pour une petite leçon | Meilleure adéquation au contenu exploitable ; accepte qu’une leçon puisse ne donner qu’une question | Pertinent seulement si une différence pédagogique mesurable justifie chaque seuil |
| Expérience enfant | Longueur prévisible, mais questions potentiellement artificielles | Messages et progression au nombre réel ; longueurs variables à expliquer simplement | Expérience incohérente si deux entrées photo produisent des longueurs différentes sans raison visible |
| Robustesse backend | Impose de réintroduire une contrainte que M171 a retirée | Réutilise le validateur adaptatif existant et ses refus 0/9 | Conserve deux modes à valider, hasher, tester et faire évoluer |
| Hors ligne | Anciens quiz courts et sessions à conserver comme exceptions ou à migrer | Contenus courts existants conservés ; pas de nouvelle génération offline | Compatible si chaque ancien pending reste rattaché à son ancien contrat |
| Contenus existants | Coût élevé si appliqué aux contenus IA et éditoriaux ; réécriture/revue possible | Aucun changement des nombres 5/6/7/8 déjà versionnés | Préserve les exceptions, mais perpétue leur inventaire |
| Sécurité | Ne doit jamais remplir avec des questions non justifiées | Possibilité de **renforcer** le fallback legacy au lieu de seulement relaxer le nombre | Risque de trous de validation si chaque parcours possède son propre validateur |
| Maintenance | Tests M171 à réécrire et exceptions à porter | Tests de contrat communs ; duplication legacy à verrouiller | Matrice de tests et documentation durablement plus grande |
| Coût de migration | Élevé : code, fixtures, contenus, pending, éventuelle régénération | Moyen : code ciblé + migration des intentions ; pas de réécriture SQL des quiz | Faible immédiatement, élevé à long terme |

### Option A — huit questions obligatoires

**Avantages :** alignement apparent avec l’ancienne fixture M168, le fallback legacy et le parcours natif M187 ; longueur stable dans l’UI.

**Risques :** contradiction avec M171 et les quiz courts déjà publiés/testés ; incitation à produire des questions non justifiées ; migration des anciens quiz de 1–7 questions et des sessions offline ; réécriture de nombreux tests qui prouvent actuellement l’adaptativité.

### Option B — contrat adaptatif de 1 à 8 questions

**Avantages :** aligne backend, prompt par défaut, runtime, legacy publié et fallback ; conserve les petites leçons ; aucun changement des contenus éditoriaux à 5, 6, 7 ou 8 questions ; possibilité de corriger les faiblesses structurelles du fallback.

**Risques :** retrait d’une exigence M187 volontaire ; migration des fingerprints/pending ; nécessité de définir le sort des bare quiz historiques et de ne pas assouplir les validations M168/M177/M178.

### Option C — contrats distincts selon les parcours

**Avantages :** formalise l’état actuel natif exact-8 / autres adaptatifs ; changement immédiat minimal si le produit confirme M187.

**Risques :** ce n’est pas un contrat unique ; deux prompts, validations, messages, fingerprints et matrices de tests à maintenir. Toute exception supplémentaire augmente le risque de faux verts et d’incohérence enfant.

## 6. Recommandation motivée et décisions produit requises

### 6.1 Recommandation

**Recommander l’option B, sous réserve d’une approbation produit explicite**, pour les raisons suivantes :

1. Le mode adaptatif est déjà le comportement principal du backend et il est couvert par des tests réels de publication, reprise, score et idempotence.
2. Les contenus versionnés contiennent déjà des ensembles de 5, 6, 7 et 8 questions ; une règle globale de 8 créerait un coût pédagogique artificiel.
3. L’option B permet de corriger le fallback legacy au lieu de conserver une validation inférieure au backend.
4. Aucun quota, schéma de quiz ou mécanisme offline n’a besoin d’être redéfini : le nombre réel est déjà persisté et le débit reste par génération.

Cette recommandation **n’est pas une approbation**. Si le produit exige au moins 2, 4 ou 8 questions dans un parcours précis, il faut documenter cette règle et évaluer l’option C plutôt que modifier silencieusement le code.

### 6.2 Décisions à obtenir avant la phase E

| ID | Décision produit nécessaire | Position technique recommandée |
|---|---|---|
| D1 | Une génération IA first-party peut-elle contenir 1 à 8 questions dans **tous** les parcours, y compris photo native et fallback legacy ? | Oui pour l’option B ; confirmer notamment qu’1 question est acceptable |
| D2 | L’exigence native M187 exact-8 est-elle retirée ? | Oui pour B ; sinon documenter C et sa justification pédagogique |
| D3 | Que devient `expectedQuestionCount` dans l’API et les anciens clients ? | Retrait coordonné des appelants first-party puis refus explicite du champ ; ne jamais le transformer en no-op |
| D4 | Le fallback legacy bare quiz reste-t-il supporté ? | Si oui, lui appliquer le même contrat structurel complet ; sinon choisir explicitement un fail-closed sur enveloppe publiée, avec migration |
| D5 | Les limites générales 1–50/1–100 des quiz éditoriaux et anciens contenus restent-elles hors du contrat IA ? | Oui ; ne pas imposer 8 à M175/M177/lot 02/5e ni au moteur général |
| D6 | Le quota reste-t-il d’une unité par génération réussie, indépendamment du nombre ? | Oui, conformément à M201 ; aucun changement GET/POST quota |
| D7 | Quelle migration des anciens pending est acceptée ? | GET de réconciliation ; ancien completed restitué ; nouvel identifiant et action explicite après échec ; aucun POST automatique |
| D8 | Les révisions M179 restent-elles adaptatives et M180 sans IA ? | Oui ; ne pas introduire de fallback génératif M180 |
| D9 | Les contenus pédagogiques peuvent-ils rester inchangés ? | Oui pour B ; toute réécriture de fond relève d’un audit pédagogique séparé |

### 6.3 Pourquoi ne pas conserver le champ comme no-op

`expectedQuestionCount` participe aux empreintes client et serveur. L’ignorer tout en acceptant la requête changerait la signification d’une même intention et pourrait laisser croire qu’un retry exact-8 et un retry adaptatif sont équivalents. Ce serait un risque d’idempotence et de double génération.

Pour B, la migration recommandée est donc :

1. supprimer le champ de tous les appelants first-party dans le même changement que le backend ;
2. refuser ensuite explicitement le champ avec `AI_QUESTION_COUNT_INVALID` plutôt que l’ignorer ;
3. conserver les anciennes lignes et leurs `request_hash` sans réécriture ;
4. récupérer les anciennes intentions par `generationId` via GET ;
5. restituer un ancien `completed` tel quel ; après un échec, exiger une nouvelle intention explicite plutôt que réutiliser silencieusement l’ancien fingerprint.

Une période de dépréciation qui continuerait à imposer 8 serait une exception temporaire de type option C ; elle devra être approuvée et documentée comme telle.

## 7. Impacts sur les contenus existants

Preuves détaillées : `preuves/inventaire-contenus.json`.

| Contenu | Nombre constaté | Statut | Impact de B | Impact si une règle globale A était appliquée |
|---|---:|---|---|---|
| M175.1 `solides-volumes.m175-1.candidate.json` | 8 | `pending_human_review`, non publié | Aucun | Aucun sur le nombre, mais ne pas utiliser ce dossier comme justification d’une règle universelle |
| M175 `solides-volumes.revue-humaine.json` | 8 | pending, non publié | Aucun | Idem |
| M177 `solides-volumes.m177.candidate.json` | 7 dans `proposedQuestions` et `m174Payload.questions` | pending, non publié | Aucun | Ajout d’une question ou exception nécessaire |
| Banque 6e lot 02 | 24 questions, 6 par cours | brouillon/préproduction, non publié | Aucun | Quatre cours à modifier ou à excepter |
| Leçons 5e NC-11/NC-16/NC-17 | 5 questions corrigées par leçon, plus transfert | brouillons structurés, pas de validation enseignant indépendante démontrée | Aucun | Réécriture pédagogique à auditer |
| Anciennes générations IA de 1–7 questions | Présentes dans les tests et possibles dans les documents/versions | Nombre réel déjà stocké | Restent valides et récupérables | À conserver comme exceptions, migrer ou régénérer ; aucun accès à une base réelle n’a été fait pour les inventorier |

**Aucune migration de contenu n’est recommandée pour B.** Les fichiers M175/M177 et le corpus 6e/5e ne doivent pas être modifiés pour faire passer des tests. Les données familiales réelles et la base de production n’ont pas été consultées ; la compatibilité des données réelles reste à vérifier par un inventaire autorisé avant migration.

## 8. Plan technique d’implémentation après arbitrage

### Étape 1 — Figer le contrat approved et les tests de caractérisation

- Versionner la décision D1–D9 dans un nouveau document M198, sans réécrire les rapports M171/M187/M201.
- Conserver les fixtures actuelles comme témoins, puis ajouter les nouveaux cas au lieu de supprimer les anciennes assertions de sécurité.
- Ajouter d’abord les tests qui échoueront sur le contrat actuel pour les comportements nouvellement approuvés ; documenter les résultats avant/après.

### Étape 2 — Harmoniser le backend

- Dans `backend/src/ai.js`, utiliser le prompt adaptatif et la validation 1–8 pour toutes les nouvelles générations ; conserver 0 comme source inutilisable et refuser 9+.
- Dans `backend/src/ai-generations.js`, retirer la restriction exact-8 des nouvelles requêtes selon D3, sans modifier réservation, états, publication atomique ou débit.
- Conserver les anciennes lignes `ai_generations` et leurs hash. Ne pas réécrire `question_count`, `quiz_versions` ou `profile_documents`.
- Ajouter les tests de hash et de reprise pour distinguer ancienne intention exact-8 et nouvelle intention adaptative.

### Étape 3 — Migrer runtime et intentions pending

- Dans `runtime/src/claude-compat.js` et `runtime/src/runtime.js`, aligner le transport et la validation de réponse sur D3/D4.
- Conserver la détection d’une intention précédente avant tout nouveau POST.
- Permettre la restitution d’un completed de 1–8 questions ; conserver le contrôle général d’`isValidCompletedGeneration` et retirer les exigences exact-8 de ses appelants natifs et de `sample.json`.
- Pour un ancien pending failed/retryable, demander une nouvelle intention explicite selon D7 ; ne jamais effacer une intention incertaine.
- Ne pas modifier `runtime/src/session-protocol.js` pour les quiz généraux tant qu’une migration séparée n’est pas approuvée.

### Étape 4 — Harmoniser la photo native

- Dans `runtime-app/src/native-photo.js`, remplacer le prompt exact-8 par le prompt adaptatif approved, retirer `expectedQuestionCount: 8`, accepter 1–8 à la génération et à la récupération.
- Afficher le nombre réel avec singulier/pluriel dans les messages et le rendu.
- Conserver sanitization groupée, anti-double-clic, suppression parentale, pending scopé, GET de reprise et absence de POST automatique.

### Étape 5 — Harmoniser ou fermer le fallback legacy selon D4

Si le bare quiz reste supporté :

- passer `questionsValides(q, true)` à 1–8 ;
- ajouter les refus de questions dupliquées et les mêmes limites de longueur que le backend ;
- conserver classification, identifiants de question/version, sources, provenance, médias, feedback et interaction au lieu de les perdre dans `preparer()` ;
- distinguer la validation d’une **réponse IA** de la validation générale 1–50 des anciens quiz ;
- ajouter des tests directs des fonctions inline et un E2E qui atteint réellement le fallback, pas seulement l’enveloppe publiée.

Si le produit choisit au contraire l’enveloppe publiée obligatoire, il s’agit d’une variante fail-closed à documenter : supprimer l’usage du fallback seulement après migration des anciens bare quiz et preuves de récupération. Ne pas le faire silencieusement dans l’option B.

### Étape 6 — Documentation et livraison

- Mettre à jour `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/FONCTIONNALITES.md` et `runtime-app/README.md` avec le contrat approved et les limites générales distinctes.
- Ajouter un rapport M198 d’implémentation avec résultats avant/après, SHA exact, runs et artefacts ; ne pas modifier les rapports historiques M187/M201.
- Exécuter toute la non-régression de la section 9 avant de demander une validation fonctionnelle.

## 9. Fichiers concernés et tests nécessaires

### 9.1 Fichiers à modifier potentiellement après approbation

| Fichier | Modification envisagée |
|---|---|
| `backend/src/ai.js` | Prompt et validation 1–8 uniformes ; gestion D3 du champ |
| `backend/src/ai-generations.js` | Restrictions du champ et compatibilité des hash/intentions ; quota inchangé |
| `runtime/src/runtime.js` | Transport du contrat approved, sans changer GET quota |
| `runtime/src/claude-compat.js` | Fingerprint, pending, enveloppe et bare quiz selon D3/D4/D7 |
| `runtime-app/src/native-photo.js` | Prompt, validation 1–8, récupération et messages au nombre réel |
| `runtime-app/public/legacy/index.html` | Fallback 1–8 et alignement structurel, ou fail-closed explicite selon D4 |
| `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/FONCTIONNALITES.md`, `runtime-app/README.md` | Contrat approved et distinction IA/contenus généraux |
| `reports/m198/**` | Décision, preuves avant/après et rapport d’implémentation |

### 9.2 Fichiers à ne pas modifier sauf nouvelle décision explicite

- `backend/src/quizzes.js` et `runtime/src/session-protocol.js` : limites générales 1–100/1–50 et compatibilité des anciens quiz.
- `backend/src/revision-resources.js`, `runtime/src/revision-offline.js` : M180 déterministe sans IA.
- `backend/src/guest-quota.js` et les routes GET/POST quota M201.
- `runtime-app/src` hors génération, service workers M199, outbox M169, progression M165, suppression M190.
- `preserved/`, corpus pédagogique, fixtures M175/M177 et rapports des missions sources.

### 9.3 Tests unitaires et de contrat à ajouter/adapter après arbitrage

| Scénario | Couverture actuelle | Travail requis |
|---|---|---|
| 1, 2, 4 et 8 questions | 1/2/8 couverts ; 4 surtout en retry L3 ; natif seulement 8 | Matrice explicite dans backend, runtime, natif, legacy publié et fallback |
| 0 et 9+ | Backend couvert ; fallback 0/9 sondé | Conserver refus, absence de publication et de débit dans tous les parcours |
| Réponses incomplètes / index invalide | Backend couvert | Étendre au fallback et aux réponses natives/récupérées |
| Choix dupliqués ou équivalents | Backend et fallback pour équivalence | Conserver ; ajouter les doublons de questions au fallback |
| Données malformées / champs trop longs | Backend couvert ; fallback-lax démontré | Aligner le fallback sans troncature |
| JSON invalide | `AI_RESPONSE_INVALID` couvert | Conserver la distinction avec `AI_QUIZ_INVALID` |
| Classification et enrichissements | Backend/M177/M178 | Vérifier leur conservation dans fallback, document, reprise et offline |
| Fallback bare quiz | Pas de suite courante directe ; anciens tests preserved et sonde M198 | Nouvelle suite unitaire + E2E atteignant réellement ce chemin |
| Échec fournisseur / JSON invalide | L3 M168 | Réexécuter avec 1/2/4/8 et vérifier zéro débit |
| Interruption et reprise | Pending, timeout, `outcome_unknown`, GET scopé | Anciens pending exact-8 + nouveaux pending adaptatifs ; aucun POST automatique |
| Idempotence et hash | Champ exact-8 couvert | Anciennes lignes inchangées, nouveau contrat, conflit de fingerprint et nouvelle intention explicite |
| Quota | Un débit par génération, GET read-only M201 | 1/2/4/8 débitent 1 chacun ; 0/9/échec débitent 0 ; doublon sans nouveau débit |
| Génération photo | Natif exact-8 et legacy publié | Natif court accepted selon B, images invalides toujours sans envoi partiel |
| Hors ligne | Refus de nouvelle génération, quiz publié rejouable, grants M180 | Quiz courts après rechargement/réouverture ; outbox et scopes inchangés |
| Contenus généraux | 1–50/1–100 et fixtures 5/6/7/8 | Preuves qu’ils ne sont pas rejetés par le nouveau validateur IA |

### 9.4 Fichiers de tests principalement concernés

- `backend/test/m171-adaptive.test.js`, `backend/test/m168-corpus-validation.test.js`, `backend/test/ai.test.js`, `backend/test/ai-generations.test.js` ;
- `runtime/test/m168-ai-generation.test.js`, `runtime/test/runtime.test.js` ;
- `runtime-app/test/unit/native-photo.test.js` et un nouveau test unitaire du validateur legacy inline ;
- `runtime-app/test/integrated/m168.e2e.test.js` : le scénario 7 attend actuellement le refus natif de 2 questions ; il devra être réécrit selon le contrat approved tout en conservant les assertions de non-publication/non-débit sur les réponses réellement invalides ;
- `runtime-app/test/p9-r2-legacy-photo.e2e.test.js` ou un nouveau E2E dédié au fallback, sans supprimer la couverture M197 ;
- `tests/l3/m168.test.js`, `tests/l3/m170b2.test.js` et les fixtures paramétrées existantes ; réutiliser `providerState.questionCount`, `quizWith(count)` et `flattenedQuiz(count)` plutôt que dupliquer les fixtures.

## 10. Plan de non-régression après implémentation

Exécuter sur le SHA final exact, en push et pull_request lorsque les workflows applicables existent :

1. tests unitaires backend, runtime et application, y compris les nouveaux tests legacy ;
2. L3 M168/M171 et E2E M168, M170-B1/B2 ;
3. M175, M180, Child Path et M201, y compris GET quota read-only ;
4. M197 photo native et legacy, M199 shell, M200 révisions ;
5. M169/offline, reprise après interruption, reconnexion sans POST automatique et complétion outbox ;
6. Runtime, Backend, Application, build Vite et Chromium historique complet ;
7. vérification des compteurs TAP, skips, artefacts, identités `headSha`/run/tentative et manifestes SHA-256 ;
8. scan des logs et artefacts sans exposer de secrets.

Aucun échec ne doit être transformé en skip. Les validations impossibles — fournisseur externe réel, appareil physique, données de production — resteront explicitement NON VALIDÉES. Cloudflare ne devra pas être présenté comme vert tant que son check reste rouge.

## 11. Risques, dépendances et limites de cette investigation

- **Arbitrage produit absent :** D1–D9 sont ouverts ; aucune modification fonctionnelle n’est autorisée par ce rapport.
- **Régression M187 possible :** retirer exact-8 change un comportement volontaire et ses tests ; il faut une décision explicite.
- **Idempotence :** une suppression naïve du champ ou un no-op peut casser la signification des pending et hash.
- **Fallback legacy :** relaxer seulement le nombre laisserait doublons, longueurs excessives et perte d’enrichissements.
- **Contenus réels :** aucun inventaire de base de production n’a été autorisé ; les impacts sur les données familles réelles restent à évaluer avant migration.
- **Fournisseur réel :** tous les tests nouveaux utilisent des doubles ; la qualité pédagogique et le comportement d’un fournisseur réel ne sont pas démontrés.
- **E2E/L3 nouveaux :** non exécutés pour cette phase documentaire ; les 67 tests unitaires et la sonde legacy ne remplacent pas les suites M201.
- **Corpus :** inventaire ciblé des contenus courants, pas épuisivité de toutes les archives et données externes.
- **Cloudflare et appareils physiques :** hors périmètre et non validés.

## 12. Verdict final de première phase et formulaire d’arbitrage

**INVESTIGATION VALIDÉE** : les contrats réels, les deux stricts à 8, les écarts structurels, les contenus concernés, les risques de hash/pending et le plan de non-régression sont documentés avec des preuves reproductibles.

**M198 fonctionnellement NON VALIDÉE.** L’implémentation attend l’approbation explicite du contrat retenu.

Décision attendue du propriétaire :

```text
[ ] Option A — 8 questions obligatoires
[ ] Option B — 1 à 8 questions pour toutes les nouvelles générations IA first-party
[ ] Option C — contrats distincts documentés selon les parcours

Si B :
[ ] D1–D9 approuvées
[ ] D1–D9 approuvées avec réserves (les préciser)
[ ] Arbitrage supplémentaire requis

Fallback bare quiz :
[ ] supporté avec validations alignées
[ ] remplacé par enveloppe publiée obligatoire après migration

Champ expectedQuestionCount :
[ ] retrait coordonné puis refus explicite
[ ] période temporaire documentée (durée et comportement à préciser)
```
