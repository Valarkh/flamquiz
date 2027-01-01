import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createDatabase } from '../../backend/src/db.js';
import { createApp } from '../../backend/src/app.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const DATABASE_URL = process.env.DATABASE_URL;
const MAILPIT_URL = process.env.MAILPIT_URL;
const AUTOCONFIRM = process.env.B1_AUTOCONFIRM === '1';
const APP_ORIGIN = 'http://127.0.0.1:4173';

for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, PUBLISHABLE_KEY, DATABASE_URL })) {
  if (!value) throw new Error(`${name} is required`);
}
if (!AUTOCONFIRM && !MAILPIT_URL) throw new Error('MAILPIT_URL is required for real conversion proof tests');

const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const newClient = () => createClient(SUPABASE_URL, PUBLISHABLE_KEY, authOptions);
const admin = createClient(SUPABASE_URL, SERVICE_KEY, authOptions);

function claims(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

async function mailLink(email, type = 'email_change') {
  const base = MAILPIT_URL.replace(/\/$/, '');
  const list = await (await fetch(`${base}/api/v1/messages`)).json();
  const rows = (list.messages || []).filter(message => (message.To || []).some(recipient => recipient.Address?.toLowerCase() === email.toLowerCase()));
  for (const row of rows) {
    const detail = await (await fetch(`${base}/api/v1/message/${encodeURIComponent(row.ID)}`)).json();
    const match = String(detail.HTML || detail.Text || '').match(/href="([^"]+)"/) || String(detail.Text || '').match(/https?:\/\/[^\s]+/);
    if (!match) continue;
    const link = match[1].replace(/&amp;/g, '&').replace(/[)\],.]+$/, '');
    if (new URL(link).searchParams.get('type') === type) return link;
  }
  throw new Error(`confirmation link not found for ${type}`);
}

async function callbackSession(link, expectedType = 'email_change') {
  const response = await fetch(link, { redirect: 'manual' });
  assert.equal(response.status, 303);
  const location = response.headers.get('location');
  assert.ok(location);
  const target = new URL(location);
  const fragment = new URLSearchParams(target.hash.slice(1));
  assert.equal(fragment.get('type'), expectedType);
  assert.ok(fragment.get('access_token'));
  assert.ok(fragment.get('refresh_token'));
  return {
    accessToken: fragment.get('access_token'),
    refreshToken: fragment.get('refresh_token'),
    intentId: target.searchParams.get('intent')
  };
}

