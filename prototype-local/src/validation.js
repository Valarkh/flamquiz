import { PrototypeError } from './errors.js';
import { isRecord, parseJson } from './d1.js';
import { SIMULATOR_SCENARIOS, SUBJECTS } from './constants.js';

export function validateImages(images) {
  if (!Array.isArray(images) || images.length < 1 || images.length > 3) {
    throw new PrototypeError('invalid_images');
  }
  for (const image of images) {
    if (typeof image !== 'string' || !/^fixture-[a-z0-9-]+$/.test(image)) {
      throw new PrototypeError('invalid_images');
    }
  }
  return [...images];
}

export function validateGenerationInput(body) {
  if (!isRecord(body)) {
    throw new PrototypeError('invalid_request');
  }
  const images = validateImages(body.images);
  const scenario = body.scenario ?? 'valid';
  if (!SIMULATOR_SCENARIOS.includes(scenario)) {
    throw new PrototypeError('invalid_scenario');
  }
  const level = body.level === undefined ? 'debutant' : body.level;
  if (typeof level !== 'string' || level.length === 0 || level.length > 80) {
    throw new PrototypeError('invalid_level');
  }
  return { images, scenario, level };
}

function normalizedChoice(choice) {
  return choice.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');
}

function hasDoubtfulMarker(quiz) {
  return quiz.title === 'CONTENU_DOUTEUX' || quiz.questions.some((question) => question?.q === 'CONTENU_DOUTEUX');
}

export function validateQuizPayload(raw) {
  const quiz = parseJson(raw);
  if (!isRecord(quiz) || typeof quiz.title !== 'string' || quiz.title.trim().length === 0) {
    throw new PrototypeError('invalid_title');
  }
  if (!Array.isArray(quiz.questions)) {
    throw new PrototypeError('invalid_question_count');
  }
  if (quiz.questions.length !== 8) {
    throw new PrototypeError('invalid_question_count');
  }
  if (hasDoubtfulMarker(quiz)) {
    throw new PrototypeError('doubtful_content', 422);
  }

  const questions = quiz.questions.map((question) => {
    if (!isRecord(question) || typeof question.q !== 'string' || question.q.trim().length === 0) {
      throw new PrototypeError('invalid_question');
    }
    if (typeof question.why !== 'string' || question.why.trim().length === 0) {
      throw new PrototypeError('missing_explanation', 422);
    }
    if (!Array.isArray(question.choices) || question.choices.length < 2) {
      throw new PrototypeError('invalid_choices');
    }
    if (question.choices.some((choice) => typeof choice !== 'string' || choice.trim().length === 0)) {
      throw new PrototypeError('invalid_choices');
    }
    const normalized = question.choices.map(normalizedChoice);
    if (new Set(normalized).size !== normalized.length) {
      throw new PrototypeError('duplicate_choices', 422);
    }
    if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.choices.length) {
      throw new PrototypeError('invalid_answer', 422);
    }
    if (question.tip !== undefined && typeof question.tip !== 'string') {
      throw new PrototypeError('invalid_tip');
    }
    return {
      ...question,
      choices: [...question.choices]
    };
  });

  return {
    ...quiz,
    subject: SUBJECTS.includes(quiz.subject) ? quiz.subject : 'Autres',
    questions
  };
}

export function parseHistoricalQuiz(raw, expectedId) {
  const quiz = parseJson(raw, 'invalid_historical_quiz');
  if (
    !isRecord(quiz) ||
    typeof quiz.id !== 'string' ||
    quiz.id.length === 0 ||
    !Array.isArray(quiz.questions) ||
    (expectedId !== undefined && quiz.id !== expectedId)
  ) {
    throw new PrototypeError('invalid_historical_quiz');
  }
  return quiz;
}

export function parseDocument(raw) {
  const document = parseJson(raw, 'invalid_document');
  if (!isRecord(document) || typeof document.id !== 'string' || document.id.length === 0) {
    throw new PrototypeError('invalid_document');
  }
  return document;
}
