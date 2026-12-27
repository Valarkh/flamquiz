import { IdentityService } from '../src/identity-service.js';
import {
  createSimulatedEmailPasswordPort,
  createSimulatedRecoveryPort,
  createSimulatedRepository,
  createSimulatedSessionPort
} from '../src/simulated-adapters.js';
import {
  createDeterministicPkceProvider,
  createFictitiousOAuthConfig,
  createGoogleOidcAdapter,
  createSimulatedOAuthServerGateway
} from '../src/google-oidc-adapter.js';

export const CURRENT_PROOF = Object.freeze({
  verified: true,
  at: '2026-12-27T00:00:00.000Z',
  method: 'email'
});

export function createHarness({ oauthResponses = [], googleIdentity } = {}) {
  const repository = createSimulatedRepository();
  const sessions = createSimulatedSessionPort();
  const email = createSimulatedEmailPasswordPort();
  const recovery = createSimulatedRecoveryPort();
  const config = createFictitiousOAuthConfig();
  const gateway = createSimulatedOAuthServerGateway({ config, identity: googleIdentity, responses: oauthResponses });
  const oauth = createGoogleOidcAdapter({
    config,
    gateway,
    pkceProvider: createDeterministicPkceProvider()
  });
  const service = new IdentityService({
    email,
    oauth,
    sessions,
    repository,
    family: repository,
    recovery
  });
  return { service, repository, sessions, email, recovery, oauth, gateway, config };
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

export async function linkGoogle(harness, sessionToken, subject = 'google-parent-1') {
  const { authentication } = await completeGoogleAuthentication(harness, 'device-link');
  if (subject !== 'google-parent-1') authentication.identity.subject = subject;
  return harness.service.linkIdentity({
    sessionToken,
    confirmation: 'LINK_IDENTITY',
    currentProof: CURRENT_PROOF,
    authentication
  });
}
