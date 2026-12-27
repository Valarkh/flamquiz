import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTHENTICATION_PROOF,
  completeGoogleAuthentication,
  createHarness,
  createService,
  issueReauthentication,
  linkGoogle,
  signInOtherParent,
  signInParent,
  unlinkProvider
} from './helpers.js';

function stubConsumption(harness, proof, mutate = () => ({})) {
  const record = structuredClone(harness.reauthentication.state.proofs.get(proof.proofId));
  harness.reauthentication.consume = async (input) => ({
    ...record,
    consumed: true,
    consumedAt: input.now,
    ...mutate(input, record)
  });
}

test('server proof is bound to account, session, method, action and validity window', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  const record = harness.reauthentication.state.proofs.get(proof.proofId);
  assert.equal(proof.method, 'email');
  assert.equal(proof.action, 'link');
  assert.equal(proof.issuedAt, '2026-12-27T12:00:00.000Z');
  assert.equal(proof.expiresAt, '2026-12-27T12:05:00.000Z');
  assert.equal(record.accountId, 'account-parent-1');
  assert.equal(record.sessionId, signIn.session.sessionId);
  assert.equal(record.authentic, true);
  assert.equal(record.verified, true);
  assert.equal(record.consumed, false);
  assert.equal(Object.hasOwn(proof, 'credential'), false);
  assert.equal(Object.hasOwn(proof, 'accountId'), false);
  assert.equal(Object.hasOwn(proof, 'sessionId'), false);
});

test('invalid reauthentication credential does not issue a proof', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await assert.rejects(
    harness.service.reauthenticate({
      sessionToken: signIn.session.token,
      action: 'link',
      method: 'email',
      credential: 'wrong-fictitious-credential'
    }),
    { code: 'REAUTHENTICATION_REQUIRED' }
  );
  assert.equal(harness.reauthentication.state.proofs.size, 0);
});

test('reauthentication method must match the current session method', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await assert.rejects(
    issueReauthentication(harness, signIn.session.token, 'link', { method: 'google' }),
    { code: 'REAUTH_PROOF_METHOD_MISMATCH' }
  );
  assert.equal(harness.reauthentication.state.proofs.size, 0);
});

test('reauthentication action is explicit and cannot request a merge', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await assert.rejects(
    harness.service.reauthenticate({
      sessionToken: signIn.session.token,
      action: 'merge',
      method: 'email',
      credential: 'fictitious-reauth-parent-1-email'
    }),
    { code: 'REAUTH_ACTION_INVALID' }
  );
});

test('legacy declarative unlink proof is refused', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await linkGoogle(harness, signIn.session.token);
  await assert.rejects(
    harness.service.unlinkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'UNLINK_IDENTITY',
      currentProof: AUTHENTICATION_PROOF,
      provider: 'google'
    }),
    { code: 'REAUTH_PROOF_REQUIRED' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 2);
});

test('falsified proof identifier is refused without linking', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof: 'reauth-proof-forged' }),
    { code: 'REAUTH_PROOF_INVALID' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 1);
});

test('proof is refused at its expiration instant', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  harness.clock.setNow('2026-12-27T12:05:00.000Z');
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
    { code: 'REAUTH_PROOF_EXPIRED' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 1);
});

test('proof is refused before its issuance instant', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  harness.clock.setNow('2026-12-27T11:59:59.000Z');
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
    { code: 'REAUTH_PROOF_EXPIRED' }
  );
});

test('service refuses a replay before calling the backend again', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  await linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof });
  const calls = harness.reauthentication.state.consumeCalls;
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-second', { proof }),
    { code: 'REAUTH_PROOF_REPLAY' }
  );
  assert.equal(harness.reauthentication.state.consumeCalls, calls);
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 2);
});

test('backend refuses replay across independent service instances', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  await linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof });
  const secondService = createService(harness);
  const { authentication } = await completeGoogleAuthentication(harness);
  authentication.identity.subject = 'google-second';
  await assert.rejects(
    secondService.linkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'LINK_IDENTITY',
      reauthenticationProofId: proof.proofId,
      authentication
    }),
    { code: 'REAUTH_PROOF_REPLAY' }
  );
});

