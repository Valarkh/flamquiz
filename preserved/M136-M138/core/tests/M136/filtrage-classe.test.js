const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { source, loadFunctions, declaration } = require('../M111/harness');

const names = [
  'texteQuiz',
  'texteChoixNormalise',
  'valeurNumeriqueChoix',
  'choixEquivalents',
  'questionValide',
  'questionsValides',
  'estQuizValide',
  'currentLevel',
  'quizSansClasse',
  'groupeDe',
  'listeQuiz',
  'mix',
  'quizDisponibles',
  'bonusFlame',
  'suggest',
  'showFlame',
  'cleChapitre',
  'parChapitre',
  'quizzesOf',
  'lessons',
  'challenges',
  'reviews'
];

const GROUPS = ['Maths', 'Français', 'Anglais', 'Histoire', 'Géographie', 'Sciences', 'Autres quiz', 'Révisions générales'];

function question(origin, index) {
  return {
    q: 'Question ' + origin + ' ' + index,
    choices: ['Bonne réponse ' + origin + ' ' + index, 'Mauvaise réponse A ' + origin + ' ' + index, 'Mauvaise réponse B ' + origin + ' ' + index],
    answer: 0,
    why: 'Explication ' + origin + ' ' + index,
    tip: 'Astuce ' + origin + ' ' + index,
    origin
  };
}

function quiz(id, level, best = null) {
  return {
    id,
    title: 'Quiz ' + id,
    subject: 'Maths',
    level,
    best,
    questions: Array.from({ length: 6 }, (_, index) => question(id, index))
  };
}

function fixtures() {
  return [
    quiz('q-6e', '6e', 1),
    quiz('q-seconde', 'Seconde', 1),
    quiz('q-general-null', null),
    quiz('q-general-empty', '')
  ];
}

function element(tag, text = '') {
  return {
    tag,
    textContent: String(text),
    children: [],
    attributes: {},
    style: { setProperty() {} },
    classList: { add() {} },
    firstChild: { style: {} },
    append(...children) { this.children.push(...children); },
    setAttribute(name, value) { this.attributes[name] = value; }
  };
}

function makeHarness(level = '6e', saved = fixtures(), overrides = {}) {
  const buttons = [], messages = [], played = [];
  const stars = { level, rev: 0, revLast: 0, done: {}, total: 0, log: [] };
  const h = loadFunctions(names, {
    globals: {
      saved,
      stars,
      GROUPES: GROUPS,
      console,
      el: (tag, text, attrs) => {
        const node = element(tag, text);
        messages.push({ tag, text: String(text), attrs });
        return node;
      },
      box: tag => element(tag),
      button: (text, onclick, className) => {
        const node = element('button', text);
        node.onclick = onclick;
        node.className = className;
        buttons.push(node);
        return node;
      },
      document: { createElement: tag => element(tag) },
      app: { classList: { add() {} }, querySelector: () => null },
      clear: () => {},
      pic: () => {},
      announce: () => {},
      navbar: () => {},
      levels: () => {},
      home: () => {},
      flame: () => ({ n: 0, lost: 2, done: false }),
      flameArt: () => '<span></span>',
      dayNum: () => 1,
      dateOf: () => 'date',
      TH: () => [],
      age: () => 0,
      play: value => { played.push(value); return true; },
      ...overrides
    }
  });
  vm.runInContext(declaration('const daily='), h.context);
  const daily = vm.runInContext('daily', h.context);
  return { h, context: h.context, fn: h.fn, daily, buttons, messages, played, saved, stars };
}

function ids(list) {
  return Array.from(list, quiz => quiz.id);
}

function buttonStarting(h, prefix) {
  const button = h.buttons.find(candidate => candidate.textContent.startsWith(prefix));
  assert.ok(button, 'Bouton absent : ' + prefix);
  return button;
}

function hasButton(h, prefix) {
  return h.buttons.some(candidate => candidate.textContent.startsWith(prefix));
}

function assertQuestionOrigin(played, expected) {
  assert.ok(played, 'Aucun quiz transmis à play()');
  assert.equal(played.questions.length, 5);
  assert.equal(played.questions.every(question => question.origin === expected), true, JSON.stringify(played.questions.map(question => question.origin)));
}

function assertGeneralQuestions(played) {
  assert.ok(played, 'Aucun quiz transmis à play()');
  assert.equal(played.questions.length, 5);
  assert.equal(played.questions.every(question => question.origin.startsWith('q-general-')), true);
}

