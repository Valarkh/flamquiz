import { createApp } from './app.js';
import { createDatabase } from './db.js';
import { createDecisionEngine } from './p9-decision-engine.js';
import { createPostgresDecisionRepository } from './p9-postgres-repository.js';
import { assertP9AuthHookSecrets, createP9AuthorizationService } from './p9-authorization.js';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DATABASE_URL', 'P9_AUTH_HOOK_SECRET'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

const sql = createDatabase(process.env.DATABASE_URL);
assertP9AuthHookSecrets(process.env.P9_AUTH_HOOK_SECRET);
const p9Repository = createPostgresDecisionRepository({ sql });
const p9Authorization = createP9AuthorizationService({
  engine: createDecisionEngine({ repository: p9Repository }),
  sql,
  repository: p9Repository
});
// M168 — la VALEUR du quota pédagogique est une décision produit : lue depuis la configuration,
// jamais codée en dur. Sans AI_QUOTA_LIMIT, les compteurs sont tenus mais aucun blocage
// n'est appliqué (comportement antérieur préservé).
const quotaLimitRaw = process.env.AI_QUOTA_LIMIT;
const quotaLimit = quotaLimitRaw === undefined || quotaLimitRaw === '' ? null : Number(quotaLimitRaw);
if (quotaLimit !== null && (!Number.isSafeInteger(quotaLimit) || quotaLimit <= 0)) throw new Error('AI_QUOTA_LIMIT is invalid');
const maxConcurrentRaw = Number(process.env.AI_MAX_CONCURRENT || '1');
if (!Number.isSafeInteger(maxConcurrentRaw) || maxConcurrentRaw <= 0) throw new Error('AI_MAX_CONCURRENT is invalid');
const leaseMs = Number(process.env.AI_GENERATION_LEASE_MS || '30000');
const heartbeatMs = Number(process.env.AI_GENERATION_HEARTBEAT_MS || '5000');
if (!Number.isSafeInteger(leaseMs) || leaseMs <= 0) throw new Error('AI_GENERATION_LEASE_MS is invalid');
if (!Number.isSafeInteger(heartbeatMs) || heartbeatMs <= 0 || heartbeatMs >= leaseMs) throw new Error('AI_GENERATION_HEARTBEAT_MS is invalid');
const { server, reconcileAiGenerations } = createApp({
  sql,
  supabaseUrl: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  p9Authorization,
  p9AuthHookSecrets: process.env.P9_AUTH_HOOK_SECRET,
  allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  rewardTimeZone: process.env.REWARD_TIME_ZONE || 'Europe/Paris',
  pinPepper: process.env.PIN_PEPPER || '',
  aiConfig: {
    provider: process.env.AI_PROVIDER,
    apiKey: process.env.AI_API_KEY,
    model: process.env.AI_MODEL,
    baseUrl: process.env.AI_BASE_URL,
    quotaLimit,
    quotaPeriod: process.env.AI_QUOTA_PERIOD || 'all',
    maxConcurrent: maxConcurrentRaw,
    leaseMs,
    heartbeatMs
  }
});
// M168 — réconciliation des générations orphelines AVANT d'accepter du trafic : jamais de
// relance aveugle d'un appel fournisseur interrompu par un redémarrage.
const reconciliation = await reconcileAiGenerations();
console.log(JSON.stringify({ ok: true, event: 'ai-generations-reconciled', reconciled: reconciliation.reconciled }));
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
