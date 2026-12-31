import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import {
  PASSWORD,
  createParent,
  envValue,
  makeRuntime,
  technicalQuestions
} from './catalogue-helpers.js';

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm160-local-test-pepper-0123456789';
const LESSONS = [
  '6e.maths.nombres-et-calculs.calcul',
  '6e.maths.nombres-et-calculs.nombres-decimaux',
  '6e.maths.nombres-et-calculs.fractions'
];

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement L3 incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const sql = createDatabase(DATABASE_URL);
let server;
let baseUrl;
let profileCounter = 0;

test.before(async () => {
  const app = createApp({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [] });
  server = app.server;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  await sql.end();
});

async function newProfile(label) {
  profileCounter += 1;
  const email = `m176-${label}-${Date.now()}-${profileCounter}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = makeRuntime({ baseUrl, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`l3-m176-${label}-${profileCounter}`);
  const family = await runtime.createFamily(`Fixture jetable M176 ${label}`);
  const profile = await runtime.createProfile(`Profil ${label}`, family.snapshot.revision, '6e');
  return {
    runtime,
    familyId: family.family.family_id,
    profileId: profile.profile.profile_id
  };
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

async function seedQuiz(familyId, profileId, quizId, quizType, count = 2) {
  await sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, ${quizId}, 'v1', 'FIXTURE M176 — NE PAS PUBLIER',
      'Maths', '6e', ${quizType}, 'nombres-et-calculs',
      ${sql.json(technicalQuestions(count).map(question => ({ ...question, points: 1 })))}::jsonb,
      ${sql.json({ bonus: false, thresholds: [{ minPercent: 0, stars: 100 }] })}::jsonb
    )`;
}

async function publishTraining(runtime, profileId, quizId, lessonId) {
  const published = await runtime.publishQuizVersion(profileId, {
    quizId,
    chapterId: 'nombres-et-calculs',
    title: 'FIXTURE M176 — NE PAS PUBLIER',
    subject: 'Maths',
    level: '6e',
    lessonId,
    quizType: 'training',
    questions: technicalQuestions(8)
  });
  return published.quiz.quizVersion;
}

async function complete(runtime, profileId, quizId, quizVersion, operationId, correct = true) {
  const snapshot = await runtime.getProfileSnapshot(profileId, 'm153');
  const result = await runtime.completeQuiz(profileId, {
    operationId: `op-${operationId}`,
    attemptId: `attempt-${operationId}`,
    quizId,
    quizVersion,
    baseRevision: snapshot.snapshot.revision,
    answers: technicalQuestions(quizId.startsWith('training-') ? 8 : 2).map((question, index) => ({
      questionId: question.id,
      choiceId: correct || index === 1 ? `${question.id}-c1` : `${question.id}-c2`
    }))
  });
  assert.equal(result.status, 'applied', JSON.stringify(result));
  return result;
}

async function insertDirectAttempt({ familyId, profileId, quizId, quizVersion = 'v1', attemptId, earnedPoints, maxScore, createdAtSql, newRecord = false }) {
  await sql`
    insert into flamquiz.operations(
      family_id, profile_id, operation_id, attempt_id, payload_hash, operation_fingerprint, status, revision
    ) values (
      ${familyId}, ${profileId}, ${'op-' + attemptId}, ${attemptId}, ${digest('payload-' + attemptId)},
      ${digest('fingerprint-' + attemptId)}, 'applied', 1
    )`;
  await sql`
    insert into flamquiz.attempts(
      family_id, profile_id, attempt_id, operation_id, quiz_id, quiz_version, payload_hash, outcome, status, created_at
    ) values (
      ${familyId}, ${profileId}, ${attemptId}, ${'op-' + attemptId}, ${quizId}, ${quizVersion},
      ${digest('payload-' + attemptId)},
      ${sql.json({
        chapterId: 'nombres-et-calculs', percent: (earnedPoints / maxScore) * 100,
        earnedPoints, maxScore, newRecord, stars: 0
      })}::jsonb,
      'completed', ${createdAtSql}
    )`;
}

