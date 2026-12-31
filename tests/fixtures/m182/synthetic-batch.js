export const M182_MARKER = "TEST SYNTHÉTIQUE M182 — NE PAS PUBLIER";
export const M182_NOW = "2026-12-31T13:41:36.647Z";
export const M182_CANONICAL_LESSON = Object.freeze({
  lessonId: "6e.maths.geometrie-et-mesures.solides-et-volumes",
  level: "6e",
  subjectId: "Maths",
  chapterId: "Géométrie et mesures",
  title: "Solides et volumes"
});

function block(blockId, notionId, audience = "official", questionId = null) {
  return {
    blockId,
    notionId,
    title: `${M182_MARKER} — ${blockId}`,
    body: `${M182_MARKER}. Bloc technique ${blockId}, sans valeur pédagogique réelle.`,
    sourceIds: ["source-officiel-synthetique", "source-domaine-synthetique"],
    audience,
    questionId
  };
}

function structure(questionId) {
  return {
    course: [block("course-1", "notion-volume", "official", questionId)],
    definitions: [block("definition-1", "notion-volume")],
    methods: [block("method-1", "notion-volume")],
    examples: [block("example-1", "notion-volume")],
    frequentErrors: [block("error-1", "notion-volume")],
    exercises: [questionId],
    revisions: [],
    evaluation: [],
    advanced: [block("advanced-1", "notion-base", "advanced")]
  };
}

function question({ questionId, questionVersion, prompt, correctText, otherText, revisionLink = null }) {
  return {
    questionId,
    questionVersion,
    notionId: "notion-volume",
    competencyId: "competency-volume",
    prompt: `${M182_MARKER} — ${prompt}`,
    answerType: "single-choice",
    choices: [
      { choiceId: `${questionId}-a`, text: correctText },
      { choiceId: `${questionId}-b`, text: otherText, feedback: `${M182_MARKER} — feedback ciblé synthétique.` },
      { choiceId: `${questionId}-c`, text: "Réponse synthétique différente" }
    ],
    correctChoiceIds: [`${questionId}-a`],
    explanation: `${M182_MARKER} — explication synthétique, non validée pédagogiquement.`,
    tip: `${M182_MARKER} — indice technique.`,
    difficulty: "application",
    prerequisiteIds: ["notion-base"],
    sourceIds: ["source-officiel-synthetique", "source-domaine-synthetique"],
    provenance: `${M182_MARKER}. Provenance fictive réservée aux tests.`,
    editorialStatus: "draft",
    audience: "official",
    revisionLink
  };
}

function content({ kind, questionValue }) {
  const source = kind === "lesson";
  const contentId = source ? "content-source-synthetique" : "content-resource-synthetique";
  return {
    contentId,
    contentVersion: `${contentId}-v1`,
    previousVersion: null,
    editorialKey: source ? "test-m182-ne-pas-publier-source" : "test-m182-ne-pas-publier-resource",
    status: "draft",
    pedagogicalNote: `${M182_MARKER}. Aucune revue humaine ni autorisation réelle.`,
    defaultSimpleJustification: `${M182_MARKER} — SIMPLE par défaut, aucun média nécessaire pour ce test technique.`,
    provenance: `${M182_MARKER}. Contenu entièrement synthétique.`,
    rights: {
      basis: "original",
      note: `${M182_MARKER}. Attestation technique de fixture sans valeur juridique ni validation humaine.`,
      confirmed: true,
      confirmedBy: "test-synthetique-m182",
      confirmedAt: M182_NOW
    },
    identity: {
      country: "FR",
      programId: "programme-synthetique-m182",
      programVersion: "test-1",
      subject: "Maths",
      subjectId: "Maths",
      level: "6e",
      domain: "Géométrie et mesures",
      chapterId: "Géométrie et mesures",
      lessonId: M182_CANONICAL_LESSON.lessonId,
      title: `${M182_MARKER} — ${source ? "Source" : "Ressource corrective"}`
    },
    objectives: [{
      objectiveId: "objective-1",
      text: `${M182_MARKER} — objectif technique non validé.`,
      notionIds: ["notion-base", "notion-volume"],
      sourceIds: ["source-officiel-synthetique"]
    }],
    officialExpectations: [{
      expectationId: "expectation-1",
      text: `${M182_MARKER} — attendu déclaré, non vérifié comme officiel.`,
      sourceIds: ["source-officiel-synthetique"]
    }],
    prerequisites: ["notion-base"],
    notions: [
      {
        notionId: "notion-base",
        title: `${M182_MARKER} — prérequis`,
        definition: "Notion synthétique de prérequis.",
        competencyIds: []
      },
      {
        notionId: "notion-volume",
        title: `${M182_MARKER} — volume`,
        definition: "Notion synthétique de volume.",
        competencyIds: ["competency-volume"]
      }
    ],
    competencies: [{
      competencyId: "competency-volume",
      notionId: "notion-volume",
      title: `${M182_MARKER} — compétence`,
      officialExpectationIds: ["expectation-1"]
    }],
    structure: structure(questionValue.questionId),
    questions: [questionValue]
  };
}

export function createSyntheticBatch() {
  const resourceQuestion = question({
    questionId: "resource-q1",
    questionVersion: "resource-q1-v1",
    prompt: "Question de consolidation synthétique",
    correctText: "Consolidation A",
    otherText: "Consolidation B"
  });
  const sourceQuestion = question({
    questionId: "source-q1",
    questionVersion: "source-q1-v1",
    prompt: "Question source synthétique",
    correctText: "Réponse source A",
    otherText: "Réponse source B",
    revisionLink: {
      explanation: `${M182_MARKER} — explication corrective préproduite.`,
      resource: {
        contentId: "content-resource-synthetique",
        contentVersion: "content-resource-synthetique-v1",
        questions: [{ questionId: "resource-q1", questionVersion: "resource-q1-v1" }]
      }
    }
  });
  return {
    contractVersion: 1,
    batchId: "batch-synthetique-m182-v1",
    sources: [
      {
        sourceId: "source-officiel-synthetique",
        title: `${M182_MARKER} — source programme fictive`,
        publisher: "Fixture M182",
        url: "https://www.education.gouv.fr/bo/2025/Hebdo16/MENE2504620A",
        consultedAt: M182_NOW,
        sourceType: "official-program",
        independenceGroup: "fixture-m182",
        provenance: `${M182_MARKER}. Référence technique seulement, contenu non corroboré.`
      },
      {
        sourceId: "source-domaine-synthetique",
        title: `${M182_MARKER} — source domaine fictive`,
        publisher: "Fixture M182",
        url: "https://example.test/m182/source",
        consultedAt: M182_NOW,
        sourceType: "domain",
        provenance: `${M182_MARKER}. URL réservé aux tests.`
      }
    ],
    lessons: [content({ kind: "lesson", questionValue: sourceQuestion })],
    resources: [content({ kind: "resource", questionValue: resourceQuestion })]
  };
}
