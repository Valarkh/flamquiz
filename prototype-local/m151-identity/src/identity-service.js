import { fail, isRecord, requireCondition } from './errors.js';
import {
  PORT_METHODS,
  assertPort,
  normalizeEmail,
  publicAccount,
  requireString
} from './contracts.js';

export class IdentityService {
  constructor(ports) {
    for (const [name, methods] of Object.entries(PORT_METHODS)) {
      assertPort(ports[name], methods, name);
      this[name] = ports[name];
    }
    this.consumedReauthenticationIds = new Set();
  }

  async signInWithEmail(input) {
    const email = normalizeEmail(input?.email);
    const password = requireString(input?.password, 'INVALID_CREDENTIALS', 'Password is required');
    const deviceId = requireString(input?.deviceId, 'DEVICE_INVALID', 'Device is required');
    const authentication = this._authentication(
      await this.email.authenticate({ email, password, deviceId }),
      'email',
      true
    );
    const account = await this._account(authentication.accountId);
    requireCondition(authentication.identity.subject === email, 'IDP_RESPONSE_INVALID', 'Email subject mismatch');
    requireCondition(authentication.identity.email === account.email, 'IDP_RESPONSE_INVALID', 'Account email mismatch');
    const session = await this._createSession(account.accountId, deviceId, 'email');
    return { account: publicAccount(account), identity: authentication.identity, session };
  }

  async signInWithGoogle(input) {
    const callbackUrl = requireString(input?.callbackUrl, 'OAUTH_CALLBACK_INVALID', 'Callback is required');
    requireCondition(isRecord(input?.expected), 'OAUTH_CALLBACK_INVALID', 'Expected OAuth context is required');
    const deviceId = requireString(input?.deviceId, 'DEVICE_INVALID', 'Device is required');
    const authentication = this._authentication(
      await this.oauth.completeSignIn({ callbackUrl, expected: input.expected }),
      'google',
      false
    );
    const link = await this.repository.findIdentity('google', authentication.identity.subject);
    requireCondition(link !== null, 'IDENTITY_NOT_LINKED', 'Google identity is not linked');
    requireCondition(link.emailVerified === true, 'IDENTITY_NOT_VERIFIED', 'Linked identity is not verified');
    requireCondition(normalizeEmail(link.email) === authentication.identity.email, 'IDENTITY_CONFLICT', 'Linked email mismatch');
    const account = await this._account(link.accountId);
    const session = await this._createSession(account.accountId, deviceId, 'google');
    return { account: publicAccount(account), identity: authentication.identity, session };
  }

  async currentUser(sessionToken) {
    const { account, session } = await this._resolveSession(sessionToken);
    const identities = await this.repository.getIdentities(account.accountId);
    requireCondition(Array.isArray(identities), 'SERVER_RESPONSE_INVALID', 'Identities response is invalid');
    return {
      account: publicAccount(account),
      identities,
      session: { sessionId: session.sessionId, deviceId: session.deviceId, status: session.status }
    };
  }

  async reauthenticate(input) {
    const { account, session } = await this._resolveSession(input?.sessionToken);
    const action = this._reauthenticationAction(input?.action);
    const method = requireString(input?.method, 'PROVIDER_INVALID', 'Provider is required');
    requireCondition(['email', 'google'].includes(method), 'PROVIDER_INVALID', 'Provider is invalid');
    requireCondition(method === session.method, 'REAUTH_PROOF_METHOD_MISMATCH', 'Reauthentication method must match the session');
    requireCondition(
      input?.credential !== undefined && input?.credential !== null,
      'REAUTHENTICATION_REQUIRED',
      'Reauthentication credential is required'
    );
    const identities = await this.repository.getIdentities(account.accountId);
    requireCondition(Array.isArray(identities), 'SERVER_RESPONSE_INVALID', 'Identities response is invalid');
    requireCondition(
      identities.some((identity) => identity.provider === method),
      'IDENTITY_NOT_LINKED',
      'Reauthentication method is not linked'
    );
    const issuedAt = this.clock.now();
    const proof = await this.reauthentication.issue({
      accountId: account.accountId,
      sessionId: session.sessionId,
      method,
      action,
      credential: input.credential,
      issuedAt
    });
    const proofId = requireString(proof?.proofId, 'REAUTH_PROOF_INVALID', 'Proof ID is invalid');
    this._validateReauthenticationProof(proof, {
      proofId,
      accountId: account.accountId,
      sessionId: session.sessionId,
      method,
      action,
      now: issuedAt
    }, false);
    return {
      proofId,
      method: proof.method,
      action: proof.action,
      issuedAt: proof.issuedAt,
      expiresAt: proof.expiresAt
    };
  }

