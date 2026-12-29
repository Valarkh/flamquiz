import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DATABASE_URL'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}
const sql = createDatabase(process.env.DATABASE_URL);
const quotaRaw = process.env.AI_QUOTA_LIMIT;
const quotaLimit = quotaRaw === undefined || quotaRaw === '' ? null : Number(quotaRaw);
const app = createApp({
  sql,
  supabaseUrl: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  pinPepper: process.env.PIN_PEPPER || '',
  aiConfig: {
    provider: process.env.AI_PROVIDER,
    apiKey: process.env.AI_API_KEY,
    model: process.env.AI_MODEL,
    baseUrl: process.env.AI_BASE_URL,
    quotaLimit,
    quotaPeriod: process.env.AI_QUOTA_PERIOD || 'all',
    maxConcurrent: Number(process.env.AI_MAX_CONCURRENT || '1')
  }
});
await app.reconcileAiGenerations();
const port = Number(process.env.PORT || 43231);
app.server.listen(port, '127.0.0.1', () => {
  console.log(JSON.stringify({ ok: true, port, p9: app.p9Status }));
});

async function shutdown() {
  app.server.close(async () => {
    await sql.end();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
