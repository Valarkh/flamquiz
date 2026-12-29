const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi;
const JWT = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function redactForEvidence(value) {
  if (typeof value === 'string') {
    return value
      .replace(UUID, '<uuid>')
      .replace(JWT, '<jwt>')
      .replace(EMAIL, '<email>')
      .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_]+/g, '<key>')
      .replace(/Bearer\s+[^\s]+/gi, 'Bearer <redacted>')
      .replace(/postgres(?:ql)?:\/\/[^\s]+/g, '<db-url>');
  }
  if (Array.isArray(value)) return value.map(redactForEvidence);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [redactForEvidence(key), redactForEvidence(item)]));
  }
  return value;
}