  async linkIdentity(input) {
    requireCondition(input?.confirmation === 'LINK_IDENTITY', 'LINK_CONFIRMATION_REQUIRED', 'Explicit confirmation is required');
    const { account, session } = await this._resolveSession(input?.sessionToken);
    await this._consumeReauthentication(input, account, session, 'link');
    const authentication = this._authentication(input?.authentication, input?.authentication?.identity?.provider, false);
    requireCondition(['email', 'google'].includes(authentication.identity.provider), 'PROVIDER_INVALID', 'Provider is invalid');
    requireCondition(authentication.identity.email === account.email, 'IDENTITY_EMAIL_MISMATCH', 'Primary email mismatch');
    const identities = await this.repository.getIdentities(account.accountId);
    requireCondition(Array.isArray(identities), 'SERVER_RESPONSE_INVALID', 'Identities response is invalid');
    requireCondition(
      identities.some((identity) => identity.provider === session.method),
      'IDENTITY_NOT_LINKED',
      'Session method is not linked'
    );
    requireCondition(
      !identities.some((identity) => identity.provider === authentication.identity.provider),
      'IDENTITY_ALREADY_LINKED',
      'Provider is already linked'
    );
    const existing = await this.repository.findIdentity(
      authentication.identity.provider,
      authentication.identity.subject
    );
    requireCondition(existing === null, 'IDENTITY_CONFLICT', 'Identity belongs to another account');
    await this.repository.linkIdentity({
      accountId: account.accountId,
      provider: authentication.identity.provider,
      subject: authentication.identity.subject,
      email: authentication.identity.email,
      emailVerified: true,
      verifiedAt: authentication.reauthentication.at
    });
    return {
      account: publicAccount(account),
      familyId: account.familyId,
      identities: await this.repository.getIdentities(account.accountId)
    };
  }

  async unlinkIdentity(input) {
    requireCondition(input?.confirmation === 'UNLINK_IDENTITY', 'UNLINK_CONFIRMATION_REQUIRED', 'Explicit confirmation is required');
    const { account, session } = await this._resolveSession(input?.sessionToken);
    await this._consumeReauthentication(input, account, session, 'unlink');
    const provider = input?.provider;
    requireCondition(['email', 'google'].includes(provider), 'PROVIDER_INVALID', 'Provider is invalid');
    const identities = await this.repository.getIdentities(account.accountId);
    requireCondition(Array.isArray(identities), 'SERVER_RESPONSE_INVALID', 'Identities response is invalid');
    requireCondition(
      identities.some((identity) => identity.provider === session.method),
      'IDENTITY_NOT_LINKED',
      'Session method is not linked'
    );
    requireCondition(identities.length > 1, 'LAST_IDENTITY', 'Last identity cannot be removed');
    requireCondition(identities.some((identity) => identity.provider === provider), 'IDENTITY_NOT_LINKED', 'Identity is not linked');
    await this.repository.unlinkIdentity(account.accountId, provider);
    return { account: publicAccount(account), identities: await this.repository.getIdentities(account.accountId) };
  }

  async logout(sessionToken) {
    const { session } = await this._resolveSession(sessionToken);
    await this.sessions.revoke(sessionToken);
    return { ok: true, sessionId: session.sessionId };
  }

