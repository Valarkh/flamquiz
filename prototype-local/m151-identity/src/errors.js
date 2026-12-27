export class IdentityError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'IdentityError';
    this.code = code;
  }
}

export function fail(code, message) {
  throw new IdentityError(code, message);
}

export function requireCondition(condition, code, message) {
  if (!condition) fail(code, message);
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
