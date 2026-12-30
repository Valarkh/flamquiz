export const M175_LESSON_ID = '6e.maths.geometrie-et-mesures.solides-et-volumes';
export const M175_SYNTHETIC_MARKER = 'TEST SYNTHÉTIQUE M175 — NE PAS PUBLIER HORS TEST';

export function createM175SyntheticPayload() {
  return {
    title: `${M175_SYNTHETIC_MARKER} — parcours technique`,
    subject: 'Maths',
    subjectId: 'Maths',
    level: '6e',
    levelId: '6e',
    chapterId: 'Géométrie et mesures',
    chapitre: 'Géométrie et mesures',
    lessonId: M175_LESSON_ID,
    quizType: 'training',
    train: true,
    questions: [
      {
        q: 'TEST SYNTHÉTIQUE — Combien de cubes y a-t-il dans deux piles de 2 cubes ?',
        choices: ['3', '4'],
        answer: 1,
        why: '2 + 2 = 4. Cette phrase vérifie uniquement le fonctionnement technique du test.',
        tip: 'Fixture M175 réservée au test — ne pas utiliser pour apprendre.',
        choiceIds: ['m175-synthetic-q1-c1', 'm175-synthetic-q1-c2']
      },
      {
        q: 'TEST SYNTHÉTIQUE — Combien font 1 + 1 ?',
        choices: ['1', '2'],
        answer: 1,
        why: '1 + 1 = 2. Contenu arbitraire réservé au test technique M175.',
        tip: 'Fixture M175 réservée au test — ne pas utiliser pour apprendre.',
        choiceIds: ['m175-synthetic-q2-c1', 'm175-synthetic-q2-c2']
      }
    ],
    best: null
  };
}

export function createM175SyntheticSubmission(editorialKey) {
  return {
    lessonId: M175_LESSON_ID,
    editorialKey,
    pedagogicalNote: 'Fixture synthétique purement technique, isolée dans une stack jetable. Ce texte ne vaut pas validation pédagogique et ne doit jamais être publié hors test.',
    rights: {
      basis: 'original',
      note: 'Fixture originale synthétique créée uniquement pour M175 ; aucune question réelle du dossier pédagogique n’est incluse.',
      confirmed: true
    },
    payload: createM175SyntheticPayload()
  };
}

export function createM175SyntheticEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    sources: [],
    reviewNote: 'Contrôle technique humain de la fixture synthétique M175 dans la stack jetable. Cette note ne valide aucun contenu pédagogique réel.',
    syntheticTechnicalFixture: true,
    pedagogicalValidation: false
  };
}
