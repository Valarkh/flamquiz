import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregateResults, evaluateQuiz, normalizeNumber } from './quality.mjs';
import { mockRawQuiz, promptForCase } from './protocol.mjs';
import { renderReport } from './report.mjs';

const document = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const cases = document.cases;

function normalizedQuiz(raw) {
  return {
    title: raw.title,
    subject: raw.subject,
    questions: raw.questions.map(question => ({
      q: question.q,
      choices: [...question.choices],
      answer: question.answer,
      why: question.why,
      tip: question.tip
    }))
  };
}

test('M198.X les nombres, fractions et nombres mixtes sont normalisés sans ambiguïté', () => {
  assert.equal(normalizeNumber('12/4'), 3);
  assert.equal(normalizeNumber('3/4'), 0.75);
  assert.equal(normalizeNumber('1 1/2'), 1.5);
  assert.equal(normalizeNumber('0,75'), 0.75);
  assert.equal(normalizeNumber('1,5'), 1.5);
  assert.equal(normalizeNumber('¾'), 0.75);
  assert.equal(normalizeNumber('not-a-number'), null);
});

test('M198.X tous les mocks de vérité terrain passent les contrôles automatiques', () => {
  for (const caseDefinition of cases) {
    const raw = mockRawQuiz(caseDefinition);
    const result = evaluateQuiz(caseDefinition, normalizedQuiz(raw), raw);
    assert.equal(result.automatedPass, true, caseDefinition.id);
    assert.equal(result.validQuestionCount, 3, caseDefinition.id);
    assert.equal(result.status, 'PENDING_MANUAL_REVIEW', caseDefinition.id);
  }
});

test('M198.X une mauvaise réponse est un échec même si le JSON est structurellement valide', () => {
  const caseDefinition = cases[0];
  const raw = mockRawQuiz(caseDefinition);
  const quiz = normalizedQuiz(raw);
  quiz.questions[0].answer = 0;
  const result = evaluateQuiz(caseDefinition, quiz, raw);
  assert.equal(result.automatedPass, false);
  assert.equal(result.checks.answersCorrect, false);
  assert.equal(result.status, 'FAIL_AUTOMATED');
});

test('M198.X une source inventée ou dupliquée est refusée', () => {
  const caseDefinition = cases[0];
  for (const mutate of [
    raw => { raw.questions[0].sourceId = 'Z'; },
    raw => { raw.questions[1].sourceId = 'A'; }
  ]) {
    const raw = mockRawQuiz(caseDefinition);
    mutate(raw);
    const result = evaluateQuiz(caseDefinition, normalizedQuiz(raw), raw);
    assert.equal(result.automatedPass, false);
    assert.equal(result.checks.sourceCoverage, false);
  }
});

test('M198.X les prompts ne divulguent ni les exercices sources ni leurs réponses mockées', () => {
  for (const caseDefinition of cases) {
    const prompt = promptForCase(caseDefinition);
    for (const source of Object.values(caseDefinition.sources)) {
      assert.equal(prompt.includes(source.text), false, `${caseDefinition.id}: ${source.text}`);
      assert.equal(prompt.includes(source.mock.q), false, `${caseDefinition.id}: ${source.mock.q}`);
    }
  }
});

test('M198.X les agrégats distinguent réduction de poids et évolution des tokens', () => {
  const caseDefinition = cases[0];
  const compression = {
    [caseDefinition.id]: {
      A: { images: [{ width: 1600, height: 1200, bytes: 1000 }] },
      B: { images: [{ width: 1280, height: 960, bytes: 500 }] }
    }
  };
  const base = {
    caseId: caseDefinition.id,
    pass: 1,
    dryRun: false,
    httpStatus: 200,
    latencyMs: 1000,
    quality: { automatedPass: true, validQuestionCount: 3 }
  };
  const records = [
    { ...base, profile: 'A', usage: { inputTokens: 1000, outputTokens: 500, totalTokens: 1500 } },
    { ...base, profile: 'B', usage: { inputTokens: 800, outputTokens: 500, totalTokens: 1300 }, latencyMs: 800 }
  ];
  const summary = aggregateResults([caseDefinition], compression, records);
  assert.equal(summary.perCase[0].deltas.weightReductionPercent, 50);
  assert.equal(summary.perCase[0].deltas.inputTokenReductionPercent, 20);
  assert.equal(summary.overall.realCallCount, 2);
  assert.equal(summary.overall.automatedValidationRatePercent, 100);
});

