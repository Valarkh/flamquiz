import { createApp } from './app.js';
import { createDatabase } from './db.js';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DATABASE_URL'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

const sql = createDatabase(process.env.DATABASE_URL);
const { server } = createApp({
  sql,
  supabaseUrl: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  rewardTimeZone: process.env.REWARD_TIME_ZONE || 'Europe/Paris',
  pinPepper: process.env.PIN_PEPPER || '',
  aiConfig: {
    provider: process.env.AI_PROVIDER,
    apiKey: process.env.AI_API_KEY,
    model: process.env.AI_MODEL,
    baseUrl: process.env.AI_BASE_URL
  }
});
const port = Number(process.env.PORT || 43229);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT is invalid');

server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  console.log(JSON.stringify({ ok: true, host: '127.0.0.1', port: address.port }));
});

async function shutdown() {
  server.close(async () => {
    await sql.end();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
