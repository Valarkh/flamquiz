import { fail } from './errors.js';

const clone = (value) => structuredClone(value);
const verifiedAt = '2026-12-27T00:00:00.000Z';

export function createSimulatedRepository() {
  const state = {
    accounts: [
      {
        accountId: 'account-parent-1',
        familyId: 'family-1',
        email: 'parent@example.test',
        emailVerified: true,
        status: 'active'
      },
      {
        accountId: 'account-parent-2',
        familyId: 'family-2',
        email: 'other@example.test',
        emailVerified: true,
        status: 'active'
      }
    ],
    identities: [
      {
        accountId: 'account-parent-1',
        provider: 'email',
        subject: 'parent@example.test',
        email: 'parent@example.test',
        emailVerified: true,
        verifiedAt
      },
      {
        accountId: 'account-parent-2',
        provider: 'email',
        subject: 'other@example.test',
        email: 'other@example.test',
        emailVerified: true,
        verifiedAt
      },
      {
        accountId: 'account-parent-2',
        provider: 'google',
        subject: 'google-other',
        email: 'other@example.test',
        emailVerified: true,
        verifiedAt
      }
    ],
    families: [
      { familyId: 'family-1', ownerAccountId: 'account-parent-1', name: 'Famille fictive une' },
      { familyId: 'family-2', ownerAccountId: 'account-parent-2', name: 'Famille fictive deux' }
    ],
    profiles: [
      { profileId: 'profile-alice', familyId: 'family-1', displayName: 'Alice fictive' },
      { profileId: 'profile-bob', familyId: 'family-1', displayName: 'Bob fictif' },
      { profileId: 'profile-charlie', familyId: 'family-2', displayName: 'Charlie fictif' }
    ],
    snapshots: new Map()
  };

  for (const account of state.accounts) {
    const family = state.families.find((item) => item.familyId === account.familyId);
    state.snapshots.set(account.accountId, {
      source: 'server',
      revision: account.accountId === 'account-parent-1' ? 'rev-7' : 'rev-3',
      family: clone(family),
      profiles: clone(state.profiles.filter((profile) => profile.familyId === account.familyId)),
      data: {
        progress: { total: account.accountId === 'account-parent-1' ? 12 : 3 },
        quizIds: account.accountId === 'account-parent-1' ? ['quiz-7'] : ['quiz-3']
      }
    });
  }

  return {
    state,
    async getAccount(accountId) {
      return clone(state.accounts.find((account) => account.accountId === accountId) ?? null);
    },
    async findIdentity(provider, subject) {
      return clone(state.identities.find((identity) => identity.provider === provider && identity.subject === subject) ?? null);
    },
    async getIdentities(accountId) {
      return clone(state.identities.filter((identity) => identity.accountId === accountId));
    },
    async linkIdentity(link) {
      if (!link.emailVerified || !link.verifiedAt) fail('IDENTITY_NOT_VERIFIED', 'Verified link proof is required');
      if (state.identities.some((identity) => identity.provider === link.provider && identity.subject === link.subject)) {
        fail('IDENTITY_CONFLICT', 'Identity is already linked');
      }
      if (state.identities.some((identity) => identity.accountId === link.accountId && identity.provider === link.provider)) {
        fail('IDENTITY_ALREADY_LINKED', 'Provider is already linked');
      }
      state.identities.push(clone(link));
    },
    async unlinkIdentity(accountId, provider) {
      state.identities = state.identities.filter(
        (identity) => !(identity.accountId === accountId && identity.provider === provider)
      );
    },
    async restore(accountId) {
      const account = state.accounts.find((item) => item.accountId === accountId);
      const snapshot = state.snapshots.get(accountId);
      if (!account || !snapshot || snapshot.family.ownerAccountId !== accountId) {
        fail('PROFILE_FORBIDDEN', 'Family is not accessible');
      }
      return clone(snapshot);
    },
    async readProfile(accountId, profileId) {
      const account = state.accounts.find((item) => item.accountId === accountId);
      const profile = state.profiles.find((item) => item.profileId === profileId);
      if (!account || !profile || profile.familyId !== account.familyId) {
        fail('PROFILE_FORBIDDEN', 'Profile is not accessible');
      }
      return clone(profile);
    }
  };
}

export function createSimulatedSessionPort() {
  const state = { sessions: [], counter: 0 };
  return {
    state,
    async create({ accountId, deviceId, method }) {
      state.counter += 1;
      const session = {
        token: `session-token-${state.counter}`,
        sessionId: `session-${state.counter}`,
        accountId,
        deviceId,
        method,
        status: 'active'
      };
      state.sessions.push(session);
      return clone(session);
    },
    async resolve(token) {
      return clone(state.sessions.find((session) => session.token === token) ?? null);
    },
    async revoke(token) {
      const session = state.sessions.find((item) => item.token === token);
      if (!session) fail('SESSION_INVALID', 'Session is invalid');
      session.status = 'revoked';
    },
    async revokeForAccount(accountId, sessionId) {
      const session = state.sessions.find((item) => item.sessionId === sessionId && item.accountId === accountId);
      if (!session) return false;
      session.status = 'revoked';
      return true;
    }
  };
}

export function createSimulatedEmailPasswordPort() {
  const credentials = new Map([
    ['parent@example.test', { accountId: 'account-parent-1', password: 'fictitious-password-1' }],
    ['other@example.test', { accountId: 'account-parent-2', password: 'fictitious-password-2' }]
  ]);
  return {
    credentials,
    async authenticate({ email, password }) {
      const fixture = credentials.get(email);
      if (!fixture || fixture.password !== password) fail('INVALID_CREDENTIALS', 'Credentials are invalid');
      return {
        accountId: fixture.accountId,
        identity: { provider: 'email', subject: email, email, emailVerified: true },
        reauthentication: { verified: true, at: verifiedAt, method: 'email' }
      };
    }
  };
}

export function createSimulatedRecoveryPort() {
  const state = { requests: [], used: false };
  return {
    state,
    async request({ email }) {
      state.requests.push(email);
      return { accepted: true };
    },
    async complete({ proof, newCredential }) {
      if (state.used || proof !== 'recovery-proof-fictif' || !newCredential) {
        fail('RECOVERY_PROOF_INVALID', 'Recovery proof is invalid');
      }
      state.used = true;
      return {
        accountId: 'account-parent-1',
        identity: {
          provider: 'email',
          subject: 'parent@example.test',
          email: 'parent@example.test',
          emailVerified: true
        },
        reauthentication: { verified: true, at: verifiedAt, method: 'email' }
      };
    }
  };
}
