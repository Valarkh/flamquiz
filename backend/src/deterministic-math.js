// Prototype déterministe et strictement borné : tables de multiplication explicites.
// Retourne null dès que la consigne sort du périmètre reconnu ; aucun appel fournisseur ici.

function normalizeFrench(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr-FR');
}

export function recognizeMultiplicationTablePrompt(prompt) {
  if (typeof prompt !== 'string' || prompt.length > 12000) return null;
  const normalized = normalizeFrench(prompt);
  const match = normalized.match(/\b(?:table(?:s)?(?: de multiplication)?|multiplication par)\s+(?:de\s+)?(10|[2-9])\b/);
  if (!match) return null;
  return { table: Number(match[1]) };
}

export function generateDeterministicMultiplicationQuiz({ prompt, questionCount = 8 } = {}) {
  const intent = recognizeMultiplicationTablePrompt(prompt);
  if (!intent) return null;
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 8) return null;

  const { table } = intent;
  const questions = Array.from({ length: questionCount }, (_, index) => {
    const multiplier = index + 1;
    const correct = table * multiplier;
    const candidates = [correct, correct + table, correct - 1, correct + 1];
    const unique = [...new Set(candidates.filter(value => Number.isSafeInteger(value) && value >= 0))];
    if (unique.length !== 4) return null;
    const shift = index % 4;
    const choices = unique.map((_value, choiceIndex) => unique[(choiceIndex + shift) % 4].toString());
    const answer = choices.indexOf(correct.toString());
    return {
      q: `Combien font ${table} × ${multiplier} ?`,
      choices,
      answer,
      why: `${table} × ${multiplier} = ${correct}.`,
      tip: `Pour calculer ${table} × ${multiplier}, ajoute ${table} ${multiplier} fois.`
    };
  });

  if (questions.some(question => question === null)) return null;
  return {
    title: `La table de multiplication de ${table}`,
    subject: 'Maths',
    questions,
    usage: null,
    generationSource: 'deterministic-local'
  };
}
