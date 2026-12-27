const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { source, loadFunctions } = require('./harness');

const names = [
  'levelInfo',
  'currentLevel',
  'catalogueDisponible',
  'levelLabel',
  'recordLevel',
  'TH',
  'groupeDe',
  'quizSansClasse',
  'listeQuiz',
  'mylog',
  'unclassedResults',
  'classChips',
  'showLevelWarning'
];

const GROUPS = ['Maths', 'Français', 'Anglais', 'Histoire', 'Géographie', 'Sciences', 'Autres quiz', 'Révisions générales'];

function harness(globals = {}) {
  return loadFunctions(names, {
    declarations: ['const LEVELS='],
    globals: {
      stars: { level: '6e', log: [] },
      BANK: { '6e': [{ id: 'lesson-6e' }], Seconde: [{ id: 'lesson-seconde' }] },
      GROUPES: GROUPS,
      saved: [],
      el: () => {},
      ...globals
    }
  });
}

function quiz(id, level) {
  return { id, level, subject: 'Maths', title: id, questions: [] };
}

test('le référentiel contient une fois chacune des sept classes', () => {
  const h = harness();
  const levels = vm.runInContext('LEVELS', h.context);
  const ids = Array.from(levels, ([id]) => id);
  assert.deepEqual(ids, ['CM1', 'CM2', '6e', '5e', '4e', '3e', 'Seconde']);
  assert.equal(new Set(ids).size, 7);
});

test('la disponibilité est dérivée du contenu et les labels sont explicites', () => {
  const h = harness();
  assert.equal(h.fn.catalogueDisponible('6e'), true);
  assert.equal(h.fn.catalogueDisponible('Seconde'), true);
  assert.equal(h.fn.catalogueDisponible('CM1'), false);
  assert.match(h.fn.levelLabel('6e'), /disponible/);
  assert.match(h.fn.levelLabel('CM1'), /non configuré/);
  assert.match(h.fn.levelLabel('Maternelle'), /classe non configurée/);
});

test('TH ne retombe jamais silencieusement sur le catalogue de 6e', () => {
  const h = harness();
  assert.equal(h.fn.TH(), h.context.BANK['6e']);
  h.context.stars.level = 'Seconde';
  assert.equal(h.fn.TH(), h.context.BANK.Seconde);
  h.context.stars.level = 'CM1';
  assert.equal(h.fn.TH().length, 0);
  h.context.stars.level = 'Maternelle';
  assert.equal(h.fn.TH().length, 0);
  h.context.stars.level = '';
  assert.equal(h.fn.currentLevel(), '6e');
  assert.equal(h.fn.TH(), h.context.BANK['6e']);
});

test('listeQuiz sépare la classe exacte des révisions générales sans modifier les données', () => {
  const saved = [
    quiz('q-cm1', 'CM1'),
    quiz('q-cm2', 'CM2'),
    quiz('q-6e', '6e'),
    quiz('q-5e', '5e'),
    quiz('q-seconde', 'Seconde'),
    quiz('q-unknown', 'Maternelle'),
    quiz('q-general', null),
    quiz('q-general-empty', '')
  ];
  const before = JSON.stringify(saved);
  const h = harness({ saved });
  assert.deepEqual(Array.from(h.fn.listeQuiz(), q => q.id), ['q-6e']);
  assert.deepEqual(Array.from(h.fn.listeQuiz('generales'), q => q.id), ['q-general', 'q-general-empty']);
  h.context.stars.level = 'CM1';
  assert.deepEqual(Array.from(h.fn.listeQuiz(), q => q.id), ['q-cm1']);
  assert.deepEqual(Array.from(h.fn.listeQuiz('generales'), q => q.id), ['q-general', 'q-general-empty']);
  h.context.stars.level = 'Maternelle';
  assert.deepEqual(Array.from(h.fn.listeQuiz(), q => q.id), ['q-unknown']);
  assert.deepEqual(Array.from(h.fn.listeQuiz('generales'), q => q.id), ['q-general', 'q-general-empty']);
  assert.equal(h.fn.quizSansClasse({ level: null }), true);
  assert.equal(h.fn.quizSansClasse({ level: '' }), true);
  assert.equal(h.fn.quizSansClasse({ level: '6e' }), false);
  assert.equal(JSON.stringify(saved), before);
});

test('mylog ne réattribue pas les anciens résultats sans classe reconnue', () => {
  const log = [
    { t: 1, c: 'CM1' },
    { t: 2, c: '6e' },
    { t: 3, c: '5e' },
    { t: 4 },
    { t: 5, c: 'Maternelle' }
  ];
  const h = harness({ stars: { level: '6e', log } });
  assert.deepEqual(Array.from(h.fn.mylog(), record => record.t), [2]);
  assert.equal(h.fn.unclassedResults(), 2);
  assert.equal(h.fn.recordLevel({ c: 'CM1' }), 'CM1');
  assert.equal(h.fn.recordLevel({}), '');
  assert.equal(h.fn.recordLevel({ c: 'Inconnue' }), 'Inconnue');
  h.context.stars.level = 'CM1';
  assert.deepEqual(Array.from(h.fn.mylog(), record => record.t), [1]);
  h.context.stars.level = 'Maternelle';
  assert.deepEqual(Array.from(h.fn.mylog(), record => record.t), [5]);
  assert.equal(h.fn.unclassedResults(), 2);
  assert.equal(log.length, 5);
});

test('classChips propose les sept classes et marque les catalogues absents', () => {
  const buttons = [];
  const h = harness({
    box: () => ({ append: button => buttons.push(button) }),
    button: (text, onclick, className) => ({
      text,
      onclick,
      className,
      attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; }
    })
  });
  h.fn.classChips(() => {});
  assert.equal(buttons.length, 7);
  assert.deepEqual(buttons.map(button => button.attributes.title.split(' · ')[0]), ['CM1', 'CM2', '6e', '5e', '4e', '3e', 'Seconde']);
  assert.match(buttons[0].text, /sans catalogue/);
  assert.doesNotMatch(buttons[2].text, /sans catalogue/);
});

test('showLevelWarning explique les contenus absents sans effacer les quiz personnels', () => {
  const messages = [];
  const h = harness({ stars: { level: 'CM1', log: [] }, el: (tag, text) => messages.push(text) });
  h.fn.showLevelWarning();
  assert.equal(messages.length, 1);
  assert.match(messages[0], /CM1/);
  assert.match(messages[0], /quiz personnels restent dans Mes révisions/);
  messages.length = 0;
  h.context.stars.level = 'Maternelle';
  h.fn.showLevelWarning();
  assert.match(messages[0], /non configurée/);
  assert.match(messages[0], /données sont conservées/);
});

test('la création et les nouveaux résultats conservent la classe exacte', () => {
  assert.match(source, /q\.level=level;saved\.unshift\(q\)/);
  assert.match(source, /c:quiz\.level\|\|\(quiz\.id\?'':currentLevel\(\)\)/);
  assert.doesNotMatch(source, /q\.level==='Seconde'\?'Seconde':'6e'/);
  assert.doesNotMatch(source, /BANK\[currentLevel\(\)\]\|\|THEMES/);
  assert.match(source, /LEVELS\.forEach\(\(\[id\]\)=>\{const on=id===currentLevel\(\);level\.add\(new Option\(levelLabel\(id\),id,on,on\)\)\}\)/);
});
