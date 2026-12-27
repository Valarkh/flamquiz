const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadPedagogy } = require('./harness');

function allThemes(api) {
  return [
    ...api.THEMES.map(theme => ({ level: '6e', theme })),
    ...api.SEC.map(theme => ({ level: 'Seconde', theme }))
  ];
}

function valuesFromQuestion(result, label) {
  const match = result.q.match(new RegExp('^' + label + ' de (.+) \\?$'));
  assert.ok(match, result.q);
  return match[1].split(', ').map(Number);
}

test('moyenne et médiane gèrent les répétitions, les séries paires et les entrées invalides', () => {
  const { api } = loadPedagogy();
  assert.equal(api.moyenne([20, 4, 4, 4]), 8);
  assert.equal(api.mediane([20, 4, 4, 4]), 4);
  assert.equal(api.mediane([1, 1, 1, 1]), 1);
  assert.equal(api.mediane([1, 2, 3, 4]), 2.5);
  assert.equal(api.mediane([9, 1, 5]), 5);
  assert.equal(api.moyenne([]), null);
  assert.equal(api.mediane([]), null);
  assert.equal(api.moyenne([1, '2']), null);
  assert.equal(api.mediane([1, null]), null);
  assert.equal(api.mediane([1, Infinity]), null);
});

test('stat ne transforme plus une médiane avec doublons en question de moyenne', () => {
  const h = loadPedagogy();
  h.context.Math.random = () => 0;
  const result = h.api.stat(null, 0);
  assert.match(result.q, /^Médiane de /);
  assert.doesNotMatch(result.q, /^Moyenne de /);
  assert.equal(result.choices[result.answer], '1');
  assert.equal(h.api.questionValide(result, false).q, result.q);
  const mean = h.api.stat(null, 1);
  assert.match(mean.q, /^Moyenne de /);
  const values = valuesFromQuestion(mean, 'Moyenne');
  assert.equal(Number(mean.choices[mean.answer]), h.api.moyenne(values));
});

test('les questions de stat reproduites ont la bonne réponse et des choix distincts', () => {
  const h = loadPedagogy(111);
  for (let i = 0; i < 40; i++) {
    const result = h.api.stat(null, i);
    assert.ok(h.api.questionValide(result, false), result.q);
    const median = i % 2 === 0;
    const values = valuesFromQuestion(result, median ? 'Médiane' : 'Moyenne');
    const expected = median ? h.api.mediane(values) : h.api.moyenne(values);
    assert.equal(Number(result.choices[result.answer]), expected, result.q);
    for (let a = 0; a < result.choices.length; a++) {
      for (let b = a + 1; b < result.choices.length; b++) {
        assert.equal(h.api.choixEquivalents(result.choices[a], result.choices[b]), false, result.q);
      }
    }
  }
  const other = loadPedagogy(111);
  assert.equal(JSON.stringify(other.api.stat(null, 0)), JSON.stringify(loadPedagogy(111).api.stat(null, 0)));
});

test('la notation scientifique a une seule valeur correcte et explique la normalisation', () => {
  const h = loadPedagogy(111);
  const theme = h.api.SEC.find(item => item[2] === 'Puissances et racines');
  assert.ok(theme);
  let scientific;
  for (let attempt = 0; attempt < 50 && !scientific; attempt++) {
    scientific = theme[3]().find(item => item.q === 'Écriture scientifique de 4 500');
  }
  assert.ok(scientific);
  const values = scientific.choices.map(choice => h.api.valeurNumeriqueChoix(choice));
  assert.equal(values.filter(value => value === 4500).length, 1);
  assert.equal(values[scientific.answer], 4500);
  assert.match(scientific.why, /coefficient/);
  assert.match(scientific.why, /1/);
  assert.match(scientific.why, /10/);
  assert.ok(h.api.questionValide(scientific, false));
});

test('la normalisation préserve les accents utiles tout en détectant les doublons de casse', () => {
  const { api } = loadPedagogy();
  assert.equal(api.choixEquivalents('a', 'à'), false);
  assert.equal(api.choixEquivalents('faites', 'faités'), false);
  assert.equal(api.choixEquivalents('commençons', 'commencons'), false);
  assert.equal(api.choixEquivalents('Oui', ' oui '), true);
});

