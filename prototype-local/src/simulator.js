import { PrototypeError } from './errors.js';

const definitions = [
  ['Quelle est la capitale de la France ?', ['Paris', 'Lyon', 'Lille'], 0, 'Paris est la capitale de la France.'],
  ['Combien font 2 + 2 ?', ['3', '4', '5'], 1, '2 + 2 = 4.'],
  ['Quelle planète est la Terre ?', ['Une étoile', 'Une planète', 'Une lune'], 1, 'La Terre est une planète.'],
  ['Quelle est la couleur du ciel par temps clair ?', ['Verte', 'Bleue', 'Rouge'], 1, 'Le ciel apparaît bleu par temps clair.'],
  ['Combien de jours contient une semaine ?', ['Cinq', 'Six', 'Sept'], 2, 'Une semaine contient sept jours.'],
  ['Quelle est la première lettre de Alvarez ?', ['A', 'B', 'C'], 0, 'Alvarez commence par la lettre A.'],
  ['Quel animal dit miaou ?', ['Le chat', 'Le chien', 'Le cheval'], 0, 'Le chat fait miaou.'],
  ['Combien font 3 × 3 ?', ['Six', 'Neuf', 'Douze'], 1, '3 × 3 = 9.']
];

function validQuiz() {
  return {
    title: 'Quiz fictif local',
    subject: 'Sciences',
    questions: definitions.map(([q, choices, answer, why], index) => ({
      q,
      choices: [...choices],
      answer,
      why,
      ...(index === 0 ? { tip: 'Aide fictive facultative.' } : {})
    }))
  };
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new PrototypeError('cancelled', 409));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, milliseconds);
    function abort() {
      clearTimeout(timer);
      reject(new PrototypeError('cancelled', 409));
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}

export async function generate({ scenario = 'valid', signal } = {}) {
  if (scenario === 'invalid_json') {
    return '{json invalide';
  }
  if (scenario === 'wrong_count') {
    const quiz = validQuiz();
    quiz.questions = quiz.questions.slice(0, 7);
    return quiz;
  }
  if (scenario === 'missing_explanation') {
    const quiz = validQuiz();
    quiz.questions[0].why = '';
    return quiz;
  }
  if (scenario === 'invalid_answer') {
    const quiz = validQuiz();
    quiz.questions[0].answer = 99;
    return quiz;
  }
  if (scenario === 'duplicate_choices') {
    const quiz = validQuiz();
    quiz.questions[0].choices = ['Oui', ' Oui ', 'Non'];
    quiz.questions[0].answer = 0;
    return quiz;
  }
  if (scenario === 'doubtful') {
    const quiz = validQuiz();
    quiz.title = 'CONTENU_DOUTEUX';
    return quiz;
  }
  if (scenario === 'timeout') {
    await wait(100, signal);
    throw new PrototypeError('timeout', 504, true);
  }
  if (scenario === 'cancelled') {
    await wait(30, signal);
    throw new PrototypeError('cancelled', 409);
  }
  if (scenario === 'unavailable') {
    throw new PrototypeError('temporary_unavailable', 503, true);
  }
  if (scenario !== 'valid') {
    throw new PrototypeError('invalid_scenario');
  }
  return copy(validQuiz());
}
