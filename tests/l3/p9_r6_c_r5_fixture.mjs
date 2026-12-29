import { createDatabase } from '../../backend/src/db.js';
import { P9_OPERATION_RULE_IDS } from '../../backend/src/p9-authorization.js';

const databaseUrl = process.env.DATABASE_URL || process.env.DB_URL || '';
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const url = new URL(databaseUrl);
if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname)) throw new Error('fixture requires loopback PostgreSQL');

const sql = createDatabase(databaseUrl);
const operationType = 'auth.user.create';
try {
  await sql.begin(async tx => {
    await tx`update flamquiz.p9_decision_rules set status = 'retired' where operation_type = ${operationType}`;
    await tx`
      insert into flamquiz.p9_decision_rules(rule_id, operation_type, version, required, status)
      values (${P9_OPERATION_RULE_IDS[operationType]}, ${operationType}, 1, false, 'current')
      on conflict (rule_id, operation_type, version) do update
      set required = false, status = 'current'
    `;
  });
} finally {
  await sql.end();
}
