import test from 'node:test';
import assert from 'node:assert/strict';
import { createValidOAuthExchange } from '../src/google-oidc-adapter.js';
import { completeGoogleAuthentication, createHarness } from './helpers.js';

test('authorization request uses Authorization Code and PKCE without client secret', async () => {
  const harness = createHarness();
  const request = await harness.oauth.createAuthorizationRequest({ deviceId: 'device-A' });
  const url = new URL(request.url);
  assert.equal(url.hostname, 'oauth.invalid');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('code_challenge'), request.pkce.codeChallenge);
  assert.equal(url.searchParams.get('state'), request.state);
  assert.equal(url.searchParams.get('nonce'), request.nonce);
  assert.equal(url.searchParams.has('client_secret'), false);
});

test('valid simulated callback returns a verified Google identity', async () => {
  const harness = createHarness();
  const { authentication } = await completeGoogleAuthentication(harness);
  assert.equal(authentication.identity.provider, 'google');
  assert.equal(authentication.identity.subject, 'google-parent-1');
  assert.equal(authentication.identity.emailVerified, true);
  assert.equal(harness.gateway.state.calls.length, 1);
});

test('state mismatch is refused before token exchange', async () => {
  const harness = createHarness();
  const expected = await harness.oauth.createAuthorizationRequest({ deviceId: 'device-A' });
  await assert.rejects(
    harness.oauth.completeSignIn({ callbackUrl: `${harness.config.redirectUri}?code=code&state=wrong`, expected }),
    { code: 'OAUTH_STATE_MISMATCH' }
  );
  assert.equal(harness.gateway.state.calls.length, 0);
});

test('missing PKCE context is refused before token exchange', async () => {
  const harness = createHarness();
  const expected = await harness.oauth.createAuthorizationRequest({ deviceId: 'device-A' });
  delete expected.pkce;
  await assert.rejects(
    harness.oauth.completeSignIn({
      callbackUrl: `${harness.config.redirectUri}?code=code&state=${encodeURIComponent(expected.state)}`,
      expected
    }),
    { code: 'OAUTH_CALLBACK_INVALID' }
  );
  assert.equal(harness.gateway.state.calls.length, 0);
});

test('provider error is refused', async () => {
  const harness = createHarness();
  const expected = await harness.oauth.createAuthorizationRequest({ deviceId: 'device-A' });
  await assert.rejects(
    harness.oauth.completeSignIn({
      callbackUrl: `${harness.config.redirectUri}?error=access_denied&state=${encodeURIComponent(expected.state)}`,
      expected
    }),
    { code: 'OAUTH_PROVIDER_ERROR' }
  );
});

test('nonce mismatch is refused', async () => {
  const harness = createHarness({
    oauthResponses: [(input) => {
      const response = createValidOAuthExchange({ config: input.config, expected: input.expected });
      response.validation.nonceValue = 'wrong-nonce';
      return response;
    }]
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_NONCE_MISMATCH' });
});

test('missing signature validation is refused', async () => {
  const harness = createHarness({
    oauthResponses: [(input) => {
      const response = createValidOAuthExchange({ config: input.config, expected: input.expected });
      response.validation.signature = false;
      return response;
    }]
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_RESPONSE_INVALID' });
});

test('issuer mismatch is refused', async () => {
  const harness = createHarness({
    oauthResponses: [(input) => {
      const response = createValidOAuthExchange({ config: input.config, expected: input.expected });
      response.validation.issuerValue = 'https://wrong.invalid';
      return response;
    }]
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_RESPONSE_INVALID' });
});

test('audience validation failure is refused', async () => {
  const harness = createHarness({
    oauthResponses: [(input) => {
      const response = createValidOAuthExchange({ config: input.config, expected: input.expected });
      response.validation.audience = false;
      return response;
    }]
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_RESPONSE_INVALID' });
});

test('expiration validation failure is refused', async () => {
  const harness = createHarness({
    oauthResponses: [(input) => {
      const response = createValidOAuthExchange({ config: input.config, expected: input.expected });
      response.validation.expiration = false;
      return response;
    }]
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_RESPONSE_INVALID' });
});

test('unverified email claim is refused', async () => {
  const harness = createHarness({
    googleIdentity: { provider: 'google', subject: 'google-parent-1', email: 'parent@example.test', emailVerified: false }
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'IDENTITY_NOT_VERIFIED' });
});

test('malformed exchange response is refused', async () => {
  const harness = createHarness({ oauthResponses: [null] });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_RESPONSE_INVALID' });
});

test('missing identity subject is refused', async () => {
  const harness = createHarness({
    googleIdentity: { provider: 'google', subject: '', email: 'parent@example.test', emailVerified: true }
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'OAUTH_RESPONSE_INVALID' });
});

test('missing reauthentication is refused', async () => {
  const harness = createHarness({
    oauthResponses: [(input) => {
      const response = createValidOAuthExchange({ config: input.config, expected: input.expected });
      response.reauthentication.verified = false;
      return response;
    }]
  });
  await assert.rejects(completeGoogleAuthentication(harness), { code: 'REAUTHENTICATION_REQUIRED' });
});
