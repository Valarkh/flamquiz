import { IdentityService } from '../src/identity-service.js';
import {
  createSimulatedEmailPasswordPort,
  createSimulatedRecoveryPort,
  createSimulatedRepository,
  createSimulatedSessionPort
} from '../src/simulated-adapters.js';
import {
  FICTITIOUS_REAUTH_CREDENTIALS,
  createSimulatedClock,
  createSimulatedReauthenticationPort
} from '../src/simulated-reauthentication-adapter.js';
import {
  createDeterministicPkceProvider,
  createFictitiousOAuthConfig,
  createGoogleOidcAdapter,
  createSimulatedOAuthServerGateway
} from '../src/google-oidc-adapter.js';

export const AUTHENTICATION_PROOF = Object.freeze({
  verified: true,
  at: '2026-12-27T00:00:00.000Z',
  method: 'email'
});

export function createService(harness) {
  return new IdentityService({
    email: harness.email,
    oauth: harness.oauth,
    sessions: harness.sessions,
    repository: harness.repository,
    family: harness.repository,
    recovery: harness.recovery,
    reauthentication: harness.reauthentication,
    clock: harness.clock
  });
}

export function createHarness({ oauthResponses = [], googleIdentity } = {}) {
  const repository = createSimulatedRepository();
  const sessions = createSimulatedSessionPort();
  const email = createSimulatedEmailPasswordPort();
  const recovery = createSimulatedRecoveryPort();
  const clock = createSimulatedClock();
  const reauthentication = createSimulatedReauthenticationPort({ clock, sessions, repository });
  const config = createFictitiousOAuthConfig();
  const gateway = createSimulatedOAuthServerGateway({ config, identity: googleIdentity, responses: oauthResponses });
  const oauth = createGoogleOidcAdapter({
    config,
    gateway,
    pkceProvider: createDeterministicPkceProvider()
  });
  const harness = { repository, sessions, email, recovery, oauth, gateway, config, clock, reauthentication };
  harness.service = createService(harness);
  return harness;
}

export async function signInParent(harness, deviceId = 'device-A') {
  return harness.service.signInWithEmail({
    email: 'parent@example.test',
    password: 'fictitious-password-1',
    deviceId
  });
}

export async function signInOtherParent(harness, deviceId = 'device-other') {
  return harness.service.signInWithEmail({
    email: 'other@example.test',
    password: 'fictitious-password-2',
    deviceId
  });
}

export async function completeGoogleAuthentication(harness, deviceId = 'device-google') {
  const expected = await harness.oauth.createAuthorizationRequest({ deviceId });
  const callbackUrl = `${harness.config.redirectUri}?code=code-fictif&state=${encodeURIComponent(expected.state)}`;
  const authentication = await harness.oauth.completeSignIn({ callbackUrl, expected });
  return { expected, callbackUrl, authentication };
}

export async function issueReauthentication(harness, sessionToken, action = 'link', options = {}) {
  const session = harness.sessions.state.sessions.find((item) => item.token === sessionToken);
  const method = options.method ?? session?.method ?? 'email';
  const accountId = session?.accountId ?? 'account-parent-1';
  const credential = options.credential ?? FICTITIOUS_REAUTH_CREDENTIALS[`${accountId}:${method}`];
  return harness.service.reauthenticate({ sessionToken, action, method, credential });
}

export async function linkGoogle(harness, sessionToken, subject = 'google-parent-1', options = {}) {
  const { authentication } = await completeGoogleAuthentication(harness, 'device-link');
  if (subject !== 'google-parent-1') authentication.identity.subject = subject;
  const proof = options.proof ?? await issueReauthentication(harness, sessionToken, 'link', options);
  return harness.service.linkIdentity({
    sessionToken,
    confirmation: options.confirmation ?? 'LINK_IDENTITY',
    reauthenticationProofId: typeof proof === 'string' ? proof : proof.proofId,
    authentication
  });
}

export async function unlinkProvider(harness, sessionToken, provider = 'google', options = {}) {
  const proof = options.proof ?? await issueReauthentication(harness, sessionToken, 'unlink', options);
  return harness.service.unlinkIdentity({
    sessionToken,
    confirmation: options.confirmation ?? 'UNLINK_IDENTITY',
    reauthenticationProofId: typeof proof === 'string' ? proof : proof.proofId,
    provider
  });
}
