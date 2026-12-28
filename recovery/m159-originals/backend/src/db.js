import postgres from 'postgres';

export const MAX_REVISION = Number.MAX_SAFE_INTEGER;

export function createDatabase(connectionString) {
  return postgres(connectionString, {
    max: 12,
    idle_timeout: 10,
    connect_timeout: 15,
    onnotice: () => {}
  });
}

export function revisionFromClient(value) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    const error = new Error('revision must be a non-negative safe integer number');
    error.code = 'INVALID_OPERATION';
    throw error;
  }
  return value;
}

export function revisionFromDatabase(value) {
  if (typeof value === 'bigint') {
    if (value < 0n || value > BigInt(MAX_REVISION)) throw new Error('database revision outside safe range');
    return Number(value);
  }
  if (typeof value === 'number') return revisionFromClient(value);
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) {
    throw new Error('invalid database revision representation');
  }
  const parsed = BigInt(value);
  if (parsed > BigInt(MAX_REVISION)) throw new Error('database revision outside safe range');
  return Number(parsed);
}

export function revisionSql(value) {
  return revisionFromDatabase(value);
}

export async function withTransaction(sql, callback, { readOnly = false, repeatableRead = false } = {}) {
  return await sql.begin(async (tx) => {
    if (readOnly) await tx`set transaction read only`;
    if (repeatableRead) await tx`set transaction isolation level repeatable read`;
    return await callback(tx);
  });
}