async function harness(t, run) {
  const sql = createDatabase(DATABASE_URL);
  const { server } = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    allowedOrigins: [APP_ORIGIN],
    generateQuiz: async () => { throw new Error('AI must not be called in B1 identity tests'); }
  });
  const userIds = [];
  let base;
  t.after(async () => {
    if (server.listening) {
      server.close();
      await once(server, 'close');
    }
    await sql.end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;

  async function api(path, token, deviceId, method = 'GET', body = undefined) {
    const headers = { authorization: `Bearer ${token}` };
    if (deviceId) headers['x-device-id'] = deviceId;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const json = await response.json();
    return { status: response.status, json };
  }

  async function anonymous(label) {
    const client = newClient();
    const result = await client.auth.signInAnonymously();
    assert.ifError(result.error);
    assert.ok(result.data.session?.access_token);
    userIds.push(result.data.user.id);
    return { client, session: result.data.session, userId: result.data.user.id, label };
  }

  async function parent(label) {
    const email = `b1-${label}-${randomUUID()}@example.test`;
    const password = `B1-${randomUUID()}-Aa9!`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ifError(created.error);
    userIds.push(created.data.user.id);
    const client = newClient();
    const signedIn = await client.auth.signInWithPassword({ email, password });
    assert.ifError(signedIn.error);
    return { client, session: signedIn.data.session, userId: created.data.user.id, email, password };
  }

  async function enroll(session, name = 'Navigateur B1') {
    const response = await api('/devices/enroll', session.access_token, null, 'POST', { name });
    assert.equal(response.status, 201, JSON.stringify(response.json));
    return response.json.deviceId;
  }

  async function bootstrap(session, deviceId, displayName = 'Enfant invité') {
    return api('/guest/bootstrap', session.access_token, deviceId, 'POST', { displayName, level: '6e' });
  }

  await run({ sql, api, anonymous, parent, enroll, bootstrap, userIds });
}

test('M170-B1 L3: guest separation, atomic bootstrap, permissions, real conversion and revocation', { skip: AUTOCONFIRM ? 'autoconfirm mode excludes the normal email-confirmation journey' : false }, async t => {
  await harness(t, async ({ sql, api, anonymous, parent, enroll, bootstrap }) => {
    const adult = await parent('adult');
    const adultDevice = await enroll(adult.session);
    const adultBefore = await sql`select account_id from flamquiz.parent_accounts where account_id = ${adult.userId}`;
    assert.equal(adultBefore.length, 0);
    const provisioned = await api('/account/adult/provision', adult.session.access_token, adultDevice, 'POST', {});
    assert.equal(provisioned.status, 200, JSON.stringify(provisioned.json));
    const familyResponse = await api('/family', adult.session.access_token, adultDevice, 'POST', { name: 'Famille adulte' });
    assert.equal(familyResponse.status, 201, JSON.stringify(familyResponse.json));
    const adultProfile = await api('/profiles', adult.session.access_token, adultDevice, 'POST', { displayName: 'Enfant adulte', baseRevision: 0 });
    assert.equal(adultProfile.status, 201, JSON.stringify(adultProfile.json));

    const guest = await anonymous('main');
    const enrollmentResults = await Promise.all(Array.from({ length: 6 }, () => api('/devices/enroll', guest.session.access_token, null, 'POST', { name: 'Appareil invité' })));
    assert.ok(enrollmentResults.every(result => result.status === 201));
    const deviceId = enrollmentResults[0].json.deviceId;
    assert.ok(enrollmentResults.every(result => result.json.deviceId === deviceId));
    const parentAfterEnroll = await sql`select account_id from flamquiz.parent_accounts where account_id = ${guest.userId}`;
    assert.equal(parentAfterEnroll.length, 0);
    const deviceRows = await sql`select device_id from flamquiz.devices where account_id = ${guest.userId}`;
    assert.equal(deviceRows.length, 1);

    const bootstrapResults = await Promise.all(Array.from({ length: 6 }, (_, index) => bootstrap(guest.session, deviceId, `Profil ${index}`)));
    assert.ok(bootstrapResults.every(result => [200, 201].includes(result.status)), JSON.stringify(bootstrapResults));
    assert.equal(bootstrapResults.filter(result => result.status === 201).length, 1);
    const familyId = bootstrapResults[0].json.family.family_id;
    const profileId = bootstrapResults[0].json.profile.profile_id;
    assert.ok(bootstrapResults.every(result => result.json.family.family_id === familyId && result.json.profile.profile_id === profileId));
    assert.equal(bootstrapResults[0].json.snapshot.data.profiles.length, 1);
    const retry = await bootstrap(guest.session, deviceId, 'Nom différent');
    assert.equal(retry.status, 200);
    assert.equal(retry.json.duplicate, true);
    assert.equal(retry.json.profile.profile_id, profileId);
    assert.equal(retry.json.profile.display_name, bootstrapResults[0].json.profile.display_name);
    const counts = await sql`
      select
        (select count(*)::int from flamquiz.families where owner_account_id = ${guest.userId}) as families,
        (select count(*)::int from flamquiz.profiles where family_id = ${familyId}) as profiles,
        (select count(*)::int from flamquiz.guest_profiles where account_id = ${guest.userId}) as guest_profiles,
        (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.userId}) as parents
    `;
    assert.deepEqual(counts[0], { families: 1, profiles: 1, guest_profiles: 1, parents: 0 });
    await assert.rejects(
      sql`insert into flamquiz.devices(account_id, name, guest_account_id) values (${guest.userId}, 'Double interdit', ${guest.userId})`,
      error => error.code === '23505'
    );

    const level = await api(`/profiles/${profileId}/level`, guest.session.access_token, deviceId, 'POST', { level: 'Seconde', baseRevision: 0 });
    assert.equal(level.status, 200, JSON.stringify(level.json));
    assert.equal(level.json.revision, 1);
    assert.equal(level.json.familyRevision, 1);
    assert.equal(level.json.familySnapshot.data.profiles[0].level, 'Seconde');
    const sameLevel = await api(`/profiles/${profileId}/level`, guest.session.access_token, deviceId, 'POST', { level: 'Seconde', baseRevision: 1 });
    assert.equal(sameLevel.status, 200);
    assert.equal(sameLevel.json.unchanged, true);
    assert.equal(sameLevel.json.revision, 1);
    assert.equal(sameLevel.json.familyRevision, 1);
    const staleLevel = await api(`/profiles/${profileId}/level`, guest.session.access_token, deviceId, 'POST', { level: '6e', baseRevision: 0 });
    assert.equal(staleLevel.status, 409);

    const additionalProfile = await api('/profiles', guest.session.access_token, deviceId, 'POST', { displayName: 'Second profil', baseRevision: 1 });
    assert.equal(additionalProfile.status, 403);
    const familyManagement = await api('/family', guest.session.access_token, deviceId, 'POST', { name: 'Famille interdite' });
    assert.equal(familyManagement.status, 403);
    for (const [path, method, body] of [
      [`/profiles/${profileId}/pin/set`, 'POST', { pin: '1234' }],
      [`/profiles/${profileId}/pin/verify`, 'POST', { pin: '1234' }],
      [`/profiles/${profileId}/pin/remove`, 'POST', {}],
      [`/profiles/${profileId}/pin/device`, 'GET', undefined]
    ]) {
      const response = await api(path, guest.session.access_token, deviceId, method, body);
      assert.equal(response.status, 403, `${path}: ${JSON.stringify(response.json)}`);
    }

    const questions = [
      { id: 'q1', points: 1, choices: [{ id: 'c1' }, { id: 'c2' }], correctChoiceId: 'c1' },
      { id: 'q2', points: 1, choices: [{ id: 'c3' }, { id: 'c4' }], correctChoiceId: 'c3' }
    ];
    await sql`
      insert into flamquiz.quiz_versions(
        family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
        chapter_id, questions, reward
      ) values (
        ${familyId}, ${profileId}, 'quiz-invite', 'v1', 'Quiz invité', 'Maths', 'Seconde', 'training',
        'chapter-guest', ${sql.json(questions)}::jsonb,
        ${sql.json({ thresholds: [{ minPercent: 0, stars: 1 }] })}::jsonb
      )
    `;
    const completion = {
      operationId: 'operation-guest-1',
      attemptId: 'attempt-guest-1',
      quizId: 'quiz-invite',
      quizVersion: 'v1',
      baseRevision: 1,
      answers: [{ questionId: 'q1', choiceId: 'c1' }, { questionId: 'q2', choiceId: 'c3' }]
    };
    const completed = await api(`/profiles/${profileId}/completions`, guest.session.access_token, deviceId, 'POST', completion);
    assert.equal(completed.status, 200, JSON.stringify(completed.json));
    const completionReplay = await api(`/profiles/${profileId}/completions`, guest.session.access_token, deviceId, 'POST', completion);
    assert.equal(completionReplay.status, 200);
    assert.equal(completionReplay.json.duplicate, true);
    const attemptRows = await sql`select attempt_id from flamquiz.attempts where family_id = ${familyId} and profile_id = ${profileId}`;
    assert.equal(attemptRows.length, 1);

    const other = await anonymous('other');
    const otherDevice = await enroll(other.session);
    const otherBootstrap = await bootstrap(other.session, otherDevice, 'Autre enfant');
    assert.equal(otherBootstrap.status, 201);
    const foreign = await api(`/profiles/${profileId}/snapshot`, other.session.access_token, otherDevice);
    assert.equal(foreign.status, 403);

    const existing = await parent('existing-email');
    const existingGuest = await anonymous('existing-guest');
    const existingDevice = await enroll(existingGuest.session);
    const existingBootstrap = await bootstrap(existingGuest.session, existingDevice);
    assert.equal(existingBootstrap.status, 201);
    const rejectedIntent = randomUUID();
    const rejected = await api('/account/conversion/start', existingGuest.session.access_token, existingDevice, 'POST', { intentId: rejectedIntent, email: existing.email });
    assert.equal(rejected.status, 409, JSON.stringify(rejected.json));
    assert.equal(rejected.json.code, 'EMAIL_EXISTS');
    const existingIdentity = await admin.auth.getUser(existingGuest.session.access_token);
    assert.equal(existingIdentity.data.user.id, existingGuest.userId);
    assert.equal(existingIdentity.data.user.is_anonymous, true);
    const rejectedParent = await sql`select account_id from flamquiz.parent_accounts where account_id = ${existingGuest.userId}`;
    assert.equal(rejectedParent.length, 0);

    const email = `b1-conversion-${randomUUID()}@example.test`;
    const intentId = randomUUID();
    const started = await api('/account/conversion/start', guest.session.access_token, deviceId, 'POST', { intentId, email });
    assert.equal(started.status, 200, JSON.stringify(started.json));
    assert.equal(started.json.state, 'adult_conversion_pending_email_confirmation');
    const startReplay = await api('/account/conversion/start', guest.session.access_token, deviceId, 'POST', { intentId, email });
    assert.equal(startReplay.status, 200);
    assert.equal(startReplay.json.duplicate, true);
    const missingDeviceStatus = await api(`/account/conversion/status?intent=${intentId}`, guest.session.access_token, null);
    assert.equal(missingDeviceStatus.status, 401);
    const pendingStatus = await api(`/account/conversion/status?intent=${intentId}`, guest.session.access_token, deviceId);
    assert.equal(pendingStatus.status, 200);
    assert.equal(pendingStatus.json.readyForFinalization, false);
    const wrongDeviceStatus = await api(`/account/conversion/status?intent=${intentId}`, guest.session.access_token, randomUUID());
    assert.equal(wrongDeviceStatus.status, 401);
    const foreignGuest = await anonymous('foreign-conversion-status');
    const foreignDevice = await enroll(foreignGuest.session, 'Device autre compte');
    const crossAccountStatus = await api(`/account/conversion/status?intent=${intentId}`, foreignGuest.session.access_token, foreignDevice);
    assert.equal(crossAccountStatus.status, 404);
    assert.equal(crossAccountStatus.json.code, 'CONVERSION_INTENT_NOT_FOUND');
    const pendingSnapshot = await api('/family/snapshot', guest.session.access_token, deviceId);
    assert.equal(pendingSnapshot.status, 200);
    assert.equal(pendingSnapshot.json.access.kind, 'guest');
    const earlyCompletion = await api('/account/complete-registration', guest.session.access_token, deviceId, 'POST', { intentId });
    assert.equal(earlyCompletion.status, 403);
    assert.equal(earlyCompletion.json.code, 'EMAIL_CONFIRMATION_PROOF_REQUIRED');

    const callback = await callbackSession(await mailLink(email));
    assert.equal(callback.intentId, intentId);
    const callbackClaims = claims(callback.accessToken);
    assert.equal(callbackClaims.sub, guest.userId);
    assert.equal(callbackClaims.is_anonymous, false);
    assert.ok(callbackClaims.amr.some(entry => entry.method === 'otp'));
    assert.notEqual(callbackClaims.session_id, claims(guest.session.access_token).session_id);
    const readyStatus = await api(`/account/conversion/status?intent=${intentId}`, callback.accessToken, deviceId);
    assert.equal(readyStatus.status, 200);
    assert.equal(readyStatus.json.readyForFinalization, true);
    const callbackWrongDeviceStatus = await api(`/account/conversion/status?intent=${intentId}`, callback.accessToken, randomUUID());
    assert.equal(callbackWrongDeviceStatus.status, 401);

    // A second valid JWT for the same account is not a callback proof and is
    // not enrolled on the original device. It must not borrow the original
    // session/device pair merely because it knows the conversion intent.
    const unrelatedPassword = `B1-${randomUUID()}-Aa9!`;
    const passwordSet = await admin.auth.admin.updateUserById(guest.userId, { password: unrelatedPassword });
    assert.ifError(passwordSet.error);
    const unrelatedClient = newClient();
    const unrelatedSignIn = await unrelatedClient.auth.signInWithPassword({ email, password: unrelatedPassword });
    assert.ifError(unrelatedSignIn.error);
    const unrelatedClaims = claims(unrelatedSignIn.data.session.access_token);
    assert.ok(unrelatedClaims.amr.some(entry => entry.method === 'password'));
    assert.equal(unrelatedClaims.amr.some(entry => entry.method === 'otp'), false);
    assert.notEqual(unrelatedClaims.session_id, callbackClaims.session_id);
    const unrelatedSessionStatus = await api(`/account/conversion/status?intent=${intentId}`, unrelatedSignIn.data.session.access_token, deviceId);
    assert.equal(unrelatedSessionStatus.status, 401);
    assert.equal(unrelatedSessionStatus.json.code, 'SESSION_INVALID');

    // Admin password provisioning invalidates the first callback session. A
    // fresh, real OTP callback can still prove the email and finalize the same intent.
    const replacementLink = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
      options: { redirectTo: `${APP_ORIGIN}/?intent=${intentId}` }
    });
    assert.ifError(replacementLink.error);
    const replacementCallback = await callbackSession(replacementLink.data.properties.action_link, 'magiclink');
    assert.equal(replacementCallback.intentId, intentId);
    const replacementClaims = claims(replacementCallback.accessToken);
    assert.ok(replacementClaims.amr.some(entry => entry.method === 'otp'));
    assert.notEqual(replacementClaims.session_id, unrelatedClaims.session_id);
    const replacementReadyStatus = await api(`/account/conversion/status?intent=${intentId}`, replacementCallback.accessToken, deviceId);
    assert.equal(replacementReadyStatus.status, 200);
    assert.equal(replacementReadyStatus.json.readyForFinalization, true);

    const completedConversion = await api('/account/complete-registration', replacementCallback.accessToken, deviceId, 'POST', { intentId });
    assert.equal(completedConversion.status, 200, JSON.stringify(completedConversion.json));
    assert.equal(completedConversion.json.access.kind, 'adult');
    assert.equal(completedConversion.json.duplicate, false);
    const finalizedStatus = await api(`/account/conversion/status?intent=${intentId}`, replacementCallback.accessToken, deviceId);
    assert.equal(finalizedStatus.status, 200);
    const revokedOriginalStatus = await api(`/account/conversion/status?intent=${intentId}`, guest.session.access_token, deviceId);
    assert.equal(revokedOriginalStatus.status, 401);
    const conversionReplay = await api('/account/complete-registration', replacementCallback.accessToken, deviceId, 'POST', { intentId });
    assert.equal(conversionReplay.status, 200);
    assert.equal(conversionReplay.json.duplicate, true);
    const startAfterFinalization = await api('/account/conversion/start', guest.session.access_token, deviceId, 'POST', { intentId, email });
    assert.equal(startAfterFinalization.status, 401);
    const oldEnrollment = await api('/devices/enroll', guest.session.access_token, null, 'POST', { name: 'Ancien device interdit' });
    assert.equal(oldEnrollment.status, 401);
    const conversionRows = await sql`
      select
        (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.userId}) as parents,
        (select count(*)::int from flamquiz.conversion_intents where intent_id = ${intentId} and state = 'adult_finalized' and proof_session_id = ${replacementClaims.session_id}) as intents,
        (select count(*)::int from flamquiz.session_devices where account_id = ${guest.userId} and session_id = ${claims(guest.session.access_token).session_id} and status = 'revoked') as old_revocations,
        (select count(*)::int from flamquiz.session_devices where account_id = ${guest.userId} and session_id = ${replacementClaims.session_id} and device_id = ${deviceId} and status = 'active') as callback_registrations
    `;
    assert.deepEqual(conversionRows[0], { parents: 1, intents: 1, old_revocations: 1, callback_registrations: 1 });
    const identityRow = await sql`select kind, state from flamquiz.account_identities where account_id = ${guest.userId}`;
    assert.deepEqual(identityRow[0], { kind: 'adult', state: 'adult_finalized' });

    const oldTokenRead = await api('/family/snapshot', guest.session.access_token, deviceId);
    assert.equal(oldTokenRead.status, 401);
    const oldRefreshClient = newClient();
    const oldRefresh = await oldRefreshClient.auth.refreshSession({ refresh_token: guest.session.refresh_token });
    if (oldRefresh.data.session?.access_token) {
      const replayRead = await api('/family/snapshot', oldRefresh.data.session.access_token, deviceId);
      assert.equal(replayRead.status, 401);
    } else {
      assert.ok(oldRefresh.error);
    }

    const familySnapshot = await api('/family/snapshot', replacementCallback.accessToken, deviceId);
    assert.equal(familySnapshot.status, 200);
    assert.equal(familySnapshot.json.access.kind, 'adult');
    const adultSecondProfile = await api('/profiles', replacementCallback.accessToken, deviceId, 'POST', { displayName: 'Profil après conversion', baseRevision: familySnapshot.json.snapshot.revision });
    assert.equal(adultSecondProfile.status, 201, JSON.stringify(adultSecondProfile.json));

    const passwordClient = newClient();
    const passwordSignIn = await passwordClient.auth.signInWithPassword({ email, password: unrelatedPassword });
    assert.ifError(passwordSignIn.error);
    const secondDevice = await enroll(passwordSignIn.data.session, 'Second appareil adulte');
    assert.notEqual(secondDevice, deviceId);
    const revoked = await api(`/devices/${secondDevice}/revoke`, passwordSignIn.data.session.access_token, secondDevice, 'POST', {});
    assert.equal(revoked.status, 200);
    const revokedRead = await api('/family/snapshot', passwordSignIn.data.session.access_token, secondDevice);
    assert.equal(revokedRead.status, 401);

    const recovery = await anonymous('recovery');
    const recoveryDevice = await enroll(recovery.session);
    const recoveryBootstrap = await bootstrap(recovery.session, recoveryDevice);
    assert.equal(recoveryBootstrap.status, 201);
    const recoveryEmail = `b1-recovery-${randomUUID()}@example.test`;
    const recoveryIntent = randomUUID();
    const recoveryStart = await api('/account/conversion/start', recovery.session.access_token, recoveryDevice, 'POST', { intentId: recoveryIntent, email: recoveryEmail });
    assert.equal(recoveryStart.status, 200);
    const firstCallback = await callbackSession(await mailLink(recoveryEmail, 'email_change'), 'email_change');
    const interruptedStatus = await api(`/account/conversion/status?intent=${recoveryIntent}`, recovery.session.access_token, recoveryDevice);
    assert.equal(interruptedStatus.json.readyForFinalization, false);
    const firstCallbackStatus = await api(`/account/conversion/status?intent=${recoveryIntent}`, firstCallback.accessToken, recoveryDevice);
    assert.equal(firstCallbackStatus.json.readyForFinalization, true);
    const recoveryResend = await api('/account/conversion/start', recovery.session.access_token, recoveryDevice, 'POST', { intentId: recoveryIntent, email: recoveryEmail, resend: true });
    assert.equal(recoveryResend.status, 200, JSON.stringify(recoveryResend.json));
    assert.equal(recoveryResend.json.recoveryLinkSent, true);

    // D01 arbitration: an older OTP callback remains usable after resend while its
    // provider-issued proof is still valid and the account/intent/email/device match.
    const oldCallbackAfterResend = await api(`/account/conversion/status?intent=${recoveryIntent}`, firstCallback.accessToken, recoveryDevice);
    assert.equal(oldCallbackAfterResend.status, 200, JSON.stringify(oldCallbackAfterResend.json));
    assert.equal(oldCallbackAfterResend.json.readyForFinalization, true);

    const secondCallback = await callbackSession(await mailLink(recoveryEmail, 'magiclink'), 'magiclink');
    assert.equal(claims(secondCallback.accessToken).sub, recovery.userId);
    const recovered = await api('/account/complete-registration', firstCallback.accessToken, recoveryDevice, 'POST', { intentId: recoveryIntent });
    assert.equal(recovered.status, 200, JSON.stringify(recovered.json));
    const replayedFinalization = await api('/account/complete-registration', firstCallback.accessToken, recoveryDevice, 'POST', { intentId: recoveryIntent });
    assert.equal(replayedFinalization.status, 200, JSON.stringify(replayedFinalization.json));
    assert.equal(replayedFinalization.json.duplicate, true);
    const recoveryRows = await sql`
      select
        (select count(*)::int from flamquiz.parent_accounts where account_id = ${recovery.userId}) as parents,
        (select count(*)::int from flamquiz.session_devices where account_id = ${recovery.userId} and session_id in (${claims(recovery.session.access_token).session_id}, ${claims(secondCallback.accessToken).session_id}) and status = 'revoked') as revoked_old_sessions,
        (select proof_session_id from flamquiz.conversion_intents where intent_id = ${recoveryIntent}) as proof_session_id
    `;
    assert.equal(recoveryRows[0].parents, 1);
    assert.equal(recoveryRows[0].revoked_old_sessions, 1);
    assert.equal(recoveryRows[0].proof_session_id, claims(firstCallback.accessToken).session_id);
    const firstCallbackReplay = await api('/family/snapshot', firstCallback.accessToken, recoveryDevice);
    assert.equal(firstCallbackReplay.status, 200, JSON.stringify(firstCallbackReplay.json));
    const revokedRecoveryDevice = await api(`/devices/${recoveryDevice}/revoke`, firstCallback.accessToken, recoveryDevice, 'POST', {});
    assert.equal(revokedRecoveryDevice.status, 200);
    const revokedConversionStatus = await api(`/account/conversion/status?intent=${recoveryIntent}`, firstCallback.accessToken, recoveryDevice);
    assert.equal(revokedConversionStatus.status, 401);
  });
});

