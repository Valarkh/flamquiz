import { PrototypeError } from './errors.js';

export function timestamp() {
  return new Date().toISOString();
}

export function newId(prefix) {
  return `${prefix}${crypto.randomUUID()}`;
}

export async function first(db, sql, params = []) {
  return await db.prepare(sql).bind(...params).first() ?? null;
}

export async function all(db, sql, params = []) {
  const result = await db.prepare(sql).bind(...params).all();
  return result.results ?? [];
}

export async function run(db, sql, params = []) {
  return await db.prepare(sql).bind(...params).run();
}

export function parseJson(raw, code = 'invalid_json') {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    throw new PrototypeError(code);
  }
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
