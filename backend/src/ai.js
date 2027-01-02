// M168 — Génération IA : validation réelle des images, erreurs canoniques normalisées,
// timeout serveur borné et annulation distinguée. Aucun retry automatique (zéro par défaut).
// Confidentialité : les messages d'erreur ne contiennent jamais de corps fournisseur, de clé,
// d'image ou de prompt. Seuls des codes stables sont exposés.
import { createHash } from 'node:crypto';
import { HttpError, assert } from './http.js';
import { isValidQuizForStart } from '../../runtime/src/session-protocol.js';
import { CONTENT_PRODUCTION_VERSION } from '../../runtime/src/content-classification.js';

const SUBJECTS = new Set(['Maths', 'Français', 'Histoire', 'Géographie', 'Sciences', 'Anglais', 'Autres']);
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_IMAGE_BASE64_CHARS = 4 * Math.ceil(MAX_IMAGE_BYTES / 3);
// Protections techniques anti-décompression (pas des décisions produit) : au-delà, le
// décodage côté fournisseur pourrait consommer une mémoire excessive.
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_DIMENSION = 12_000;
export const DEFAULT_AI_TIMEOUT_MS = 60_000;

function fail(status, code, message, options = {}) {
  throw new HttpError(status, code, message, options);
}

function readUInt16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1];
}
function readUInt32BE(bytes, offset) {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}
function readUInt24LE(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}
function readUInt32LE(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

// Dimensions réelles décodées depuis les en-têtes (pas le type déclaré). Retourne null si le
// format ne permet pas une lecture fiable : la limite d'octets reste alors le seul garde-fou.
function imageDimensions(mediaType, bytes) {
  if (mediaType === 'image/png') {
    if (bytes.length < 24) return null;
    return { width: readUInt32BE(bytes, 16), height: readUInt32BE(bytes, 20) };
  }
  if (mediaType === 'image/jpeg') {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
      const length = readUInt16BE(bytes, offset + 2);
      if (length < 2) return null;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { width: readUInt16BE(bytes, offset + 7), height: readUInt16BE(bytes, offset + 5) };
      }
      offset += 2 + length;
    }
    return null;
  }
  // WebP : VP8X (étendu) et VP8L (sans perte) portent des dimensions lisibles simplement.
  const chunk = bytes.toString('latin1', 12, 16);
  if (chunk === 'VP8X' && bytes.length >= 30) {
    return { width: readUInt24LE(bytes, 24) + 1, height: readUInt24LE(bytes, 27) + 1 };
  }
  if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
    const bits = readUInt32LE(bytes, 21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function hasValidMagicBytes(mediaType, bytes) {
  if (mediaType === 'image/png') {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (mediaType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  return bytes.length >= 12 && bytes.toString('latin1', 0, 4) === 'RIFF'
    && bytes.toString('latin1', 8, 12) === 'WEBP';
}

function parseImage(value) {
  assert(typeof value === 'string', 400, 'AI_IMAGE_INVALID', 'image must be a data URL');
  assert(value.length <= 23 + MAX_IMAGE_BASE64_CHARS, 413, 'AI_IMAGE_TOO_LARGE', 'image exceeds the size limit');
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(value);
  assert(match && IMAGE_TYPES.has(match[1]), 400, 'AI_IMAGE_INVALID', 'image format is not supported');
  let bytes;
  try { bytes = Buffer.from(match[2], 'base64'); }
  catch { fail(400, 'AI_IMAGE_INVALID', 'image base64 is malformed'); }
  assert(bytes.toString('base64') === match[2], 400, 'AI_IMAGE_INVALID', 'image base64 is not canonical');
  assert(bytes.length > 0, 400, 'AI_IMAGE_INVALID', 'image is empty');
  assert(bytes.length <= MAX_IMAGE_BYTES, 413, 'AI_IMAGE_TOO_LARGE', 'image exceeds the size limit');
  // M168 — le type réel est vérifié par les octets, pas seulement par le MIME déclaré.
  assert(hasValidMagicBytes(match[1], bytes), 400, 'AI_IMAGE_INVALID', 'image content does not match its declared type');
  const dimensions = imageDimensions(match[1], bytes);
  if (dimensions) {
    const { width, height } = dimensions;
    assert(width > 0 && height > 0 && width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION,
      400, 'AI_IMAGE_INVALID', 'image dimensions are invalid');
    assert(width * height <= MAX_IMAGE_PIXELS, 413, 'AI_IMAGE_TOO_LARGE', 'image pixel count exceeds the limit');
  }
  return { mediaType: match[1], data: match[2], bytes: bytes.length, width: dimensions?.width ?? null, height: dimensions?.height ?? null, sha256: createHash('sha256').update(bytes).digest('hex') };
}

export function parseImages(images) {
  assert(Array.isArray(images) && images.length >= 1 && images.length <= 3, 400, 'AI_IMAGES_INVALID', 'one to three lesson images are required');
  return images.map(parseImage);
}

function numericChoiceValue(value) {
  const raw = String(value).normalize('NFC').replace(/−/g, '-').replace(/,/g, '.').trim();
  if (!raw) return null;

  const vulgarFractions = {
    '¼': 0.25, '½': 0.5, '¾': 0.75,
    '⅐': 1 / 7, '⅑': 1 / 9, '⅒': 0.1,
    '⅓': 1 / 3, '⅔': 2 / 3,
    '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8,
    '⅙': 1 / 6, '⅚': 5 / 6,
    '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875
  };
  if (Object.hasOwn(vulgarFractions, raw)) return vulgarFractions[raw];

  const mixedVulgar = raw.match(/^([+-]?\d+)\s*([¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/);
  if (mixedVulgar) {
    const whole = Number(mixedVulgar[1]);
    const fraction = vulgarFractions[mixedVulgar[2]];
    return whole < 0 || mixedVulgar[1].startsWith('-') ? whole - fraction : whole + fraction;
  }

  const mixed = raw.match(/^([+-]?\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const numerator = Number(mixed[2]);
    const denominator = Number(mixed[3]);
    if (!denominator || !Number.isFinite(whole + numerator / denominator)) return null;
    return whole < 0 ? whole - numerator / denominator : whole + numerator / denominator;
  }

  const fraction = raw.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const numerator = Number(fraction[1]);
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    const result = numerator / denominator;
    return Number.isFinite(result) ? result : null;
  }

  const text = raw.replace(/\s+/g, '');
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) {
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }
  const match = text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:×|x|\*)10(?:\^([+-]?\d+)|([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+))?$/i);
  if (!match) return null;
  const digits = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-' };
  const coefficient = Number(match[1]);
  const exponent = match[2] !== undefined ? Number(match[2]) : match[3] ? Number([...match[3]].map(character => digits[character]).join('')) : 1;
  if (!Number.isFinite(coefficient) || !Number.isFinite(exponent)) return null;
  const result = coefficient * 10 ** exponent;
  return Number.isFinite(result) ? result : null;
}

// M168 — miroir exact de choixEquivalents côté jeu historique : deux choix numériquement
// équivalents ('10' et '10.0') rendraient le quiz invalide à l'affichage. Le serveur refuse
// donc ces doublons AVANT publication, pas seulement les doublons de texte.
function choicesEquivalent(left, right) {
  const leftNumber = numericChoiceValue(left);
  const rightNumber = numericChoiceValue(right);
  if (leftNumber !== null && rightNumber !== null) return Math.abs(leftNumber - rightNumber) <= 1e-9 * Math.max(1, Math.abs(leftNumber), Math.abs(rightNumber));
  return normalizeQuestionText(left) === normalizeQuestionText(right);
}

function normalizeQuestionText(value) {
  return value.normalize('NFC').toLocaleLowerCase('fr-FR').replace(/\s+/g, ' ').trim();
}

const AI_OPTIONAL_QUESTION_FIELDS = [
  'questionId', 'questionVersion', 'mediaRequired', 'media', 'feedbackByChoice',
  'transferCheck', 'sourceRefs', 'provenance', 'interaction'
];
const AI_PEDAGOGICAL_FIELDS = [
  'questionId', 'questionVersion', 'mediaRequired', 'media', 'feedbackByChoice',
  'transferCheck', 'sourceRefs', 'provenance'
];
const DEFAULT_SIMPLE_CLASSIFICATION = Object.freeze({
  level: 'SIMPLE',
  justification: 'Question textuelle sans média ni manipulation : format SIMPLE appliqué par défaut.'
});

function cloneAiValue(value) {
  return JSON.parse(JSON.stringify(value));
}

function validateQuiz(value, expectedQuestionCount = null) {
  assert(value && typeof value === 'object' && !Array.isArray(value), 502, 'AI_RESPONSE_INVALID', 'AI response must be an object');
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const subject = SUBJECTS.has(value.subject) ? value.subject : 'Autres';
  assert(title.length > 0, 502, 'AI_QUIZ_INVALID', 'AI response title is missing');
  assert(title.length <= 120, 502, 'AI_QUIZ_INVALID', 'AI response title exceeds the length limit');
  assert(Array.isArray(value.questions), 502, 'AI_RESPONSE_INVALID', 'AI response questions are missing');
  if (value.questions.length === 0) return { title, subject, questions: [] };
  if (expectedQuestionCount !== null) {
    assert(value.questions.length === expectedQuestionCount, 502, 'AI_QUIZ_INVALID', `AI response must contain exactly ${expectedQuestionCount} questions`);
  } else {
    assert(value.questions.length >= 1 && value.questions.length <= 8, 502, 'AI_QUIZ_INVALID', 'AI response must contain between one and eight questions');
  }
  const seenQuestions = new Set();
  const questions = value.questions.map((question, index) => {
    assert(question && typeof question === 'object' && !Array.isArray(question), 502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' is invalid');
    const q = typeof question.q === 'string' ? question.q.trim() : '';
    const choices = Array.isArray(question.choices) ? question.choices.map(item => typeof item === 'string' ? item.trim() : '') : [];
    const answer = question.answer;
    const why = typeof question.why === 'string' ? question.why.trim() : '';
    const tip = typeof question.tip === 'string' ? question.tip.trim() : '';
    assert(q && why && tip, 502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' is incomplete');
    assert(q.length <= 600 && why.length <= 600 && tip.length <= 400,
      502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' text exceeds a length limit');
    assert(choices.every(choice => choice.length <= 240),
      502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' choice exceeds a length limit');
    assert(choices.length >= 3 && choices.length <= 4 && choices.every(Boolean), 502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' choices are invalid (type=' + (Array.isArray(question.choices) ? 'array' : typeof question.choices) + ', count=' + choices.length + ', empty=' + choices.filter(choice => !choice).length + ')');
    for (let left = 0; left < choices.length; left++) {
      for (let right = left + 1; right < choices.length; right++) {
        assert(!choicesEquivalent(choices[left], choices[right]), 502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' has equivalent choices');
      }
    }
    assert(Number.isInteger(answer) && answer >= 0 && answer < choices.length, 502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' answer index is invalid');
    const key = normalizeQuestionText(q);
    assert(!seenQuestions.has(key), 502, 'AI_QUIZ_INVALID', 'question ' + (index + 1) + ' duplicates another question');
    seenQuestions.add(key);
    const normalized = { q, choices, answer, why, tip };
    for (const field of AI_OPTIONAL_QUESTION_FIELDS) {
      if (question[field] !== undefined) normalized[field] = cloneAiValue(question[field]);
    }
    normalized.contentClassification = question.contentClassification === undefined
      ? { ...DEFAULT_SIMPLE_CLASSIFICATION }
      : cloneAiValue(question.contentClassification);
    return normalized;
  });
  const pedagogical = questions.some(question => AI_PEDAGOGICAL_FIELDS.some(field => question[field] !== undefined));
  const candidate = {
    title,
    subject,
    contentProductionVersion: CONTENT_PRODUCTION_VERSION,
    ...(pedagogical ? { pedagogicalContractVersion: 1 } : {}),
    questions: questions.map((question, index) => ({
      ...question,
      choiceIds: question.choices.map((_choice, choiceIndex) => `q${index + 1}-c${choiceIndex + 1}`)
    }))
  };
  assert(isValidQuizForStart(candidate), 502, 'AI_QUIZ_INVALID', 'AI question classification or pedagogical contract is invalid');
  return { title, subject, questions };
}

const MAX_PROVIDER_RESPONSE_BYTES = 1024 * 1024;

async function readProviderJson(response) {
  const declaredLength = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_PROVIDER_RESPONSE_BYTES) {
    fail(502, 'AI_RESPONSE_INVALID', 'AI provider response exceeds the size limit');
  }

  if (response.body?.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        total += chunk.length;
        if (total > MAX_PROVIDER_RESPONSE_BYTES) {
          try { await reader.cancel(); } catch {}
          fail(502, 'AI_RESPONSE_INVALID', 'AI provider response exceeds the size limit');
        }
        chunks.push(chunk);
      }
    } finally {
      reader.releaseLock();
    }
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, total)));
    } catch {
      fail(502, 'AI_RESPONSE_INVALID', 'AI provider returned an unreadable response');
    }
  }

  try {
    const value = await response.json();
    const encoded = JSON.stringify(value);
    assert(Buffer.byteLength(encoded, 'utf8') <= MAX_PROVIDER_RESPONSE_BYTES,
      502, 'AI_RESPONSE_INVALID', 'AI provider response exceeds the size limit');
    return value;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    fail(502, 'AI_RESPONSE_INVALID', 'AI provider returned an unreadable response');
  }
}

