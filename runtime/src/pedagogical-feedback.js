// Chantier 1 — helpers pédagogiques purs pour le feedback et les vérifications de compréhension.
// Ce module ne modifie jamais une tentative : la première réponse reste la source du résultat initial.

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validQuestion(question) {
  return isRecord(question)
    && typeof question.q === "string" && question.q.trim().length > 0
    && Array.isArray(question.choices) && question.choices.length >= 2 && question.choices.length <= 4
    && question.choices.every(choice => typeof choice === "string" && choice.trim().length > 0)
    && Number.isSafeInteger(question.answer)
    && question.answer >= 0 && question.answer < question.choices.length
    && typeof question.why === "string" && question.why.trim().length > 0;
}

function conciseExplanation(value) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 240
    ? value.trim()
    : null;
}

function splitCheckQuestion(question) {
  const prompt = Object.freeze({
    ...(question.id ? { id: question.id } : {}),
    q: question.q,
    choices: Object.freeze([...question.choices])
  });
  const evaluation = Object.freeze({
    answer: question.answer,
    explanation: question.why,
    feedbackByChoice: isRecord(question.feedbackByChoice)
      ? Object.freeze({ ...question.feedbackByChoice })
      : Object.freeze({})
  });
  // Contrat : transmettre uniquement prompt au composant enfant.
  // evaluation reste réservé au moteur de correction, après la réponse.
  return Object.freeze({ prompt, evaluation });
}

/**
 * Produit le feedback de la première réponse.
 * Une réponse incorrecte révèle immédiatement la bonne réponse et une explication ciblée.
 * feedbackByChoice est un objet dont les clés sont les indices de choix et les valeurs des explications courtes.
 * Le helper est pur : il ne réessaie pas, ne corrige pas la tentative et ne modifie aucune progression.
 */
export function resolveAnswerFeedback(question, selectedIndex) {
  if (!validQuestion(question)) throw new TypeError("invalid pedagogical question");
  if (!Number.isSafeInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.choices.length) {
    throw new RangeError("selected choice index is out of range");
  }

  const correct = selectedIndex === question.answer;
  const specific = !correct && isRecord(question.feedbackByChoice)
    ? conciseExplanation(question.feedbackByChoice[String(selectedIndex)])
    : null;
  const explanation = correct
    ? conciseExplanation(question.why)
    : specific || conciseExplanation(question.why);

  return Object.freeze({
    correct,
    selectedIndex,
    selectedChoice: question.choices[selectedIndex],
    correctIndex: question.answer,
    correctAnswer: question.choices[question.answer],
    explanation,
    revealedImmediately: !correct,
    retrySameQuestion: false,
    initialAnswerRemainsIncorrect: !correct
  });
}

/**
 * Valide une vérification de transfert distincte.
 * Retourne prompt (affichable) et evaluation (réservée au moteur) séparément.
 * Le composant enfant ne doit recevoir que prompt, jamais l'objet complet.
 */
export function getNearTransferCheck(question) {
  if (!validQuestion(question)) throw new TypeError("invalid pedagogical question");
  const transfer = question.transferCheck;
  if (!validQuestion(transfer)) return null;
  if (transfer.id && question.id && transfer.id === question.id) return null;
  if (transfer.q.trim().toLocaleLowerCase("fr-FR") === question.q.trim().toLocaleLowerCase("fr-FR")) return null;
  const sameChoices = transfer.choices.length === question.choices.length
    && transfer.choices.every((choice, index) => choice.trim().toLocaleLowerCase("fr-FR")
      === question.choices[index].trim().toLocaleLowerCase("fr-FR"));
  if (sameChoices) return null;
  return splitCheckQuestion(transfer);
}

/**
 * Vérifie qu'une question différée réactive la notion dans un contexte distinct.
 * La décision de calendrier appartient au moteur ; aucune planification n'est faite ici.
 */
export function getDelayedCheck(question) {
  if (!validQuestion(question)) throw new TypeError("invalid pedagogical question");
  const delayed = question.delayedCheck;
  if (!validQuestion(delayed)) return null;
  if (delayed.id && question.id && delayed.id === question.id) return null;
  if (delayed.q.trim().toLocaleLowerCase("fr-FR") === question.q.trim().toLocaleLowerCase("fr-FR")) return null;
  return splitCheckQuestion(delayed);
}
