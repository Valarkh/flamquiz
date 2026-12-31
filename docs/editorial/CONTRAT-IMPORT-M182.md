# Contrat d’import pédagogique M182 — version 1

- Identifiant : `editorialImportContractVersion: 1`.
- Date de définition : 2026-12-31.
- Base : M181 `f2650a75f591c446c41d2e911cbef7efe4e1fea7`.
- Statut : implémenté sur la branche d’intégration ; les preuves et le SHA final sont consignés dans `reports/m182/RAPPORT-FINAL.md`. Il ne valide aucun contenu et ne publie rien.

## 1. Principe

Le format M182 décrit un lot éditorial préproduit. Le compilateur le contrôle et le transforme en candidats pour les API M174 existantes. Il ne crée ni catalogue parallèle, ni moteur de révision, ni autorisation, ni publication.

Trois états sont strictement séparés :

1. **validation éditoriale** : le lot est structurellement cohérent ;
2. **disponibilité d’un candidat M174** : les droits déclarés et les dépendances techniques permettent d’appeler `submissionForCandidate()` ;
3. **autorisation M174** : uniquement le résultat des reviews et de la publication explicite existante.

Un statut `qualified`, une attestation de droits ou un binding déclaré ne constituent pas une validation pédagogique, juridique ou une autorisation serveur.

## 2. Racine du lot

```json
{
  "contractVersion": 1,
  "batchId": "stable-batch-identifier",
  "sources": [],
  "lessons": [],
  "resources": [],
  "resourceBindings": []
}
```

- `batchId` : identifiant stable `[A-Za-z0-9._:-]{1,128}`.
- `sources` : sources documentaires partagées par le lot, décrites en section 4.
- `lessons` : contenus sources contenant des questions et des liens correctifs.
- `resources` : contenus correctifs préproduits, sans lien correctif sortant en version 1.
- `resourceBindings` : facultatif, identités M174 déjà publiées pour des ressources actuelles ou antérieures.

Les champs inconnus, les doublons d’identifiants et les références impossibles sont refusés. Le compilateur ne déduit pas une valeur manquante.

## 3. Contenu éditorial — leçon ou ressource

`lessons[]` et `resources[]` utilisent la même structure :

```json
{
  "contentId": "stable-content-identifier",
  "contentVersion": "stable-version-identifier",
  "previousVersion": null,
  "editorialKey": "stable-m174-editorial-key",
  "status": "draft",
  "pedagogicalNote": "Note destinée au curateur",
  "defaultSimpleJustification": "Justification explicite du format texte par défaut",
  "provenance": "Origine et droits de reproduction du contenu",
  "rights": {
    "basis": "original",
    "note": "Attestation de droits fournie par son auteur",
    "confirmed": false,
    "confirmedBy": null,
    "confirmedAt": null
  },
  "identity": {
    "country": "FR",
    "programId": "official-program-identifier",
    "programVersion": "official-program-version",
    "subject": "Maths",
    "subjectId": "Maths",
    "level": "6e",
    "domain": "Domaine éditorial",
    "chapterId": "Chapitre canonique",
    "lessonId": "canonical-lesson-identifier",
    "title": "Titre du contenu"
  },
  "objectives": [],
  "officialExpectations": [],
  "prerequisites": [],
  "notions": [],
  "competencies": [],
  "structure": {},
  "questions": []
}
```

Règles :

- `contentId`, `contentVersion`, `editorialKey` et `identity.lessonId` sont des identifiants stables non vides de 128 caractères maximum.
- `contentId` et `editorialKey` sont uniques dans tout le lot, y compris entre leçons et ressources.
- `previousVersion` vaut `null` ou la version antérieure du même `contentId`. Il ne change jamais l’identité stable.
- `identity.lessonId` doit exister dans le catalogue canonique fourni au compilateur. `subjectId`, `level` et `chapterId` doivent correspondre exactement à cette entrée. Le titre éditorial peut être plus précis que le titre canonique.
- `status` est un instantané éditorial, pas un statut d’autorisation.
- `rights.confirmed` est recopié littéralement vers M174. Le compilateur ne le met jamais à `true` lui-même. Pour un candidat soumissible, `confirmedBy` et `confirmedAt` sont également obligatoires.
- `defaultSimpleJustification` est obligatoire. Il permet de classer SIMPLE une question texte sans classification explicite et chaque application est journalisée dans `defaultsApplied`.

