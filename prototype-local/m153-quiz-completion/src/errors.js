export class M153Error extends Error {
  constructor(code, message, { retryable = false, details = undefined } = {}) {
    super(message);
    this.name = 'M153Error';
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

export function fail(code, message, options = {}) {
  throw new M153Error(code, message, options);
}

export function requireCondition(condition, code, message, options = {}) {
  if (!condition) fail(code, message, options);
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}
