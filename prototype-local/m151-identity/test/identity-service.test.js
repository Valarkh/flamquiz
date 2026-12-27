import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTHENTICATION_PROOF,
  completeGoogleAuthentication,
  createHarness,
  issueReauthentication,
  linkGoogle,
  signInOtherParent,
  signInParent,
  unlinkProvider
} from './helpers.js';

test('email sign-in creates an active parent session', async () => {
  const harness = createHarness();
  const result = await signInParent(harness);
  assert.equal(result.account.accountId, 'account-parent-1');
  assert.equal(result.account.familyId, 'family-1');
  assert.equal(result.session.status, 'active');
  const current = await harness.service.currentUser(result.session.token);
  assert.equal(current.identities.length, 1);
  assert.equal(current.identities[0].provider, 'email');
});

test('invalid email credentials do not create a session', async () => {
  const harness = createHarness();
  await assert.rejects(
    harness.service.signInWithEmail({ email: 'parent@example.test', password: 'wrong', deviceId: 'device-A' }),
    { code: 'INVALID_CREDENTIALS' }
  );
  assert.equal(harness.sessions.state.sessions.length, 0);
});

test('incoherent email provider response is rejected', async () => {
  const harness = createHarness();
  harness.email.authenticate = async () => ({
    accountId: 'account-parent-2',
    identity: { provider: 'email', subject: 'parent@example.test', email: 'parent@example.test', emailVerified: true },
    reauthentication: AUTHENTICATION_PROOF
  });
  await assert.rejects(signInParent(harness), { code: 'IDP_RESPONSE_INVALID' });
  assert.equal(harness.sessions.state.sessions.length, 0);
});

test('unknown Google identity cannot create an account or session silently', async () => {
  const harness = createHarness();
  const { callbackUrl, expected } = await completeGoogleAuthentication(harness);
  await assert.rejects(
    harness.service.signInWithGoogle({ callbackUrl, expected, deviceId: 'device-new' }),
    { code: 'IDENTITY_NOT_LINKED' }
  );
  assert.equal(harness.repository.state.accounts.length, 2);
  assert.equal(harness.sessions.state.sessions.length, 0);
});

test('verified Google link leads to the same parent and family', async () => {
  const harness = createHarness();
  const first = await signInParent(harness, 'device-A');
  const linked = await linkGoogle(harness, first.session.token);
  assert.equal(linked.account.accountId, 'account-parent-1');
  assert.equal(linked.familyId, 'family-1');
  assert.equal(linked.identities.length, 2);
  const { callbackUrl, expected } = await completeGoogleAuthentication(harness, 'device-B');
  const second = await harness.service.signInWithGoogle({ callbackUrl, expected, deviceId: 'device-B' });
  assert.equal(second.account.accountId, first.account.accountId);
  assert.equal(second.account.familyId, first.account.familyId);
  assert.notEqual(second.session.sessionId, first.session.sessionId);
});

test('unverified association is refused without changing identities', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const { authentication } = await completeGoogleAuthentication(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  authentication.identity.emailVerified = false;
  await assert.rejects(
    harness.service.linkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'LINK_IDENTITY',
      reauthenticationProofId: proof.proofId,
      authentication
    }),
    { code: 'IDENTITY_NOT_VERIFIED' }
  );
  assert.equal(harness.repository.state.identities.length, 3);
});

test('association without server reauthentication is refused', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const { authentication } = await completeGoogleAuthentication(harness);
  await assert.rejects(
    harness.service.linkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'LINK_IDENTITY',
      authentication
    }),
    { code: 'REAUTH_PROOF_REQUIRED' }
  );
});

test('legacy declarative currentProof is refused', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const { authentication } = await completeGoogleAuthentication(harness);
  await assert.rejects(
    harness.service.linkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'LINK_IDENTITY',
      currentProof: AUTHENTICATION_PROOF,
      authentication
    }),
    { code: 'REAUTH_PROOF_REQUIRED' }
  );
  assert.equal(harness.repository.state.identities.length, 3);
});

