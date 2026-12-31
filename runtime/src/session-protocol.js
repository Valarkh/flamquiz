import { createChildQuiz, isValidPedagogicalContract } from "./pedagogical-media.js";
import { isValidContentProduction } from "./content-classification.js";
import { isValidRevisionResourceContract } from "./revision-contract.js";

// M164 — Contrat de session de quiz entre le jeu historique (iframe) et le conteneur parent.
// Messages postMessage versionnés, same-origin, vérifiés par source/origin/profileId des deux côtés.
// Ce module est utilisé par le parent (runtime-app) et par les tests L1/L3 ; l'iframe embarque
// un validateur inline équivalent (runtime-app/public/legacy/index.html) car elle est autonome.

export const SESSION_PROTOCOL_VERSION = 1;
export const SESSION_START_VERSION = 1;
export const PEDAGOGICAL_SESSION_START_VERSION = 2;
export const SESSION_MESSAGE_TYPE_PREFIX = "flamquiz:session:";
export const SESSION_MESSAGE_TYPES = Object.freeze({
  HELLO: "hello",
  STATE: "state",
  SNAPSHOT_REQUEST: "snapshot-request",
  RESUME: "resume",
  START: "start",
  END: "end",
  HOME: "home",
  TRANSFER_REQUEST: "transfer-request",
  TRANSFER_COMPLETE: "transfer-complete"
});

export function startVersionForQuiz(quiz) {
  return quiz?.pedagogicalContractVersion !== undefined ? PEDAGOGICAL_SESSION_START_VERSION : SESSION_START_VERSION;
}
export const SESSION_STATUSES = Object.freeze(["active", "finished", "abandoned", "cleared"]);

export function sessionMessageType(type) {
  return SESSION_MESSAGE_TYPE_PREFIX + type;
}

export function createSessionMessage(type, profileId, payload = {}) {
  if (!Object.values(SESSION_MESSAGE_TYPES).includes(type)) throw new TypeError("unknown session message type");
  if (typeof profileId !== "string" || !profileId) throw new TypeError("profileId is required");
  const normalized = { ...payload };
  if (type === SESSION_MESSAGE_TYPES.START && normalized.quiz) normalized.quiz = createChildQuiz(normalized.quiz);
  if (type === SESSION_MESSAGE_TYPES.RESUME && normalized.state?.quiz) {
    normalized.state = { ...normalized.state, quiz: createChildQuiz(normalized.state.quiz) };
  }
  return { v: SESSION_PROTOCOL_VERSION, type: sessionMessageType(type), profileId, ...normalized };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validText(value, maxLength, { empty = false } = {}) {
  return typeof value === "string" && value.length <= maxLength && (empty || value.trim().length > 0);
}

function validIdentifier(value) {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
}

function normalizedChoice(value) {
  return value.normalize("NFC").replace(/−/g, "-").replace(/\s+/g, " ").trim().toLocaleLowerCase("fr-FR");
}

function numericChoice(value) {
  const text = value.replace(/−/g, "-").replace(/\s+/g, "").replace(",", ".");
  if (!text) return null;
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) {
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }
  const match = text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:×|x|\*)10(?:\^([+-]?\d+)|([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+))?$/i);
  if (!match) return null;
  const digits = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-" };
  const coefficient = Number(match[1]);
  const exponent = match[2] ? Number(match[2]) : match[3] ? Number([...match[3]].map(character => digits[character]).join("")) : 1;
  const result = coefficient * 10 ** exponent;
  return Number.isFinite(coefficient) && Number.isFinite(exponent) && Number.isFinite(result) ? result : null;
}

function equivalentChoices(left, right) {
  const leftNumber = numericChoice(left);
  const rightNumber = numericChoice(right);
  if (leftNumber !== null && rightNumber !== null) {
    return Math.abs(leftNumber - rightNumber) <= 1e-9 * Math.max(1, Math.abs(leftNumber), Math.abs(rightNumber));
  }
  return normalizedChoice(left) === normalizedChoice(right);
}

