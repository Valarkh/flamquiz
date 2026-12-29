// M164 — Contrat de session de quiz entre le jeu historique (iframe) et le conteneur parent.
// Messages postMessage versionnés, same-origin, vérifiés par source/origin/profileId des deux côtés.
// Ce module est utilisé par le parent (runtime-app) et par les tests L1/L3 ; l'iframe embarque
// un validateur inline équivalent (runtime-app/public/legacy/index.html) car elle est autonome.

export const SESSION_PROTOCOL_VERSION = 1;
export const SESSION_MESSAGE_TYPE_PREFIX = "flamquiz:session:";
export const SESSION_MESSAGE_TYPES = Object.freeze({
  HELLO: "hello",
  STATE: "state",
  SNAPSHOT_REQUEST: "snapshot-request",
  RESUME: "resume",
  END: "end"
});
export const SESSION_STATUSES = Object.freeze(["active", "finished", "abandoned", "cleared"]);

export function sessionMessageType(type) {
  return SESSION_MESSAGE_TYPE_PREFIX + type;
}

export function createSessionMessage(type, profileId, payload = {}) {
  if (!Object.values(SESSION_MESSAGE_TYPES).includes(type)) throw new TypeError("unknown session message type");
  if (typeof profileId !== "string" || !profileId) throw new TypeError("profileId is required");
  return { ...payload, v: SESSION_PROTOCOL_VERSION, type: sessionMessageType(type), profileId };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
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
  if (!questionsValid) return false;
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
  if (type === SESSION_MESSAGE_TYPES.STATE || type === SESSION_MESSAGE_TYPES.RESUME) {
    if (!isValidSessionState(data.state)) return null;
    if (data.state.profileId !== data.profileId) return null;
    message.state = data.state;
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
export function acceptGameSessionMessage(event, { parentWindow, origin, profileId }) {
  if (!event || event.origin !== origin) return null;
  if (!parentWindow || event.source !== parentWindow) return null;
  const message = parseSessionMessage(event.data);
  if (!message) return null;
  if (message.profileId !== profileId) return null;
  return message;
}

// Horodatage comparable d'une session persistée (formats historiques pausedAt acceptés).
export function sessionStamp(session) {
  if (!isRecord(session)) return "";
  const value = session.updatedAt || session.pausedAt || session.clearedAt || "";
  // Réutiliser la validation stricte : Date.parse normalise certaines dates impossibles
  // (par exemple le 31 février) au lieu de les rejeter.
  if (!isValidTimestamp(value)) return "";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "";
}

export function isClearedSession(session) {
  return isRecord(session) && (session.status === "cleared" || typeof session.clearedAt === "string");
}
