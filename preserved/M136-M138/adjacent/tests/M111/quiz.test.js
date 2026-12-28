const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { source, loadFunctions } = require('./harness');

const names = [
  'texteQuiz',
  'texteChoixNormalise',
  'valeurNumeriqueChoix',
  'choixEquivalents',
  'questionValide',
  'questionsValides',
  'estQuizValide',
  'estDocumentQuiz',
  'trierQuizDocuments',
  'preparer',
  'currentLevel',
  'quizSansClasse',
  'listeQuiz',
  'mix',
  'play'
];

function harness(globals = {}) {
  return loadFunctions(names, { globals: { saved: [], stars: { level: '6e' }, home: () => {}, ...globals } });
}

function question(overrides = {}) {
  return {
    q: 'Combien font 4 + 4 ?',
    choices: ['8', '9', '10'],
    answer: 0,
    why: '4 + 4 = 8.',
    tip: 'Compte sur tes doigts.',
    ...overrides
  };
}

function quiz(count = 8, overrides = {}) {
  return {
    id: 'q-fixture',
    title: 'Quiz fixture',
    subject: 'Maths',
    questions: Array.from({ length: count }, () => question()),
    ...overrides
  };
}

function withFirstQuestion(value) {
  const result = quiz();
  result.questions[0] = value;
  return result;
}


test('preparer accepte un quiz généré valide et conserve la bonne réponse après mélange', () => {
  const h = harness();
  vm.runInContext('Math.random=()=>0;', h.context);
  const result = h.fn.preparer(quiz());
  assert.equal(result.title, 'Quiz fixture');
  assert.equal(result.questions.length, 8);
  for (const item of result.questions) {
    assert.equal(item.choices[item.answer], '8');
    assert.equal(item.why, '4 + 4 = 8.');
    assert.equal(item.tip, 'Compte sur tes doigts.');
  }
});

test('preparer conserve l’ordre lorsqu’une explication désigne une position', () => {
  const h = harness();
  const value = quiz(8, {
    questions: Array.from({ length: 8 }, () => question({
      q: 'Choisis la lettre.',
      choices: ['A', 'B', 'C'],
      answer: 1,
      why: 'La réponse B est correcte.',
      tip: 'Lis les positions.'
    }))
  });
  const result = h.fn.preparer(value);
  assert.deepEqual(Array.from(result.questions[0].choices), ['A', 'B', 'C']);
  assert.equal(result.questions[0].answer, 1);
});

test('preparer refuse les structures et valeurs malformées', () => {
  const h = harness();
  const cases = [
    null,
    quiz(8, { title: '' }),
    quiz(8, { questions: 'not-an-array' }),
    quiz(7),
    quiz(9),
    withFirstQuestion(null),
    withFirstQuestion(question({ choices: '8,9,10' })),
    withFirstQuestion(question({ choices: ['8', '9'] })),
    withFirstQuestion(question({ choices: ['1', '2', '3', '4', '5'] })),
    withFirstQuestion(question({ choices: ['8', '', '10'] })),
    withFirstQuestion(question({ choices: ['Oui', ' oui ', 'Non'] })),
    withFirstQuestion(question({ answer: -1 })),
    withFirstQuestion(question({ answer: 1.5 })),
    withFirstQuestion(question({ answer: 3 })),
    withFirstQuestion(question({ why: '' })),
    withFirstQuestion(question({ tip: '' })),
    withFirstQuestion(question({ tip: { texte: 'Astuce' } }))
  ];
  for (const value of cases) assert.equal(h.fn.preparer(value), null);
  const sparse = quiz();
  sparse.questions = new Array(8);
  assert.equal(h.fn.preparer(sparse), null);
  const sparseChoices = withFirstQuestion(question({ choices: new Array(3) }));
  assert.equal(h.fn.preparer(sparseChoices), null);
});

test('preparer accepte trois ou quatre choix distincts pour une génération', () => {
  const h = harness();
  const three = h.fn.preparer(quiz());
  const four = h.fn.preparer(quiz(8, {
    questions: Array.from({ length: 8 }, () => question({ choices: ['8', '9', '10', '11'] }))
  }));
  assert.equal(three.questions.length, 8);
  assert.equal(four.questions.length, 8);
  assert.equal(four.questions[0].choices.length, 4);
});

