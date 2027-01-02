import { readFileSync, writeFileSync } from 'node:fs';
import { createQuizGenerator } from '../src/ai.js';

const key = process.env.MISTRAL_API_KEY;
if (!key || key.length < 10) throw new Error('MISTRAL_API_KEY unavailable');

const model = 'mistral-small-2603';
const fixtures = [
  { id: 'print-fractions', subject: 'Maths', file: 'artifacts/m199-b-corpus/print-fractions.png' },
  { id: 'print-verb', subject: 'Français', file: 'artifacts/m199-b-corpus/print-verb.png' },
  { id: 'hand-water', subject: 'Sciences', file: 'artifacts/m199-b-corpus/hand-water.png' },
  { id: 'table-weather', subject: 'Sciences', file: 'artifacts/m199-b-corpus/table-weather.png' },
  { id: 'diagram-water', subject: 'Sciences', file: 'artifacts/m199-b-corpus/diagram-water.png' },
  { id: 'print-english', subject: 'Anglais', file: 'artifacts/m199-b-corpus/print-english.png' }
];
const prompt = 'À partir de la fiche jointe, crée exactement deux questions de quiz adaptées au niveau indiqué. Utilise uniquement les informations présentes sur la fiche. Pour chaque question, donne quatre choix, la bonne réponse, une explication et une astuce courtes. Ne complète pas avec des connaissances absentes du document.';
const variants = ['current', 'compact'];
const rows = [];

for (let index = 0; index < fixtures.length; index++) {
  const fixture = fixtures[index];
  const image = 'data:image/png;base64,' + readFileSync(fixture.file).toString('base64');
  const order = index % 2 === 0 ? variants : [...variants].reverse();
  for (const variant of order) {
    const started = Date.now();
    const generate = createQuizGenerator({
      provider: 'mistral',
      apiKey: key,
      model,
      baseUrl: 'https://api.eu.mistral.ai/v1/chat/completions',
      timeoutMs: 60000,
      systemPromptVariant: variant
    });
    try {
      const quiz = await generate({ prompt, images: [image] });
      const structurallyValid = Array.isArray(quiz.questions) &&
        quiz.questions.length === 2 && quiz.questions.every(question =>
          question.q && question.why && question.tip &&
          Array.isArray(question.choices) && question.choices.length === 4 &&
          new Set(question.choices.map(value => value.normalize('NFC').trim().toLocaleLowerCase('fr-FR'))).size === 4 &&
          Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 4
        );
      const row = {
        fixture: fixture.id, variant, order: order.join('>'),
        elapsedMs: Date.now() - started,
        inputTokens: quiz.usage?.inputTokens ?? null,
        outputTokens: quiz.usage?.outputTokens ?? null,
        subjectExpected: fixture.subject, subjectReturned: quiz.subject ?? null,
        structurallyValid,
        quiz: { title: quiz.title, subject: quiz.subject, questions: quiz.questions }
      };
      rows.push(row);
      console.log(JSON.stringify({
        fixture: row.fixture, variant, elapsedMs: row.elapsedMs,
        inputTokens: row.inputTokens, outputTokens: row.outputTokens,
        subject: row.subjectReturned, structurallyValid
      }));
    } catch (error) {
      const row = {
        fixture: fixture.id, variant, order: order.join('>'),
        elapsedMs: Date.now() - started,
        inputTokens: null, outputTokens: null,
        errorCode: error?.code || 'UNCLASSIFIED',
        structurallyValid: false
      };
      rows.push(row);
      console.log(JSON.stringify({
        fixture: fixture.id, variant, elapsedMs: row.elapsedMs,
        errorCode: row.errorCode
      }));
    }
  }
}

const median = values => {
  const sorted = [...values].sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const summary = variants.map(variant => {
  const selected = rows.filter(row => row.variant === variant);
  const successful = selected.filter(row => row.structurallyValid);
  const sum = field => {
    const values = selected.map(row => row[field]).filter(Number.isSafeInteger);
    return values.length === selected.length ? values.reduce((a,b)=>a+b,0) : null;
  };
  return {
    variant, attempts: selected.length,
    structuralPasses: successful.length,
    inputTokensTotal: sum('inputTokens'),
    outputTokensTotal: sum('outputTokens'),
    medianLatencyMs: median(successful.map(row => row.elapsedMs))
  };
});
const timeouts = rows.filter(row => /TIMEOUT|ETIMEDOUT/i.test(row.errorCode || '')).length;
const report = {
  protocol: 'M199-B pilot: six synthetic supports, one call per prompt variant',
  model, endpoint: 'EU', promptCharacters: prompt.length,
  calls: rows.length, rows, summary,
  timeoutCount: timeouts,
  interpretation: 'Structural checks only; pedagogical review is separate and blind.'
};
writeFileSync('m199b-pilot-results.json', JSON.stringify(report, null, 2));
for (const item of summary) console.log('SUMMARY ' + JSON.stringify(item));
if (rows.length !== 12) throw new Error(`Expected exactly 12 calls, got ${rows.length}`);
if (timeouts > 2) {
  console.error('STOP CONDITION: more than two timeouts in the 12-call pilot.');
  process.exitCode = 2;
}
