export const M180_LESSON_ID = "6e.maths.geometrie-et-mesures.solides-et-volumes";
export const M180_SYNTHETIC_MARKER = "TEST SYNTHÉTIQUE M180 — STACK JETABLE";
export const M180_QUESTION_VERSION = "m180-synthetic-version-1";
export const M180_SOURCE_QUESTION_ID = "m180-source-q1";
export const M180_RESOURCE_QUESTION_ID = "m180-resource-q1";
export const M180_NOTION_ID = "m180-synthetic-addition";
export const M180_COMPETENCY_ID = "m180-synthetic-compute";

function classification(label) {
  return {
    level: "SIMPLE",
    justification: `Fixture texte ${label} : aucun média, aucune interaction et aucun appel IA ne sont nécessaires.`
  };
}

function sourceRefs(name) {
  return [`https://example.test/m180/${name}`];
}

export function createM180ResourcePayload() {
  return {
    title: `${M180_SYNTHETIC_MARKER} — ressource corrective`,
    subject: "Maths",
    subjectId: "Maths",
    level: "6e",
    levelId: "6e",
    chapterId: "Géométrie et mesures",
    chapitre: "Géométrie et mesures",
    lessonId: M180_LESSON_ID,
    quizType: "training",
    train: true,
    pedagogicalContractVersion: 1,
    contentProductionVersion: 1,
    questions: [
      {
        questionId: M180_RESOURCE_QUESTION_ID,
        questionVersion: M180_QUESTION_VERSION,
        q: "TEST M180 — Dans la ressource préparée, combien font 5 + 5 ?",
        choices: ["9", "10", "11"],
        answer: 1,
        why: "Dans cette fixture arbitraire, 5 + 5 = 10. Cette ressource ne valide aucun apprentissage réel.",
        choiceIds: ["m180-resource-q1-c1", "m180-resource-q1-c2", "m180-resource-q1-c3"],
        feedbackByChoice: {
          "0": "Fixture : 9 est inférieur au résultat attendu.",
          "2": "Fixture : 11 est supérieur au résultat attendu."
        },
        transferCheck: {
          id: "m180-resource-transfer-q1",
          q: "TEST M180 — Dans le transfert préparé, combien font 2 × 3 ?",
          choices: ["5", "6", "7"],
          answer: 1,
          why: "Fixture : 2 × 3 = 6.",
          feedbackByChoice: {
            "0": "Fixture : le produit attendu est supérieur à 5.",
            "2": "Fixture : le produit attendu est inférieur à 7."
          }
        },
        contentClassification: classification("corrective"),
        sourceRefs: sourceRefs("resource-q1"),
        provenance: "Fixture originale synthétique M180, réservée à la stack jetable et sans contenu pédagogique réel."
      }
    ],
    best: null
  };
}

export function createM180SourcePayload(resourceIdentity) {
  return {
    title: `${M180_SYNTHETIC_MARKER} — source avec lien préparé`,
    subject: "Maths",
    subjectId: "Maths",
    level: "6e",
    levelId: "6e",
    chapterId: "Géométrie et mesures",
    chapitre: "Géométrie et mesures",
    lessonId: M180_LESSON_ID,
    quizType: "training",
    train: true,
    pedagogicalContractVersion: 1,
    contentProductionVersion: 1,
    revisionResourceContractVersion: 1,
    revisionLinks: [
      {
        sourceQuestionId: M180_SOURCE_QUESTION_ID,
        sourceQuestionVersion: M180_QUESTION_VERSION,
        notionId: M180_NOTION_ID,
        competencyId: M180_COMPETENCY_ID,
        explanation: "Explication préparée M180 : dans cette fixture, on additionne les deux nombres avant de vérifier le résultat.",
        resource: {
          scope: "official",
          quizId: resourceIdentity.quizId,
          quizVersion: resourceIdentity.quizVersion,
          questionIds: [M180_RESOURCE_QUESTION_ID]
        }
      }
    ],
    questions: [
      {
        questionId: M180_SOURCE_QUESTION_ID,
        questionVersion: M180_QUESTION_VERSION,
        q: "TEST M180 — Dans la source, combien font 2 + 2 ?",
        choices: ["3", "4", "5"],
        answer: 1,
        why: "Fixture : 2 + 2 = 4.",
        choiceIds: ["m180-source-q1-c1", "m180-source-q1-c2", "m180-source-q1-c3"],
        contentClassification: classification("source"),
        sourceRefs: sourceRefs("source-q1"),
        provenance: "Fixture originale synthétique M180, sans question réelle."
      },
      {
        questionId: "m180-source-q2",
        questionVersion: M180_QUESTION_VERSION,
        q: "TEST M180 — Dans la source sans ressource liée, combien font 3 + 3 ?",
        choices: ["5", "6", "7"],
        answer: 1,
        why: "Fixture : 3 + 3 = 6.",
        choiceIds: ["m180-source-q2-c1", "m180-source-q2-c2", "m180-source-q2-c3"],
        contentClassification: classification("source sans lien"),
        sourceRefs: sourceRefs("source-q2"),
        provenance: "Fixture originale synthétique M180, sans question réelle."
      }
    ],
    best: null
  };
}

export function createM180Submission(payload, editorialKey, note) {
  return {
    lessonId: M180_LESSON_ID,
    editorialKey,
    pedagogicalNote: note,
    rights: {
      basis: "original",
      note: "Fixture originale synthétique M180 créée uniquement pour les tests jetables ; aucun contenu réel inclus.",
      confirmed: true
    },
    payload
  };
}

export function createM180Evidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    classificationChecked: true,
    sources: [],
    reviewNote: "Contrôle technique de la fixture synthétique M180 uniquement ; aucune validation humaine du contenu réel.",
    syntheticTechnicalFixture: true,
    pedagogicalValidation: false
  };
}

export function createM180PersonalSourcePayload({ quizId, quizVersion, profileId, resourceIdentity, resourceScope = "official" }) {
  const payload = createM180SourcePayload(resourceIdentity);
  return {
    ...payload,
    id: quizId,
    quizId,
    quizVersion,
    profileId,
    title: `${M180_SYNTHETIC_MARKER} — source personnelle`,
    revisionLinks: payload.revisionLinks.map(link => ({
      ...link,
      resource: { ...link.resource, scope: resourceScope }
    }))
  };
}