test('les équivalents numériques, textuels et scientifiques sont détectés', () => {
  const h = harness();
  assert.equal(h.fn.valeurNumeriqueChoix('8,0'), 8);
  assert.equal(h.fn.valeurNumeriqueChoix('4,5 × 10³'), 4500);
  assert.equal(h.fn.valeurNumeriqueChoix('45 × 10²'), 4500);
  assert.equal(h.fn.valeurNumeriqueChoix('0,45 × 10⁴'), 4500);
  assert.equal(h.fn.valeurNumeriqueChoix('4,5 × 10^3'), 4500);
  assert.equal(h.fn.choixEquivalents('8', '8,0'), true);
  assert.equal(h.fn.choixEquivalents('4,5 × 10³', '45 × 10²'), true);
  assert.equal(h.fn.choixEquivalents('4,5 × 10³', '4,5 × 10²'), false);
  assert.equal(h.fn.choixEquivalents('Oui', ' oui '), true);
  assert.equal(h.fn.choixEquivalents('8', '9'), false);
});

test('les doublons mathématiques sont refusés sans refuser des valeurs distinctes', () => {
  const h = harness();
  const numeric = withFirstQuestion(question({ choices: ['8', '8,0', '9'] }));
  const scientific = withFirstQuestion(question({ choices: ['4,5 × 10³', '45 × 10²', '0,45 × 10⁴'] }));
  const distinct = withFirstQuestion(question({ choices: ['4,5 × 10³', '4,5 × 10²', '4,5 × 10⁴'] }));
  assert.equal(h.fn.preparer(numeric), null);
  assert.equal(h.fn.preparer(scientific), null);
  assert.equal(h.fn.preparer(distinct).questions.length, 8);
});

test('les anciens quiz lisibles restent acceptés sans astuce et avec deux choix', () => {
  const h = harness();
  const legacy = quiz(5, {
    questions: Array.from({ length: 5 }, () => question({ choices: ['Oui', 'Non'], answer: 0, tip: undefined }))
  });
  assert.equal(h.fn.estQuizValide(legacy), true);
  assert.equal(h.fn.estQuizValide(quiz(8, { title: '' })), false);
  assert.equal(h.fn.estQuizValide(quiz(8, { questions: 'not-an-array' })), false);
  assert.equal(h.fn.estQuizValide(quiz(8, { questions: null })), false);
  assert.equal(h.fn.estQuizValide(quiz(51)), false);
  assert.equal(h.fn.estQuizValide(quiz(8, { questions: [question({ tip: { invalid: true } })] })), false);
});

test('le tri ignore les quiz invalides sans les supprimer ni compter les autres documents', () => {
  const h = harness();
  const valid = quiz(5, { id: 'q-valid' });
  const malformed = { id: 'q-bad', title: 'Invalide', questions: 'not-an-array' };
  const nullQuestions = { id: 'q-null', title: 'Nul', questions: null };
  const report = { id: 'signal-1', text: 'Fixture' };
  const profile = { id: 'etoiles', total: 2, log: [] };
  const documents = [valid, malformed, nullQuestions, report, profile];
  const before = JSON.stringify(documents);
  const result = h.fn.trierQuizDocuments(documents);
  assert.deepEqual(Array.from(result.saved, q => q.id), ['q-valid']);
  assert.equal(result.invalidCount, 2);
  assert.equal(JSON.stringify(documents), before);
  assert.equal(documents.includes(malformed), true);
  assert.equal(documents.includes(nullQuestions), true);
});

test('mix ne propage plus une chaîne comme une question', () => {
  const h = harness();
  h.context.saved = [{ id: 'q-bad', title: 'Invalide', questions: 'not-an-array' }];
  assert.equal(h.fn.mix('generales').length, 0);
  h.context.saved = [quiz()];
  const mixed = h.fn.mix('generales');
  assert.equal(mixed.length, 5);
  assert.equal(mixed.every(item => item && typeof item === 'object' && Array.isArray(item.choices)), true);
});

test('play refuse un quiz invalide avant tout rendu', () => {
  const messages = [];
  const h = harness({ home: message => messages.push(message) });
  const result = h.fn.play({ title: 'Invalide', questions: 'not-an-array' });
  assert.equal(result, false);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /incomplet ou illisible/);
});

test('le snapshot utilise le tri validant et conserve les documents sources', () => {
  assert.match(source, /const quizState=trierQuizDocuments\(all\);/);
  assert.doesNotMatch(source, /saved=all\.filter\(d=>d\.questions\)/);
  assert.match(source, /quizInvalides=quizState\.invalidCount;saved=quizState\.saved;/);
});