function extractJson(text) {
  if (typeof text !== 'string' || !text.trim()) {
    fail(502, 'AI_RESPONSE_INVALID', 'AI provider returned an empty response');
  }
  try { return JSON.parse(text); }
  catch { fail(502, 'AI_RESPONSE_INVALID', 'AI provider returned invalid JSON'); }
}

function parseRetryAfter(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(Math.floor(seconds), 300);
}

// Erreur fournisseur normalisée : code canonique stable, statut HTTP, retryable explicite,
// Retry-After borné. Jamais de corps de réponse fournisseur dans le message.
function providerHttpError(response) {
  if (response.status === 429) {
    return new HttpError(429, 'AI_PROVIDER_RATE_LIMITED', 'AI provider rate limit reached', {
      retryable: true,
      details: { retryAfterSeconds: parseRetryAfter(response.headers?.get?.('retry-after')) }
    });
  }
  if (response.status >= 500) {
    return new HttpError(502, 'AI_PROVIDER_UNAVAILABLE', 'AI provider is unavailable', { retryable: true });
  }
  return new HttpError(502, 'AI_PROVIDER_UNAVAILABLE', 'AI provider rejected the request', { retryable: false });
}

function usageFrom(provider, raw) {
  const usage = raw && typeof raw === 'object' ? raw.usage : null;
  if (!usage || typeof usage !== 'object') return null;
  const inputTokens = Number(usage.input_tokens ?? usage.prompt_tokens);
  const outputTokens = Number(usage.output_tokens ?? usage.completion_tokens);
  if (!Number.isSafeInteger(inputTokens) && !Number.isSafeInteger(outputTokens)) return null;
  return {
    inputTokens: Number.isSafeInteger(inputTokens) && inputTokens >= 0 ? inputTokens : null,
    outputTokens: Number.isSafeInteger(outputTokens) && outputTokens >= 0 ? outputTokens : null
  };
}