test('M170-B1 L3: un invité peut révoquer ses propres sessions et appareils sans portée cross-compte', async t => {
  await harness(t, async ({ sql, api, anonymous, enroll, bootstrap }) => {
    const logoutGuest = await anonymous('guest-logout');
    const logoutDevice = await enroll(logoutGuest.session, 'Device invité logout');
    const logoutBootstrap = await bootstrap(logoutGuest.session, logoutDevice, 'Profil logout');
    assert.equal(logoutBootstrap.status, 201);
    const logout = await api('/sessions/logout', logoutGuest.session.access_token, logoutDevice, 'POST', {});
    assert.equal(logout.status, 200, JSON.stringify(logout.json));
    const logoutRows = await sql`
      select
        (select status from flamquiz.devices where device_id = ${logoutDevice}) as device_status,
        (select status from flamquiz.session_devices where account_id = ${logoutGuest.userId} and device_id = ${logoutDevice}) as session_status
    `;
    assert.equal(logoutRows[0].device_status, 'active', 'logout ne révoque que la session');
    assert.equal(logoutRows[0].session_status, 'revoked');

    const allGuest = await anonymous('guest-revoke-all');
    const allDevice = await enroll(allGuest.session, 'Device invité revoke-all');
    const revokeAll = await api('/sessions/revoke-all', allGuest.session.access_token, allDevice, 'POST', {});
    assert.equal(revokeAll.status, 200, JSON.stringify(revokeAll.json));
    const allRows = await sql`
      select
        (select status from flamquiz.devices where device_id = ${allDevice}) as device_status,
        (select status from flamquiz.session_devices where account_id = ${allGuest.userId} and device_id = ${allDevice}) as session_status
    `;
    assert.deepEqual(allRows[0], { device_status: 'revoked', session_status: 'revoked' });

    const owner = await anonymous('guest-device-owner');
    const ownerDevice = await enroll(owner.session, 'Device invité propriétaire');
    const other = await anonymous('guest-device-other');
    const otherDevice = await enroll(other.session, 'Device autre invité');
    const crossAccount = await api(`/devices/${otherDevice}/revoke`, owner.session.access_token, ownerDevice, 'POST', {});
    assert.equal(crossAccount.status, 404);
    assert.equal(crossAccount.json.code, 'DEVICE_NOT_FOUND');
    const ownDevice = await api(`/devices/${ownerDevice}/revoke`, owner.session.access_token, ownerDevice, 'POST', {});
    assert.equal(ownDevice.status, 200, JSON.stringify(ownDevice.json));
    const deviceRows = await sql`
      select
        (select status from flamquiz.devices where device_id = ${ownerDevice}) as device_status,
        (select status from flamquiz.session_devices where account_id = ${owner.userId} and device_id = ${ownerDevice}) as session_status
    `;
    assert.deepEqual(deviceRows[0], { device_status: 'revoked', session_status: 'revoked' });
  });
});

