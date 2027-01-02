import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const path = 'runtime-app/public/legacy/index.html';
const html = fs.readFileSync(new URL(path, new URL('../../../', import.meta.url)), 'utf8');
const start = html.indexOf('function texteQuiz(');
const end = html.indexOf('\nlet creation=', start);
if (start < 0 || end < 0) throw new Error('legacy validation block not found');

const context = vm.createContext({ console });
vm.runInContext(html.slice(start, end) + '\nthis.api = { questionsValides, preparer };', context);
const { questionsValides, preparer } = context.api;

function quiz(count, mutate = () => {}) {
  const value = {
    title: 'Leçon synthétique',
    subject: 'Maths',
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: [`Choix ${index + 1} A`, `Choix ${index + 1} B`, `Choix ${index + 1} C`],
      answer: 0,
      why: `Explication ${index + 1}`,
      tip: `Astuce ${index + 1}`
    }))
  };
  mutate(value);
  return value;
}

const counts = {};
for (const count of [0, 1, 2, 4, 8, 9]) {
  const value = quiz(count);
  counts[count] = {
    generatedAccepted: questionsValides(value, true) !== null,
    generalAccepted: questionsValides(value, false) !== null,
    preparedCount: preparer(value)?.questions.length ?? null
  };
}

const duplicateQuestions = quiz(8, value => { value.questions[1].q = value.questions[0].q; });
const equivalentChoices = quiz(8, value => { value.questions[0].choices = ['10', '10.0', '12']; });
const twoChoices = quiz(8, value => {
  value.questions[0].choices = ['A', 'B'];
  value.questions[0].answer = 0;
});
const overlongFields = quiz(8, value => {
  value.title = 'T'.repeat(121);
  value.questions[0].q = 'Q'.repeat(601);
  value.questions[0].why = 'W'.repeat(601);
  value.questions[0].tip = 'T'.repeat(401);
  value.questions[0].choices[0] = 'C'.repeat(241);
});
const enriched = quiz(8, value => {
  for (const question of value.questions) {
    question.contentClassification = { level: 'SIMPLE', justification: 'Fixture synthétique.' };
    question.sourceRefs = ['https://example.test/source'];
    question.questionId = 'question-editoriale';
  }
});
const preparedEnriched = preparer(enriched);

console.log(JSON.stringify({
  source: path,
  sourceSha256: createHash('sha256').update(html).digest('hex'),
  method: 'Node vm evaluation of the unmodified inline functions questionsValides/preparer; synthetic data only',
  counts,
  structuralProbes: {
    duplicateQuestionsGeneratedAccepted: questionsValides(duplicateQuestions, true) !== null,
    equivalentChoicesGeneratedAccepted: questionsValides(equivalentChoices, true) !== null,
    twoChoicesGeneratedAccepted: questionsValides(twoChoices, true) !== null,
    overlongFieldsGeneratedAccepted: questionsValides(overlongFields, true) !== null,
    enrichedPreparedCount: preparedEnriched?.questions.length ?? null,
    classificationPreservedByPreparer: preparedEnriched?.questions.every(question => question.contentClassification !== undefined) ?? false,
    sourceRefsPreservedByPreparer: preparedEnriched?.questions.every(question => question.sourceRefs !== undefined) ?? false,
    questionIdsPreservedByPreparer: preparedEnriched?.questions.every(question => question.questionId !== undefined) ?? false
  }
}, null, 2));
