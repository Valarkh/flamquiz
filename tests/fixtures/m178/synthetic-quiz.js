import { sha256Bytes } from "../../../runtime/src/pedagogical-media.js";
import { CONTENT_PRODUCTION_VERSION } from "../../../runtime/src/content-classification.js";

export const M178_LESSON_ID = "6e.maths.geometrie-et-mesures.solides-et-volumes";
export const M178_SYNTHETIC_MARKER = "TEST SYNTHÉTIQUE M178 — NE PAS PUBLIER";
export const M178_QUESTION_VERSION = "2026-12-31-m178-synthetic-1";

function media() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" role="img" aria-label="Fixture synthétique M178"><title>Fixture synthétique M178</title><rect x="20" y="30" width="80" height="80" fill="#dae9fd" stroke="#14214f" stroke-width="3" data-cube="0,0,0"/><rect x="120" y="30" width="80" height="80" fill="#dae9fd" stroke="#14214f" stroke-width="3" data-cube="1,0,0"/><text x="160" y="155" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#14214f">TEST — NE PAS PUBLIER</text></svg>`;
  const bytes = new TextEncoder().encode(svg);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return {
    mediaId: "m178-synthetic-media-q2",
    questionId: "m178-synthetic-q2",
    questionVersion: M178_QUESTION_VERSION,
    mimeType: "image/svg+xml",
    width: 320,
    height: 180,
    bytes: bytes.length,
    sha256: sha256Bytes(bytes),
    dataBase64: btoa(binary),
    alt: "Fixture synthétique M178 : deux carrés étiquetés TEST, sans valeur pédagogique réelle."
  };
}

function metadata(index) {
  const questionId = `m178-synthetic-q${index}`;
  return {
    questionId,
    questionVersion: M178_QUESTION_VERSION,
    choiceIds: [`${questionId}-c1`, `${questionId}-c2`, `${questionId}-c3`],
    sourceRefs: [`https://example.test/m178/synthetic-source-q${index}`],
    provenance: "Fixture originale synthétique M178, créée uniquement pour la stack jetable ; aucune question réelle.",
    tip: "Fixture M178 : lis attentivement la consigne technique."
  };
}

export function createM178SyntheticPayload() {
  return {
    title: `${M178_SYNTHETIC_MARKER} — classification`,
    subject: "Maths",
    subjectId: "Maths",
    level: "6e",
    levelId: "6e",
    chapterId: "Géométrie et mesures",
    chapitre: "Géométrie et mesures",
    lessonId: M178_LESSON_ID,
    quizType: "training",
    train: true,
    pedagogicalContractVersion: 1,
    contentProductionVersion: CONTENT_PRODUCTION_VERSION,
    questions: [
      {
        ...metadata(1),
        q: "TEST SYNTHÉTIQUE M178 — Combien font 1 + 1 dans cette fixture technique ?",
        choices: ["1", "2", "3"],
        answer: 1,
        why: "1 + 1 = 2 dans cette fixture arbitraire réservée au test M178.",
        contentClassification: {
          level: "SIMPLE",
          justification: "Le calcul texte et les choix suffisent ; aucun enrichissement n’apporte de bénéfice dans ce test."
        },
        feedbackByChoice: {
          "0": "Fixture : le résultat attendu est supérieur à 1.",
          "2": "Fixture : le résultat attendu est inférieur à 3."
        }
      },
      {
        ...metadata(2),
        q: "TEST SYNTHÉTIQUE M178 — Combien de carrés sont dessinés dans le schéma technique ?",
        choices: ["1", "2", "3"],
        answer: 1,
        why: "Le schéma technique contient deux carrés. Cette fixture n’enseigne aucune notion réelle.",
        contentClassification: {
          level: "VISUEL",
          justification: "Le schéma permet de vérifier visuellement le comptage dans cette fixture de test."
        },
        mediaRequired: true,
        media: [media()]
      },
      {
        ...metadata(3),
        q: "TEST SYNTHÉTIQUE M178 — Après avoir posé deux cubes physiques, combien en as-tu devant toi ?",
        choices: ["1", "2", "3"],
        answer: 1,
        why: "Deux cubes posés donnent deux cubes dans cette manipulation de test.",
        contentClassification: {
          level: "INTERACTIF",
          justification: "La manipulation physique de deux objets rend le comptage concret dans cette fixture."
        },
        interaction: {
          kind: "physical-manipulation",
          instruction: "Prends deux cubes ou deux objets identiques et pose-les devant toi avant de répondre.",
          benefit: "Associer le geste de poser les objets au nombre deux dans cette activité de test."
        }
      }
    ],
    best: null
  };
}

export function createM178CorrectedPayload() {
  const payload = createM178SyntheticPayload();
  const question = payload.questions[1];
  delete question.media;
  delete question.mediaRequired;
  question.q = "TEST SYNTHÉTIQUE M178 — Combien de carrés étaient décrits dans la version visuelle ?";
  question.why = "La version corrigée texte conserve la réponse technique deux sans schéma.";
  question.contentClassification = {
    level: "SIMPLE",
    justification: "La correction retire le schéma devenu inutile et revient au format texte SIMPLE."
  };
  return payload;
}

export function createM178SyntheticSubmission(editorialKey, payload = createM178SyntheticPayload()) {
  return {
    lessonId: M178_LESSON_ID,
    editorialKey,
    pedagogicalNote: "Fixture synthétique purement technique M178. Aucun contenu pédagogique réel n’est validé.",
    rights: {
      basis: "original",
      note: "Fixture originale synthétique créée pour M178 ; droits limités au test jetable et aucune question réelle incluse.",
      confirmed: true
    },
    payload
  };
}

export function createM178SyntheticEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    classificationChecked: true,
    sources: [],
    reviewNote: "Contrôle technique de la fixture synthétique M178 dans une stack jetable. Aucune validation humaine du contenu réel.",
    syntheticTechnicalFixture: true,
    pedagogicalValidation: false
  };
}
