import { fail, isRecord, requireCondition } from './errors.js';

const clone = (value) => structuredClone(value);

export const FICTITIOUS_REAUTH_CREDENTIALS = Object.freeze({
  'account-parent-1:email': 'fictitious-reauth-parent-1-email',
  'account-parent-1:google': 'fictitious-reauth-parent-1-google',
  'account-parent-2:email': 'fictitious-reauth-parent-2-email',
  'account-parent-2:google': 'fictitious-reauth-parent-2-google'
});

function timestamp(value, code = 'REAUTH_PROOF_INVALID') {
  requireCondition(typeof value === 'string' && value.length > 0, code, 'Proof timestamp is required');
  const parsed = Date.parse(value);
  requireCondition(Number.isFinite(parsed), code, 'Proof timestamp is invalid');
  return parsed;
}

function requireText(value, code, message) {
  requireCondition(typeof value === 'string' && value.length > 0, code, message);
  return value;
}

export function createSimulatedClock(initial = '2026-12-27T12:00:00.000Z') {
  let current = new Date(timestamp(initial)).toISOString();
  return {
    state: {
      get now() {
        return current;
      }
    },
    now() {
      return current;
    },
    setNow(value) {
      current = new Date(timestamp(value)).toISOString();
    }
  };
}

export function createSimulatedReauthenticationPort({ clock, sessions, repository, ttlSeconds = 300 }) {
  requireCondition(isRecord(clock) && typeof clock.now === 'function', 'PORT_INVALID', 'Clock is required');
  requireCondition(isRecord(sessions?.state) && Array.isArray(sessions.state.sessions), 'PORT_INVALID', 'Sessions are required');
  requireCondition(isRecord(repository?.state) && Array.isArray(repository.state.accounts), 'PORT_INVALID', 'Repository is required');
  requireCondition(Number.isInteger(ttlSeconds) && ttlSeconds > 0, 'PORT_INVALID', 'TTL is invalid');
  const state = { proofs: new Map(), counter: 0, consumeCalls: 0 };

  function currentSession(accountId, sessionId, method) {
    const session = sessions.state.sessions.find((item) => item.sessionId === sessionId);
    requireCondition(
      session && session.status === 'active' && session.accountId === accountId && session.method === method,
      'SESSION_INVALID',
      'Session is not active for this proof'
    );
    return session;
  }

  function currentAccount(accountId) {
    const account = repository.state.accounts.find((item) => item.accountId === accountId);
    requireCondition(account && account.status === 'active', 'ACCOUNT_DISABLED', 'Account is not active');
    return account;
  }

  function checkBinding(record, input) {
    requireCondition(record.accountId === input.accountId, 'REAUTH_PROOF_ACCOUNT_MISMATCH', 'Proof account mismatch');
    requireCondition(record.sessionId === input.sessionId, 'REAUTH_PROOF_SESSION_MISMATCH', 'Proof session mismatch');
    requireCondition(record.method === input.method, 'REAUTH_PROOF_METHOD_MISMATCH', 'Proof method mismatch');
    requireCondition(record.action === input.action, 'REAUTH_PROOF_ACTION_MISMATCH', 'Proof action mismatch');
  }

  function checkValidity(record, now) {
    const issuedAt = timestamp(record.issuedAt);
    const expiresAt = timestamp(record.expiresAt);
    requireCondition(issuedAt < expiresAt, 'REAUTH_PROOF_INVALID', 'Proof validity window is invalid');
    requireCondition(
      issuedAt <= now && now < expiresAt,
      'REAUTH_PROOF_EXPIRED',
      'Proof is outside its validity window'
    );
  }

  return {
    state,
    async issue(input) {
      requireCondition(isRecord(input), 'REAUTHENTICATION_REQUIRED', 'Reauthentication input is required');
      const accountId = requireText(input.accountId, 'REAUTHENTICATION_REQUIRED', 'Account is required');
      const sessionId = requireText(input.sessionId, 'REAUTHENTICATION_REQUIRED', 'Session is required');
      const method = requireText(input.method, 'REAUTHENTICATION_REQUIRED', 'Method is required');
      const action = requireText(input.action, 'REAUTHENTICATION_REQUIRED', 'Action is required');
      requireCondition(['email', 'google'].includes(method), 'PROVIDER_INVALID', 'Provider is invalid');
      requireCondition(['link', 'unlink'].includes(action), 'REAUTH_ACTION_INVALID', 'Action is invalid');
      requireCondition(input.credential !== undefined && input.credential !== null, 'REAUTHENTICATION_REQUIRED', 'Credential is required');
      const issuedAt = timestamp(input.issuedAt, 'REAUTHENTICATION_REQUIRED');
      requireCondition(
        input.credential === FICTITIOUS_REAUTH_CREDENTIALS[`${accountId}:${method}`],
        'REAUTHENTICATION_REQUIRED',
        'Reauthentication credential was refused'
      );
      currentSession(accountId, sessionId, method);
      currentAccount(accountId);
      state.counter += 1;
      const proofId = `reauth-proof-${state.counter}`;
      const record = {
        proofId,
        accountId,
        sessionId,
        method,
        action,
        issuedAt: new Date(issuedAt).toISOString(),
        expiresAt: new Date(issuedAt + ttlSeconds * 1000).toISOString(),
        authentic: true,
        verified: true,
        consumed: false
      };
      state.proofs.set(proofId, record);
      return clone(record);
    },
    async consume(input) {
      requireCondition(isRecord(input), 'REAUTH_PROOF_INVALID', 'Proof consumption input is invalid');
      const proofId = requireText(input.proofId, 'REAUTH_PROOF_REQUIRED', 'Proof ID is required');
      const accountId = requireText(input.accountId, 'REAUTH_PROOF_INVALID', 'Account is required');
      const sessionId = requireText(input.sessionId, 'REAUTH_PROOF_INVALID', 'Session is required');
      const method = requireText(input.method, 'REAUTH_PROOF_INVALID', 'Method is required');
      const action = requireText(input.action, 'REAUTH_PROOF_INVALID', 'Action is required');
      const now = timestamp(input.now);
      state.consumeCalls += 1;
      const record = state.proofs.get(proofId);
      requireCondition(record, 'REAUTH_PROOF_INVALID', 'Proof is unknown or falsified');
      requireCondition(record.consumed !== true, 'REAUTH_PROOF_REPLAY', 'Proof was already consumed');
      requireCondition(record.authentic === true && record.verified === true, 'REAUTH_PROOF_INVALID', 'Proof is not authentic');
      checkBinding(record, { accountId, sessionId, method, action });
      checkValidity(record, now);
      currentSession(accountId, sessionId, method);
      currentAccount(accountId);
      requireCondition(record.consumed !== true, 'REAUTH_PROOF_REPLAY', 'Proof was already consumed');
      record.consumed = true;
      record.consumedAt = new Date(now).toISOString();
      return clone(record);
    }
  };
}
