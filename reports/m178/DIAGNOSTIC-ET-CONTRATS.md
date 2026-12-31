# M178 — Diagnostic, architecture et contrats de production

Date de conception : 2026-12-31. Périmètre : production pédagogique industrialisée avec enrichissement proportionné, sans publication de contenu réel.

## 1. Diagnostic de l’existant

- `backend/src/ai.js` effectuait déjà **un seul appel fournisseur par `generateQuiz()`**, sans retry automatique et sans appel de génération média. Les images sources sont validées côté serveur et le timeout est borné.
- `backend/src/ai-generations.js` fournissait déjà l’idempotence durable par `(family_id, profile_id, generation_id)`, la restitution des doublons sans nouvel appel, la reprise explicite des seuls échecs retryables, les quotas et la persistance des tokens.
- Le prompt demandait déjà un nombre adaptatif de questions, sans remplissage artificiel jusqu’à huit. En revanche, `validateQuiz()` ne conservait que `q`, `choices`, `answer`, `why` et `tip` : classification, transfert et provenance étaient perdus.
- Le mélange des choix conservait les identifiants de bonne réponse, mais ne transportait aucun feedback ciblé. Un mélange aveugle aurait rendu des clés `feedbackByChoice` incorrectes.
- M177 avait déjà fait traverser médias intègres, feedback ciblé et transfert distinct par la curation M174, la publication, la session et l’iframe enfant. M178 réutilise cette chaîne au lieu de créer un pipeline parallèle.
- Les versions techniques ne conservaient ni classification ni interaction. Les mesures agrégées de durée, volume, distribution, rejets et régénérations n’existaient pas. Les tokens étaient stockés, mais aucun coût monétaire n’était calculé.
- `quizType: revision` existait déjà. Il manquait une entrée qui relise une leçon source vérifiée et demande des questions simples indépendantes sans nouvelle image.

## 2. Architecture retenue

Le changement minimal étend les contrats existants :

1. `runtime/src/content-classification.js` est le validateur partagé par le backend, la session et les tests.
2. `contentProductionVersion: 1` est **additif et facultatif** pour préserver les payloads legacy et M177. Lorsqu’il est présent, chaque question doit avoir une classification explicite et une justification.
3. La passe IA unique demande classification, justification, transfert utile et provenance. Une ancienne réponse fournisseur sans classification reçoit explicitement le défaut `SIMPLE` ; aucun second appel ne sert à compléter les métadonnées.
4. Les versions techniques conservent `contentClassification`, `interaction` et `mediaDigest`. Le digest contient identifiant, version, SHA-256 et taille, pas le base64.
5. La correction curateur utilise la règle M174 existante : **nouvelle contribution, nouvelle revue indépendante, nouvelle `quizVersion`**. L’interface préremplit la correction sans cocher les droits et sans muter l’ancienne version.
6. `revisionOf: { quizId, quizVersion }` relit un document dans le périmètre famille/profil, vérifie son hash et sa validité de session, puis effectue une passe texte unique sans image. Le résultat est de type `revision` ; les questions copiées, même avec casse ou espaces différents, sont refusées.
7. `GET /profiles/:id/ai/metrics` expose uniquement les mesures du profil authentifié. Les anciennes lignes sans `metrics_version = 1` ne sont pas comptées comme des mesures M178.

Aucun service, fournisseur, secret, tableau de bord distant ou mécanisme de publication automatique n’est ajouté.

## 3. Règles de classification

| Niveau | Règle technique | Justification pédagogique requise |
| --- | --- | --- |
| `SIMPLE` | Texte, choix, réponse, explication et distracteurs ; pas de média ni d’interaction. C’est le défaut. | Expliquer pourquoi le texte suffit à l’objectif. |
| `VISUEL` | `mediaRequired: true` et média(x) M177 valide(s), accessible(s), intègres et lié(s) à la question/version. Pas d’interaction. | Expliquer ce que le schéma, la figure, le graphe ou le tableau fait comprendre de plus. |
| `INTERACTIF` | `interaction.kind` vaut uniquement `physical-manipulation`, avec `instruction` et `benefit`. Un média M177 reste possible. | Identifier la manipulation ou expérience et son bénéfice ; une animation décorative est refusée. |

La classification décrit l’enrichissement, **pas la difficulté scolaire ni la complexité technique**. Une promotion incohérente est refusée avant publication. Le moteur enfant affiche la consigne de manipulation dans une région accessible `role="note"`, puis conserve le même moteur de choix, de correction et de score.