test('des calculs représentatifs sont vérifiés avec des oracles indépendants', () => {
  const h = loadPedagogy(111);
  const evaluate = code => vm.runInContext(code, h.context);
  const answerNumber = result => Number(result.choices[result.answer].replace('−', '-').replace(',', '.'));
  const multiplication = evaluate('calcul(0)');
  const multiplicationMatch = multiplication.q.match(/^(\d+) × (\d+) = \?$/);
  assert.ok(multiplicationMatch);
  assert.equal(answerNumber(multiplication), Number(multiplicationMatch[1]) * Number(multiplicationMatch[2]));
  const addition = evaluate('calcul(1)');
  const additionMatch = addition.q.match(/^(\d+) \+ (\d+) = \?$/);
  assert.ok(additionMatch);
  assert.equal(answerNumber(addition), Number(additionMatch[1]) + Number(additionMatch[2]));
  const decimal = evaluate('calcul(2)');
  const decimalMatch = decimal.q.match(/^(\d+,\d+) × (\d+) = \?$/);
  assert.ok(decimalMatch);
  assert.ok(Math.abs(answerNumber(decimal) - Number(decimalMatch[1].replace(',', '.')) * Number(decimalMatch[2])) < 1e-9);
  const units = [['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['L', 'cL', 100], ['h', 'min', 60], ['cm', 'mm', 10]];
  for (let i = 0; i < units.length; i++) {
    const result = evaluate('convert(null,' + i + ')');
    const match = result.q.match(/^(\d+) ([A-Za-z]+) = \? ([A-Za-z]+)$/);
    assert.ok(match);
    const unit = units.find(candidate => candidate[0] === match[2] && candidate[1] === match[3]);
    assert.ok(unit);
    assert.equal(answerNumber(result), Number(match[1]) * unit[2]);
  }
  const fraction = evaluate('fraction()');
  const fractionMatch = fraction.q.match(/^Combien font (\d+)\/(\d+) de (\d+) \?$/);
  assert.ok(fractionMatch);
  assert.equal(answerNumber(fraction), Number(fractionMatch[3]) / Number(fractionMatch[2]) * Number(fractionMatch[1]));
  const equation = evaluate('equations(null,1)');
  const equationMatch = equation.q.match(/^Résoudre −(\d+)x \+ (\d+) > (\d+)$/);
  assert.ok(equationMatch);
  const expected = (Number(equationMatch[2]) - Number(equationMatch[3])) / Number(equationMatch[1]);
  const equationAnswer = equation.choices[equation.answer].match(/^x < (−?\d+)$/);
  assert.ok(equationAnswer);
  assert.equal(Number(equationAnswer[1].replace('−', '-')), expected);
  for (let i = 0; i < 3; i++) {
    const result = evaluate('pourcent(null,' + i + ')');
    if (i < 2) {
      const match = result.q.match(/^(\d+) € (augmentent|baissent) de (\d+) %/);
      assert.ok(match);
      const sign = match[2] === 'augmentent' ? 1 : -1;
      const expected = Math.round(Number(match[1]) * (1 + sign * Number(match[3]) / 100) * 100) / 100;
      assert.equal(answerNumber(result), expected);
    } else {
      const match = result.q.match(/hausse de (\d+) %/);
      assert.ok(match);
      assert.equal(answerNumber(result), 1 + Number(match[1]) / 100);
    }
  }
  const geometry = evaluate('geometry()');
  const rectangles = geometry.filter(result => result.q.includes('rectangle de'));
  assert.equal(rectangles.length, 4);
  for (const result of rectangles) {
    const match = result.q.match(/rectangle de (\d+) cm sur (\d+) cm/);
    assert.ok(match);
    const a = Number(match[1]);
    const b = Number(match[2]);
    const perimeter = result.q.startsWith('Périmètre');
    assert.equal(answerNumber(result), perimeter ? 2 * (a + b) : a * b);
  }
});

test('25 graines couvrent les 56 leçons et 11 200 questions structurellement valides avec astuce', () => {
  let quizCount = 0;
  let questionCount = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const h = loadPedagogy(seed);
    const themes = allThemes(h.api);
    assert.equal(themes.length, 56);
    for (const { level, theme } of themes) {
      assert.ok(['6e', 'Seconde'].includes(level));
      assert.equal(typeof theme[0], 'string');
      assert.equal(typeof theme[2], 'string');
      assert.ok(theme[2].length > 0);
      assert.equal(typeof h.api.LESSON_TIPS[theme[2]], 'string', theme[2]);
      assert.ok(h.api.LESSON_TIPS[theme[2]].trim().length > 0, theme[2]);
      const questions = theme[3]();
      quizCount++;
      questionCount += questions.length;
      assert.equal(h.api.estQuizValide({ title: theme[2], questions }), true, level + ' / ' + theme[2] + ' / graine ' + seed);
      for (const item of questions) assert.ok(h.api.questionValide(item, false), theme[2] + ' / ' + item.q);
    }
  }
  assert.equal(quizCount, 1400);
  assert.equal(questionCount, 11200);
});
