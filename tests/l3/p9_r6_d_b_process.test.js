import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../../backend/src/db.js';
import {
  DATABASE_URL,
  adult,
  api,
  createFamily,
  enroll,
  generationBody,
  generationRow,
  grant,
  providerQuiz,
  p9OperationCount,
  publicationCount,
  startApp,
  usageRow
} from './p9_r6_d_b_helpers.mjs';

const sql = createDatabase(DATABASE_URL);
const childPath = fileURLToPath(new URL('./p9_r6_d_b_child.mjs', import.meta.url));
const standardServerPath = fileURLToPath(new URL('../../backend/src/server.js', import.meta.url));

test.after(async () => {
  await sql.end();
});

async function waitFor(predicate, label, timeoutMs = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error(`timed out: ${label}`);
}

async function startProvider(t) {
  const state = { calls: 0, behavior: 'ok', releases: new Set(), lastBody: null, onCall: null };
  const sendQuiz = res => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(providerQuiz()) } }],
      usage: { prompt_tokens: 10, completion_tokens: 20 }
    }));
  };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    state.calls += 1;
    state.lastBody = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (state.onCall) await state.onCall();
    if (state.behavior === 'hang') {
      await new Promise(resolve => state.releases.add(resolve));
    }
    if (state.behavior === '500') {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end('{}');
      return;
    }
    sendQuiz(res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    for (const release of state.releases) release();
    server.closeAllConnections();
    if (server.listening) {
      server.close();
      await once(server, 'close');
    }
  });
  return {
    state,
    baseUrl: `http://127.0.0.1:${server.address().port}/v1/chat/completions`,
    release() {
      state.behavior = 'ok';
      for (const release of state.releases) release();
      state.releases.clear();
    }
  };
}

async function startChild(t, providerUrl, { quotaLimit = null, maxConcurrent = 1 } = {}) {
  const child = spawn(process.execPath, [childPath], {
    env: {
      ...process.env,
      PROVIDER_BASE_URL: providerUrl,
      AI_QUOTA_LIMIT: quotaLimit === null ? '' : String(quotaLimit),
      AI_MAX_CONCURRENT: String(maxConcurrent)
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc']
  });
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await Promise.race([
      exited,
      new Promise(resolve => setTimeout(resolve, 2000))
    ]);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  };
  t.after(stop);
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('child readiness timed out')), 15000);
    child.on('message', message => {
      if (message?.type !== 'ready') return;
      clearTimeout(timer);
      resolve(message);
    });
    child.once('exit', code => {
      clearTimeout(timer);
      reject(new Error(`child exited before readiness: ${code}`));
    });
  });
  const message = await ready;
  return {
    child,
    stop,
    reconciled: message.reconciled,
    base: `http://127.0.0.1:${message.port}`
  };
}