test('association without explicit confirmation is refused before proof consumption', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const { authentication } = await completeGoogleAuthentication(harness);
  const proof = await issueReauthentication(harness, signIn.session.token, 'link');
  await assert.rejects(
    harness.service.linkIdentity({
      sessionToken: signIn.session.token,
      confirmation: 'IMPLICIT',
      reauthenticationProofId: proof.proofId,
      authentication
    }),
    { code: 'LINK_CONFIRMATION_REQUIRED' }
  );
  assert.equal(harness.reauthentication.state.proofs.get(proof.proofId).consumed, false);
});

test('identity conflict never merges accounts or families', async () => {
  const harness = createHarness();
  harness.repository.state.identities.push({
    accountId: 'account-parent-2',
    provider: 'google',
    subject: 'google-shared',
    email: 'parent@example.test',
    emailVerified: true,
    verifiedAt: AUTHENTICATION_PROOF.at
  });
  const signIn = await signInParent(harness);
  await assert.rejects(linkGoogle(harness, signIn.session.token, 'google-shared'), { code: 'IDENTITY_CONFLICT' });
  assert.equal(harness.repository.state.accounts.length, 2);
  assert.equal(harness.repository.state.families.length, 2);
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 1);
});

test('last identity cannot be unlinked', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await assert.rejects(
    unlinkProvider(harness, signIn.session.token, 'email'),
    { code: 'LAST_IDENTITY' }
  );
  assert.equal(harness.repository.state.identities.filter((item) => item.accountId === 'account-parent-1').length, 1);
});

test('verified unlink preserves the remaining method', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await linkGoogle(harness, signIn.session.token);
  const result = await unlinkProvider(harness, signIn.session.token, 'google');
  assert.deepEqual(result.identities.map((identity) => identity.provider), ['email']);
});

test('revoked device is refused while the other device remains active', async () => {
  const harness = createHarness();
  const first = await signInParent(harness, 'device-A');
  const second = await signInParent(harness, 'device-B');
  await harness.service.revokeDevice(first.session.token, second.session.sessionId);
  await assert.rejects(harness.service.currentUser(second.session.token), { code: 'SESSION_INVALID' });
  assert.equal((await harness.service.currentUser(first.session.token)).account.accountId, 'account-parent-1');
});

test('device revocation cannot cross accounts', async () => {
  const harness = createHarness();
  const first = await signInParent(harness, 'device-A');
  const other = await signInOtherParent(harness, 'device-other');
  await assert.rejects(
    harness.service.revokeDevice(first.session.token, other.session.sessionId),
    { code: 'SESSION_NOT_FOUND' }
  );
  assert.equal((await harness.service.currentUser(other.session.token)).account.accountId, 'account-parent-2');
});

test('logout revokes the current session', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await harness.service.logout(signIn.session.token);
  await assert.rejects(harness.service.currentUser(signIn.session.token), { code: 'SESSION_INVALID' });
});

test('cross-family profile read is refused', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await assert.rejects(
    harness.service.readProfile(signIn.session.token, 'profile-charlie'),
    { code: 'PROFILE_FORBIDDEN' }
  );
});

test('new device restores server family profiles and data', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness, 'device-new');
  const restored = await harness.service.restoreFamilyOnSignIn({ sessionToken: signIn.session.token });
  assert.equal(restored.source, 'server');
  assert.equal(restored.revision, 'rev-7');
  assert.equal(restored.family.familyId, 'family-1');
  assert.equal(restored.profiles.length, 2);
  assert.equal(restored.data.progress.total, 12);
  assert.equal(restored.cacheAction, 'no-local-cache');
});

test('empty local cache is preserved separately and never applied', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness, 'device-new');
  const localCache = { revision: 'rev-0', data: null };
  const restored = await harness.service.restoreFamilyOnSignIn({ sessionToken: signIn.session.token, localCache });
  assert.equal(restored.revision, 'rev-7');
  assert.equal(restored.data.progress.total, 12);
  assert.equal(restored.cacheAction, 'preserved-separate-not-applied');
  assert.deepEqual(localCache, { revision: 'rev-0', data: null });
});