async function progression(runtime, profileId) {
  const snapshot = await runtime.getProfileSnapshot(profileId, 'm153');
  return snapshot.snapshot;
}

test('L3 M176 — volume, jours, records et révisions ne créent ni badge ni étoile, sans effacer les tentatives', async () => {
  const { runtime, familyId, profileId } = await newProfile('volume');
  await seedQuiz(familyId, profileId, 'photo-m176', 'photo');
  await seedQuiz(familyId, profileId, 'revision-m176', 'revision');

  for (let index = 0; index < 12; index += 1) {
    const result = await complete(runtime, profileId, 'photo-m176', 'v1', `volume-${index}`, index !== 0);
    assert.equal(result.outcome.stars, 0);
    assert.equal(result.outcome.newRecord, index === 1);
  }
  for (let index = 0; index < 6; index += 1) {
    await insertDirectAttempt({
      familyId, profileId, quizId: 'photo-m176', attemptId: `dated-photo-${index}`,
      earnedPoints: 2, maxScore: 2, createdAtSql: sql`now() - (${10 + index} * interval '1 day')`
    });
  }
  for (let index = 0; index < 35; index += 1) {
    await insertDirectAttempt({
      familyId, profileId, quizId: 'revision-m176', attemptId: `dated-revision-${index}`,
      earnedPoints: 1, maxScore: 2, createdAtSql: sql`now() - (${100 + index} * interval '1 day')`
    });
  }

  const snapshot = await progression(runtime, profileId);
  assert.equal(snapshot.data.progression.metrics.quiz, 18);
  assert.equal(snapshot.data.progression.metrics.days, 7);
  assert.equal(snapshot.data.progression.metrics.rev, 35);
  assert.equal(snapshot.data.progression.metrics.perfect, 17);
  assert.equal(snapshot.data.progression.metrics.up, 1);
  assert.equal(snapshot.data.progression.metrics.stars, 0);
  assert.deepEqual(snapshot.data.progression.eligibleBadges, []);
  assert.deepEqual(snapshot.data.progression.badges, []);
  assert.deepEqual(snapshot.data.progression.personalization, { avatarRevisionTier: 0, colorRevisionTier: 0 });
  assert.equal(snapshot.data.progression.flame.currentStreak, 0);
  assert.equal(snapshot.data.progression.flame.lostDays, 0);
  assert.equal(snapshot.data.history.length, 53);
  assert.equal(snapshot.data.rewardEvents.length, 12);
  assert.equal(snapshot.data.projection.starsTotal, 0);

  const [attempts, rewards, badges] = await Promise.all([
    sql`select count(*)::int as n from flamquiz.attempts where family_id = ${familyId} and profile_id = ${profileId}`,
    sql`select stars, record_bonus, new_record from flamquiz.reward_events where family_id = ${familyId} and profile_id = ${profileId}`,
    sql`select badge_id from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}`
  ]);
  assert.equal(attempts[0].n, 53);
  assert.equal(rewards.length, 12);
  assert.ok(rewards.every(row => Number(row.stars) === 0 && row.record_bonus === false));
  assert.equal(rewards.filter(row => row.new_record).length, 1);
  assert.equal(badges.length, 0);
});