test('6e et Seconde sélectionnent leur classe exacte sans altérer les données', () => {
  const saved = fixtures(), before = JSON.stringify(saved);
  const h = makeHarness('6e', saved);
  assert.deepEqual(ids(h.fn.listeQuiz()), ['q-6e']);
  assert.deepEqual(ids(h.fn.listeQuiz('generales')), ['q-general-null', 'q-general-empty']);
  h.stars.level = 'Seconde';
  assert.deepEqual(ids(h.fn.listeQuiz()), ['q-seconde']);
  assert.deepEqual(ids(h.fn.listeQuiz('generales')), ['q-general-null', 'q-general-empty']);
  h.stars.level = '6e';
  assert.deepEqual(ids(h.fn.listeQuiz()), ['q-6e']);
  assert.equal(JSON.stringify(saved), before);
});

test('les quiz sans classe restent séparés et ne sont jamais attribués à une classe', () => {
  const h = makeHarness('6e');
  assert.equal(h.fn.quizSansClasse({ level: null }), true);
  assert.equal(h.fn.quizSansClasse({ level: '' }), true);
  assert.equal(h.fn.quizSansClasse({}), true);
  assert.equal(h.fn.quizSansClasse({ level: '6e' }), false);
  assert.deepEqual(ids(h.fn.listeQuiz()), ['q-6e']);
  assert.deepEqual(ids(h.fn.listeQuiz('generales')), ['q-general-null', 'q-general-empty']);
  assertGeneralQuestions({ questions: h.fn.mix('generales') });
  assertQuestionOrigin({ questions: h.fn.mix() }, 'q-6e');
  assert.equal(h.saved[2].level, null);
  assert.equal(h.saved[3].level, '');
});

test('le défi quotidien transmet uniquement les questions de la classe active', () => {
  for (const [level, expected] of [['6e', 'q-6e'], ['Seconde', 'q-seconde']]) {
    const h = makeHarness(level);
    h.daily();
    assert.equal(h.played.length, 1);
    assert.equal(h.played[0].rev, true);
    assertQuestionOrigin(h.played[0], expected);
  }
});

test('les recommandations ouvrent uniquement un quiz de la classe active', () => {
  for (const [level, expected] of [['6e', 'q-6e'], ['Seconde', 'q-seconde']]) {
    const h = makeHarness(level);
    h.fn.suggest();
    buttonStarting(h, '🔁 Revoir').onclick();
    assert.equal(h.played.length, 1);
    assert.equal(h.played[0].id, expected);
  }
});

test('les recommandations générales excluent les quiz scolaires et les leçons de classe', () => {
  const saved = fixtures();
  saved[2].best = 1;
  saved[3].best = 1;
  const h = makeHarness('6e', saved);
  h.fn.suggest('generales');
  assert.equal(hasButton(h, '📘 S’entraîner'), false);
  buttonStarting(h, '🔁 Revoir').onclick();
  assert.equal(h.played.length, 1);
  assert.equal(['q-general-null', 'q-general-empty'].includes(h.played[0].id), true);
});

test('showFlame récupère la flamme avec les questions de la classe active', () => {
  for (const [level, expected] of [['6e', 'q-6e'], ['Seconde', 'q-seconde']]) {
    const h = makeHarness(level);
    h.fn.showFlame();
    buttonStarting(h, 'Quiz bonus : récupérer ma flamme').onclick();
    assert.equal(h.played.length, 1);
    assert.equal(h.played[0].bonus, true);
    assertQuestionOrigin(h.played[0], expected);
  }
});

test('challenges filtre le défi et le bonus sur le contenu réellement joué', () => {
  const h = makeHarness('6e');
  h.fn.challenges();
  buttonStarting(h, '🔁 Révision du jour (5 questions)').onclick();
  assertQuestionOrigin(h.played[0], 'q-6e');
  buttonStarting(h, 'Quiz bonus : récupérer ma flamme').onclick();
  assertQuestionOrigin(h.played[1], 'q-6e');
});

test('reviews filtre la récupération de flamme et le défi pour chaque classe', () => {
  for (const [level, expected] of [['6e', 'q-6e'], ['Seconde', 'q-seconde']]) {
    const h = makeHarness(level);
    h.fn.reviews('recents');
    buttonStarting(h, 'Quiz bonus : récupérer ma flamme').onclick();
    assertQuestionOrigin(h.played[0], expected);
    buttonStarting(h, '🔁 Révision du jour · 5 questions').onclick();
    assertQuestionOrigin(h.played[1], expected);
  }
});