test('M170-B1 L3: autoconfirmation never grants adult rights without OTP proof', { skip: !AUTOCONFIRM ? 'requires B1_AUTOCONFIRM=1 and disabled email confirmations' : false }, async t => {
  await harness(t, async ({ sql, api, anonymous, enroll, bootstrap }) => {
    const guest = await anonymous('autoconfirm');
    const deviceId = await enroll(guest.session);
    const bootstrapped = await bootstrap(guest.session, deviceId);
    assert.equal(bootstrapped.status, 201);
    const profileId = bootstrapped.json.profile.profile_id;
    const email = `b1-autoconfirm-${randomUUID()}@example.test`;
    const intentId = randomUUID();
    const started = await api('/account/conversion/start', guest.session.access_token, deviceId, 'POST', { intentId, email });
    assert.equal(started.status, 200, JSON.stringify(started.json));
    const current = await admin.auth.getUser(guest.session.access_token);
    assert.equal(current.data.user.is_anonymous, false);
    assert.ok(current.data.user.email_confirmed_at);
    const completed = await api('/account/complete-registration', guest.session.access_token, deviceId, 'POST', { intentId });
    assert.equal(completed.status, 403);
    assert.equal(completed.json.code, 'EMAIL_CONFIRMATION_PROOF_REQUIRED');
    const missingDeviceStatus = await api(`/account/conversion/status?intent=${intentId}`, guest.session.access_token, null);
    assert.equal(missingDeviceStatus.status, 401);
    const status = await api(`/account/conversion/status?intent=${intentId}`, guest.session.access_token, deviceId);
    assert.equal(status.status, 200);
    assert.equal(status.json.readyForFinalization, false);
    const snapshot = await api('/family/snapshot', guest.session.access_token, deviceId);
    assert.equal(snapshot.status, 200);
    assert.equal(snapshot.json.access.kind, 'guest');
    const parental = await api('/profiles', guest.session.access_token, deviceId, 'POST', { displayName: 'Interdit', baseRevision: snapshot.json.snapshot.revision });
    assert.equal(parental.status, 403);
    const pin = await api(`/profiles/${profileId}/pin/set`, guest.session.access_token, deviceId, 'POST', { pin: '1234' });
    assert.equal(pin.status, 403);
    const rows = await sql`
      select
        (select kind from flamquiz.account_identities where account_id = ${guest.userId}) as kind,
        (select state from flamquiz.account_identities where account_id = ${guest.userId}) as state,
        (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.userId}) as parents
    `;
    assert.deepEqual(rows[0], { kind: 'guest', state: 'adult_conversion_pending_email_confirmation', parents: 0 });
  });
});