test('old local cache cannot overwrite newer server data', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness, 'device-new');
  const localCache = { revision: 'rev-1', data: { progress: { total: 999 } } };
  const restored = await harness.service.restoreFamilyOnSignIn({ sessionToken: signIn.session.token, localCache });
  assert.equal(restored.revision, 'rev-7');
  assert.equal(restored.data.progress.total, 12);
  assert.equal(restored.localCachePresent, true);
  assert.equal(harness.repository.state.snapshots.get('account-parent-1').data.progress.total, 12);
  assert.equal(localCache.data.progress.total, 999);
});

test('incoherent server snapshots are rejected', async (t) => {
  const cases = [
    ['owner', (snapshot) => { snapshot.family.ownerAccountId = 'account-parent-2'; }, 'PROFILE_FORBIDDEN'],
    ['profile family', (snapshot) => { snapshot.profiles[0].familyId = 'family-2'; }, 'SERVER_RESPONSE_INVALID'],
    ['revision', (snapshot) => { delete snapshot.revision; }, 'SERVER_RESPONSE_INVALID'],
    ['data', (snapshot) => { delete snapshot.data; }, 'SERVER_RESPONSE_INVALID']
  ];
  for (const [name, mutate, code] of cases) {
    await t.test(name, async () => {
      const harness = createHarness();
      const signIn = await signInParent(harness);
      mutate(harness.repository.state.snapshots.get('account-parent-1'));
      await assert.rejects(
        harness.service.restoreFamilyOnSignIn({ sessionToken: signIn.session.token }),
        { code }
      );
    });
  }
});

test('incoherent owner returned after the family adapter is rejected', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  const snapshot = structuredClone(harness.repository.state.snapshots.get('account-parent-1'));
  snapshot.family.ownerAccountId = 'account-parent-2';
  harness.repository.restore = async () => snapshot;
  await assert.rejects(
    harness.service.restoreFamilyOnSignIn({ sessionToken: signIn.session.token }),
    { code: 'SERVER_RESPONSE_INVALID' }
  );
});

test('revoked session cannot restore family data', async () => {
  const harness = createHarness();
  const signIn = await signInParent(harness);
  await harness.service.logout(signIn.session.token);
  await assert.rejects(
    harness.service.restoreFamilyOnSignIn({ sessionToken: signIn.session.token }),
    { code: 'SESSION_INVALID' }
  );
});

test('recovery request is generic and incoherent responses are rejected', async () => {
  const harness = createHarness();
  assert.deepEqual(await harness.service.requestRecovery({ email: 'parent@example.test' }), { accepted: true });
  assert.deepEqual(await harness.service.requestRecovery({ email: 'unknown@example.test' }), { accepted: true });
  harness.recovery.request = async () => ({ accepted: false });
  await assert.rejects(harness.service.requestRecovery({ email: 'parent@example.test' }), { code: 'RECOVERY_RESPONSE_INVALID' });
});

test('recovery creates a session and proof replay is refused', async () => {
  const harness = createHarness();
  const input = { proof: 'recovery-proof-fictif', newCredential: { kind: 'fictitious' }, deviceId: 'device-recovered' };
  const result = await harness.service.completeRecovery(input);
  assert.equal(result.account.accountId, 'account-parent-1');
  assert.equal(result.session.status, 'active');
  await assert.rejects(harness.service.completeRecovery(input), { code: 'RECOVERY_PROOF_INVALID' });
});

test('incoherent recovery account response is rejected', async () => {
  const harness = createHarness();
  harness.recovery.complete = async () => ({
    accountId: 'account-parent-2',
    identity: { provider: 'email', subject: 'parent@example.test', email: 'parent@example.test', emailVerified: true },
    reauthentication: AUTHENTICATION_PROOF
  });
  await assert.rejects(
    harness.service.completeRecovery({ proof: 'proof', newCredential: {}, deviceId: 'device-A' }),
    { code: 'RECOVERY_RESPONSE_INVALID' }
  );
});