test('L3 M176 — acquis et étoiles historiques survivent à l’inactivité et à un nouveau record sans récompense', async () => {
  const { runtime, familyId, profileId } = await newProfile('historique');
  await seedQuiz(familyId, profileId, 'photo-m176-history', 'photo');
  await insertDirectAttempt({
    familyId, profileId, quizId: 'photo-m176-history', attemptId: 'historical-attempt',
    earnedPoints: 1, maxScore: 2, createdAtSql: sql`now() - interval '60 days'`
  });
  await sql`
    insert into flamquiz.reward_events(
      family_id, profile_id, attempt_id, quiz_id, reward_day, stars, record_bonus, new_record, created_at
    ) values (
      ${familyId}, ${profileId}, 'historical-attempt', 'photo-m176-history',
      (now() - interval '60 days')::date, 7, true, false, now() - interval '60 days'
    )`;
  for (const badgeId of ['q1', 'j5', 'p1', 'e3']) {
    await sql`
      insert into flamquiz.profile_badges(family_id, profile_id, badge_id, attempt_id, acquired_at)
      values (${familyId}, ${profileId}, ${badgeId}, 'historical-attempt', now() - interval '60 days')`;
  }
  const badgesBefore = await sql`
    select badge_id, attempt_id, acquired_at from flamquiz.profile_badges
    where family_id = ${familyId} and profile_id = ${profileId} order by badge_id`;
  const before = await progression(runtime, profileId);
  assert.equal(before.data.progression.metrics.stars, 7);
  assert.deepEqual(before.data.progression.badges, ['q1', 'j5', 'p1', 'e3']);
  assert.equal(before.data.progression.flame.currentStreak, 0);
  assert.equal(before.data.progression.flame.lostDays, 0);

  const result = await complete(runtime, profileId, 'photo-m176-history', 'v1', 'after-interruption', true);
  assert.equal(result.outcome.stars, 0);
  assert.equal(result.outcome.newRecord, true);
  const after = await progression(runtime, profileId);
  assert.equal(after.data.progression.metrics.stars, 7);
  assert.equal(after.data.projection.starsTotal, 7);
  assert.deepEqual(after.data.progression.badges, ['q1', 'j5', 'p1', 'e3']);
  assert.deepEqual(after.data.progression.eligibleBadges, []);
  assert.equal(after.data.progression.flame.currentStreak, 0);
  assert.equal(after.data.progression.flame.lostDays, 0);
  assert.equal(after.data.history.length, 2);
  assert.equal(after.data.rewardEvents.length, 2);
  assert.ok(after.data.history.some(entry => entry.attemptId === 'historical-attempt'));
  assert.ok(after.data.rewardEvents.some(entry => entry.attemptId === 'historical-attempt' && entry.stars === 7 && entry.recordBonus === true));

  const badgesAfter = await sql`
    select badge_id, attempt_id, acquired_at from flamquiz.profile_badges
    where family_id = ${familyId} and profile_id = ${profileId} order by badge_id`;
  assert.deepEqual(badgesAfter, badgesBefore);
  const newReward = await sql`
    select stars, record_bonus, new_record from flamquiz.reward_events
    where family_id = ${familyId} and profile_id = ${profileId} and attempt_id = 'attempt-after-interruption'`;
  assert.equal(Number(newReward[0].stars), 0);
  assert.equal(newReward[0].record_bonus, false);
  assert.equal(newReward[0].new_record, true);
});

