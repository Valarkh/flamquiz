import { fail, isRecord, requireCondition } from './errors.js';
import { normalizeEmail, requireString } from './contracts.js';

const clone = (value) => structuredClone(value);

export function createFictitiousOAuthConfig() {
  return {
    authorizationEndpoint: 'https://oauth.invalid/authorize',
    tokenEndpoint: 'https://oauth.invalid/token',
    clientId: 'fictitious-client',
    redirectUri: 'https://client.invalid/callback',
    issuer: 'https://issuer.invalid',
    scope: 'openid email profile'
  };
}

export function createDeterministicPkceProvider() {
  let counter = 0;
  return {
    create() {
      counter += 1;
      return {
        state: `state-fictif-${counter}`,
        nonce: `nonce-fictif-${counter}`,
        codeVerifier: `verifier-fictif-${counter}`,
        codeChallenge: `challenge-fictif-${counter}`,
        method: 'S256'
      };
    }
  };
}

export function createValidOAuthExchange({ config, expected, identity }) {
  return {
    identity: clone(identity ?? {
      provider: 'google',
      subject: 'google-parent-1',
      email: 'parent@example.test',
      emailVerified: true
    }),
    reauthentication: { verified: true, at: '2026-12-27T00:00:00.000Z', method: 'google' },
    validation: {
      serverValidated: true,
      signature: true,
      issuer: true,
      audience: true,
      expiration: true,
      nonce: true,
      state: true,
      emailVerified: true,
      issuerValue: config.issuer,
      audienceValue: config.clientId,
      nonceValue: expected.nonce,
      stateValue: expected.state
    }
  };
}

export function createSimulatedOAuthServerGateway({ config, identity, responses = [] }) {
  const state = { calls: [], responses: [...responses] };
  return {
    state,
    async exchange(input) {
      state.calls.push(clone(input));
      if (state.responses.length > 0) {
        const response = state.responses.shift();
        if (response instanceof Error) throw response;
        return typeof response === 'function' ? response(input) : clone(response);
      }
      return createValidOAuthExchange({ config, expected: input.expected, identity });
    }
  };
}

export function createGoogleOidcAdapter({ config = createFictitiousOAuthConfig(), pkceProvider, gateway }) {
  requireCondition(isRecord(pkceProvider) && typeof pkceProvider.create === 'function', 'PORT_INVALID', 'PKCE provider is required');
  requireCondition(isRecord(gateway) && typeof gateway.exchange === 'function', 'PORT_INVALID', 'OAuth gateway is required');

  return {
    config,
    async createAuthorizationRequest({ deviceId }) {
      requireString(deviceId, 'DEVICE_INVALID', 'Device is required');
      const pkce = pkceProvider.create();
      requireString(pkce.state, 'OAUTH_RESPONSE_INVALID', 'State is required');
      requireString(pkce.nonce, 'OAUTH_RESPONSE_INVALID', 'Nonce is required');
      requireString(pkce.codeVerifier, 'OAUTH_RESPONSE_INVALID', 'PKCE verifier is required');
      requireString(pkce.codeChallenge, 'OAUTH_RESPONSE_INVALID', 'PKCE challenge is required');
      requireCondition(pkce.method === 'S256', 'OAUTH_RESPONSE_INVALID', 'PKCE method is invalid');
      const url = new URL(config.authorizationEndpoint);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('client_id', config.clientId);
      url.searchParams.set('redirect_uri', config.redirectUri);
      url.searchParams.set('scope', config.scope);
      url.searchParams.set('state', pkce.state);
      url.searchParams.set('nonce', pkce.nonce);
      url.searchParams.set('code_challenge', pkce.codeChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      return { url: url.toString(), state: pkce.state, nonce: pkce.nonce, pkce, deviceId };
    },
    async completeSignIn({ callbackUrl, expected }) {
      requireString(callbackUrl, 'OAUTH_CALLBACK_INVALID', 'Callback is required');
      requireCondition(isRecord(expected), 'OAUTH_CALLBACK_INVALID', 'Expected context is required');
      requireString(expected.state, 'OAUTH_CALLBACK_INVALID', 'Expected state is required');
      requireString(expected.nonce, 'OAUTH_CALLBACK_INVALID', 'Expected nonce is required');
      requireCondition(isRecord(expected.pkce), 'OAUTH_CALLBACK_INVALID', 'Expected PKCE context is required');
      requireString(expected.pkce.codeVerifier, 'OAUTH_CALLBACK_INVALID', 'Expected PKCE verifier is required');
      requireString(expected.pkce.codeChallenge, 'OAUTH_CALLBACK_INVALID', 'Expected PKCE challenge is required');
      requireCondition(expected.pkce.method === 'S256', 'OAUTH_CALLBACK_INVALID', 'Expected PKCE method is invalid');
      const callback = new URL(callbackUrl);
      requireCondition(!callback.searchParams.has('error'), 'OAUTH_PROVIDER_ERROR', 'Provider returned an error');
      requireCondition(callback.searchParams.get('state') === expected.state, 'OAUTH_STATE_MISMATCH', 'State mismatch');
      const code = requireString(callback.searchParams.get('code'), 'OAUTH_CALLBACK_INVALID', 'Authorization code is required');
      const response = await gateway.exchange({ code, expected, config });
      requireCondition(isRecord(response), 'OAUTH_RESPONSE_INVALID', 'Exchange response is invalid');
      const { identity, reauthentication, validation } = response;
      requireCondition(isRecord(validation), 'OAUTH_RESPONSE_INVALID', 'Validation evidence is missing');
      requireCondition(validation.serverValidated === true, 'OAUTH_RESPONSE_INVALID', 'Server validation is required');
      for (const flag of ['signature', 'issuer', 'audience', 'expiration', 'nonce', 'state', 'emailVerified']) {
        requireCondition(validation[flag] === true, 'OAUTH_RESPONSE_INVALID', `Validation failed: ${flag}`);
      }
      requireCondition(validation.issuerValue === config.issuer, 'OAUTH_RESPONSE_INVALID', 'Issuer mismatch');
      requireCondition(validation.audienceValue === config.clientId, 'OAUTH_RESPONSE_INVALID', 'Audience mismatch');
      requireCondition(validation.nonceValue === expected.nonce, 'OAUTH_NONCE_MISMATCH', 'Nonce mismatch');
      requireCondition(validation.stateValue === expected.state, 'OAUTH_STATE_MISMATCH', 'State mismatch');
      requireCondition(isRecord(identity) && identity.provider === 'google', 'OAUTH_RESPONSE_INVALID', 'Identity is invalid');
      requireString(identity.subject, 'OAUTH_RESPONSE_INVALID', 'Identity subject is required');
      const email = normalizeEmail(identity.email);
      requireCondition(identity.emailVerified === true, 'IDENTITY_NOT_VERIFIED', 'Email is not verified');
      requireCondition(
        isRecord(reauthentication) && reauthentication.verified === true && reauthentication.method === 'google',
        'REAUTHENTICATION_REQUIRED',
        'Google reauthentication is required'
      );
      requireString(reauthentication.at, 'OAUTH_RESPONSE_INVALID', 'Reauthentication time is required');
      return {
        identity: { provider: 'google', subject: identity.subject, email, emailVerified: true },
        reauthentication: clone(reauthentication)
      };
    }
  };
}