Pour une contribution M178, la revue existante doit aussi déclarer `classificationChecked: true`. Ce contrôle technique ne constitue pas une validation pédagogique humaine et ne prouve pas les droits.

## 4. Contrats IA et révision

Champs question conservés par la passe unique, en plus des champs historiques :

- `contentClassification: { level, justification }` ;
- `interaction: { kind, instruction, benefit }` pour le seul type interactif supporté ;
- champs M177 `questionId`, `questionVersion`, `mediaRequired`, `media`, `feedbackByChoice`, `transferCheck`, `sourceRefs`, `provenance` lorsque leur contrat est utilisé.

Les champs inconnus ne sont pas recopiés. Le document final doit satisfaire `isValidQuizForStart()` et la limite de 48 Kio. Les choix sont figés lorsqu’un feedback ciblé ou un transfert dépend de leur position ; sinon le mélange historique conserve `choiceIds` et la bonne réponse.

Une révision :

- n’accepte pas de nouvelle image avec `revisionOf` ;
- ne peut pas lire le document d’une autre famille ou d’un autre profil ;
- produit uniquement des questions `SIMPLE`, sans média ni interaction ;
- refuse tout énoncé identique après normalisation Unicode, casse et espaces ;
- conserve `lessonId` et le chapitre de la source lorsque ceux-ci existent ;
- reste soumise aux mêmes quotas, à l’idempotence et à l’absence de retry automatique ;
- une fois terminée, reste restituable sans relire la source ni rappeler le fournisseur, même si le document source a été supprimé ; une nouvelle génération ou une reprise retryable exige toujours une source intacte.

## 5. Mesures et définitions

La migration `20261231100000_m178_generation_measurements.sql` ajoute des colonnes nulles pour les anciennes lignes et explicite `metrics_version = 1` pour les nouvelles. Une reprise de ligne legacy conserve les compteurs nuls et reste exclue des agrégats M178 ; le hash photo historique est inchangé lorsqu’aucun `revisionOf` n’est fourni.

| Mesure | Définition |
| --- | --- |
| Durée par leçon | `finished_at - started_at`, moyennée sur les générations complétées avec les deux horodatages. |
| Durée par question | Moyenne **dérivée** : durée totale des passes unique divisée par le nombre de questions publiées. Ce ne sont pas des chronométrages individuels. |
| Appels IA | `provider_call_count`, c’est-à-dire les appels fournisseur **tentés**. Une interruption peut laisser `outcome_unknown` ; ce n’est pas une preuve de facturation. |
| Régénération | Part des générations avec `attempt_count > 1`, donc après reprise explicite. Les doublons terminés ne créent ni tentative ni appel. |
| Volume | Somme de `generated_bytes`, taille UTF-8 du document publié. |
| Distribution | Comptes et proportions `SIMPLE`/`VISUEL`/`INTERACTIF` sur les questions des générations complétées. |
| Rejets | Part des lignes `failed_final` ou `unusable_source`, avec motifs `provider_code`. Un échec retryable puis complété n’est pas compté comme rejet final. |
| Coût | `status: not_measured`, montant et devise nuls tant que les tarifs et la facturation fournisseur ne sont pas configurés. Aucune estimation n’est inventée. |

Les mesures obtenues avec le fournisseur simulé des tests sont des **mesures de fixture locale**, pas un benchmark du fournisseur externe, de sa latence ou de son coût.

## 6. Préservation et limites

- M177 et son candidat réel ne sont ni modifiés ni soumis. Seules des fixtures marquées `TEST SYNTHÉTIQUE M178 — NE PAS PUBLIER` sont utilisées dans une stack jetable.
- Les anciennes contributions sans `contentProductionVersion` restent lisibles. Pour les anciennes autorisations média sans digest technique, le hash de contenu historique demeure la référence ; les nouvelles versions classifiées exigent le digest.
- Les règles M173 de révocation, M174 de conflit d’intérêts, M176 de récompenses, les tentatives, les progressions et la politique hors ligne ne sont pas modifiées.
- La manipulation interactive supportée est volontairement physique et guidée. Un moteur d’animations ou de simulations logicielles reste hors périmètre.
- La validation automatique de classification ne prouve ni exactitude pédagogique, ni qualité des sources, ni droits de réutilisation. Ces validations humaines restent nécessaires pour tout contenu réel.