export function isValidQuizForStart(quiz) {
  if (!isRecord(quiz) || !validText(quiz.title, 200)) return false;
  if (quiz.id !== undefined && !(typeof quiz.id === "string" || (typeof quiz.id === "number" && Number.isFinite(quiz.id)))) return false;
  for (const key of ["quizId", "quizVersion"]) {
    if (quiz[key] !== undefined && !validIdentifier(quiz[key])) return false;
  }
  for (const [key, maxLength] of [["subject", 80], ["level", 40], ["chapterId", 128], ["chapitre", 128], ["lessonId", 128]]) {
    if (quiz[key] !== undefined && quiz[key] !== null && !validText(quiz[key], maxLength, { empty: true })) return false;
  }
  if (quiz.profileId !== undefined && !validText(quiz.profileId, 128)) return false;
  if (quiz.best !== undefined && quiz.best !== null && (typeof quiz.best !== "number" || !Number.isFinite(quiz.best) || quiz.best < 0)) return false;
  for (const key of ["train", "rev", "bonus"]) {
    if (quiz[key] !== undefined && typeof quiz[key] !== "boolean") return false;
  }
  if (!Array.isArray(quiz.questions) || quiz.questions.length < 1 || quiz.questions.length > 50) return false;
  const questionsValid = quiz.questions.every(question => {
    if (!isRecord(question) || !validText(question.q, 2000) || !validText(question.why, 2000)) return false;
    if (!Array.isArray(question.choices) || question.choices.length < 2 || question.choices.length > 4) return false;
    if (question.choices.some(choice => !validText(choice, 500))) return false;
    if (!Number.isSafeInteger(question.answer) || question.answer < 0 || question.answer >= question.choices.length) return false;
    if (question.tip !== undefined && (typeof question.tip !== "string" || question.tip.length > 1000)) return false;
    if (question.choiceIds !== undefined) {
      if (!Array.isArray(question.choiceIds) || question.choiceIds.length !== question.choices.length) return false;
      if (question.choiceIds.some(id => !validIdentifier(id)) || new Set(question.choiceIds).size !== question.choiceIds.length) return false;
    }
    for (let left = 0; left < question.choices.length; left += 1) {
      for (let right = left + 1; right < question.choices.length; right += 1) {
        if (equivalentChoices(question.choices[left], question.choices[right])) return false;
      }
    }
    return true;
  });
  return questionsValid && isValidPedagogicalContract(quiz) && isValidContentProduction(quiz)
    && isValidRevisionResourceContract(quiz);
}

function isValidTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const [, year, month, day, hour, minute, second] = match.map((part, index) => index === 0 ? part : Number(part));
  const calendar = new Date(Date.UTC(year, month - 1, day));
  return calendar.getUTCFullYear() === year && calendar.getUTCMonth() === month - 1
    && calendar.getUTCDate() === day && hour <= 23 && minute <= 59 && second <= 59;
}

// Validation stricte de l'état de session sérialisé. Une session reprenable est "active"
// et porte le quiz complet (questions incluses) pour une restauration fidèle hors ligne.
export function isValidSessionState(state) {
  if (!isRecord(state)) return false;
  if (state.sessionVersion !== SESSION_PROTOCOL_VERSION) return false;
  if (!SESSION_STATUSES.includes(state.status)) return false;
  if (typeof state.profileId !== "string" || !state.profileId) return false;
  if (!isValidTimestamp(state.updatedAt)) return false;
  if (!Number.isSafeInteger(state.questionIndex) || state.questionIndex < 0) return false;
  if (!Number.isSafeInteger(state.score) || state.score < 0) return false;
  if (!Array.isArray(state.answers)) return false;
  if (state.answers.some(answer => answer !== null && (!Number.isSafeInteger(answer) || answer < 0))) return false;
  if (!isRecord(state.quiz)) return false;
  if (typeof state.quiz.title !== "string") return false;
  if (!Array.isArray(state.quiz.questions) || state.quiz.questions.length === 0) return false;
  if (state.answers.length !== state.quiz.questions.length) return false;
  if (state.questionIndex >= state.quiz.questions.length) return false;
  if (state.score > state.answers.filter(answer => answer !== null).length) return false;
  if (state.answers.some((answer, index) => index > state.questionIndex && answer !== null)) return false;
  const questionsValid = state.quiz.questions.every(question => isRecord(question)
    && typeof question.q === "string"
    && Array.isArray(question.choices) && question.choices.length >= 2
    && question.choices.every(choice => typeof choice === "string")
    && Number.isSafeInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length);
  if (!questionsValid || !isValidPedagogicalContract(state.quiz) || !isValidContentProduction(state.quiz)
    || !isValidRevisionResourceContract(state.quiz)) return false;
  // Chaque réponse restaurée doit désigner un choix existant de SA question.
  if (!state.answers.every((answer, index) => answer === null || answer < state.quiz.questions[index].choices.length)) return false;
  // Le score est une projection des réponses enregistrées, pas une valeur indépendante.
  const computedScore = state.answers.reduce((sum, answer, index) =>
    sum + (answer !== null && answer === state.quiz.questions[index].answer ? 1 : 0), 0);
  return state.score === computedScore;
}