### 3.1 Statuts éditoriaux

| Valeur stable | Signification |
|---|---|
| `draft` | Brouillon éditorial |
| `reviewed` | Relu, sans validation qualifiée implicite |
| `corroborated` | Sources déclarées concordantes, sans validation qualifiée implicite |
| `qualified` | Validation qualifiée déclarée par une personne habilitée externe au compilateur |
| `submitted` | Déjà soumis dans un processus externe |
| `authorized` | Déjà autorisé dans un processus externe |
| `published` | Déjà publié dans un processus externe |
| `suspended` | Suspendu |
| `revoked` | Révoqué |

Seuls `draft`, `reviewed`, `corroborated` et `qualified` peuvent produire un candidat à soumettre. Les autres statuts sont conservés mais bloqués pour éviter une double soumission. Le compilateur ne change aucun statut.

## 4. Sources et provenance

```json
{
  "sourceId": "source-stable-identifier",
  "title": "Titre de la source",
  "publisher": "Éditeur",
  "url": "https://example.org/source",
  "consultedAt": "2026-12-31T00:00:00.000Z",
  "sourceType": "official-program",
  "independenceGroup": "groupe-facultatif",
  "provenance": "Origine, licence et limites de réutilisation"
}
```

- `sourceType` vaut `official-program`, `domain` ou `editorial`.
- L’URL doit être HTTPS sans identifiant incorporé. `consultedAt` est une date ISO canonique non future.
- Chaque question, objectif, attente officielle et bloc de cours déclare ses `sourceIds`.
- Une attente officielle ne peut citer que des sources `official-program`.
- Les métadonnées de source sont conservées dans `editorialContent.sources` et dans le dossier de revue du candidat. Les URL sont aussi mappées vers `sourceRefs` M177.
- Le compilateur ne vérifie ni le contenu distant, ni l’indépendance réelle, ni les droits juridiques. Il ne fabrique aucune preuve de corroboration.

## 5. Objectifs, attendus, notions et compétences

### Objectifs

```json
{
  "objectiveId": "objective-1",
  "text": "Objectif pédagogique",
  "notionIds": ["notion-1"],
  "sourceIds": ["source-1"]
}
```

### Attendus officiels

```json
{
  "expectationId": "expectation-1",
  "text": "Attendu officiel cité",
  "sourceIds": ["official-source"]
}
```

### Notions

```json
{
  "notionId": "notion-1",
  "title": "Notion",
  "definition": "Définition",
  "competencyIds": ["competency-1"]
}
```

### Compétences

```json
{
  "competencyId": "competency-1",
  "notionId": "notion-1",
  "title": "Compétence évaluée",
  "officialExpectationIds": ["expectation-1"]
}
```

- `prerequisites` est une liste de `notionId` existants dans le même contenu.
- Les références entre notions, compétences, objectifs et attendus doivent être exactes et réciproques lorsque le lien est déclaré.
- Une compétence appartient à une seule notion dans le contenu.
- Les approfondissements ne peuvent pas être présentés comme des attendus officiels.

## 6. Structure du cours

```json
{
  "course": [],
  "definitions": [],
  "methods": [],
  "examples": [],
  "frequentErrors": [],
  "exercises": ["question-1"],
  "revisions": [],
  "evaluation": [],
  "advanced": []
}
```

Les sections `course`, `definitions`, `methods`, `examples`, `frequentErrors` et `advanced` contiennent des blocs :

```json
{
  "blockId": "block-1",
  "notionId": "notion-1",
  "title": "Titre du bloc",
  "body": "Cours, définition, méthode, exemple ou erreur fréquente",
  "sourceIds": ["source-1"],
  "audience": "official",
  "questionId": null
}
```