  async revokeDevice(sessionToken, targetSessionId) {
    const { account } = await this._resolveSession(sessionToken);
    const target = requireString(targetSessionId, 'SESSION_NOT_FOUND', 'Session is required');
    const revoked = await this.sessions.revokeForAccount(account.accountId, target);
    requireCondition(revoked === true, 'SESSION_NOT_FOUND', 'Session was not revoked');
    return { ok: true, sessionId: target };
  }

  async requestRecovery(input) {
    const email = normalizeEmail(input?.email);
    const response = await this.recovery.request({ email });
    requireCondition(isRecord(response) && response.accepted === true, 'RECOVERY_RESPONSE_INVALID', 'Recovery response is invalid');
    return { accepted: true };
  }

  async completeRecovery(input) {
    const proof = requireString(input?.proof, 'RECOVERY_PROOF_INVALID', 'Recovery proof is required');
    requireCondition(input?.newCredential !== undefined && input?.newCredential !== null, 'CREDENTIAL_INVALID', 'New credential is required');
    const deviceId = requireString(input?.deviceId, 'DEVICE_INVALID', 'Device is required');
    const authentication = this._authentication(
      await this.recovery.complete({ proof, newCredential: input.newCredential, deviceId }),
      'email',
      true
    );
    const account = await this._account(authentication.accountId);
    requireCondition(authentication.identity.subject === account.email, 'RECOVERY_RESPONSE_INVALID', 'Recovery subject mismatch');
    requireCondition(authentication.identity.email === account.email, 'RECOVERY_RESPONSE_INVALID', 'Recovery email mismatch');
    const session = await this._createSession(account.accountId, deviceId, 'email');
    return { account: publicAccount(account), session };
  }

  async restoreFamilyOnSignIn(input) {
    const { account } = await this._resolveSession(input?.sessionToken);
    const snapshot = await this.family.restore(account.accountId);
    requireCondition(isRecord(snapshot), 'SERVER_RESPONSE_INVALID', 'Snapshot is invalid');
    requireCondition(snapshot.source === 'server', 'SERVER_RESPONSE_INVALID', 'Snapshot source is invalid');
    requireCondition(
      (typeof snapshot.revision === 'string' && snapshot.revision.length > 0) || Number.isInteger(snapshot.revision),
      'SERVER_RESPONSE_INVALID',
      'Snapshot revision is invalid'
    );
    requireCondition(isRecord(snapshot.family), 'SERVER_RESPONSE_INVALID', 'Snapshot family is invalid');
    requireCondition(snapshot.family.ownerAccountId === account.accountId, 'SERVER_RESPONSE_INVALID', 'Snapshot owner mismatch');
    requireCondition(snapshot.family.familyId === account.familyId, 'SERVER_RESPONSE_INVALID', 'Snapshot family mismatch');
    requireCondition(Array.isArray(snapshot.profiles), 'SERVER_RESPONSE_INVALID', 'Snapshot profiles are invalid');
    for (const profile of snapshot.profiles) {
      requireCondition(isRecord(profile), 'SERVER_RESPONSE_INVALID', 'Snapshot profile is invalid');
      requireString(profile.profileId, 'SERVER_RESPONSE_INVALID', 'Snapshot profile ID is invalid');
      requireCondition(profile.familyId === account.familyId, 'SERVER_RESPONSE_INVALID', 'Snapshot profile family mismatch');
    }
    requireCondition(Object.hasOwn(snapshot, 'data'), 'SERVER_RESPONSE_INVALID', 'Snapshot data is missing');
    const hasLocalCache = Object.hasOwn(input ?? {}, 'localCache');
    return {
      source: 'server',
      revision: snapshot.revision,
      family: snapshot.family,
      profiles: snapshot.profiles,
      data: snapshot.data,
      localCachePresent: hasLocalCache,
      cacheAction: hasLocalCache ? 'preserved-separate-not-applied' : 'no-local-cache'
    };
  }

