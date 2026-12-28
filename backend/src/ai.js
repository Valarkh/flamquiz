import { HttpError, assert } from './http.js';
const SUBJECTS = new Set(['Maths', 'Français', 'Histoire', 'Géographie', 'Sciences', 'Anglais', 'Autres']);
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function parseImage(value) {
  assert(typeof value === 'string', 400, 'AI_IMAGE_INVALID', 'image must be a data URL');
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(value);
  assert(match && IMAGE_TYPES.has(match[1]), 400, 'AI_IMAGE_INVALID', 'image format is not supported');
  const bytes = Buffer.from(match[2], 'base64');
  assert(bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES, 413, 'AI_IMAGE_TOO_LARGE', 'image exceeds the size limit');
  return { mediaType: match[1], data: match[2] };
}
function validateQuiz(value) {
  assert(value && typeof value === 'object' && !Array.isArray(value), 502, 'AI_RESPONSE_INVALID', 'AI response must be an object');
  const title = typeof value.title === 'string' ? value.title.trim().slice(0, 120) : '';
  const subject = SUBJECTS.has(value.subject) ? value.subject : 'Autres';
  assert(title.length > 0, 502, 'AI_RESPONSE_INVALID', 'AI response title is missing');
  assert(Array.isArray(value.questions), 502, 'AI_RESPONSE_INVALID', 'AI response questions are missing');
  if (value.questions.length === 0) return { title, subject, questions: [] };
  assert(value.questions.length === 8, 502, 'AI_RESPONSE_INVALID', 'AI response must contain exactly eight questions');
  const questions = value.questions.map((question, index) => {
    assert(question && typeof question === 'object' && !Array.isArray(question), 502, 'AI_RESPONSE_INVALID', 'question ' + (index + 1) + ' is invalid');
    const q = typeof question.q === 'string' ? question.q.trim().slice(0, 600) : '';
    const choices = Array.isArray(question.choices) ? question.choices.map(item => typeof item === 'string' ? item.trim().slice(0, 240) : '') : [];
    const answer = question.answer;
    const why = typeof question.why === 'string' ? question.why.trim().slice(0, 600) : '';
    const tip = typeof question.tip === 'string' ? question.tip.trim().slice(0, 400) : '';
    assert(q && why && tip, 502, 'AI_RESPONSE_INVALID', 'question ' + (index + 1) + ' is incomplete');
    assert(choices.length >= 3 && choices.length <= 4 && choices.every(Boolean), 502, 'AI_RESPONSE_INVALID', 'question ' + (index + 1) + ' choices are invalid');
    assert(new Set(choices.map(choice => choice.normalize('NFC').toLocaleLowerCase('fr-FR'))).size === choices.length, 502, 'AI_RESPONSE_INVALID', 'question ' + (index + 1) + ' has duplicate choices');
    assert(Number.isInteger(answer) && answer >= 0 && answer < choices.length, 502, 'AI_RESPONSE_INVALID', 'question ' + (index + 1) + ' answer index is invalid');
    return { q, choices, answer, why, tip };
  });
  return { title, subject, questions };
}
function extractJson(text) {
  try { return JSON.parse(text); }
  catch { throw new HttpError(502, 'AI_RESPONSE_INVALID', 'AI provider returned invalid JSON'); }
}
export function createQuizGenerator({ provider, apiKey, model, baseUrl, fetchImpl = globalThis.fetch }) {
  return async function generateQuiz({ prompt, images }) {
    assert(typeof prompt === 'string' && prompt.trim().length > 0 && prompt.length <= 12000, 400, 'AI_PROMPT_INVALID', 'quiz prompt is invalid');
    assert(Array.isArray(images) && images.length >= 1 && images.length <= 3, 400, 'AI_IMAGES_INVALID', 'one to three lesson images are required');
    const parsedImages = images.map(parseImage);
    assert(provider === 'anthropic' || provider === 'openai', 503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI provider is not configured');
    assert(typeof apiKey === 'string' && apiKey.length >= 10, 503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI provider credentials are not configured');
    assert(typeof model === 'string' && model.trim().length > 0, 503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI model is not configured');
    assert(typeof fetchImpl === 'function', 503, 'AI_PROVIDER_UNAVAILABLE', 'AI network client is unavailable');
    const system = 'Tu es un assistant pédagogique pour enfants francophones. Analyse uniquement les leçons visibles dans les images. Produis du JSON valide, sans markdown, avec title, subject (Maths, Français, Histoire, Géographie, Sciences, Anglais ou Autres) et exactement 8 questions. Chaque question contient q, choices (3 ou 4 réponses distinctes), answer (indice entier de la bonne réponse), why (explication courte) et tip (astuce courte). N’invente pas de faits absents de la leçon. Si les images sont illisibles ou ne montrent pas une leçon exploitable, renvoie questions:[] avec un titre court.';
    let response, raw;
    try {
      if (provider === 'anthropic') {
        const content = [{ type: 'text', text: prompt }];
        for (const image of parsedImages) content.push({ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } });
        response = await fetchImpl(baseUrl || 'https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, max_tokens: 3500, system, messages: [{ role: 'user', content }] })
        });
        raw = await response.json();
        if (!response.ok) throw new HttpError(502, 'AI_PROVIDER_ERROR', 'AI provider request failed', { retryable: response.status >= 500 || response.status === 429 });
        return validateQuiz(extractJson((raw.content || []).filter(part => part.type === 'text').map(part => part.text).join('\n')));
      }
      const content = [{ type: 'text', text: prompt }];
      for (const image of parsedImages) content.push({ type: 'image_url', image_url: { url: 'data:' + image.mediaType + ';base64,' + image.data } });
      response = await fetchImpl(baseUrl || 'https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + apiKey },
        body: JSON.stringify({ model, temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content }] })
      });
      raw = await response.json();
      if (!response.ok) throw new HttpError(502, 'AI_PROVIDER_ERROR', 'AI provider request failed', { retryable: response.status >= 500 || response.status === 429 });
      return validateQuiz(extractJson(raw.choices && raw.choices[0] && raw.choices[0].message && raw.choices[0].message.content));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(502, 'AI_PROVIDER_UNAVAILABLE', 'AI provider could not be reached', { retryable: true });
    }
  };
}
