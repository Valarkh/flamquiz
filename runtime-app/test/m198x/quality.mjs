export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .toLocaleLowerCase('fr-FR')
    .replace(/[−–]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeMathExpression(value) {
  return normalizeText(value)
    .replace(/\bmultiplié par\b/g, '×')
    .replace(/\bfois\b/g, '×')
    .replace(/\bexposant\b/g, '^');
}

export function normalizeNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let text = normalizeText(value);
  const simpleFractions = { '½': 0.5, '¾': 0.75, '¼': 0.25 };
  if (simpleFractions[text] !== undefined) return simpleFractions[text];
  text = text.replace(',', '.');
  let match = /^([+-]?\d+)\s+(\d+)\/(\d+)$/.exec(text);
  if (match) {
    const whole = Number(match[1]);
    const numerator = Number(match[2]);
    const denominator = Number(match[3]);
    if (!denominator) return null;
    const fraction = numerator / denominator;
    return whole < 0 ? whole - fraction : whole + fraction;
  }
  text = text.replace(/\s+/g, '');
  match = /^([+-]?\d+)\/(\d+)$/.exec(text);
  if (match) {
    const denominator = Number(match[2]);
    return denominator ? Number(match[1]) / denominator : null;
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function sameNumber(left, right) {
  return left !== null && right !== null && Math.abs(left - right) <= 1e-9 * Math.max(1, Math.abs(left), Math.abs(right));
}

function answerMatches(source, choice) {
  if (source.answerType === 'number') return sameNumber(normalizeNumber(choice), source.answer);
  return normalizeText(choice).includes(normalizeText(source.answerIncludes));
}

function explanationSignal(source, text) {
  if (source.answerType !== 'number') return normalizeText(text).includes(normalizeText(source.answerIncludes));
  const normalized = normalizeText(text);
  const candidates = [String(source.answer), String(source.answer).replace('.', ',')];
  if (source.answer === 0.75) candidates.push('3/4');
  if (source.answer === 1.5) candidates.push('3/2', '1 1/2', '1,5');
  return candidates.some(candidate => normalized.includes(normalizeText(candidate)));
}

function distractorsSignal(source, question) {
  const distractors = question.choices.filter((_choice, index) => index !== question.answer);
  if (source.answerType !== 'number') {
    return {
      status: 'MANUAL_REVIEW',
      distinct: new Set(distractors.map(normalizeText)).size === distractors.length,
      nonEmpty: distractors.every(choice => normalizeText(choice).length > 0)
    };
  }
  const values = distractors.map(normalizeNumber);
  const plausible = values.every(value => value !== null
    && Math.abs(value - source.answer) <= Math.max(50, Math.abs(source.answer) * 5 + 10));
  return {
    status: plausible ? 'PLAUSIBLE_NUMERIC_SIGNAL' : 'MANUAL_REVIEW',
    numeric: values.every(value => value !== null),
    plausible,
    distinct: new Set(distractors.map(normalizeText)).size === distractors.length
  };
}

function semanticallyDistinctChoices(source, question) {
  if (!Array.isArray(question.choices) || question.choices.length === 0) return false;
  const values = question.choices.map(choice => source.answerType === 'number' ? normalizeNumber(choice) : normalizeText(choice));
  if (values.some(value => value === null || value === '')) return false;
  const normalized = values.map(value => typeof value === 'number' ? value.toFixed(12) : value);
  return new Set(normalized).size === normalized.length;
}

export function evaluateQuiz(caseDefinition, quiz, rawQuiz) {
  const expectedIds = Object.keys(caseDefinition.sources).sort();
  const rawQuestions = Array.isArray(rawQuiz?.questions) ? rawQuiz.questions : [];
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const sourceIds = rawQuestions.map(question => question?.sourceId);
  const sortedIds = [...sourceIds].sort();
  const sourceCoverage = rawQuestions.length === expectedIds.length
    && sortedIds.every((value, index) => value === expectedIds[index])
    && new Set(sourceIds).size === expectedIds.length;
  const details = rawQuestions.map((rawQuestion, index) => {
    const source = caseDefinition.sources[rawQuestion?.sourceId];
    const question = questions[index];
    if (!source || !question) {
      return {
        index: index + 1,
        sourceId: rawQuestion?.sourceId ?? null,
        answerCorrect: false,
        questionMatchesSource: false,
        choicesSemanticallyDistinct: false,
        explanationSignal: false,
        distractors: { status: 'MANUAL_REVIEW' }
      };
    }
    const markedChoice = question.choices?.[question.answer];
    const pattern = source.pattern ? new RegExp(source.pattern, 'i') : null;
    return {
      index: index + 1,
      sourceId: rawQuestion.sourceId,
      answerCorrect: answerMatches(source, markedChoice),
      questionMatchesSource: pattern ? pattern.test(normalizeMathExpression(rawQuestion.q ?? '')) : true,
      choicesSemanticallyDistinct: semanticallyDistinctChoices(source, question),
      explanationSignal: explanationSignal(source, rawQuestion.why ?? question.why),
      markedChoice,
      distractors: distractorsSignal(source, question)
    };
  });
  const checks = {
    canonicalSubject: quiz?.subject === caseDefinition.subject,
    questionCount: questions.length === 3 && rawQuestions.length === 3,
    sourceCoverage,
    noInventedSource: sourceCoverage && details.every(detail => expectedIds.includes(detail.sourceId)),
    answersCorrect: details.length === 3 && details.every(detail => detail.answerCorrect),
    questionsMatchVisibleData: details.length === 3 && details.every(detail => detail.questionMatchesSource),
    choicesSemanticallyDistinct: details.length === 3 && details.every(detail => detail.choicesSemanticallyDistinct)
  };
  const automatedPass = Object.values(checks).every(Boolean);
  return {
    status: automatedPass ? 'PENDING_MANUAL_REVIEW' : 'FAIL_AUTOMATED',
    automatedPass,
    checks,
    details,
    validQuestionCount: details.filter(detail => detail.answerCorrect && detail.questionMatchesSource && detail.choicesSemanticallyDistinct).length,
    manualReviewRequired: true,
    manualDimensions: [
      'pertinence des distracteurs',
      'cohérence des explications et astuces',
      'absence d’invention pédagogique',
      'lisibilité des petits caractères',
      'perte d’information entre A et B'
    ]
  };
}

export function failureQuality(code) {
  return {
    status: 'FAIL_AUTOMATED',
    automatedPass: false,
    checks: {},
    details: [],
    validQuestionCount: 0,
    manualReviewRequired: false,
    errorCode: code || 'UNKNOWN'
  };
}

export function mean(values) {
  const valid = values.filter(value => typeof value === 'number' && Number.isFinite(value));
  return valid.length ? valid.reduce((total, value) => total + value, 0) / valid.length : null;
}

export function percentChange(reference, candidate) {
  if (typeof reference !== 'number' || typeof candidate !== 'number' || reference === 0) return null;
  return (candidate - reference) / reference * 100;
}

function reductionPercent(reference, candidate) {
  const change = percentChange(reference, candidate);
  return change === null ? null : -change;
}

export function aggregateResults(cases, compression, records) {
  const perCase = cases.map(caseDefinition => {
    const profiles = {};
    for (const profile of ['A', 'B']) {
      const selected = records.filter(record => record.caseId === caseDefinition.id && record.profile === profile);
      const successful = selected.filter(record => record.httpStatus === 200 && !record.error);
      const compressed = compression[caseDefinition.id]?.[profile];
      profiles[profile] = {
        weightBytes: compressed?.images?.reduce((total, image) => total + image.bytes, 0) ?? null,
        dimensions: compressed?.images?.map(image => ({ width: image.width, height: image.height })) ?? [],
        averageInputTokens: mean(selected.map(record => record.usage?.inputTokens)),
        averageOutputTokens: mean(selected.map(record => record.usage?.outputTokens)),
        averageTotalTokens: mean(selected.map(record => record.usage?.totalTokens)),
        averageLatencyMs: mean(selected.map(record => record.latencyMs)),
        averageSuccessfulLatencyMs: mean(successful.map(record => record.latencyMs)),
        sampledPasses: selected.length,
        successfulPasses: successful.length,
        tokenSampledPasses: selected.filter(record => typeof record.usage?.inputTokens === 'number').length,
        automatedPasses: selected.filter(record => record.quality?.automatedPass).length,
        validQuestions: selected.reduce((total, record) => total + (record.quality?.validQuestionCount ?? 0), 0),
        errors: selected.filter(record => record.error).length
      };
    }
    return {
      caseId: caseDefinition.id,
      profiles,
      deltas: {
        weightReductionPercent: reductionPercent(profiles.A.weightBytes, profiles.B.weightBytes),
        inputTokenReductionPercent: reductionPercent(profiles.A.averageInputTokens, profiles.B.averageInputTokens),
        totalTokenEvolutionPercent: percentChange(profiles.A.averageTotalTokens, profiles.B.averageTotalTokens),
        latencyEvolutionPercent: percentChange(profiles.A.averageLatencyMs, profiles.B.averageLatencyMs),
        successfulLatencyEvolutionPercent: percentChange(profiles.A.averageSuccessfulLatencyMs, profiles.B.averageSuccessfulLatencyMs)
      }
    };
  });
  const realRecords = records.filter(record => !record.dryRun);
  const http200Records = realRecords.filter(record => record.httpStatus === 200 && !record.error);
  const automatedPasses = realRecords.filter(record => record.quality?.automatedPass).length;
  const http200AutomatedPasses = http200Records.filter(record => record.quality?.automatedPass).length;
  const losses = [];
  const gains = [];
  const missingEvidence = [];
  for (const caseDefinition of cases) {
    const passes = [...new Set(realRecords.filter(record => record.caseId === caseDefinition.id).map(record => record.pass))];
    for (const pass of passes) {
      const left = realRecords.find(record => record.caseId === caseDefinition.id && record.pass === pass && record.profile === 'A');
      const right = realRecords.find(record => record.caseId === caseDefinition.id && record.pass === pass && record.profile === 'B');
      if (!left || !right || left.error || right.error || left.httpStatus !== 200 || right.httpStatus !== 200) {
        missingEvidence.push({
          caseId: caseDefinition.id,
          pass,
          profileA: left?.error?.code ?? left?.httpStatus ?? 'MISSING',
          profileB: right?.error?.code ?? right?.httpStatus ?? 'MISSING'
        });
      } else if (left.quality?.automatedPass && !right.quality?.automatedPass) {
        losses.push({ caseId: caseDefinition.id, pass, profileA: 'PASS_AUTOMATED', profileB: right.quality?.status ?? 'FAIL_AUTOMATED' });
      } else if (right.quality?.automatedPass && !left.quality?.automatedPass) {
        gains.push({ caseId: caseDefinition.id, pass, profileA: left.quality?.status ?? 'FAIL_AUTOMATED', profileB: 'PASS_AUTOMATED' });
      }
    }
  }
  const averageDelta = key => mean(perCase.map(item => item.deltas[key]));
  return {
    perCase,
    overall: {
      realCallCount: realRecords.length,
      http200Count: http200Records.length,
      timeoutCount: realRecords.filter(record => record.error?.code === 'AI_PROVIDER_TIMEOUT').length,
      automatedPasses,
      automatedValidationRatePercent: realRecords.length ? automatedPasses / realRecords.length * 100 : null,
      automatedValidationRateAmongHttp200Percent: http200Records.length ? http200AutomatedPasses / http200Records.length * 100 : null,
      averageWeightReductionPercent: averageDelta('weightReductionPercent'),
      averageInputTokenReductionPercent: averageDelta('inputTokenReductionPercent'),
      averageTotalTokenEvolutionPercent: averageDelta('totalTokenEvolutionPercent'),
      averageLatencyEvolutionPercent: averageDelta('latencyEvolutionPercent'),
      averageSuccessfulLatencyEvolutionPercent: averageDelta('successfulLatencyEvolutionPercent'),
      qualityLossCount: losses.length,
      qualityGainCount: gains.length,
      qualityLosses: losses,
      qualityGains: gains,
      missingEvidenceCount: missingEvidence.length,
      missingEvidence,
      manualReviewStatus: 'PENDING'
    }
  };
}