- `audience` vaut `official` ou `advanced`.
- Les blocs des sections ordinaires sont `official` ; ceux d’`advanced` sont `advanced` et facultatifs.
- `questionId` est facultatif. S’il est présent, il référence une question de même audience dans le même contenu.
- `exercises`, `revisions` et `evaluation` contiennent des `questionId` existants. Chaque question d’un contenu doit être référencée au moins une fois dans sa structure.
- Le cours complet est conservé dans `editorialContent.structure` ; il n’est pas aplati ni tronqué dans le quiz.

## 7. Questions

```json
{
  "questionId": "question-1",
  "questionVersion": "question-version-1",
  "notionId": "notion-1",
  "competencyId": "competency-1",
  "prompt": "Énoncé",
  "answerType": "single-choice",
  "choices": [
    { "choiceId": "question-1-c1", "text": "Choix A", "feedback": "Erreur A" },
    { "choiceId": "question-1-c2", "text": "Choix B" }
  ],
  "correctChoiceIds": ["question-1-c2"],
  "explanation": "Explication générale",
  "tip": "Aide facultative",
  "difficulty": "application",
  "prerequisiteIds": ["notion-1"],
  "sourceIds": ["source-1"],
  "provenance": "Origine de la question",
  "editorialStatus": "draft",
  "audience": "official",
  "contentClassification": null,
  "mediaRequired": false,
  "media": [],
  "interaction": null,
  "transferCheck": null,
  "revisionLink": {}
}
```

Règles :

- `questionId` est unique dans son contenu ; `questionVersion` est obligatoire et fait partie des dépendances M180.
- Version 1 du compilateur accepte uniquement `answerType: "single-choice"`, avec 2 à 4 choix et **exactement un** `correctChoiceIds`. Tout autre type est refusé explicitement plutôt que converti.
- `correctChoiceIds` doit référencer un choix existant. Une réponse absente ou multiple est refusée.
- `feedback` est facultatif sur les mauvais choix et limité à 240 caractères. Il est mappé vers `feedbackByChoice`. Un feedback sur le bon choix est refusé pour éviter toute perte silencieuse.
- `difficulty` vaut `decouverte`, `application` ou `approfondissement`.
- `editorialStatus` utilise les mêmes valeurs que le statut du contenu.
- `audience` vaut `official` ou `advanced` et doit être cohérente avec les blocs qui référencent la question.
- `contentClassification` suit M178. S’il est `null` et qu’aucun média/interaction n’est présent, le compilateur applique SIMPLE avec `defaultSimpleJustification` et journalise ce défaut. VISUEL ou INTERACTIF sans justification ou enrichissement requis est refusé.
- `media`, `mediaRequired`, `interaction` et `transferCheck` réutilisent les formes M177/M178 existantes. Les valeurs `null` et les tableaux vides sont omis dans le payload. Aucun média n’est généré.
- `revisionLink` est obligatoire pour chaque question de `lessons[]` et interdit dans `resources[]` en version 1.

## 8. Lien correctif éditorial et binding M180

```json
{
  "explanation": "Explication corrective préparée",
  "resource": {
    "contentId": "resource-content-id",
    "contentVersion": "resource-version",
    "questions": [
      { "questionId": "resource-question-1", "questionVersion": "resource-question-version" }
    ]
  }
}
```

Le compilateur vérifie que :

- la cible est une `resource`, pas une leçon ;
- le couple `contentId`/`contentVersion` existe dans le lot courant ou dans `previousBatch` ;
- chaque couple `questionId`/`questionVersion` existe dans cette version de ressource ;
- les `questionIds` sont uniques ;
- `notionId` et `competencyId` du lien M180 seront ceux de la question source.

Un binding publié a la forme :

```json
{
  "contentId": "resource-content-id",
  "contentVersion": "resource-version",
  "quizId": "catalogue-...",
  "quizVersion": "v-..."
}
```

Tant que le binding manque, le candidat source porte `RESOURCE_BINDING_REQUIRED` et n’est pas soumissible. `bindEditorialResources()` recalcule le payload avec :