// Lecture defensive d'un message reçu : retourne null si le message est invalide.
export function parseSessionMessage(data) {
  if (!isRecord(data)) return null;
  if (data.v !== SESSION_PROTOCOL_VERSION) return null;
  if (typeof data.type !== "string" || !data.type.startsWith(SESSION_MESSAGE_TYPE_PREFIX)) return null;
  const type = data.type.slice(SESSION_MESSAGE_TYPE_PREFIX.length);
  if (!Object.values(SESSION_MESSAGE_TYPES).includes(type)) return null;
  if (typeof data.profileId !== "string" || !data.profileId) return null;
  const message = { type, profileId: data.profileId };
  if (type === SESSION_MESSAGE_TYPES.HELLO) {
    if (data.ready !== undefined && typeof data.ready !== "boolean") return null;
    message.ready = data.ready !== false;
  }
  if (type === SESSION_MESSAGE_TYPES.STATE || type === SESSION_MESSAGE_TYPES.RESUME) {
    if (!isValidSessionState(data.state)) return null;
    if (data.state.profileId !== data.profileId) return null;
    if (type === SESSION_MESSAGE_TYPES.RESUME && data.startId !== undefined && !validIdentifier(data.startId)) return null;
    if (type === SESSION_MESSAGE_TYPES.RESUME && data.startVersion !== undefined
      && data.startVersion !== startVersionForQuiz(data.state.quiz)) return null;
    if (type === SESSION_MESSAGE_TYPES.RESUME && data.state.quiz.pedagogicalContractVersion !== undefined
      && data.startVersion !== PEDAGOGICAL_SESSION_START_VERSION) return null;
    message.state = type === SESSION_MESSAGE_TYPES.RESUME
      ? { ...data.state, quiz: createChildQuiz(data.state.quiz) }
      : data.state;
    if (data.startId !== undefined) message.startId = data.startId;
  }
  if (type === SESSION_MESSAGE_TYPES.START) {
    if (!validIdentifier(data.startId) || !isValidQuizForStart(data.quiz)
      || data.startVersion !== startVersionForQuiz(data.quiz)) return null;
    if (data.quiz.profileId !== undefined && data.quiz.profileId !== data.profileId) return null;
    message.startId = data.startId;
    message.quiz = createChildQuiz(data.quiz);
  }
  if (type === SESSION_MESSAGE_TYPES.TRANSFER_REQUEST || type === SESSION_MESSAGE_TYPES.TRANSFER_COMPLETE) {
    if (!validIdentifier(data.startId) || !validIdentifier(data.questionId) || !validIdentifier(data.transferId)
      || !Number.isSafeInteger(data.questionIndex) || data.questionIndex < 0) return null;
    message.startId = data.startId;
    message.questionIndex = data.questionIndex;
    message.questionId = data.questionId;
    message.transferId = data.transferId;
  }
  if (type === SESSION_MESSAGE_TYPES.END) {
    if (data.outcome !== "finished" && data.outcome !== "abandoned") return null;
    message.outcome = data.outcome;
  }
  return message;
}

// Vérifications côté parent : le message doit venir de l'iframe attendue, de la même origine,
// et porter le profil actif. Aucun message ne peut réattribuer une session à un autre profil.
export function acceptParentSessionMessage(event, { iframeWindow, origin, activeProfileId }) {
  if (!event || event.origin !== origin) return null;
  if (!iframeWindow || event.source !== iframeWindow) return null;
  const message = parseSessionMessage(event.data);
  if (!message) return null;
  if (message.profileId !== activeProfileId) return null;
  return message;
}

// Vérifications côté iframe : le message doit venir du parent, de la même origine, pour SON profil.
export function acceptGameSessionMessage(event, { parentWindow, origin, profileId, gameActive = false, lastStartId = null }) {
  if (!event || event.origin !== origin) return null;
  if (!parentWindow || event.source !== parentWindow) return null;
  const message = parseSessionMessage(event.data);
  if (!message) return null;
  if (message.profileId !== profileId) return null;
  if (gameActive && (message.type === SESSION_MESSAGE_TYPES.START || message.type === SESSION_MESSAGE_TYPES.RESUME)) return null;
  if (message.type === SESSION_MESSAGE_TYPES.START && message.startId === lastStartId) return null;
  return message;
}

// Horodatage comparable d'une session persistée (formats historiques pausedAt acceptés).
export function sessionStamp(session) {
  if (!isRecord(session)) return "";
  const value = session.updatedAt || session.pausedAt || session.clearedAt || "";
  // Date.parse normalise certaines dates impossibles (ex. 31 février) : les refuser.
  if (!isValidTimestamp(value)) return "";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "";
}

export function isClearedSession(session) {
  return isRecord(session) && (session.status === "cleared" || typeof session.clearedAt === "string");
}