test('L3 M176 — le badge e3 est acquis au troisième nouveau franchissement puis les répétitions ne contournent pas les seuils', async () => {
  const { runtime, familyId, profileId } = await newProfile('pedagogique');
  const versions = [];
  for (let index = 0; index < LESSONS.length; index += 1) {
    versions.push(await publishTraining(runtime, profileId, `training-${index}`, LESSONS[index]));
  }
  for (let index = 0; index < 2; index += 1) {
    await complete(runtime, profileId, `training-${index}`, versions[index], `lesson-${index}`, true);
    const snapshot = await progression(runtime, profileId);
    assert.deepEqual(snapshot.data.progression.badges, []);
    assert.deepEqual(snapshot.data.progression.eligibleBadges, []);
  }
  const third = await complete(runtime, profileId, 'training-2', versions[2], 'lesson-2', true);
  assert.equal(third.outcome.stars, 0);
  const acquired = await progression(runtime, profileId);
  assert.deepEqual(acquired.data.progression.eligibleBadges, ['e3']);
  assert.deepEqual(acquired.data.progression.acquiredBadges, ['e3']);
  assert.deepEqual(acquired.data.progression.badges, ['e3']);
  const badgeRow = await sql`
    select attempt_id from flamquiz.profile_badges
    where family_id = ${familyId} and profile_id = ${profileId} and badge_id = 'e3'`;
  assert.equal(badgeRow.length, 1);
  assert.equal(badgeRow[0].attempt_id, 'attempt-lesson-2');

  for (let index = 0; index < 10; index += 1) {
    const repeated = await complete(runtime, profileId, 'training-0', versions[0], `repeat-${index}`, false);
    assert.equal(repeated.outcome.stars, 0);
  }
  const repeatedSnapshot = await progression(runtime, profileId);
  assert.equal(repeatedSnapshot.data.progression.lessons.find(lesson => lesson.lessonId === LESSONS[0]).attempts, 11);
  assert.equal(repeatedSnapshot.data.progression.metrics.explored, 3);
  assert.equal(repeatedSnapshot.data.progression.metrics.mastered, 3);
  assert.equal(repeatedSnapshot.data.progression.metrics.stars, 0);
  assert.deepEqual(repeatedSnapshot.data.progression.badges, ['e3']);
  const badges = await sql`select badge_id from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.deepEqual(badges.map(row => row.badge_id), ['e3']);
});

test('L3 M176 — répétitions sans maîtrise et ancienne éligibilité ne produisent aucune attribution rétroactive', async () => {
  const repeatedProfile = await newProfile('repetition');
  const repeatedVersion = await publishTraining(repeatedProfile.runtime, repeatedProfile.profileId, 'training-repeat', LESSONS[0]);
  for (let index = 0; index < 20; index += 1) {
    await complete(repeatedProfile.runtime, repeatedProfile.profileId, 'training-repeat', repeatedVersion, `low-${index}`, false);
  }
  const repeated = await progression(repeatedProfile.runtime, repeatedProfile.profileId);
  assert.equal(repeated.data.progression.lessons.find(lesson => lesson.lessonId === LESSONS[0]).attempts, 20);
  assert.equal(repeated.data.progression.metrics.explored, 0);
  assert.equal(repeated.data.progression.metrics.mastered, 0);
  assert.deepEqual(repeated.data.progression.eligibleBadges, []);
  assert.deepEqual(repeated.data.progression.badges, []);

  const retro = await newProfile('retro');
  for (let index = 0; index < LESSONS.length; index += 1) {
    const version = await publishTraining(retro.runtime, retro.profileId, `training-retro-${index}`, LESSONS[index]);
    await insertDirectAttempt({
      familyId: retro.familyId, profileId: retro.profileId, quizId: `training-retro-${index}`,
      quizVersion: version, attemptId: `retro-${index}`, earnedPoints: 8, maxScore: 8,
      createdAtSql: sql`now() - (${index} * interval '1 hour')`
    });
  }
  const eligibleBefore = await progression(retro.runtime, retro.profileId);
  assert.deepEqual(eligibleBefore.data.progression.eligibleBadges, ['e3']);
  assert.deepEqual(eligibleBefore.data.progression.acquiredBadges, []);
  assert.deepEqual(eligibleBefore.data.progression.badges, []);
  await seedQuiz(retro.familyId, retro.profileId, 'photo-m176-retro', 'photo');
  await complete(retro.runtime, retro.profileId, 'photo-m176-retro', 'v1', 'unrelated-completion', true);
  const eligibleAfter = await progression(retro.runtime, retro.profileId);
  assert.deepEqual(eligibleAfter.data.progression.eligibleBadges, ['e3']);
  assert.deepEqual(eligibleAfter.data.progression.acquiredBadges, []);
  assert.deepEqual(eligibleAfter.data.progression.badges, []);
  const badges = await sql`select badge_id from flamquiz.profile_badges where family_id = ${retro.familyId} and profile_id = ${retro.profileId}`;
  assert.equal(badges.length, 0);
});
