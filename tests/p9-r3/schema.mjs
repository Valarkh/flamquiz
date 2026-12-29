import { createHash } from 'node:crypto';

export const TABLE_SCOPES = Object.freeze([
  { schema: 'auth', table: 'users', scope: 'account', columns: ['id'], required: true },
  { schema: 'auth', table: 'identities', scope: 'account', columns: ['user_id'], required: true },
  { schema: 'auth', table: 'sessions', scope: 'account', columns: ['user_id'], required: true },
  { schema: 'auth', table: 'refresh_tokens', scope: 'account', columns: ['user_id'], required: true },
  { schema: 'auth', table: 'mfa_factors', scope: 'account', columns: ['user_id'], required: false },
  { schema: 'auth', table: 'one_time_tokens', scope: 'account', columns: ['user_id'], required: false },
  { schema: 'flamquiz', table: 'parent_accounts', scope: 'account', columns: ['account_id'], required: true },
  { schema: 'flamquiz', table: 'account_identities', scope: 'account', columns: ['account_id'], required: true },
  { schema: 'flamquiz', table: 'families', scope: 'account', columns: ['owner_account_id'], required: true },
  { schema: 'flamquiz', table: 'family_aggregates', scope: 'family', columns: ['family_id'], required: true },
  { schema: 'flamquiz', table: 'profiles', scope: 'family', columns: ['family_id'], required: true },
  { schema: 'flamquiz', table: 'profile_aggregates', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'devices', scope: 'account', columns: ['account_id'], required: true },
  { schema: 'flamquiz', table: 'session_devices', scope: 'account', columns: ['account_id'], required: true },
  { schema: 'flamquiz', table: 'quiz_versions', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'operations', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'attempts', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'reward_events', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'receipts', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'conflicts', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'profile_documents', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'profile_pin_credentials', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'profile_pin_devices', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'profile_badges', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'ai_generations', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'profile_ai_usage', scope: 'profile', columns: ['family_id', 'profile_id'], required: true },
  { schema: 'flamquiz', table: 'guest_profiles', scope: 'account', columns: ['account_id'], required: true },
  { schema: 'flamquiz', table: 'conversion_intents', scope: 'account', columns: ['account_id'], required: true },
  { schema: 'flamquiz', table: 'guest_ai_allocations', scope: 'account', columns: ['account_id'], required: true }
].map(entry => Object.freeze({ ...entry, columns: Object.freeze(entry.columns) })));

export const FLAMQUIZ_TABLES = Object.freeze(
  TABLE_SCOPES.filter(entry => entry.schema === 'flamquiz').map(entry => entry.table).sort()
);

export function canonicalValue(value) {
  if (value === null) return null;
  if (value === undefined) return { $undefined: true };
  if (value instanceof Date) return { $date: value.toISOString() };
  if (typeof value === 'bigint') return { $bigint: value.toString() };
  if (typeof value === 'number' && !Number.isFinite(value)) return { $number: String(value) };
  if (typeof value !== 'object') return value;
  if (Buffer.isBuffer(value)) return { $buffer: value.toString('base64') };
  if (value instanceof ArrayBuffer) return { $buffer: Buffer.from(value).toString('base64') };
  if (ArrayBuffer.isView(value)) return { $buffer: Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64') };
  if (Array.isArray(value)) return value.map(canonicalValue);
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalValue(value[key])]));
}

export function fingerprint(value) {
  return createHash('sha256').update(JSON.stringify(canonicalValue(value))).digest('hex');
}

export function fingerprintRows(rows) {
  const serialized = rows.map(row => JSON.stringify(canonicalValue(row))).sort();
  return createHash('sha256').update(JSON.stringify(serialized)).digest('hex');
}
