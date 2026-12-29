import { once } from 'node:events';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { createDecisionEngine } from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';
import { createP9AuthorizationService } from '../../backend/src/p9-authorization.js';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DATABASE_URL', 'PROVIDER_BASE_URL', 'P9_AUTH_HOOK_SECRET'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}
const sql = createDatabase(process.env.DATABASE_URL);
const repository = createPostgresDecisionRepository({ sql });
const service = createP9AuthorizationService({
  engine: createDecisionEngine({ repository }),
  sql,
  repository
});
const quotaRaw = process.env.AI_QUOTA_LIMIT;
const quotaLimit = quotaRaw === undefined || quotaRaw === '' ? null : Number(quotaRaw);
const maxConcurrent = Number(process.env.AI_MAX_CONCURRENT || '1');
const leaseMs = Number(process.env.AI_GENERATION_LEASE_MS || '30000');
const heartbeatMs = Number(process.env.AI_GENERATION_HEARTBEAT_MS || '5000');
const app = createApp({
  sql,
  supabaseUrl: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  p9Authorization: service,
  p9AuthHookSecrets: [process.env.P9_AUTH_HOOK_SECRET],
  allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  aiConfig: {
    provider: 'openai',
    apiKey: 'p9r6db-child-synthetic-key',
    model: 'p9r6db-child-synthetic-model',
    baseUrl: process.env.PROVIDER_BASE_URL,
    timeoutMs: 60000,
    quotaLimit,
    maxConcurrent,
    leaseMs,
    heartbeatMs
  }
});
const reconciliation = await app.reconcileAiGenerations();
app.server.listen(0, '127.0.0.1');
await once(app.server, 'listening');
process.send({ type: 'ready', port: app.server.address().port, reconciled: reconciliation.reconciled });

process.on('disconnect', () => {
  app.server.close(async () => {
    await sql.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 2000).unref();
});

process.on('message', async message => {
  if (message?.type === 'reconcile') {
    const result = await app.reconcileAiGenerations();
    process.send({ type: 'reconciled', id: message.id, result });
  }
  if (message?.type === 'close') {
    app.server.close(async () => {
      await sql.end();
      process.exit(0);
    });
  }
});
