import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const postgresModule = require('postgres');
const postgres = postgresModule.default || postgresModule;
const databaseUrl = process.env.DATABASE_URL;
const url = process.env.SUPABASE_URL;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
for (const [name, value, protocols] of [
  ['DATABASE_URL', databaseUrl, ['postgres:', 'postgresql:']],
  ['SUPABASE_URL', url, ['http:', 'https:']]
]) {
  if (!value || !protocols.includes(new URL(value).protocol) || !['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname)) {
    throw new Error(`${name} must target a loopback service`);
  }
}
if (!publishable) throw new Error('SUPABASE_PUBLISHABLE_KEY is required');
const hash = value => value ? createHash('sha256').update(String(value)).digest('hex').slice(0, 16) : null;
const sql = postgres(databaseUrl, { max: 1 });
try {
  const settingsResponse = await fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, { headers: { apikey: publishable } });
  const settings = await settingsResponse.json();
  const columns = {};
  for (const table of ['refresh_tokens', 'sessions', 'users']) {
    const rows = await sql`select column_name from information_schema.columns where table_schema = 'auth' and table_name = ${table} order by ordinal_position`;
    columns[table] = rows.map(row => row.column_name);
  }
  const tokens = await sql`select id, user_id, revoked, created_at, updated_at, parent, session_id from auth.refresh_tokens order by created_at desc limit 20`;
  const sessions = await sql`select id, user_id, created_at, updated_at, refreshed_at, refresh_token_counter, ip, user_agent, tag, scopes from auth.sessions order by created_at desc limit 15`;
  const userStates = await sql`select is_anonymous, (email_confirmed_at is not null) as email_confirmed, count(*)::int as count from auth.users group by is_anonymous, (email_confirmed_at is not null) order by is_anonymous, email_confirmed`;
  console.log(JSON.stringify({
    settings: {
      http: settingsResponse.status,
      mailerAutoconfirm: settings.mailer_autoconfirm,
      disableSignup: settings.disable_signup,
      externalProviders: settings.external ? Object.keys(settings.external).filter(key => settings.external[key]) : []
    },
    columns,
    userStates: userStates.map(row => ({ isAnonymous: row.is_anonymous, emailConfirmed: row.email_confirmed, count: row.count })),
    refreshTokens: tokens.map(row => ({
      idHash: hash(row.id),
      userHash: hash(row.user_id),
      revoked: row.revoked,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      parentPresent: Boolean(row.parent),
      sessionHash: hash(row.session_id)
    })),
    sessions: sessions.map(row => ({
      idHash: hash(row.id),
      userHash: hash(row.user_id),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      refreshedAt: row.refreshed_at,
      refreshTokenCounterPresent: row.refresh_token_counter !== null,
      ipPresent: Boolean(row.ip),
      ipLoopback: row.ip === '127.0.0.1' || row.ip === '::1' || row.ip === '::ffff:127.0.0.1',
      userAgentPresent: Boolean(row.user_agent),
      tagPresent: Boolean(row.tag),
      scopesPresent: Boolean(row.scopes)
    }))
  }, null, 2));
} finally {
  await sql.end();
}
