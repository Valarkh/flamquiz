export const M179_LESSON_ID = "6e.maths.geometrie-et-mesures.solides-et-volumes";
export const M179_SYNTHETIC_MARKER = "TEST SYNTHÉTIQUE M179 — NE PAS PUBLIER";

export function createM179SyntheticPayload() {
  return {
    title: `${M179_SYNTHETIC_MARKER} — source officielle jetable`,
    subject: "Maths",
    subjectId: "Maths",
    level: "6e",
    levelId: "6e",
    chapterId: "Géométrie et mesures",
    chapitre: "Géométrie et mesures",
    lessonId: M179_LESSON_ID,
    quizType: "training",
    train: true,
    pedagogicalContractVersion: 1,
    contentProductionVersion: 1,
    questions: [
      {
        questionId: "m179-synthetic-source-q1",
        questionVersion: "m179-synthetic-version-1",
        q: "TEST SYNTHÉTIQUE M179 — Dans cette fixture, combien font 2 + 2 ?",
        choices: ["3", "4", "5"],
        answer: 1,
        why: "Dans la fixture arbitraire M179, 2 + 2 = 4. Cette question ne valide aucun apprentissage réel.",
        tip: "Fixture technique réservée à la stack jetable.",
        choiceIds: ["m179-source-q1-c1", "m179-source-q1-c2", "m179-source-q1-c3"],
        contentClassification: {
          level: "SIMPLE",
          justification: "Le texte suffit pour cette fixture technique ; aucun média n’est nécessaire."
        },
        sourceRefs: ["https://example.test/m179/synthetic-source-q1"],
        provenance: "Fixture originale synthétique M179, exclusivement réservée aux tests jetables."
      },
      {
        questionId: "m179-synthetic-source-q2",
        questionVersion: "m179-synthetic-version-1",
        q: "TEST SYNTHÉTIQUE M179 — Dans cette fixture, combien font 3 + 3 ?",
        choices: ["5", "6", "7"],
        answer: 1,
        why: "Dans la fixture arbitraire M179, 3 + 3 = 6. Cette question ne valide aucun apprentissage réel.",
        tip: "Fixture technique réservée à la stack jetable.",
        choiceIds: ["m179-source-q2-c1", "m179-source-q2-c2", "m179-source-q2-c3"],
        contentClassification: {
          level: "SIMPLE",
          justification: "Le texte suffit pour cette fixture technique ; aucun média n’est nécessaire."
        },
        sourceRefs: ["https://example.test/m179/synthetic-source-q2"],
        provenance: "Fixture originale synthétique M179, exclusivement réservée aux tests jetables."
      }
    ],
    best: null
  };
}

export function createM179SyntheticSubmission(editorialKey) {
  return {
    lessonId: M179_LESSON_ID,
    editorialKey,
    pedagogicalNote: "Fixture synthétique purement technique M179. Aucun contenu réel M177 n’est inclus, validé ou publié.",
    rights: {
      basis: "original",
      note: "Fixture originale synthétique créée uniquement pour M179 ; droits limités à la stack jetable.",
      confirmed: true
    },
    payload: createM179SyntheticPayload()
  };
}

export function createM179SyntheticEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    classificationChecked: true,
    sources: [],
    reviewNote: "Contrôle technique de la fixture synthétique M179 dans une stack jetable. Aucune validation humaine du contenu réel.",
    syntheticTechnicalFixture: true,
    pedagogicalValidation: false
  };
}

export function createM179ProviderPayload() {
  return {
    title: `${M179_SYNTHETIC_MARKER} — révision privée`,
    subject: "Maths",
    questions: [
      {
        q: "TEST SYNTHÉTIQUE M179 — Dans la révision, combien font 5 + 5 ?",
        choices: ["9", "10", "11"],
        answer: 1,
        why: "Dans cette révision arbitraire, 5 + 5 = 10.",
        tip: "Fixture M179 sans valeur pédagogique réelle.",
        contentClassification: {
          level: "SIMPLE",
          justification: "Question texte indépendante, sans média ni interaction pour le test M179."
        }
      },
      {
        q: "TEST SYNTHÉTIQUE M179 — Dans la révision, combien font 2 × 3 ?",
        choices: ["5", "6", "7"],
        answer: 1,
        why: "Dans cette révision arbitraire, 2 × 3 = 6.",
        tip: "Fixture M179 sans valeur pédagogique réelle.",
        contentClassification: {
          level: "SIMPLE",
          justification: "Question texte indépendante, sans média ni interaction pour le test M179."
        }
      }
    ]
  };
}
