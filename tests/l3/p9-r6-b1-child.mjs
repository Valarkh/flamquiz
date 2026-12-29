import { createDatabase } from '../../backend/src/db.js';
import { createDecisionEngine } from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';

async function main() {
  if (typeof process.send !== 'function') process.exit(1);
  let sql;
  try {
    const databaseUrl = process.env.DATABASE_URL || '';
    const parsed = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) process.exit(1);
    if (!['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) process.exit(1);
    const operation = JSON.parse(process.argv[2]);
    sql = createDatabase(databaseUrl);
    const repository = createPostgresDecisionRepository({ sql });
    const engine = createDecisionEngine({ repository });
    process.once('message', async message => {
      if (message?.type !== 'start') return;
      let code = 0;
      let payload;
      try {
        const decision = await engine.authorize(operation);
        payload = { type: 'result', decision };
      } catch {
        code = 1;
        payload = { type: 'error' };
      }
      try {
        await sql.end();
      } catch {
        code = 1;
        payload = { type: 'error' };
      }
      process.send(payload, () => process.exit(code));
    });
    process.send({ type: 'ready' });
  } catch {
    if (sql) await sql.end().catch(() => {});
    process.exit(1);
  }
}

await main();