  async readProfile(sessionToken, profileId) {
    const { account } = await this._resolveSession(sessionToken);
    const requestedId = requireString(profileId, 'PROFILE_NOT_FOUND', 'Profile is required');
    const profile = await this.family.readProfile(account.accountId, requestedId);
    requireCondition(isRecord(profile), 'SERVER_RESPONSE_INVALID', 'Profile response is invalid');
    requireCondition(profile.profileId === requestedId, 'SERVER_RESPONSE_INVALID', 'Profile ID mismatch');
    requireCondition(profile.familyId === account.familyId, 'PROFILE_FORBIDDEN', 'Profile family mismatch');
    return profile;
  }

  _reauthenticationAction(value) {
    const action = requireString(value, 'REAUTH_ACTION_INVALID', 'Reauthentication action is required');
    requireCondition(['link', 'unlink'].includes(action), 'REAUTH_ACTION_INVALID', 'Reauthentication action is invalid');
    return action;
  }

  _validateReauthenticationProof(proof, expected, consumed) {
    requireCondition(
      isRecord(proof) && proof.authentic === true && proof.verified === true,
      'REAUTH_PROOF_INVALID',
      'Proof is not authentic and verified'
    );
    requireCondition(proof.proofId === expected.proofId, 'REAUTH_PROOF_INVALID', 'Proof ID mismatch');
    requireCondition(proof.accountId === expected.accountId, 'REAUTH_PROOF_ACCOUNT_MISMATCH', 'Proof account mismatch');
    requireCondition(proof.sessionId === expected.sessionId, 'REAUTH_PROOF_SESSION_MISMATCH', 'Proof session mismatch');
    requireCondition(proof.method === expected.method, 'REAUTH_PROOF_METHOD_MISMATCH', 'Proof method mismatch');
    requireCondition(proof.action === expected.action, 'REAUTH_PROOF_ACTION_MISMATCH', 'Proof action mismatch');
    const issuedAt = Date.parse(requireString(proof.issuedAt, 'REAUTH_PROOF_INVALID', 'Issued time is required'));
    const expiresAt = Date.parse(requireString(proof.expiresAt, 'REAUTH_PROOF_INVALID', 'Expiration time is required'));
    const now = Date.parse(expected.now);
    requireCondition(
      Number.isFinite(issuedAt) && Number.isFinite(expiresAt) && Number.isFinite(now),
      'REAUTH_PROOF_INVALID',
      'Proof timestamps are invalid'
    );
    requireCondition(issuedAt < expiresAt, 'REAUTH_PROOF_INVALID', 'Proof validity window is invalid');
    requireCondition(
      issuedAt <= now && now < expiresAt,
      'REAUTH_PROOF_EXPIRED',
      'Proof is outside its validity window'
    );
    if (consumed) {
      requireCondition(proof.consumed === true, 'REAUTH_PROOF_NOT_CONSUMED', 'Proof was not consumed by the server');
      const consumedAt = Date.parse(requireString(proof.consumedAt, 'REAUTH_PROOF_INVALID', 'Consumption time is required'));
      requireCondition(
        Number.isFinite(consumedAt) && issuedAt <= consumedAt && consumedAt <= now,
        'REAUTH_PROOF_INVALID',
        'Proof consumption time is invalid'
      );
    } else {
      requireCondition(proof.consumed === false, 'REAUTH_PROOF_INVALID', 'New proof is already consumed');
    }
    return proof;
  }

  async _consumeReauthentication(input, account, session, action) {
    const proofId = requireString(
      input?.reauthenticationProofId,
      'REAUTH_PROOF_REQUIRED',
      'Server reauthentication proof is required'
    );
    requireCondition(
      !this.consumedReauthenticationIds.has(proofId),
      'REAUTH_PROOF_REPLAY',
      'Proof was already consumed'
    );
    const now = this.clock.now();
    const proof = await this.reauthentication.consume({
      proofId,
      accountId: account.accountId,
      sessionId: session.sessionId,
      method: session.method,
      action,
      now
    });
    this._validateReauthenticationProof(proof, {
      proofId,
      accountId: account.accountId,
      sessionId: session.sessionId,
      method: session.method,
      action,
      now
    }, true);
    this.consumedReauthenticationIds.add(proofId);
    return proof;
  }

