export class PrototypeError extends Error {
  constructor(code, status = 400, retryable = false) {
    super(code);
    this.name = 'PrototypeError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}
