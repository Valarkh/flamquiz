export function promptForCase(caseDefinition) {
  const numeric = Object.values(caseDefinition.sources).every(source => source.answerType === 'number');
  const choiceFormat = numeric
    ? 'Pour les choix numériques, écrivez uniquement la valeur, sous forme d’entier, de décimal ou de fraction, sans unité ni phrase.'
    : 'Pour les choix textuels, utilisez des formulations courtes et grammaticalement plausibles.';
  return `Analyse uniquement le contenu visible de la ou des images synthétiques. ${caseDefinition.instruction} Produis exactement 3 questions en français, une pour chacun des identifiants visibles A, B et C, sans en omettre ni en ajouter. Chaque question doit contenir les champs q, choices, answer, why, tip et contentClassification requis par le backend, ainsi qu’un champ supplémentaire sourceId contenant exactement A, B ou C selon la source utilisée. Choisissez quatre réponses distinctes et plausibles et indiquez la bonne réponse. ${choiceFormat} N’utilisez aucune information externe et n’inventez aucun fait absent des images. Le sujet doit être exactement ${caseDefinition.subject}. Répondez uniquement avec le JSON demandé.`;
}

export function mockRawQuiz(caseDefinition) {
  return {
    title: caseDefinition.title,
    subject: caseDefinition.subject,
    questions: Object.entries(caseDefinition.sources).map(([sourceId, source]) => ({
      q: source.mock.q,
      choices: source.mock.choices,
      answer: source.mock.answer,
      why: source.mock.why,
      tip: source.mock.tip,
      contentClassification: { level: 'SIMPLE', justification: 'Question textuelle synthétique.' },
      sourceId
    }))
  };
}
