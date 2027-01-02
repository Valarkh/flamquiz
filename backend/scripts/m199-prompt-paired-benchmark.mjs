import { readFileSync, writeFileSync } from 'node:fs';
import { createQuizGenerator } from '../src/ai.js';

const key = process.env.MISTRAL_API_KEY;
if (!key || key.length < 10) throw new Error('MISTRAL_API_KEY unavailable');
const model = 'mistral-small-2603';
const fixtures = [
  { id: 'fractions-cm1', subject: 'Maths', file: '/tmp/m199-fractions.png' },
  { id: 'grammaire-ce2', subject: 'Français', file: '/tmp/m199-grammaire.png' },
  { id: 'eau-sciences-cm1', subject: 'Sciences', file: '/tmp/m199-eau.png' }
];
const prompt = 'À partir de la fiche jointe, crée exactement deux questions de quiz adaptées au niveau indiqué. Utilise uniquement les informations présentes sur la fiche. Pour chaque question, donne quatre choix, la bonne réponse, une explication et une astuce courtes. Ne complète pas avec des connaissances absentes du document.';
const variants = ['current', 'compact'];
const replicates = 2;
const rows = [];
for (let replicate = 1; replicate <= replicates; replicate++) {
  for (let index = 0; index < fixtures.length; index++) {
    const fixture = fixtures[index];
    const image = 'data:image/png;base64,' + readFileSync(fixture.file).toString('base64');
    const baseOrder = index % 2 === 0 ? variants : [...variants].reverse();
    const order = replicate % 2 === 1 ? baseOrder : [...baseOrder].reverse();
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
        const structurallyValid = quiz.questions.length === 2 && quiz.questions.every(question =>
          question.q && question.why && question.tip &&
          question.choices.length === 4 &&
          new Set(question.choices.map(value => value.normalize('NFC').trim().toLocaleLowerCase('fr-FR'))).size === 4 &&
          Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 4
        );
        const row = {
          replicate, fixture: fixture.id, variant, order: order.join('>'),
          elapsedMs: Date.now() - started,
          inputTokens: quiz.usage?.inputTokens ?? null,
          outputTokens: quiz.usage?.outputTokens ?? null,
          subjectExpected: fixture.subject, subjectReturned: quiz.subject,
          structurallyValid,
          quiz: { title: quiz.title, subject: quiz.subject, questions: quiz.questions }
        };
        rows.push(row);
        console.log(JSON.stringify({ replicate, fixture: row.fixture, variant, elapsedMs: row.elapsedMs, inputTokens: row.inputTokens, outputTokens: row.outputTokens, subject: row.subjectReturned, structurallyValid }));
      } catch (error) {
        rows.push({
          replicate, fixture: fixture.id, variant, order: order.join('>'),
          elapsedMs: Date.now() - started,
          inputTokens: null, outputTokens: null,
          errorCode: error?.code || 'UNCLASSIFIED',
          structurallyValid: false
        });
        console.log(JSON.stringify({ replicate, fixture: fixture.id, variant, elapsedMs: Date.now() - started, errorCode: error?.code || 'UNCLASSIFIED' }));
      }
    }
  }
}
const median = values => {
  const sorted = [...values].sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const report = {
  protocol: 'M199-A paired prompt benchmark v2 (two replicates)',
  model, endpoint: 'EU',
  promptCharacters: prompt.length,
  replicates, calls: rows.length,
  results: rows,
  summary: variants.map(variant => {
    const selected = rows.filter(row => row.variant === variant);
    const valid = selected.filter(row => row.structurallyValid);
    const sum = key => {
      const values = selected.map(row => row[key]).filter(Number.isSafeInteger);
      return values.length === selected.length ? values.reduce((a, b) => a + b, 0) : null;
    };
    return {
      variant, attempts: selected.length,
      structuralPasses: valid.length,
      inputTokensTotal: sum('inputTokens'),
      outputTokensTotal: sum('outputTokens'),
      totalTokens: sum('inputTokens') === null || sum('outputTokens') === null ? null : sum('inputTokens') + sum('outputTokens'),
      medianLatencyMs: median(selected.map(row => row.elapsedMs))
    };
  })
};
writeFileSync('/tmp/m199-paired-results.json', JSON.stringify(report, null, 2));
for (const item of report.summary) console.log('SUMMARY ' + JSON.stringify(item));
