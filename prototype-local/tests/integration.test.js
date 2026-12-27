import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const wrangler = join(root, 'node_modules', '.bin', 'wrangler');
const environment = {
  PATH: process.env.PATH ?? '',
  HOME: process.env.HOME ?? '',
  CI: '1',
  NO_COLOR: '1',
  WRANGLER_SEND_METRICS: 'false',
  npm_config_update_notifier: 'false'
};
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function wranglerRun(args) {
  return await exec(wrangler, args, { cwd: root, env: environment, maxBuffer: 10 * 1024 * 1024 });
}

async function migrate(state, seed) {
  await wranglerRun([
    'd1', 'migrations', 'apply', 'flamquiz-local-v0-test', '--local',
    '--config', 'wrangler.test.toml', '--persist-to', state, '--force'
  ]);
  await wranglerRun([
    'd1', 'execute', 'flamquiz-local-v0-test', '--local',
    '--config', 'wrangler.test.toml', '--persist-to', state, '--file', seed, '--yes'
  ]);
}

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function startServer(state) {
  const port = await freePort();
  const child = spawn(
    wrangler,
    [
      'dev', '--local', '--config', 'wrangler.test.toml',
      '--ip', '127.0.0.1', '--port', String(port), '--persist-to', state,
      '--inspector-ip', '127.0.0.1', '--log-level', 'error'
    ],
    { cwd: root, env: environment, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let logs = '';
  child.stdout.on('data', (chunk) => { logs += chunk.toString(); });
  child.stderr.on('data', (chunk) => { logs += chunk.toString(); });
  const exited = once(child, 'exit').catch(() => []);
  const server = {
    child,
    base: `http://127.0.0.1:${port}`,
    logs: () => logs,
    stopped: false,
    async stop() {
      if (server.stopped) return;
      server.stopped = true;
      if (child.exitCode === null && child.signalCode === null) {
        try { process.kill(-child.pid, 'SIGTERM'); } catch {}
        await Promise.race([exited, delay(3000)]);
      }
      if (child.exitCode === null && child.signalCode === null) {
        try { process.kill(-child.pid, 'SIGKILL'); } catch {}
        await Promise.race([exited, delay(1000)]);
      }
    }
  };
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`Wrangler s'est arrêté avant le test: ${logs}`);
    }
    try {
      const response = await fetch(`${server.base}/api/health`);
      if (response.ok) return server;
    } catch {}
    await delay(100);
  }
  await server.stop();
  throw new Error(`Wrangler local inaccessible: ${logs}`);
}