test('M170-B1 L3: conversionStatus refuse un appareil révoqué pendant une lecture concurrente', { skip: AUTOCONFIRM ? 'requires the normal email_change confirmation link' : false }, async t => {
  await harness(t, async ({ sql, api, anonymous, enroll, bootstrap }) => {
    const guest = await anonymous('conversion-revoke-race');
    const deviceId = await enroll(guest.session, 'Device conversion concurrent');
    const bootstrapped = await bootstrap(guest.session, deviceId, 'Profil conversion concurrent');
    assert.equal(bootstrapped.status, 201);
    const email = `b1-revoke-race-${randomUUID()}@example.test`;
    const intentId = randomUUID();
    const started = await api('/account/conversion/start', guest.session.access_token, deviceId, 'POST', { intentId, email });
    assert.equal(started.status, 200);
    const callback = await callbackSession(await mailLink(email, 'email_change'), 'email_change');
    const before = await api(`/account/conversion/status?intent=${intentId}`, callback.accessToken, deviceId);
    assert.equal(before.status, 200);
    assert.equal(before.json.readyForFinalization, true);

    let releaseDeviceLock;
    let markDeviceLocked;
    const deviceLockGate = new Promise(resolve => { releaseDeviceLock = resolve; });
    const deviceLocked = new Promise(resolve => { markDeviceLocked = resolve; });
    const revocationTransaction = sql.begin(async tx => {
      await tx`select device_id from flamquiz.devices where device_id = ${deviceId} for update`;
      markDeviceLocked();
      await deviceLockGate;
      await tx`update flamquiz.devices set status = 'revoked' where device_id = ${deviceId}`;
    });
    await deviceLocked;

    let statusPromise;
    let observedWait = false;
    try {
      statusPromise = api(`/account/conversion/status?intent=${intentId}`, callback.accessToken, deviceId);
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const waits = await sql`
          select count(*)::int as waiting
          from pg_stat_activity
          where wait_event_type = 'Lock'
            and query ilike '%from flamquiz.session_devices sd%'
        `;
        if (waits[0]?.waiting > 0) {
          observedWait = true;
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    } finally {
      releaseDeviceLock();
      await revocationTransaction;
    }
    const after = await statusPromise;
    assert.equal(observedWait, true, 'la lecture doit être observée en attente du verrou de révocation');
    assert.equal(after.status, 401);
    assert.equal(after.json.code, 'DEVICE_REVOKED');
  });
});
