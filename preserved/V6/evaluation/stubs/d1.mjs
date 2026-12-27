let identifier = 0;
let clock = 0;

export async function all(db, sql, params = []) {
  const result = await db.prepare(sql).bind(...params).all();
  return result.results ?? [];
}

export async function first(db, sql, params = []) {
  const rows = await all(db, sql, params);
  return rows[0] ?? null;
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function newId(prefix) {
  identifier += 1;
  return `${prefix}m152-${identifier}`;
}

export function parseJson(value) {
  return typeof value === 'string' ? JSON.parse(value) : value;
}

export function timestamp() {
  clock += 1;
  return new Date(Date.UTC(2026, 0, 1, 0, 0, clock)).toISOString();
}

export function resetFakes() {
  identifier = 0;
  clock = 0;
}