test('l’onglet Révisions générales reste accessible et utilise seulement les anciens quiz', () => {
  const h = makeHarness('6e');
  h.fn.reviews('generales');
  assert.equal(hasButton(h, 'Quiz q-general-null'), true);
  assert.equal(hasButton(h, 'Quiz q-general-empty'), true);
  assert.equal(hasButton(h, 'Quiz q-6e'), false);
  assert.equal(hasButton(h, 'Quiz q-seconde'), false);
  buttonStarting(h, 'Quiz q-general-null').onclick();
  assert.equal(h.played[0].id, 'q-general-null');
  buttonStarting(h, '🔁 Révision du jour · 5 questions').onclick();
  assertGeneralQuestions(h.played[1]);
  buttonStarting(h, 'Quiz bonus : récupérer ma flamme').onclick();
  assertGeneralQuestions(h.played[2]);
});

test('lessons conserve un parcours général distinct du parcours scolaire', () => {
  const general = makeHarness('6e');
  general.fn.lessons(undefined, 'generales');
  buttonStarting(general, 'Révisions générales (2)').onclick();
  assert.equal(hasButton(general, 'Quiz q-general-null'), true);
  assert.equal(hasButton(general, 'Quiz q-general-empty'), true);
  assert.equal(hasButton(general, 'Quiz q-6e'), false);
  const school = makeHarness('6e');
  school.fn.lessons();
  buttonStarting(school, 'Maths (1)').onclick();
  assert.equal(hasButton(school, 'Quiz q-6e'), true);
  assert.equal(hasButton(school, 'Quiz q-seconde'), false);
  assert.equal(hasButton(school, 'Quiz q-general-null'), false);
});

test('le changement de classe conserve les anciens quiz et change le contenu joué', () => {
  const saved = fixtures(), before = JSON.stringify(saved);
  const h = makeHarness('6e', saved);
  h.daily();
  assertQuestionOrigin(h.played[0], 'q-6e');
  h.stars.level = 'Seconde';
  h.daily();
  assertQuestionOrigin(h.played[1], 'q-seconde');
  h.stars.level = '6e';
  assert.deepEqual(ids(h.fn.listeQuiz()), ['q-6e']);
  assert.deepEqual(ids(h.saved), ['q-6e', 'q-seconde', 'q-general-null', 'q-general-empty']);
  assert.equal(JSON.stringify(saved), before);
});

test('sans quiz dans la classe active, aucun autre quiz n’est sélectionné et le général reste accessible', () => {
  const saved = [quiz('q-seconde', 'Seconde', 1), quiz('q-general-null', null)];
  const h = makeHarness('6e', saved);
  assert.deepEqual(ids(h.fn.listeQuiz()), []);
  assert.equal(h.fn.mix().length, 0);
  assert.equal(h.daily(), false);
  assert.equal(h.fn.bonusFlame(), false);
  assert.equal(h.played.length, 0);
  h.fn.showFlame();
  assert.equal(hasButton(h, 'Quiz bonus : récupérer ma flamme'), false);
  h.fn.challenges();
  assert.equal(hasButton(h, '🔁 Révision du jour (5 questions)'), false);
  assert.equal(hasButton(h, 'Quiz bonus : récupérer ma flamme'), false);
  assert.equal(h.messages.some(message => message.text.includes('Aucun quiz scolaire')), true);
  h.fn.reviews('recents');
  assert.equal(hasButton(h, '🔁 Révision du jour · 5 questions'), false);
  assert.equal(hasButton(h, 'Quiz bonus : récupérer ma flamme'), false);
  buttonStarting(h, 'Voir les Révisions générales').onclick();
  assert.equal(hasButton(h, 'Quiz q-general-null'), true);
  assert.equal(h.played.length, 0);
});

test('les raccourcis de l’accueil utilisent la sélection commune — vérification statique', () => {
  assert.match(source, /personal=listeQuiz\(\),last=personal\.find\(q=>q\.id===stars\.lastQuiz\)/);
  assert.match(source, /const todo=personal\[0\]&\&personal\[0\]\.best==null\?personal\[0\]:null/);
  assert.doesNotMatch(source, /last=saved\.find/);
  assert.doesNotMatch(source, /const todo=saved\[0\]/);
});