```json
{
  "sourceQuestionId": "question-1",
  "sourceQuestionVersion": "question-version-1",
  "notionId": "notion-1",
  "competencyId": "competency-1",
  "explanation": "Explication corrective préparée",
  "resource": {
    "scope": "official",
    "quizId": "catalogue-...",
    "quizVersion": "v-...",
    "questionIds": ["resource-question-1"]
  }
}
```

Le binding est une donnée déclarée par l’appelant. L’outil ne prétend pas vérifier l’autorisation en ligne ; M180 la revérifie réellement à chaque résolution. Dans le parcours intégré, le binding provient de la réponse de publication M174.

## 9. Mapping additif vers M174/M177/M178

Le candidat conserve les champs existants et ajoute :

- au niveau du quiz : `editorialImportContractVersion` et `editorialContent` ;
- au niveau des questions : `notionId`, `competencyId`, `answerType`, `difficulty`, `prerequisiteIds`, `editorialStatus`, `audience`, `sourceIds`.

`editorialContent` conserve identité, programme, objectifs, attendus, prérequis, notions, compétences, structure, provenance et sources. Les droits et notes de contribution restent dans l’enveloppe de soumission, pas dans le payload officiel.

Correspondances principales :

| Éditorial | Existant |
|---|---|
| `prompt` | `q` |
| `choices[].text` | `choices` |
| `choices[].choiceId` | `choiceIds` |
| `correctChoiceIds[0]` | index `answer` |
| `explanation` | `why` |
| `feedback` des mauvais choix | `feedbackByChoice` |
| `sourceIds` | `sourceIds` additif + URL dans `sourceRefs` |
| `contentClassification` | contrat M178 inchangé |
| `revisionLink` résolu | `revisionResourceContractVersion: 1` + `revisionLinks` M180 |

Ces ajouts sont facultatifs pour les anciens contenus. Dès qu’ils sont présents, M174 vérifie leur enveloppe, leurs références et l’absence de champs privés, puis les conserve dans la submission, le détail curateur et le payload publié. Ils ne changent ni le moteur de quiz, ni les règles de progression ou de récompenses.

## 10. Versions et conservation

`compileEditorialBatch(batch, { previousBatch })` compare les contenus par `contentId` :

- même `contentId` : `editorialKey`, type et identité canonique doivent rester identiques ;
- `previousVersion`, s’il est présent, doit correspondre à la version antérieure ;
- même `contentVersion` : le contenu canonicalisé doit être identique, sinon `VERSION_CONTENT_CONFLICT` ;
- nouvelle `contentVersion` : elle doit déclarer la version précédente ; le rapport marque l’ancienne version `preserved: true` ;
- question existante modifiée : une nouvelle `questionVersion` est obligatoire, sinon `QUESTION_VERSION_CONTENT_CONFLICT` ;
- une ressource antérieure peut être réutilisée si sa version et ses questions sont exactes et si son binding publié est fourni.

Le compilateur ne modifie jamais `previousBatch`, les payloads ou les tentatives associés.

## 11. Rapport, erreurs et limites

Chaque erreur contient :

```json
{
  "code": "STABLE_ERROR_CODE",
  "contentId": "contenu-ou-lot",
  "field": "chemin.du.champ",
  "message": "Explication exploitable"
}
```

Le rapport contient les comptes, avertissements, défauts SIMPLE appliqués, versions préservées, bindings manquants et `publication: { submitted: false, published: false, aiCalls: 0 }`.

- Une erreur de schéma ou de dépendance fait échouer tout le lot.
- Un candidat non soumissible porte des `blockingReasons` sans transformer le lot valide en lot invalide.
- `submissionForCandidate()` refuse tout candidat avec des blocages.
- La taille JSON de chaque enveloppe M174 est limitée à **65 536 octets**. Un dépassement est refusé avec `SUBMISSION_TOO_LARGE`, jamais tronqué.
- Le compilateur n’effectue aucun appel réseau ou IA. La consultation M180 existante reste sans IA.
- Les maths de 5e ne sont pas fournies par M182. Sans entrée canonique correspondante, le mapping échoue avec `CANONICAL_LESSON_NOT_FOUND`.
