export class PrototypeError extends Error {
  constructor(code, status = 400, retryable = false) {
    super(code);
    this.name = 'PrototypeError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function errorBody(error) {
  if (error instanceof PrototypeError) {
    return {
      ok: false,
      code: error.code,
      retryable: error.retryable
    };
  }
  return {
    ok: false,
    code: 'internal_error',
    retryable: true
  };
}

export function errorStatus(error) {
  return error instanceof PrototypeError ? error.status : 500;
}
