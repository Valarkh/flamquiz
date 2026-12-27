import { isRecord, requireCondition } from './errors.js';

export const PORT_METHODS = Object.freeze({
  email: ['authenticate'],
  oauth: ['createAuthorizationRequest', 'completeSignIn'],
  sessions: ['create', 'resolve', 'revoke', 'revokeForAccount'],
  repository: ['getAccount', 'findIdentity', 'getIdentities', 'linkIdentity', 'unlinkIdentity'],
  family: ['restore', 'readProfile'],
  recovery: ['request', 'complete'],
  reauthentication: ['issue', 'consume'],
  clock: ['now']
});

export function assertPort(port, methods, name) {
  requireCondition(isRecord(port), 'PORT_INVALID', `${name} port is required`);
  for (const method of methods) {
    requireCondition(typeof port[method] === 'function', 'PORT_INVALID', `${name}.${method} is required`);
  }
}

export function normalizeEmail(value) {
  requireCondition(typeof value === 'string', 'EMAIL_INVALID', 'Email is required');
  const email = value.trim().toLowerCase();
  requireCondition(email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'EMAIL_INVALID', 'Email is invalid');
  return email;
}

export function requireString(value, code, message) {
  requireCondition(typeof value === 'string' && value.length > 0, code, message);
  return value;
}

export function publicAccount(account) {
  return {
    accountId: account.accountId,
    familyId: account.familyId,
    email: account.email,
    emailVerified: account.emailVerified,
    status: account.status
  };
}