test('proof belonging to another account is refused', async () => {
  const harness = createHarness();
  const first = await signInParent(harness, 'device-A');
  const other = await signInOtherParent(harness, 'device-other');
  const proof = await issueReauthentication(harness, first.session.token, 'link');
  await assert.rejects(
    linkGoogle(harness, other.session.token, 'google-other-new', { proof }),
    { code: 'REAUTH_PROOF_ACCOUNT_MISMATCH' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-2').length, 2);
});

test('proof belonging to another session is refused', async () => {
  const harness = createHarness();
  const first = await signInParent(harness, 'device-A');
  const second = await signInParent(harness, 'device-B');
  const proof = await issueReauthentication(harness, first.session.token, 'link');
  await assert.rejects(
    linkGoogle(harness, second.session.token, 'google-parent-1', { proof }),
    { code: 'REAUTH_PROOF_SESSION_MISMATCH' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 1);
});

test('service rejects every binding mismatch returned by the port', async (t) => {
  const cases = [
    ['account', { accountId: 'account-parent-2' }, 'REAUTH_PROOF_ACCOUNT_MISMATCH'],
    ['session', { sessionId: 'session-other' }, 'REAUTH_PROOF_SESSION_MISMATCH'],
    ['method', { method: 'google' }, 'REAUTH_PROOF_METHOD_MISMATCH'],
    ['action', { action: 'unlink' }, 'REAUTH_PROOF_ACTION_MISMATCH'],
    ['identifier', { proofId: 'reauth-proof-other' }, 'REAUTH_PROOF_INVALID']
  ];
  for (const [name, mutation, code] of cases) {
    await t.test(name, async () => {
      const harness = createHarness();
      const signIn = await signInParent(harness);
      const proof = await issueReauthentication(harness, signIn.session.token, 'link');
      stubConsumption(harness, proof, () => mutation);
      await assert.rejects(
        linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
        { code }
      );
    });
  }
});

test('proof action mismatch is refused for unlink', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await linkGoogle(harness, signIn.session.token);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  await assert.rejects(
    unlinkProvider(harness, signIn.session.token, 'google', { proof }),
    { code: 'REAUTH_PROOF_ACTION_MISMATCH' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 2);
});

test('service refuses an inauthentic port response', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  stubConsumption(harness, proof, () => ({ authentic: false }));
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
    { code: 'REAUTH_PROOF_INVALID' }
  );
});

test('service refuses a port response that was not consumed', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  stubConsumption(harness, proof, () => ({ consumed: false }));
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
    { code: 'REAUTH_PROOF_NOT_CONSUMED' }
  );
});

test('service refuses an expired port response even when consumption is claimed', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  stubConsumption(harness, proof, () => ({
    issuedAt: '2026-12-27T11:00:00.000Z',
    expiresAt: '2026-12-27T11:30:00.000Z'
  }));
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
    { code: 'REAUTH_PROOF_EXPIRED' }
  );
});

test('service rejects an incoherent proof returned during issuance', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const issue = harness.reauthentication.issue.bind(harness.reauthentication);
  harness.reauthentication.issue = async (input) => ({
    ...await issue(input),
    sessionId: 'session-other'
  });
  await assert.rejects(
    issueReauthentication(harness, signIn.session.token, 'link'),
    { code: 'REAUTH_PROOF_SESSION_MISMATCH' }
  );
});

test('unlink confirmation is required before proof consumption', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await linkGoogle(harness, signIn.session.token);
  const proof = await issueReauthentication(harness, signIn.session.token, 'unlink');
  await assert.rejects(
    harness.service.unlinkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'IMPLICIT',
      reauthenticationProofId: proof.proofId,
      provider: 'google'
    }),
    { code: 'UNLINK_CONFIRMATION_REQUIRED' }
  );
  assert.equal(harness.reauthentication.state.proofs.get(proof.proofId).consumed, false);
  const result = await unlinkProvider(harness, signIn.session.token, 'google', { proof });
  assert.deepEqual(result.identities.map((identity) => identity.provider), ['email']);
});

test('Google session can reauthenticate with Google and remove email without removing the last method', async () => {
  const harness = createHarness();
  const first = await signInParent(harness, 'device-A');
  await linkGoogle(harness, first.session.token);
  const { callbackUrl, expected } = await completeGoogleAuthentication(harness, 'device-B');
  const googleSession = await harness.service.signInWithGoogle({ callbackUrl, expected, deviceId: 'device-B' });
  const proof = await issueReauthentication(harness, googleSession.session.token, 'unlink');
  assert.equal(proof.method, 'google');
  const result = await unlinkProvider(harness, googleSession.session.token, 'email', { proof });
  assert.deepEqual(result.identities.map((identity) => identity.provider), ['google']);
});

test('revoked session cannot consume its proof', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  await harness.service.logout(signIn.session.token);
  await assert.rejects(
    linkGoogle(harness, signIn.session.token, 'google-parent-1', { proof }),
    { code: 'SESSION_INVALID' }
  );
  assert.equal(harness.reauthentication.state.proofs.get(proof.proofId).consumed, false);
});

test('concurrent consumption has exactly one winner across service instances', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  const firstAuthentication = (await completeGoogleAuthentication(harness)).authentication;
  firstAuthentication.identity.subject = 'google-first';
  const secondAuthentication = (await completeGoogleAuthentication(harness)).authentication;
  secondAuthentication.identity.subject = 'google-second';
  const secondService = createService(harness);
  const input = (authentication) => ({
    sessionToken: signIn.session.token,
    confirmation: 'LINK_IDENTITY',
    reauthenticationProofId: proof.proofId,
    authentication
  });
  const results = await Promise.allSettled([
    harness.service.linkIdentity(input(firstAuthentication)),
    secondService.linkIdentity(input(secondAuthentication))
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  const rejected = results.filter((result) => result.status === 'rejected');
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.code, 'REAUTH_PROOF_REPLAY');
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 2);
});