// Supported direct providers: Anthropic, OpenAI (legacy/alternate), and Mistral (primary).
export function assertProviderConfigured({ provider, apiKey, model } = {}) {
  assert(provider === 'anthropic' || provider === 'openai' || provider === 'mistral', 503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI provider is not configured');
  assert(typeof apiKey === 'string' && apiKey.length >= 10, 503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI provider credentials are not configured');
  assert(typeof model === 'string' && model.trim().length > 0, 503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI model is not configured');
}

function buildSystemPrompt(expectedQuestionCount, variant = 'current') {
  const currentQuestionContract = expectedQuestionCount === 8
    ? 'Produis exactement 8 questions publiables et justifiées par la source, sans en ajouter ni en retirer.'
    : 'Produis entre 1 et 8 questions publiables, en adaptant leur nombre à la quantité de contenu réellement exploitable et à la qualité des questions possibles : une petite leçon peut donner un quiz court. Ne complète jamais artificiellement pour atteindre 8 et écarte toute question dont la réponse ne peut pas être justifiée par la source.';
  const compactQuestionContract = expectedQuestionCount === 8
    ? 'Produis exactement 8 questions publiables, justifiées par la source.'
    : 'Produis 1 à 8 questions publiables selon la matière réellement exploitable ; ne complète pas artificiellement et écarte toute question non justifiable.';
  if (variant === 'compact') {
    return 'Assistant pédagogique pour enfants francophones. Utilise uniquement la leçon visible dans les images ou le texte fourni. Réponds en JSON strict sans markdown : title non vide, subject exactement Maths, Français, Histoire, Géographie, Sciences, Anglais ou Autres, questions tableau. '
      + compactQuestionContract
      + ' Chaque question : q, choices (exactement 4 chaînes non vides, distinctes, plausibles), answer (indice 0–3), why et tip courts, contentClassification {level: SIMPLE|VISUEL|INTERACTIF, justification courte}. SIMPLE par défaut, sans média ni appel supplémentaire. VISUEL seulement avec un média PNG/SVG utile, accessible et conforme à M177 dans la même réponse. INTERACTIF seulement avec kind physical-manipulation, instruction et benefit identifiables ; aucune animation inventée. transferCheck seulement si un transfert distinct est utile. sourceRefs et provenance vérifiables si M177 est utilisé. Aucun fait absent de la source. En révision : questions SIMPLE indépendantes, sans recopier les questions sources. Source illisible/inexploitable : title court non vide, subject canonique, questions:[]. '
      + 'Vérifie les 4 choix distincts, answer entier 0–3 et la présence de title/subject/questions. Chaque tip doit être exact, spécifique à la question, cohérent avec why et vérifiable depuis l’énoncé et la réponse. Évite les règles générales non démontrées et toute confusion sujet/verbe ou personne/terminaison. En cas de doute, donne une consigne neutre et sûre.';
  }
  if (variant === 'grounded') {
    return buildSystemPrompt(expectedQuestionCount, 'current')
      + ' Contrôle renforcé de fidélité aux supports : pour toute question issue d’un tableau, nomme explicitement la ligne, la ville, la catégorie ou l’objet comparé ; ne dis jamais « cette ville », « cette catégorie » ou « cette valeur » si le référent n’a pas été nommé dans la question. Vérifie que chaque valeur et chaque unité correspondent à la bonne ligne et à la bonne colonne. Pour tout schéma, cycle ou processus, respecte strictement l’ordre des flèches et les relations cause-effet indiquées ; ne transforme pas une étape en réponse à une question qui demande une autre étape. Une condensation est un processus, les nuages sont le résultat : distingue le phénomène de ce qu’il produit. Ne demande jamais ce que « forment les nuages » si la source dit que la condensation forme les nuages. Si le support ne permet pas de désigner un référent ou une relation sans ambiguïté, choisis une autre question. Avant réponse, relis chaque question seule : un enfant doit pouvoir identifier exactement l’objet demandé sans deviner le contexte.';
  }
  return 'Tu es un assistant pédagogique pour enfants francophones. Analyse uniquement les leçons visibles dans les images ou la leçon textuelle explicitement fournie. Produis du JSON valide, sans markdown, avec title (toujours présent, même si questions est vide), subject (toujours présent et exactement une des valeurs Maths, Français, Histoire, Géographie, Sciences, Anglais ou Autres) et questions (toujours un tableau). ' + currentQuestionContract + ' Chaque question contient q, choices (exactement 4 chaînes non vides, distinctes et plausibles), answer (indice entier 0 à 3 de la bonne réponse), why (explication courte), tip (astuce courte) et contentClassification avec level SIMPLE, VISUEL ou INTERACTIF et une justification pédagogique courte. SIMPLE est le défaut : aucun média ni appel supplémentaire. VISUEL exige un média PNG ou SVG utile, accessible et conforme au contrat M177 dans la même réponse. INTERACTIF exige interaction avec kind physical-manipulation, instruction et benefit identifiables ; n’invente aucune animation. Ajoute transferCheck seulement lorsqu’un transfert distinct est utile, ainsi que sourceRefs et provenance vérifiables lorsque le contrat M177 est utilisé. Ne génère aucun média par un appel séparé et n’invente pas de faits absents de la leçon. Pour une révision, produis uniquement des questions SIMPLE indépendantes sans recopier les questions sources. Si les images sont illisibles, ne montrent pas une leçon exploitable ou ne permettent aucune question fiable, renvoie obligatoirement un objet complet avec title court non vide, subject canonique et questions:[]. N’omets jamais title ni subject. Avant de répondre, vérifie que chaque question possède exactement quatre choix textuels distincts, que answer est un entier entre 0 et 3, et que title, subject et questions sont toujours présents. Pour chaque tip, donne une méthode courte, exacte et directement applicable à cette question précise ; vérifie-la à partir de l’énoncé et de la bonne réponse. N’invente pas de règle générale à partir d’un seul exemple, ne confonds jamais le sujet avec le verbe ni une personne grammaticale avec une terminaison. Si une astuce spécifique risque d’être ambiguë ou fausse, préfère une consigne neutre et sûre qui aide à trouver la réponse sans ajouter de règle. L’astuce doit rester cohérente avec why et ne jamais contredire le contenu fourni.';
}

export function createQuizGenerator({ provider, apiKey, model, baseUrl, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_AI_TIMEOUT_MS, systemPromptVariant = 'current' }) {
  return async function generateQuiz({ prompt, images, parsedImages, expectedQuestionCount = null, signal } = {}) {
    assert(typeof prompt === 'string' && prompt.trim().length > 0 && prompt.length <= 12000, 400, 'AI_PROMPT_INVALID', 'quiz prompt is invalid');
    assert(expectedQuestionCount === null || expectedQuestionCount === 8, 400, 'AI_QUESTION_COUNT_INVALID', 'expectedQuestionCount must be 8 when provided');
    const parsed = parsedImages || parseImages(images);
    assertProviderConfigured({ provider, apiKey, model });
    assert(typeof fetchImpl === 'function', 503, 'AI_PROVIDER_UNAVAILABLE', 'AI network client is unavailable');
    const system = buildSystemPrompt(expectedQuestionCount, systemPromptVariant);

    // M168 — timeout serveur borné + annulation client distinguée. L'abandon du navigateur ne
    // prouve pas l'arrêt du fournisseur : la route marque alors l'opération `outcome_unknown`.
    const controller = new AbortController();
    let clientAborted = false;
    const onClientAbort = () => { clientAborted = true; controller.abort(); };
    if (signal) {
      if (signal.aborted) onClientAbort();
      else signal.addEventListener('abort', onClientAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(), Math.max(1000, Number(timeoutMs) || DEFAULT_AI_TIMEOUT_MS));
    let response, raw;
    try {
      const common = { method: 'POST', signal: controller.signal };
      if (provider === 'anthropic') {
        const content = [{ type: 'text', text: prompt }];
        for (const image of parsed) content.push({ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } });
        response = await fetchImpl(baseUrl || 'https://api.anthropic.com/v1/messages', {
          ...common,
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, max_tokens: 3500, system, messages: [{ role: 'user', content }] })
        });
      } else {
        const content = [{ type: 'text', text: prompt }];
        for (const image of parsed) {
          const imageDataUrl = 'data:' + image.mediaType + ';base64,' + image.data;
          // Mistral's Chat Completions schema takes image_url as a string; OpenAI uses { url }.
          content.push(provider === 'mistral'
            ? { type: 'image_url', image_url: imageDataUrl }
            : { type: 'image_url', image_url: { url: imageDataUrl } });
        }
        response = await fetchImpl(baseUrl || (provider === 'mistral' ? 'https://api.eu.mistral.ai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions'), {
          ...common,
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + apiKey },
          body: JSON.stringify({ model, ...(model === 'gpt-6-luna' ? { reasoning_effort: 'none' } : {}), temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content }] })
        });
      }
      if (!response.ok) throw providerHttpError(response);
      raw = await readProviderJson(response);
      const text = provider === 'anthropic'
        ? (Array.isArray(raw?.content)
          ? raw.content.filter(part => part && part.type === 'text' && typeof part.text === 'string').map(part => part.text).join('\n')
          : null)
        : raw?.choices?.[0]?.message?.content;
      const termination = provider === 'anthropic' ? raw?.stop_reason : raw?.choices?.[0]?.finish_reason;
      if (termination === 'max_tokens' || termination === 'length' || termination === 'content_filter' || termination === 'refusal') {
        fail(502, 'AI_RESPONSE_INVALID', 'AI provider did not complete an acceptable quiz response');
      }
      const quiz = validateQuiz(extractJson(text), expectedQuestionCount);
      return { ...quiz, usage: usageFrom(provider, raw), images: parsed.map(image => ({ mediaType: image.mediaType, bytes: image.bytes, width: image.width, height: image.height })) };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (controller.signal.aborted) {
        if (clientAborted) throw new HttpError(499, 'AI_REQUEST_ABORTED', 'client aborted the generation request', { retryable: false });
        throw new HttpError(504, 'AI_PROVIDER_TIMEOUT', 'AI provider timed out', { retryable: true });
      }
      throw new HttpError(502, 'AI_PROVIDER_UNAVAILABLE', 'AI provider could not be reached', { retryable: true });
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onClientAbort);
    }
  };
}
