import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createDatabase, revisionFromDatabase } from '../../backend/src/db.js';
import { createApp } from '../../backend/src/app.js';
import { HttpError } from '../../backend/src/http.js';
import { completeQuiz } from '../../backend/src/completions.js';
import { validateDec035Snapshot, validateHistoricalSnapshot } from '../../backend/src/snapshots.js';
import { applySnapshotToLocal } from '../../prototype-local/m153-quiz-completion/src/model.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const DATABASE_URL = process.env.DATABASE_URL;

for (const [name, value] of Object.entries({
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY, DATABASE_URL
})) {
  if (!value) throw new Error(`${name} is required for L3 integration tests`);
}

test('M159 L3: real local Auth/Postgres isolation, transactions, CAS and revocation', async (t) => {
  const sql = createDatabase(DATABASE_URL);
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  let fakeAiEnabled = false;
  const { server, authenticator } = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    generateQuiz: async () => {
      if (!fakeAiEnabled) throw new HttpError(503, 'AI_PROVIDER_NOT_CONFIGURED', 'AI provider is not configured');
      return {
        title: 'Les fractions',
        subject: 'Maths',
        questions: Array.from({ length: 8 }, (_unused, index) => ({
          q: 'Question ' + (index + 1),
          choices: ['A', 'B', 'C'],
          answer: 0,
          why: 'Explication ' + (index + 1),
          tip: 'Astuce ' + (index + 1)
        }))
      };
    }
  });
  const userIds = [];
  const clients = [];
  let serverStarted = false;

  async function createParent(label) {
    const email = `m159-${label}-${randomUUID()}@example.test`;
    const password = `M159-test-${randomUUID()}-Aa9!`;
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });
    assert.ifError(created.error);
    userIds.push(created.data.user.id);
    const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    clients.push(client);
    const signedIn = await client.auth.signInWithPassword({ email, password });
    assert.ifError(signedIn.error);
    assert.ok(signedIn.data.session?.access_token);
    return { client, session: signedIn.data.session, userId: created.data.user.id, email, password };
  }

  async function api(base, path, session, deviceId, method = 'GET', body = undefined) {
    const headers = { authorization: `Bearer ${session.access_token}` };
    if (deviceId) headers['x-device-id'] = deviceId;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    let json;
    try { json = JSON.parse(text); } catch { throw new Error(`non-JSON API response (${response.status})`); }
    return { status: response.status, json, text };
  }

  async function enroll(base, parent, name) {
    const response = await api(base, '/devices/enroll', parent.session, undefined, 'POST', { name });
    assert.equal(response.status, 201, JSON.stringify(response.json));
    return response.json.deviceId;
  }

  async function createFamily(base, parent, deviceId, name) {
    const response = await api(base, '/family', parent.session, deviceId, 'POST', { name });
    assert.equal(response.status, 201, JSON.stringify(response.json));
    return response.json.family.family_id;
  }

  async function createProfile(base, parent, deviceId, displayName) {
    const response = await api(base, '/profiles', parent.session, deviceId, 'POST', {
      displayName,
      baseRevision: 0
    });
    assert.equal(response.status, 201, JSON.stringify(response.json));
    return response.json.profile.profile_id;
  }

  async function seedQuiz(familyId, profileId, quizId) {
    const questions = [
      {
        id: 'q1',
        points: 2,
        choices: [{ id: 'c1' }, { id: 'c2' }],
        correctChoiceId: 'c1'
      },
      {
        id: 'q2',
        points: 2,
        choices: [{ id: 'c3' }, { id: 'c4' }],
        correctChoiceId: 'c3'
      }
    ];
    await sql`
      insert into flamquiz.quiz_versions(
        family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
        chapter_id, questions, reward
      ) values (
        ${familyId}, ${profileId}, ${quizId}, 'v1', 'Fractions', 'Maths', '6e', 'photo',
        'chapter-1', ${sql.json(questions)}::jsonb,
        ${sql.json({ thresholds: [{ minPercent: 0, stars: 1 }] })}::jsonb
      )
    `;
  }

  function completion(operationId, attemptId, quizId, baseRevision, secondChoice = 'c3') {
    return {
      operationId,
      attemptId,
      quizId,
      quizVersion: 'v1',
      baseRevision,
      answers: [
        { questionId: 'q1', choiceId: 'c1' },
        { questionId: 'q2', choiceId: secondChoice }
      ]
    };
  }

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    serverStarted = true;
    const base = `http://127.0.0.1:${server.address().port}`;

    const parentA = await createParent('family-a');
    const parentB = await createParent('family-b');
    const deviceA = await enroll(base, parentA, 'A first device');
    const deviceB = await enroll(base, parentB, 'B first device');
    const familyA = await createFamily(base, parentA, deviceA, 'Family A');
    const familyB = await createFamily(base, parentB, deviceB, 'Family B');
    const profileA = await createProfile(base, parentA, deviceA, 'Child A');
    const profileB = await createProfile(base, parentB, deviceB, 'Child B');

    const familySnapshotA = await api(base, '/family/snapshot', parentA.session, deviceA);
    const familySnapshotB = await api(base, '/family/snapshot', parentB.session, deviceB);
    assert.equal(familySnapshotA.status, 200);
    assert.equal(familySnapshotB.status, 200);
    assert.equal(familySnapshotA.json.snapshot.revision, 1);
    assert.equal(familySnapshotB.json.snapshot.revision, 1);
    assert.equal(familySnapshotA.json.snapshot.data.profiles.length, 1);
    assert.equal(familySnapshotB.json.snapshot.data.profiles.length, 1);

    const documentPath = `/profiles/${profileA}/documents/quiz-one`;
    const quizDocument = { id: 'quiz-one', title: 'Fractions', subject: 'Maths', questions: [{ q: '1/2 + 1/2 ?', choices: ['1', '2'], answer: 0 }] };
    const firstDocument = await api(base, documentPath, parentA.session, deviceA, 'PUT', {
      baseRevision: 0, data: quizDocument
    });
    assert.equal(firstDocument.status, 200, JSON.stringify(firstDocument.json));
    assert.equal(firstDocument.json.document.revision, 1);
    const listedDocuments = await api(base, `/profiles/${profileA}/documents`, parentA.session, deviceA);
    assert.equal(listedDocuments.status, 200);
    assert.equal(listedDocuments.json.documents.length, 1);
    assert.deepEqual(listedDocuments.json.documents[0].payload, quizDocument);
    const staleDocument = await api(base, documentPath, parentA.session, deviceA, 'PUT', {
      baseRevision: 0, data: { ...quizDocument, title: 'Stale overwrite' }
    });
    assert.equal(staleDocument.status, 409);
    assert.equal(staleDocument.json.code, 'DOCUMENT_REVISION_CONFLICT');
    const foreignDocument = await api(base, `/profiles/${profileB}/documents`, parentA.session, deviceA);
    assert.equal(foreignDocument.status, 403);
    const updateDocument = await api(base, documentPath, parentA.session, deviceA, 'PUT', {
      baseRevision: 1, data: { ...quizDocument, title: 'Fractions et nombres' }
    });
    assert.equal(updateDocument.status, 200);
    assert.equal(updateDocument.json.document.revision, 2);
    const aiUnconfigured = await api(base, `/profiles/${profileA}/ai/quiz`, parentA.session, deviceA, 'POST', {
      prompt: 'Créer un quiz à partir de cette leçon',
      images: ['data:image/jpeg;base64,/9j/2Q==']
    });
    assert.equal(aiUnconfigured.status, 503);
    assert.equal(aiUnconfigured.json.code, 'AI_PROVIDER_NOT_CONFIGURED');

    fakeAiEnabled = true;
    const generatedQuiz = await api(base, `/profiles/${profileA}/ai/quiz`, parentA.session, deviceA, 'POST', {
      prompt: 'Leçon sur les fractions', images: ['test-image'], level: '6e'
    });
    assert.equal(generatedQuiz.status, 200, JSON.stringify(generatedQuiz.json));
    assert.match(generatedQuiz.json.quiz.quizId, /^ai-/);
    assert.ok(generatedQuiz.json.quiz.quizVersion);
    assert.deepEqual(generatedQuiz.json.quiz.questions[0].choiceIds, ['q1-c1', 'q1-c2', 'q1-c3']);
    const generatedRow = await sql`
      select title, subject, level, quiz_type, reward, questions
      from flamquiz.quiz_versions
      where family_id = ${familyA} and profile_id = ${profileA}
        and quiz_id = ${generatedQuiz.json.quiz.quizId}
        and quiz_version = ${generatedQuiz.json.quiz.quizVersion}
    `;
    assert.equal(generatedRow[0].title, 'Les fractions');
    assert.equal(generatedRow[0].subject, 'Maths');
    assert.equal(generatedRow[0].level, '6e');
    assert.equal(generatedRow[0].quiz_type, 'photo');
    assert.equal(generatedRow[0].reward.bonus, false);
    assert.equal(generatedRow[0].questions[0].correctChoiceId, 'q1-c1');
    assert.deepEqual(generatedRow[0].questions[0].choices.map(choice => choice.id), ['q1-c1', 'q1-c2', 'q1-c3']);
    const sensitiveDocument = await api(base, `/profiles/${profileA}/documents/sensitive`, parentA.session, deviceA, 'PUT', {
      baseRevision: 0, data: { id: 'sensitive', accessToken: 'must-not-persist' }
    });
    assert.equal(sensitiveDocument.status, 400);
    assert.equal(sensitiveDocument.json.code, 'DOCUMENT_SENSITIVE_FIELD');
    const imageDocument = await api(base, `/profiles/${profileA}/documents/image`, parentA.session, deviceA, 'PUT', {
      baseRevision: 0, data: { id: 'image', image: 'data:image/jpeg;base64,AAAA' }
    });
    assert.equal(imageDocument.status, 400);
    assert.equal(imageDocument.json.code, 'DOCUMENT_IMAGE_FORBIDDEN');

    await seedQuiz(familyA, profileA, 'quiz-a');
    await seedQuiz(familyB, profileB, 'quiz-b');

    const blockedPhotoPublication = await api(
      base, `/profiles/${profileA}/quizzes`, parentA.session, deviceA, 'POST',
      { quizId: 'quiz-client-photo', chapterId: 'fractions', title: 'Client quiz',
        subject: 'Maths', level: '6e', quizType: 'photo', bonus: false,
        questions: [{ id: 'q1', choices: [{ id: 'c1' }, { id: 'c2' }], correctChoiceId: 'c1' }] }
    );
    assert.equal(blockedPhotoPublication.status, 403);
    assert.equal(blockedPhotoPublication.json.code, 'QUIZ_PUBLICATION_FORBIDDEN');

    const metadataQuizBody = {
      quizId: 'quiz-meta', chapterId: 'fractions', title: 'Les fractions',
      subject: 'Maths', level: '6e', quizType: 'training', bonus: false,
      questions: [{
        id: 'q1',
        choices: [{ id: 'q1-c1' }, { id: 'q1-c2' }],
        correctChoiceId: 'q1-c1'
      }]
    };
    const metadataQuiz = await api(
      base, `/profiles/${profileA}/quizzes`, parentA.session, deviceA, 'POST', metadataQuizBody
    );
    assert.equal(metadataQuiz.status, 201, JSON.stringify(metadataQuiz.json));
    assert.equal(metadataQuiz.json.quiz.quizId, 'quiz-meta');
    const duplicateMetadataQuiz = await api(
      base, `/profiles/${profileA}/quizzes`, parentA.session, deviceA, 'POST', metadataQuizBody
    );
    assert.equal(duplicateMetadataQuiz.status, 201);
    assert.equal(duplicateMetadataQuiz.json.quiz.duplicate, true);
    const metadataQuizRow = await sql`
      select title, subject, level, quiz_type
      from flamquiz.quiz_versions
      where family_id = ${familyA} and profile_id = ${profileA}
        and quiz_id = 'quiz-meta' and quiz_version = ${metadataQuiz.json.quiz.quizVersion}
    `;
    assert.deepEqual(metadataQuizRow[0], {
      title: 'Les fractions', subject: 'Maths', level: '6e', quiz_type: 'training'
    });

    const trainingQuiz = await api(
      base, `/profiles/${profileA}/quizzes`, parentA.session, deviceA, 'POST',
      { ...metadataQuizBody, quizId: 'quiz-training', quizType: 'training', bonus: false }
    );
    assert.equal(trainingQuiz.status, 201);
    const trainingReward = await sql`
      select reward from flamquiz.quiz_versions
      where family_id = ${familyA} and profile_id = ${profileA}
        and quiz_id = 'quiz-training' and quiz_version = ${trainingQuiz.json.quiz.quizVersion}
    `;
    assert.equal(trainingReward[0].reward.bonus, true, 'training quizzes must never earn stars');
    const metadataUpdate = await api(
      base, `/profiles/${profileA}/quizzes/quiz-meta/metadata`, parentA.session, deviceA, 'POST',
      {
        quizVersion: metadataQuiz.json.quiz.quizVersion,
        title: 'Fractions - chapitre 1', chapterId: 'fractions-chapitre-1',
        subject: 'Maths', level: '6e',
        questions: [{ id: 'q1', choices: [{ id: 'c1' }, { id: 'c2' }], correctChoiceId: 'c2' }]
      }
    );
    assert.equal(metadataUpdate.status, 201, JSON.stringify(metadataUpdate.json));
    const updatedMetadataRow = await sql`
      select title, chapter_id, questions, reward
      from flamquiz.quiz_versions
      where family_id = ${familyA} and profile_id = ${profileA}
        and quiz_id = 'quiz-meta' and quiz_version = ${metadataUpdate.json.quiz.quizVersion}
    `;
    assert.equal(updatedMetadataRow[0].title, 'Fractions - chapitre 1');
    assert.equal(updatedMetadataRow[0].chapter_id, 'fractions-chapitre-1');
    assert.equal(updatedMetadataRow[0].questions[0].correctChoiceId, 'q1-c1',
      'metadata updates must preserve server-owned answer keys');
    assert.equal(updatedMetadataRow[0].reward.bonus, true);

    const secondSessionClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    clients.push(secondSessionClient);
    const secondSession = await secondSessionClient.auth.signInWithPassword({
      email: parentA.email,
      password: parentA.password
    });
    assert.ifError(secondSession.error);
    const secondDevice = await enroll(base, {
      session: secondSession.data.session
    }, 'A second device');

    const securityRows = await sql`
      select
        count(*)::int as table_count,
        count(*) filter (where c.relrowsecurity)::int as rls_count,
        has_schema_privilege('anon', 'flamquiz', 'USAGE') as anon_schema_usage,
        has_schema_privilege('authenticated', 'flamquiz', 'USAGE') as authenticated_schema_usage,
        has_table_privilege('anon', 'flamquiz.profiles', 'SELECT') as anon_table_select,
        has_table_privilege('authenticated', 'flamquiz.profiles', 'SELECT') as authenticated_table_select
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'flamquiz' and c.relkind = 'r'
    `;
    assert.equal(securityRows[0].table_count, 14);
    assert.equal(securityRows[0].rls_count, 14);
    assert.equal(securityRows[0].anon_schema_usage, false);
    assert.equal(securityRows[0].authenticated_schema_usage, false);
    assert.equal(securityRows[0].anon_table_select, false);
    assert.equal(securityRows[0].authenticated_table_select, false);

    const postgrestExposure = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=*`, {
      headers: {
        apikey: PUBLISHABLE_KEY,
        authorization: `Bearer ${parentA.session.access_token}`,
        'accept-profile': 'flamquiz'
      }
    });
    assert.equal(postgrestExposure.status, 406, 'private flamquiz schema must not be exposed through PostgREST');

    const foreign = await api(base, `/profiles/${profileB}/snapshot`, parentA.session, deviceA);
    assert.equal(foreign.status, 403, 'family A must not read family B profile');

    const initial = await api(base, `/profiles/${profileA}/snapshot`, parentA.session, deviceA);
    assert.equal(initial.status, 200);
    assert.equal(initial.json.snapshot.revision, 0);
    await validateDec035Snapshot(initial.json.snapshot, {
      type: 'profile', familyId: familyA, profileId: profileA
    });

    const forgedReward = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST',
      { ...completion('op-forged-reward', 'attempt-forged-reward', 'quiz-a', 0), percent: 100, stars: 100 }
    );
    assert.equal(forgedReward.status, 400);
    assert.equal(forgedReward.json.code, 'CLIENT_REWARD_FORBIDDEN');

    const forgedScope = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST',
      { ...completion('op-forged-scope', 'attempt-forged-scope', 'quiz-a', 0), familyId: familyB }
    );
    assert.equal(forgedScope.status, 403);
    assert.equal(forgedScope.json.code, 'FORBIDDEN');

    const firstBody = {
      ...completion('op-1', 'attempt-1', 'quiz-a', 0),
      sessionToken: parentA.session.access_token
    };
    const first = await api(base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', firstBody);
    assert.equal(first.status, 200, JSON.stringify(first.json));
    assert.equal(first.json.duplicate, false);
    assert.equal(first.json.snapshot.source, 'server');
    assert.equal(first.json.outcome.percent, 100);
    assert.equal(first.json.outcome.stars, 2);
    assert.equal(first.json.receipt.revision, 1);
    const firstReward = await sql`
      select quiz_id, reward_day, stars, record_bonus, new_record
      from flamquiz.reward_events
      where family_id = ${familyA} and profile_id = ${profileA} and attempt_id = 'attempt-1'
    `;
    assert.equal(firstReward[0].quiz_id, 'quiz-a');
    assert.ok(firstReward[0].reward_day);
    assert.equal(firstReward[0].stars, 2);
    assert.equal(firstReward[0].record_bonus, false);
    assert.equal(firstReward[0].new_record, false);
    const firstHistoryEntry = first.json.snapshot.data.history.find(entry => entry.attemptId === 'attempt-1');
    const firstRewardEntry = first.json.snapshot.data.rewardEvents.find(entry => entry.attemptId === 'attempt-1');
    assert.equal(firstHistoryEntry.newRecord, false);
    assert.equal(firstRewardEntry.recordBonus, false);
    assert.equal(firstRewardEntry.newRecord, false);

    const forgedStars = await api(base, `/profiles/${profileA}/documents/etoiles`, parentA.session, deviceA, 'PUT', {
      baseRevision: 0, data: { id: 'etoiles', total: 999, log: [{ a: 'attempt-1', o: 'op-1', t: 1, s: 99, ok: 0, n: 1, u: 1, c: 'Fake', p: profileA, ti: 'Forged title', i: 'quiz-a', ch: 'fake', m: 'Fake' }] }
    });
    assert.equal(forgedStars.status, 200);
    const forgedBest = await api(base, `/profiles/${profileA}/documents/quiz-a`, parentA.session, deviceA, 'PUT', {
      baseRevision: 0, data: { id: 'quiz-a', quizId: 'quiz-a', best: 999, questions: [{ q: 'fictitious' }] }
    });
    assert.equal(forgedBest.status, 200);
    const authoritativeDocuments = await api(base, `/profiles/${profileA}/documents`, parentA.session, deviceA);
    const authoritativeStars = authoritativeDocuments.json.documents.find(document => document.id === 'etoiles');
    const authoritativeQuiz = authoritativeDocuments.json.documents.find(document => document.id === 'quiz-a');
    assert.equal(authoritativeStars.payload.total, 2, 'client must not override server star total');
    assert.equal(authoritativeQuiz.payload.best, 4, 'client must not override server best quiz score');
    const authoritativeAttempt = authoritativeStars.payload.log.find(entry => entry.a === 'attempt-1');
    assert.ok(authoritativeAttempt);
    assert.equal(authoritativeAttempt.ok, 4, 'client must not override server earned points');
    assert.equal(authoritativeAttempt.n, 4);
    assert.equal(authoritativeAttempt.s, 2, 'client must not override server reward');
    assert.equal(authoritativeAttempt.u, 0);
    assert.equal(authoritativeAttempt.ti, 'Fractions');
    assert.equal(authoritativeAttempt.m, 'Maths');
    assert.equal(authoritativeAttempt.c, '6e');
    assert.equal(authoritativeAttempt.pending, false);
    assert.equal(first.json.snapshots.dec035.revision, 1);

    const replay = await api(base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', firstBody);
    assert.equal(replay.status, 200);
    assert.equal(replay.json.duplicate, true);
    assert.equal(replay.json.duplicateOperation, undefined);
    assert.equal(replay.json.receipt.receiptId, first.json.receipt.receiptId);
    assert.equal(replay.json.snapshots.dec035.revision, 1);

    const duplicateAttempt = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST',
      completion('op-duplicate', 'attempt-1', 'quiz-a', 1)
    );
    assert.equal(duplicateAttempt.status, 200);
    assert.equal(duplicateAttempt.json.duplicateAttempt, true);
    assert.equal(duplicateAttempt.json.receipt.receiptId, first.json.receipt.receiptId);

    const operationCollision = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST',
      completion('op-1', 'attempt-other', 'quiz-a', 1, 'c4')
    );
    assert.equal(operationCollision.status, 409);
    assert.equal(operationCollision.json.code, 'OPERATION_ID_CONFLICT');

    const staleBody = completion('op-stale', 'attempt-stale', 'quiz-a', 0);
    const stale = await api(base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', staleBody);
    assert.equal(stale.status, 409);
    assert.equal(stale.json.code, 'REVISION_CONFLICT');
    assert.equal(stale.json.snapshot.source, 'server');
    assert.equal(stale.json.retryable, true);
    assert.equal(stale.json.conflict.reason, 'STALE_REVISION');
    assert.equal(stale.json.snapshots.dec035.revision, 2);

    const staleReplay = await api(base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', staleBody);
    assert.equal(staleReplay.status, 409);
    assert.equal(staleReplay.json.code, 'REVISION_CONFLICT');
    assert.equal(staleReplay.json.duplicate, true);
    assert.equal(staleReplay.json.snapshots.dec035.revision, 2);

    const rebased = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST',
      completion('op-stale', 'attempt-stale', 'quiz-a', 2)
    );
    assert.equal(rebased.status, 200, JSON.stringify(rebased.json));
    assert.equal(rebased.json.receipt.revision, 3);
    assert.equal(rebased.json.outcome.stars, 0, 'same quiz must not award twice on the same reward day');

    const concurrentBodies = [
      completion('op-concurrent-a', 'attempt-concurrent-a', 'quiz-a', 3),
      completion('op-concurrent-b', 'attempt-concurrent-b', 'quiz-a', 3, 'c4')
    ];
    const concurrent = await Promise.all([
      api(base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', concurrentBodies[0]),
      api(base, `/profiles/${profileA}/completions`, secondSession.data.session, secondDevice, 'POST', concurrentBodies[1])
    ]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
    const afterConcurrent = await api(base, `/profiles/${profileA}/snapshot`, parentA.session, deviceA);
    assert.equal(afterConcurrent.json.snapshot.revision, 5);

    const principal = await authenticator.authorize({
      headers: {
        authorization: `Bearer ${parentA.session.access_token}`,
        'x-device-id': deviceA
      }
    }, profileA);
    const rollbackBody = completion('op-rollback', 'attempt-rollback', 'quiz-a', 5);
    await assert.rejects(
      () => completeQuiz(sql, principal, rollbackBody, { failAfterReceipt: true }),
      /injected failure after receipt insert/
    );
    const rollbackRows = await sql`
      select
        (select count(*)::int from flamquiz.operations where family_id = ${familyA} and profile_id = ${profileA} and operation_id = 'op-rollback') as operations,
        (select count(*)::int from flamquiz.attempts where family_id = ${familyA} and profile_id = ${profileA} and attempt_id = 'attempt-rollback') as attempts,
        (select count(*)::int from flamquiz.receipts where family_id = ${familyA} and profile_id = ${profileA} and operation_id = 'op-rollback') as receipts,
        (select revision from flamquiz.profile_aggregates where family_id = ${familyA} and profile_id = ${profileA}) as revision
    `;
    assert.equal(rollbackRows[0].operations, 0);
    assert.equal(rollbackRows[0].attempts, 0);
    assert.equal(rollbackRows[0].receipts, 0);
    assert.equal(revisionFromDatabase(rollbackRows[0].revision), 5);

    const afterRollback = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', rollbackBody
    );
    assert.equal(afterRollback.status, 200);
    assert.equal(afterRollback.json.receipt.revision, 6);

    const decSnapshot = await api(base, `/profiles/${profileA}/snapshot?format=dec035`, parentA.session, deviceA);
    assert.equal(decSnapshot.status, 200);
    await validateDec035Snapshot(decSnapshot.json.snapshot, {
      type: 'profile', familyId: familyA, profileId: profileA
    });
    const m153Snapshot = await api(base, `/profiles/${profileA}/snapshot?format=m153`, parentA.session, deviceA);
    assert.equal(m153Snapshot.status, 200);
    await validateHistoricalSnapshot(m153Snapshot.json.snapshot, {
      familyId: familyA, profileId: profileA
    });

    const localRestoreState = { cache: null, quarantine: [] };
    assert.equal(applySnapshotToLocal(localRestoreState, m153Snapshot.json.snapshot), 'applied');
    assert.equal(localRestoreState.cache.revision, 6);
    assert.equal(applySnapshotToLocal(localRestoreState, m153Snapshot.json.snapshot), 'unchanged');
    const conflictingEqualRevision = structuredClone(m153Snapshot.json.snapshot);
    conflictingEqualRevision.payloadHash = '0'.repeat(64);
    assert.equal(applySnapshotToLocal(localRestoreState, conflictingEqualRevision), 'conflict');
    assert.equal(localRestoreState.quarantine.length, 1);

    const foreignDec035 = structuredClone(decSnapshot.json.snapshot);
    foreignDec035.scope.familyId = familyB;
    await assert.rejects(
      () => validateDec035Snapshot(foreignDec035, {
        type: 'profile', familyId: familyA, profileId: profileA
      }),
      (error) => error.code === 'SNAPSHOT_FOREIGN'
    );
    const foreignM153 = structuredClone(m153Snapshot.json.snapshot);
    foreignM153.familyId = familyB;
    foreignM153.data.familyId = familyB;
    await assert.rejects(
      () => validateHistoricalSnapshot(foreignM153, {
        familyId: familyA, profileId: profileA
      })
    );

    const attemptRead = await api(
      base, `/profiles/${profileA}/attempts/attempt-rollback`, parentA.session, deviceA
    );
    assert.equal(attemptRead.status, 200);
    assert.equal(attemptRead.json.attempt.outcome.percent, 100);

    const attemptCollisionBody = completion('op-attempt-collision', 'attempt-1', 'quiz-a', 6, 'c4');
    const attemptCollision = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', attemptCollisionBody
    );
    assert.equal(attemptCollision.status, 409);
    assert.equal(attemptCollision.json.code, 'ATTEMPT_ID_CONFLICT');
    assert.equal(attemptCollision.json.conflict.reason, 'ATTEMPT_COLLISION');
    assert.equal(attemptCollision.json.conflict.code, 'ATTEMPT_ID_CONFLICT');
    assert.equal(attemptCollision.json.snapshots.dec035.revision, 7);

    const attemptCollisionReplay = await api(
      base, `/profiles/${profileA}/completions`, parentA.session, deviceA, 'POST', attemptCollisionBody
    );
    assert.equal(attemptCollisionReplay.status, 409);
    assert.equal(attemptCollisionReplay.json.duplicate, true);
    assert.equal(attemptCollisionReplay.json.snapshots.dec035.revision, 7);

    await assert.rejects(
      () => sql`update flamquiz.quiz_versions set chapter_id = 'tampered' where family_id = ${familyA} and profile_id = ${profileA} and quiz_id = 'quiz-a'`,
      (error) => error.code === '55000'
    );

    const responseText = JSON.stringify([first.json, replay.json, decSnapshot.json, m153Snapshot.json]);
    assert.equal(responseText.includes(SERVICE_KEY), false, 'service key must never appear in API responses');

    const revokeFirst = await api(
      base, `/devices/${deviceA}/revoke`, secondSession.data.session, secondDevice, 'POST', {}
    );
    assert.equal(revokeFirst.status, 200);
    const revokedDeviceRead = await api(base, '/family/snapshot', parentA.session, deviceA);
    assert.equal(revokedDeviceRead.status, 401);

    const thirdSessionClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    clients.push(thirdSessionClient);
    const thirdSession = await thirdSessionClient.auth.signInWithPassword({
      email: parentA.email,
      password: parentA.password
    });
    assert.ifError(thirdSession.error);
    const thirdDevice = await enroll(base, { session: thirdSession.data.session }, 'A third device');

    const localLogout = await api(
      base, '/sessions/logout', thirdSession.data.session, thirdDevice, 'POST', {}
    );
    assert.equal(localLogout.status, 200);
    const locallyRevokedRead = await api(base, '/family/snapshot', thirdSession.data.session, thirdDevice);
    assert.equal(locallyRevokedRead.status, 401);
    const otherSessionStillActive = await api(base, '/family/snapshot', secondSession.data.session, secondDevice);
    assert.equal(otherSessionStillActive.status, 200);

    const revokeAll = await api(
      base, '/sessions/revoke-all', secondSession.data.session, secondDevice, 'POST', {}
    );
    assert.equal(revokeAll.status, 200);
    const revokedSessionRead = await api(base, '/family/snapshot', secondSession.data.session, secondDevice);
    assert.equal(revokedSessionRead.status, 401);

    await t.test('both families have independent family aggregates', async () => {
      const rows = await sql`
        select family_id, revision from flamquiz.family_aggregates
        where family_id = ${familyA} or family_id = ${familyB}
        order by family_id
      `;
      assert.equal(rows.length, 2);
      assert.ok(rows.every((row) => revisionFromDatabase(row.revision) === 1));
    });
  } finally {
    if (serverStarted) await new Promise((resolve) => server.close(resolve));
    for (const userId of userIds) {
      try {
        await sql.begin(async (tx) => {
          await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
          await tx`delete from flamquiz.families where owner_account_id = ${userId}`;
        });
      } catch {}
      await admin.auth.admin.deleteUser(userId).catch(() => {});
    }
    await sql.end();
  }
});