async function startStandardServer(t, providerUrl) {
  const probe = net.createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  probe.close();
  await once(probe, 'close');
  const child = spawn(process.execPath, [standardServerPath], {
    env: {
      ...process.env,
      PORT: String(port),
      AI_PROVIDER: 'openai',
      AI_API_KEY: 'p9r6db-standard-synthetic-key',
      AI_MODEL: 'p9r6db-standard-synthetic-model',
      AI_BASE_URL: providerUrl,
      AI_QUOTA_LIMIT: '',
      AI_MAX_CONCURRENT: '1',
      CORS_ALLOWED_ORIGINS: process.env.APP_ORIGIN || 'http://127.0.0.1:4173'
    },
    stdio: ['ignore', 'ignore', 'ignore']
  });
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  };
  t.after(stop);
  const base = `http://127.0.0.1:${port}`;
  await waitFor(async () => {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error('standard server exited before readiness');
    try {
      const response = await fetch(`${base}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }, 'standard server readiness', 15000);
  const health = await (await fetch(`${base}/health`)).json();
  assert.deepEqual(health.p9, { active: true, hookConfigured: true, transactional: true });
  return { base, stop };
}

async function fixture(t, label) {
  const app = await startApp(t, sql, { fetchImpl: globalThis.fetch });
  const user = await adult(label);
  const { deviceId } = await enroll(sql, user, app.base);
  const family = await createFamily(sql, user, deviceId, app.base, label);
  return { app, user, deviceId, ...family };
}

test('P9-R6-D-B L3 two processes share one generation without duplicate provider publication or debit', async t => {
  const provider = await startProvider(t);
  const { user, deviceId, familyId, profileId } = await fixture(t, 'process-same');
  const token = user.session.access_token;
  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const body = generationBody('gen-r6db-process-same');
  const first = await startChild(t, provider.baseUrl, { maxConcurrent: 2 });
  const second = await startChild(t, provider.baseUrl, { maxConcurrent: 2 });
  provider.state.behavior = 'hang';
  const requests = [
    api(first.base, `/profiles/${profileId}/ai/quiz`, { token, deviceId, method: 'POST', body, operation }),
    api(second.base, `/profiles/${profileId}/ai/quiz`, { token, deviceId, method: 'POST', body, operation })
  ];
  await waitFor(() => provider.state.calls === 1, 'first provider call');
  await new Promise(resolve => setTimeout(resolve, 150));
  provider.release();
  const results = await Promise.allSettled(requests);
  const responses = results.map(result => result.status === 'fulfilled' ? result.value : result.reason);
  assert.ok(responses.some(response => response.status === 200), JSON.stringify(responses));
  assert.ok(responses.every(response => [200, 409].includes(response.status)), JSON.stringify(responses));
  assert.equal(provider.state.calls, 1);
  assert.equal((await generationRow(sql, familyId, profileId, body.generationId)).status, 'completed');
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 1, reserved_units: 0 });
  assert.equal(await p9OperationCount(sql, operation.operationId), 1);
  await first.stop();
  await second.stop();
});

test('P9-R6-D-B L3 concurrent processes cannot exceed quota and failed reservation rolls back', async t => {
  const provider = await startProvider(t);
  const { user, deviceId, familyId, profileId } = await fixture(t, 'process-quota');
  const token = user.session.access_token;
  await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const firstOperation = { operationId: randomUUID(), ruleVersion: 1 };
  const secondOperation = { operationId: randomUUID(), ruleVersion: 1 };
  const firstBody = generationBody('gen-r6db-quota-a');
  const secondBody = generationBody('gen-r6db-quota-b');
  const first = await startChild(t, provider.baseUrl, { quotaLimit: 1, maxConcurrent: 2 });
  const second = await startChild(t, provider.baseUrl, { quotaLimit: 1, maxConcurrent: 2 });
  provider.state.behavior = 'hang';
  const requests = [
    api(first.base, `/profiles/${profileId}/ai/quiz`, { token, deviceId, method: 'POST', body: firstBody, operation: firstOperation }),
    api(second.base, `/profiles/${profileId}/ai/quiz`, { token, deviceId, method: 'POST', body: secondBody, operation: secondOperation })
  ];
  await waitFor(() => provider.state.calls === 1, 'quota provider call');
  await new Promise(resolve => setTimeout(resolve, 150));
  provider.release();
  const results = await Promise.allSettled(requests);
  const responses = results.map(result => result.status === 'fulfilled' ? result.value : result.reason);
  assert.deepEqual(responses.map(response => response.status).sort((a, b) => a - b), [200, 429], JSON.stringify(responses));
  assert.equal(provider.state.calls, 1);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 1, reserved_units: 0 });
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  const rows = await sql`
    select generation_id, status from flamquiz.ai_generations
    where family_id = ${familyId} and profile_id = ${profileId}
  `;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'completed');
  assert.equal(await p9OperationCount(sql, firstOperation.operationId) + await p9OperationCount(sql, secondOperation.operationId), 1);
  await first.stop();
  await second.stop();
});

test('P9-R6-D-B L3 real process restart reconciles provider and finalization interruptions', async t => {
  const provider = await startProvider(t);
  const { user, deviceId, familyId, profileId } = await fixture(t, 'process-restart');
  const token = user.session.access_token;
  const firstOperation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const firstBody = generationBody('gen-r6db-restart-provider');
  let child = await startChild(t, provider.baseUrl);
  provider.state.behavior = 'hang';
  const interrupted = api(child.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: firstBody, operation: firstOperation
  });
  const interruptedAssertion = assert.rejects(interrupted);
  await waitFor(() => provider.state.calls === 1, 'restart provider call');
  assert.equal((await generationRow(sql, familyId, profileId, firstBody.generationId)).status, 'running');
  await child.stop();
  await interruptedAssertion;
  assert.equal((await generationRow(sql, familyId, profileId, firstBody.generationId)).status, 'running');
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 1);
  provider.release();

  child = await startChild(t, provider.baseUrl);
  assert.ok(child.reconciled >= 1);
  assert.equal((await generationRow(sql, familyId, profileId, firstBody.generationId)).status, 'failed_retryable');
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 0);
  assert.equal(provider.state.calls, 1);
  const recovered = await api(child.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: firstBody, operation: firstOperation
  });
  assert.equal(recovered.status, 200, JSON.stringify(recovered.body));
  assert.equal(provider.state.calls, 2);
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 1, reserved_units: 0 });
  const duplicate = await api(child.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: firstBody, operation: firstOperation
  });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.body.duplicate, true);
  assert.equal(provider.state.calls, 2);
  assert.equal(await publicationCount(sql, familyId, profileId), 1);

  const secondOperation = await grant(sql, 'ai.generation.start', token, user.userId, {
    deviceId, familyId, profileId
  }, { version: 2 });
  const secondBody = generationBody('gen-r6db-restart-finalization');
  provider.state.behavior = 'hang';
  const finalizationRequest = api(child.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: secondBody, operation: secondOperation
  });
  const finalizationAssertion = assert.rejects(finalizationRequest);
  await waitFor(() => provider.state.calls === 3, 'finalization provider call');
  let markLocked;
  const locked = new Promise(resolve => { markLocked = resolve; });
  let releaseLock;
  const lockPromise = sql.begin(async tx => {
    await tx`
      select profile_id from flamquiz.profile_aggregates
      where family_id = ${familyId} and profile_id = ${profileId} for update
    `;
    markLocked();
    await new Promise(resolve => { releaseLock = resolve; });
  });
  await locked;
  provider.release();
  await new Promise(resolve => setTimeout(resolve, 150));
  await child.stop();
  await finalizationAssertion;
  releaseLock();
  await lockPromise;
  assert.equal((await generationRow(sql, familyId, profileId, secondBody.generationId)).status, 'running');
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 1);

  child = await startChild(t, provider.baseUrl);
  assert.ok(child.reconciled >= 1);
  assert.equal((await generationRow(sql, familyId, profileId, secondBody.generationId)).status, 'failed_retryable');
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 0);
  assert.equal(provider.state.calls, 3);
  const finalized = await api(child.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: secondBody, operation: secondOperation
  });
  assert.equal(finalized.status, 200, JSON.stringify(finalized.body));
  assert.equal(provider.state.calls, 4);
  assert.equal(await publicationCount(sql, familyId, profileId), 2);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 2, reserved_units: 0 });
  await child.stop();
});

test('P9-R6-D-B L3 standard server enforces AI start, replay and read with real P9', async t => {
  const provider = await startProvider(t);
  const standard = await startStandardServer(t, provider.baseUrl);
  const user = await adult('standard');
  const { deviceId } = await enroll(sql, user, standard.base);
  const { familyId, profileId } = await createFamily(sql, user, deviceId, standard.base, 'standard');
  const token = user.session.access_token;
  const body = generationBody('gen-r6db-standard');
  const startOperation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const created = await api(standard.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation: startOperation
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(created.body.generation.status, 'completed');
  assert.equal(provider.state.calls, 1);
  const replay = await api(standard.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation: startOperation
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal(provider.state.calls, 1);
  const readOperation = await grant(sql, 'ai.generation.read', token, user.userId, { deviceId, familyId, profileId });
  const read = await api(standard.base, `/profiles/${profileId}/ai/quiz/${body.generationId}`, {
    token, deviceId, operation: readOperation
  });
  assert.equal(read.status, 200, JSON.stringify(read.body));
  assert.equal(read.body.quiz.quizId, created.body.quiz.quizId);
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 1, reserved_units: 0 });
  await standard.stop();
});