async function api(server, path, { method = 'GET', cookie, body, key, signal } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (key) headers['idempotency-key'] = key;
  const response = await fetch(`${server.base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: response.status, data, headers: response.headers };
}

async function login(server, login, pin, extra = {}) {
  const result = await api(server, '/api/local/login', {
    method: 'POST',
    body: { login, pin, ...extra }
  });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const setCookie = result.headers.get('set-cookie');
  assert.ok(setCookie);
  return { cookie: setCookie.split(';')[0], profile: result.data.profile, setCookie };
}

function assertCode(result, code) {
  assert.equal(result.data.ok, false, JSON.stringify(result.data));
  assert.equal(result.data.code, code, JSON.stringify(result.data));
}

function withoutExportDate(data) {
  const copy = structuredClone(data);
  delete copy.exportedAt;
  return copy;
}

function generationBody(scenario = 'valid') {
  return { images: ['fixture-1'], scenario, level: 'debutant' };
}

test('prototype local Flam’Quiz V0 — intégration D1 et Worker', { timeout: 180000 }, async (t) => {
  const sourceState = await mkdtemp(join(tmpdir(), 'flamquiz-v0-source-'));
  const restoreState = await mkdtemp(join(tmpdir(), 'flamquiz-v0-restore-'));
  const servers = [];
  const cookies = [];
  let source;
  let historical;
  let generatedQuiz;
  let sourceExport;

  try {
    historical = JSON.parse(await readFile(join(root, 'fixtures', 'historical-quiz.json'), 'utf8'));
    await migrate(sourceState, 'fixtures/seed.sql');
    source = await startServer(sourceState);
    servers.push(source);

    const alice = await login(source, 'alice', 'alice-pin');
    const bob = await login(source, 'bob', 'bob-pin');
    const charlie = await login(source, 'charlie', 'charlie-pin');
    const admin = await login(source, 'admin', 'admin-pin');
    cookies.push(alice.setCookie, bob.setCookie, charlie.setCookie, admin.setCookie);

    await t.test('identité serveur, refus sans session et isolation des profils', async () => {
      assertCode(await api(source, '/api/quizzes'), 'unauthorized');
      const aliceQuizzes = await api(source, '/api/quizzes?profileId=profile-bob', { cookie: alice.cookie });
      const bobQuizzes = await api(source, '/api/quizzes', { cookie: bob.cookie });
      assert.deepEqual(aliceQuizzes.data.quizzes.map((quiz) => quiz.id), ['q-historique-001']);
      assert.deepEqual(bobQuizzes.data.quizzes.map((quiz) => quiz.id), ['q-bob-001']);
      assertCode(await api(source, '/api/quizzes/q-historique-001', { cookie: bob.cookie }), 'not_found');
      const spoofed = await login(source, 'alice', 'alice-pin', { profileId: 'profile-bob', role: 'admin' });
      cookies.push(spoofed.setCookie);
      assert.equal(spoofed.profile.id, 'profile-alice');
      assert.equal(spoofed.profile.isAdmin, false);
      assertCode(await api(source, '/api/export', { cookie: alice.cookie }), 'forbidden');
    });

    await t.test('quiz historique, résultats, progression et récompenses', async () => {
      const added = { ...historical, id: 'q-alice-ajout', title: 'Ajout fictif Alice' };
      const saved = await api(source, '/api/quizzes', {
        method: 'POST', cookie: alice.cookie,
        body: { quiz: added, profileId: 'profile-bob', role: 'admin' }
      });
      assert.equal(saved.status, 201);
      assert.equal(saved.data.quiz.questions[0].answer, 1);
      assertCode(await api(source, '/api/quizzes/q-alice-ajout', { cookie: bob.cookie }), 'not_found');

      const crossUpdate = await api(source, '/api/quizzes/q-historique-001', {
        method: 'PUT', cookie: bob.cookie,
        body: { quiz: { ...historical, title: 'Modification interdite' } }
      });
      assertCode(crossUpdate, 'forbidden');
      const unchanged = await api(source, '/api/quizzes/q-historique-001', { cookie: alice.cookie });
      assert.equal(unchanged.data.quiz.title, historical.title);

      const resultBody = {
        quizId: 'q-historique-001',
        result: { s: 2, ok: true, u: 'q-historique-001', p: 'valeur-fournie-par-le-navigateur' }
      };
      const result = await api(source, '/api/results', {
        method: 'POST', cookie: alice.cookie, body: resultBody, key: 'result-alice-1'
      });
      assert.equal(result.status, 200);
      assert.equal(result.data.result.payload.p, 'profile-alice');
      const duplicate = await api(source, '/api/results', {
        method: 'POST', cookie: alice.cookie, body: resultBody, key: 'result-alice-1'
      });
      assert.equal(duplicate.data.result.id, result.data.result.id);
      const results = await api(source, '/api/results', { cookie: alice.cookie });
      assert.equal(results.data.results.length, 2);
      assertCode(await api(source, '/api/results', {
        method: 'POST', cookie: bob.cookie,
        body: { quizId: 'q-historique-001', result: {} }, key: 'result-bob-interdit'
      }), 'forbidden');

      const progress = await api(source, '/api/progress', {
        method: 'PUT', cookie: alice.cookie,
        body: {
          profileId: 'profile-bob', role: 'admin',
          progress: { total: 9, log: [{ ok: true, p: 'legacy' }] },
          rewards: { badge: { name: 'Badge fictif', unlocked: true } }
        }
      });
      assert.equal(progress.data.progress.total, 9);
      const bobProgress = await api(source, '/api/progress', { cookie: bob.cookie });
      assert.deepEqual(bobProgress.data.progress, {});
      assert.deepEqual(bobProgress.data.rewards, {});
    });

    await t.test('génération valide, idempotence et tous les scénarios d’erreur', async () => {
      const valid = await api(source, '/api/generations', {
        method: 'POST', cookie: alice.cookie, body: generationBody(), key: 'gen-alice-valid'
      });
      assert.equal(valid.status, 201, JSON.stringify(valid.data));
      assert.equal(valid.data.quiz.questions.length, 8);
      generatedQuiz = valid.data.quiz;
      const duplicate = await api(source, '/api/generations', {
        method: 'POST', cookie: alice.cookie, body: generationBody(), key: 'gen-alice-valid'
      });
      assert.equal(duplicate.data.quiz.id, generatedQuiz.id);
      let quota = await api(source, '/api/quota', { cookie: alice.cookie });
      assert.equal(quota.data.quota.used, 1);
      assert.equal(quota.data.quota.reserved, 0);

      const cases = [
        ['invalid_json', 'invalid_json'],
        ['wrong_count', 'invalid_question_count'],
        ['missing_explanation', 'missing_explanation'],
        ['invalid_answer', 'invalid_answer'],
        ['duplicate_choices', 'duplicate_choices'],
        ['doubtful', 'doubtful_content'],
        ['timeout', 'timeout'],
        ['cancelled', 'cancelled'],
        ['unavailable', 'temporary_unavailable']
      ];
      for (const [scenario, code] of cases) {
        const result = await api(source, '/api/generations', {
          method: 'POST', cookie: alice.cookie,
          body: generationBody(scenario), key: `gen-alice-${scenario}`
        });
        assertCode(result, code);
        quota = await api(source, '/api/quota', { cookie: alice.cookie });
        assert.equal(quota.data.quota.used, 1, scenario);
        assert.equal(quota.data.quota.reserved, 0, scenario);
      }
      for (const images of [[], ['fixture-1', 'fixture-2', 'fixture-3', 'fixture-4'], ['https://example.invalid/photo.jpg']]) {
        const result = await api(source, '/api/generations', {
          method: 'POST', cookie: alice.cookie, body: { images, scenario: 'valid' }, key: `gen-images-${images.length}`
        });
        assertCode(result, 'invalid_images');
      }
    });

    await t.test('doublons simultanés et limite de quota sous concurrence', async () => {
      const sameKey = await Promise.all([
        api(source, '/api/generations', { method: 'POST', cookie: bob.cookie, body: generationBody(), key: 'bob-same' }),
        api(source, '/api/generations', { method: 'POST', cookie: bob.cookie, body: generationBody(), key: 'bob-same' })
      ]);
      assert.ok(sameKey.every((result) => result.data.code !== 'internal_error'), JSON.stringify(sameKey));
      const successful = sameKey.filter((result) => result.data.ok);
      assert.ok(successful.length >= 1);
      assert.equal(new Set(successful.map((result) => result.data.quiz.id)).size, 1);
      const bobQuizzes = await api(source, '/api/quizzes', { cookie: bob.cookie });
      assert.equal(bobQuizzes.data.quizzes.length, 2);
      const bobQuota = await api(source, '/api/quota', { cookie: bob.cookie });
      assert.equal(bobQuota.data.quota.used, 1);
      assert.equal(bobQuota.data.quota.reserved, 0);

      const concurrent = await Promise.all(
        Array.from({ length: 5 }, (_, index) => api(source, '/api/generations', {
          method: 'POST', cookie: charlie.cookie,
          body: generationBody(), key: `charlie-concurrent-${index}`
        }))
      );
      assert.ok(concurrent.every((result) => result.data.code !== 'internal_error'), JSON.stringify(concurrent));
      assert.equal(concurrent.filter((result) => result.data.ok).length, 3);
      assert.equal(concurrent.filter((result) => result.data.code === 'quota_exceeded').length, 2);
      const charlieQuota = await api(source, '/api/quota', { cookie: charlie.cookie });
      assert.equal(charlieQuota.data.quota.used, 3);
      assert.equal(charlieQuota.data.quota.reserved, 0);
      const charlieQuizzes = await api(source, '/api/quizzes', { cookie: charlie.cookie });
      assert.equal(charlieQuizzes.data.quizzes.length, 3);
    });

    await t.test('export administrateur sans sessions ni identifiants', async () => {
      const exported = await api(source, '/api/export', { cookie: admin.cookie });
      assert.equal(exported.status, 200, JSON.stringify(exported.data));
      sourceExport = exported.data.data;
      assert.equal(sourceExport.format, 'flamquiz-local-v0');
      assert.ok(!('sessions' in sourceExport));
      const serialized = JSON.stringify(sourceExport);
      for (const forbidden of ['pin_hash', 'alice-pin', 'bob-pin', 'charlie-pin', 'admin-pin', 'flamquiz_session']) {
        assert.ok(!serialized.includes(forbidden), forbidden);
      }
    });

    await t.test('persistance après fermeture et redémarrage du Worker', async () => {
      await source.stop();
      source = await startServer(sourceState);
      servers.push(source);
      const aliceAgain = await login(source, 'alice', 'alice-pin');
      cookies.push(aliceAgain.setCookie);
      const historicalAgain = await api(source, '/api/quizzes/q-historique-001', { cookie: aliceAgain.cookie });
      const generatedAgain = await api(source, `/api/quizzes/${generatedQuiz.id}`, { cookie: aliceAgain.cookie });
      assert.deepEqual(historicalAgain.data.quiz, historical);
      assert.deepEqual(generatedAgain.data.quiz, generatedQuiz);
      const adminAgain = await login(source, 'admin', 'admin-pin');
      cookies.push(adminAgain.setCookie);
      const exportedAgain = await api(source, '/api/export', { cookie: adminAgain.cookie });
      assert.deepEqual(withoutExportDate(exportedAgain.data.data), withoutExportDate(sourceExport));
    });

    await t.test('restauration dans une seconde base locale vierge et intégrité', async () => {
      await source.stop();
      await migrate(restoreState, 'fixtures/auth.sql');
      const restoredServer = await startServer(restoreState);
      servers.push(restoredServer);
      const restoredAdmin = await login(restoredServer, 'admin', 'admin-pin');
      cookies.push(restoredAdmin.setCookie);
      const restored = await api(restoredServer, '/api/restore', {
        method: 'POST', cookie: restoredAdmin.cookie, body: { data: sourceExport }
      });
      assert.equal(restored.status, 200, JSON.stringify(restored.data));
      const restoredAlice = await login(restoredServer, 'alice', 'alice-pin');
      cookies.push(restoredAlice.setCookie);
      const historicalRestored = await api(restoredServer, '/api/quizzes/q-historique-001', { cookie: restoredAlice.cookie });
      assert.deepEqual(historicalRestored.data.quiz, historical);
      const restoredGenerated = await api(restoredServer, `/api/quizzes/${generatedQuiz.id}`, { cookie: restoredAlice.cookie });
      assert.deepEqual(restoredGenerated.data.quiz, generatedQuiz);
      const restoredExport = await api(restoredServer, '/api/export', { cookie: restoredAdmin.cookie });
      assert.deepEqual(withoutExportDate(restoredExport.data.data), withoutExportDate(sourceExport));
      assertCode(await api(restoredServer, '/api/restore', {
        method: 'POST', cookie: restoredAdmin.cookie, body: { data: sourceExport }
      }), 'restore_not_empty');
    });

    await t.test('aucun secret fictif ou cookie dans les logs du Worker', () => {
      const logs = servers.map((server) => server.logs()).join('\n');
      for (const value of ['alice-pin', 'bob-pin', 'charlie-pin', 'admin-pin', ...cookies]) {
        assert.ok(!logs.includes(value), 'valeur sensible présente dans les logs');
      }
    });
  } finally {
    for (const server of [...servers].reverse()) {
      await server.stop();
    }
    await rm(sourceState, { recursive: true, force: true });
    await rm(restoreState, { recursive: true, force: true });
  }
});
