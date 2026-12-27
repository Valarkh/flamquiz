import { PrototypeError } from './errors.mjs';

function text(value, code) {
  if (typeof value !== 'string' || value.length === 0) throw new PrototypeError(code, 422);
  return value;
}

export function validatePseudonym(value) {
  return text(value, 'invalid_pseudonym');
}

export function validateAvatar(value) {
  return text(value, 'invalid_avatar');
}

export function validateClassName(value) {
  return text(value, 'invalid_class_name');
}
