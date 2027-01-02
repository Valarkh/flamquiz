import { createApp } from './app.js';
import { createDatabase, resolveDatabasePoolMax } from './db.js';
import { listenServer } from './server-config.js';
import { createGracefulShutdown } from './shutdown.js';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DATABASE_URL'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

const sql = createDatabase(process.env.DATABASE_URL, { max: resolveDatabasePoolMax(process.env) });
// M168 — la VALEUR du quota pédagogique est une décision produit : lue depuis la configuration,
// jamais codée en dur. Sans AI_QUOTA_LIMIT, les compteurs sont tenus mais aucun blocage
// n'est appliqué (comportement antérieur préservé).
const quotaLimitRaw = process.env.AI_QUOTA_LIMIT;
const quotaLimit = quotaLimitRaw === undefined || quotaLimitRaw === '' ? null : Number(quotaLimitRaw);
if (quotaLimit !== null && (!Number.isSafeInteger(quotaLimit) || quotaLimit <= 0)) throw new Error('AI_QUOTA_LIMIT is invalid');
const maxConcurrentRaw = Number(process.env.AI_MAX_CONCURRENT || '1');
if (!Number.isSafeInteger(maxConcurrentRaw) || maxConcurrentRaw <= 0) throw new Error('AI_MAX_CONCURRENT is invalid');
let revisionOfflineKeyring = null;
if (process.env.REVISION_OFFLINE_KEYRING) {
  try { revisionOfflineKeyring = JSON.parse(process.env.REVISION_OFFLINE_KEYRING); }
  catch { throw new Error('REVISION_OFFLINE_KEYRING must be valid JSON'); }
}
const { server, reconcileAiGenerations } = createApp({
  sql,
  supabaseUrl: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  rewardTimeZone: process.env.REWARD_TIME_ZONE || 'Europe/Paris',
  pinPepper: process.env.PIN_PEPPER || '',
  revisionOfflinePrivateKey: process.env.REVISION_OFFLINE_PRIVATE_KEY || null,
  revisionOfflineKeyring,
  revisionOfflineTtlMs: process.env.REVISION_OFFLINE_TTL_MS === undefined || process.env.REVISION_OFFLINE_TTL_MS === ''
    ? undefined : Number(process.env.REVISION_OFFLINE_TTL_MS),
  aiConfig: {
    provider: process.env.AI_PROVIDER,
    apiKey: process.env.AI_API_KEY,
    model: process.env.AI_MODEL,
    baseUrl: process.env.AI_BASE_URL,
    quotaLimit,
    quotaPeriod: process.env.AI_QUOTA_PERIOD || 'all',
    maxConcurrent: maxConcurrentRaw
  }
});
// M168 — réconciliation des générations orphelines AVANT d'accepter du trafic : jamais de
// relance aveugle d'un appel fournisseur interrompu par un redémarrage.
const reconciliation = await reconcileAiGenerations();
console.log(JSON.stringify({ ok: true, event: 'ai-generations-reconciled', reconciled: reconciliation.reconciled }));
const binding = await listenServer(server, process.env);
console.log(JSON.stringify({ ok: true, ...binding }));

const shutdown = createGracefulShutdown({ server, sql });

function handleShutdown(signal) {
  shutdown().then(() => {
    console.log(JSON.stringify({ ok: true, event: 'shutdown-complete', signal }));
    process.exitCode = 0;
  }, error => {
    console.error(JSON.stringify({ ok: false, event: 'shutdown-failed', signal, message: error.message }));
    process.exitCode = 1;
  });
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));