  _identity(identity, provider) {
    requireCondition(isRecord(identity), 'IDP_RESPONSE_INVALID', 'Identity is invalid');
    requireCondition(identity.provider === provider, 'IDP_RESPONSE_INVALID', 'Identity provider mismatch');
    const subject = requireString(identity.subject, 'IDP_RESPONSE_INVALID', 'Identity subject is required');
    const email = normalizeEmail(identity.email);
    requireCondition(identity.emailVerified === true, 'IDENTITY_NOT_VERIFIED', 'Email is not verified');
    return { provider, subject, email, emailVerified: true };
  }

  _authentication(result, provider, accountRequired) {
    requireCondition(isRecord(result), 'IDP_RESPONSE_INVALID', 'Authentication response is invalid');
    requireCondition(['email', 'google'].includes(provider), 'PROVIDER_INVALID', 'Provider is invalid');
    const identity = this._identity(result.identity, provider);
    requireCondition(isRecord(result.reauthentication), 'IDP_RESPONSE_INVALID', 'Reauthentication is invalid');
    requireCondition(result.reauthentication.verified === true, 'REAUTHENTICATION_REQUIRED', 'Reauthentication is required');
    requireString(result.reauthentication.at, 'IDP_RESPONSE_INVALID', 'Reauthentication time is required');
    requireCondition(result.reauthentication.method === provider, 'IDP_RESPONSE_INVALID', 'Reauthentication method mismatch');
    if (accountRequired) requireString(result.accountId, 'IDP_RESPONSE_INVALID', 'Account ID is required');
    return { accountId: result.accountId, identity, reauthentication: result.reauthentication };
  }

  _account(accountId) {
    requireString(accountId, 'ACCOUNT_NOT_FOUND', 'Account is required');
    return this.repository.getAccount(accountId).then((account) => {
      requireCondition(isRecord(account), 'ACCOUNT_NOT_FOUND', 'Account was not found');
      requireCondition(account.accountId === accountId, 'SERVER_RESPONSE_INVALID', 'Account ID mismatch');
      requireString(account.familyId, 'SERVER_RESPONSE_INVALID', 'Account family is required');
      requireCondition(account.status === 'active', 'ACCOUNT_DISABLED', 'Account is disabled');
      requireCondition(account.emailVerified === true, 'IDENTITY_NOT_VERIFIED', 'Account email is not verified');
      return { ...account, email: normalizeEmail(account.email) };
    });
  }

  async _createSession(accountId, deviceId, method) {
    const session = await this.sessions.create({ accountId, deviceId, method });
    requireCondition(isRecord(session), 'SESSION_RESPONSE_INVALID', 'Session response is invalid');
    requireString(session.token, 'SESSION_RESPONSE_INVALID', 'Session token is required');
    requireString(session.sessionId, 'SESSION_RESPONSE_INVALID', 'Session ID is required');
    requireCondition(session.accountId === accountId, 'SESSION_RESPONSE_INVALID', 'Session account mismatch');
    requireCondition(session.deviceId === deviceId, 'SESSION_RESPONSE_INVALID', 'Session device mismatch');
    requireCondition(session.method === method, 'SESSION_RESPONSE_INVALID', 'Session method mismatch');
    requireCondition(session.status === 'active', 'SESSION_RESPONSE_INVALID', 'Session is not active');
    return session;
  }

  async _resolveSession(sessionToken) {
    requireString(sessionToken, 'SESSION_INVALID', 'Session is required');
    const session = await this.sessions.resolve(sessionToken);
    requireCondition(isRecord(session) && session.status === 'active', 'SESSION_INVALID', 'Session is invalid');
    requireString(session.sessionId, 'SESSION_INVALID', 'Session ID is invalid');
    requireString(session.deviceId, 'SESSION_INVALID', 'Session device is invalid');
    requireCondition(['email', 'google'].includes(session.method), 'SESSION_INVALID', 'Session method is invalid');
    const account = await this._account(session.accountId);
    return { account, session };
  }
}
