import { PrototypeError } from './errors.mjs';

export function parseDocument(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new PrototypeError('invalid_document', 422);
  }
  return JSON.parse(JSON.stringify(value));
}
