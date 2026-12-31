import { PEDAGOGICAL_CONTRACT_VERSION, sha256Bytes } from "../../../runtime/src/pedagogical-media.js";

export const M177_LESSON_ID = "6e.maths.geometrie-et-mesures.solides-et-volumes";
export const M177_SYNTHETIC_MARKER = "TEST SYNTHÉTIQUE M177 — NE PAS PUBLIER";
export const M177_QUESTION_VERSION = "2026-12-31-m177-synthetic-1";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" role="img" aria-label="Fixture synthétique M177"><title>Fixture synthétique M177</title><rect x="20" y="30" width="80" height="80" fill="#dae9fd" stroke="#14214f" stroke-width="3" data-cube="0,0,0"/><rect x="120" y="30" width="80" height="80" fill="#dae9fd" stroke="#14214f" stroke-width="3" data-cube="1,0,0"/><text x="160" y="155" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#14214f">TEST — NE PAS PUBLIER</text></svg>`;

function media() {
  const bytes = new TextEncoder().encode(SVG);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return {
    mediaId: "m177-synthetic-media-q1",
    questionId: "m177-synthetic-q1",
    questionVersion: M177_QUESTION_VERSION,
    mimeType: "image/svg+xml",
    width: 320,
    height: 180,
    bytes: bytes.length,
    sha256: sha256Bytes(bytes),
    dataBase64: btoa(binary),
    alt: "Fixture synthétique M177 : deux carrés étiquetés TEST, sans valeur pédagogique réelle."
  };
}

export function createM177SyntheticPayload() {
  return {
    title: `${M177_SYNTHETIC_MARKER} — médias et feedback`,
    subject: "Maths",
    subjectId: "Maths",
    level: "6e",
    levelId: "6e",
    chapterId: "Géométrie et mesures",
    chapitre: "Géométrie et mesures",
    lessonId: M177_LESSON_ID,
    quizType: "training",
    train: true,
    pedagogicalContractVersion: PEDAGOGICAL_CONTRACT_VERSION,
    questions: [
      {
        questionId: "m177-synthetic-q1",
        questionVersion: M177_QUESTION_VERSION,
        q: "TEST SYNTHÉTIQUE M177 — Combien de carrés sont dessinés dans le schéma technique ?",
        choices: ["1", "2", "3"],
        answer: 1,
        why: "Le schéma technique contient deux carrés. Cette fixture n’enseigne aucune notion réelle.",
        choiceIds: ["m177-synthetic-q1-c1", "m177-synthetic-q1-c2", "m177-synthetic-q1-c3"],
        mediaRequired: true,
        media: [media()],
        feedbackByChoice: {
          "0": "Fixture : un seul carré serait compté si le second était ignoré.",
          "2": "Fixture : trois carrés seraient une unité au-dessus du dessin."
        },
        transferCheck: {
          id: "m177-synthetic-transfer-q1",
          q: "TEST SYNTHÉTIQUE M177 — Si un troisième carré était ajouté au schéma, combien y en aurait-il ?",
          choices: ["2", "3", "4"],
          answer: 1,
          why: "Fixture : deux carrés initiaux plus un donnent trois.",
          feedbackByChoice: {
            "0": "Fixture : le carré ajouté doit être compté.",
            "2": "Fixture : un seul carré est ajouté, pas deux."
          }
        },
        sourceRefs: ["https://example.test/m177/synthetic-source-q1"],
        provenance: "Fixture originale synthétique M177, créée uniquement pour la stack jetable ; aucune question réelle."
      },
      {
        questionId: "m177-synthetic-q2",
        questionVersion: M177_QUESTION_VERSION,
        q: "TEST SYNTHÉTIQUE M177 — Combien font 1 + 1 dans cette fixture technique ?",
        choices: ["1", "2", "3"],
        answer: 1,
        why: "1 + 1 = 2 dans cette fixture arbitraire réservée au test M177.",
        choiceIds: ["m177-synthetic-q2-c1", "m177-synthetic-q2-c2", "m177-synthetic-q2-c3"],
        feedbackByChoice: {
          "0": "Fixture : le résultat est supérieur à 1.",
          "2": "Fixture : le résultat est inférieur à 3."
        },
        sourceRefs: ["https://example.test/m177/synthetic-source-q2"],
        provenance: "Fixture originale synthétique M177, créée uniquement pour la stack jetable ; aucune question réelle."
      }
    ],
    best: null
  };
}

export function createM177SyntheticSubmission(editorialKey) {
  return {
    lessonId: M177_LESSON_ID,
    editorialKey,
    pedagogicalNote: "Fixture synthétique purement technique M177. Les déclaratifs de revue ne valideront aucun contenu pédagogique réel.",
    rights: {
      basis: "original",
      note: "Fixture originale synthétique créée pour M177 ; droits limités au test jetable et aucune question réelle incluse.",
      confirmed: true
    },
    payload: createM177SyntheticPayload()
  };
}

export function createM177SyntheticEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    sources: [],
    reviewNote: "Contrôle technique de la fixture synthétique M177 dans une stack jetable. Aucune validation humaine du candidat réel.",
    syntheticTechnicalFixture: true,
    pedagogicalValidation: false
  };
}