test('M198.X une régression automatique de B vers A est comptabilisée', () => {
  const caseDefinition = cases[0];
  const compression = {
    [caseDefinition.id]: {
      A: { images: [{ width: 1600, height: 1200, bytes: 1000 }] },
      B: { images: [{ width: 1280, height: 960, bytes: 500 }] }
    }
  };
  const records = [
    { caseId: caseDefinition.id, pass: 1, profile: 'A', dryRun: false, httpStatus: 200, quality: { automatedPass: true, validQuestionCount: 3 } },
    { caseId: caseDefinition.id, pass: 1, profile: 'B', dryRun: false, httpStatus: 200, quality: { automatedPass: false, validQuestionCount: 0 } }
  ];
  const summary = aggregateResults([caseDefinition], compression, records);
  assert.equal(summary.overall.qualityLossCount, 1);
});

test('M198.X le rapport mocké ne peut pas être confondu avec une preuve réelle', () => {
  const caseDefinition = cases[0];
  const raw = mockRawQuiz(caseDefinition);
  const compression = {
    [caseDefinition.id]: {
      A: { images: [{ width: 1600, height: 1200, bytes: 1000 }] },
      B: { images: [{ width: 1280, height: 960, bytes: 500 }] }
    }
  };
  const records = [{
    caseId: caseDefinition.id,
    pass: 1,
    profile: 'A',
    dryRun: true,
    usage: {},
    quality: evaluateQuiz(caseDefinition, normalizedQuiz(raw), raw)
  }];
  const summary = aggregateResults([caseDefinition], compression, records);
  const report = renderReport({
    dryRun: true,
    headSha: 'abc',
    referenceSha: 'def',
    cases: [caseDefinition],
    compression,
    records,
    summary
  });
  assert.match(report, /DRY RUN ENTIÈREMENT MOCKÉ/);
  assert.match(report, /PENDING/);
});

test('M198.X les formulations mathématiques équivalentes observées sont reconnues', () => {
  const ids = ['calcul', 'fractions-exposants', 'inclinee', 'floue', 'faible-contraste', 'cadre-serre', 'trois-photos'];
  for (const id of ids) {
    const caseDefinition = cases.find(candidate => candidate.id === id);
    const raw = mockRawQuiz(caseDefinition);
    for (const question of raw.questions) {
      if (id === 'fractions-exposants' && question.sourceId === 'B') question.q = 'Calcule 2 exposant 3.';
      else question.q = question.q.replace(/ × /g, ' multiplié par ');
    }
    const result = evaluateQuiz(caseDefinition, normalizedQuiz(raw), raw);
    assert.equal(result.automatedPass, true, id);
    assert.equal(result.checks.questionsMatchVisibleData, true, id);
  }
});

test('M198.X les tokens absents restent null et les timeouts ne sont pas des pertes de qualité', () => {
  const caseDefinition = cases[0];
  const compression = {
    [caseDefinition.id]: {
      A: { images: [{ width: 1600, height: 1200, bytes: 1000 }] },
      B: { images: [{ width: 1280, height: 960, bytes: 500 }] }
    }
  };
  const records = ['A', 'B'].map(profile => ({
    caseId: caseDefinition.id,
    pass: 1,
    profile,
    dryRun: false,
    httpStatus: null,
    latencyMs: 60000,
    usage: { inputTokens: null, outputTokens: null, totalTokens: null },
    error: { code: 'AI_PROVIDER_TIMEOUT' },
    quality: { automatedPass: false, validQuestionCount: 0 }
  }));
  const summary = aggregateResults([caseDefinition], compression, records);
  assert.equal(summary.perCase[0].deltas.inputTokenReductionPercent, null);
  assert.equal(summary.perCase[0].deltas.successfulLatencyEvolutionPercent, null);
  assert.equal(summary.overall.timeoutCount, 2);
  assert.equal(summary.overall.missingEvidenceCount, 1);
  assert.equal(summary.overall.qualityLossCount, 0);
});

test('M198.X les fractions équivalentes ne peuvent pas cohabiter dans les choix', () => {
  const caseDefinition = cases.find(candidate => candidate.id === 'fractions-exposants');
  const raw = mockRawQuiz(caseDefinition);
  const quiz = normalizedQuiz(raw);
  quiz.questions[2].choices = ['3/8', '6/4', '1 1/2', '3/2'];
  quiz.questions[2].answer = 1;
  const result = evaluateQuiz(caseDefinition, quiz, raw);
  assert.equal(result.automatedPass, false);
  assert.equal(result.checks.choicesSemanticallyDistinct, false);
  assert.equal(result.details[2].choicesSemanticallyDistinct, false);
});
