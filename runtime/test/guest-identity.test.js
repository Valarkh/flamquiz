import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRuntimeConfig } from '../src/config.js';
import { createSupabaseAuth } from '../src/supabase-auth.js';
import { createFlamQuizRuntime } from '../src/runtime.js';

const config = parseRuntimeConfig({
  schemaVersion: 1,
  api: { baseUrl: 'https://api.example.test' },
  supabase: { url: 'https://project.supabase.co', anonKey: 'sb_publishable_test_key-123456789' },
  ai: { provider: 'unconfigured' }
});

const intentId = '11111111-1111-4111-8111-111111111111';

test('B1 L1 Supabase wrapper delegates anonymous sign-in and session refresh', async () => {
  const calls = [];
  const client = { auth: {
    signInAnonymously: async () => { calls.push('anonymous'); return { data: { session: { access_token: 'anonymous-jwt' } }, error: null }; },
    refreshSession: async () => { calls.push('refresh'); return { data: { session: { access_token: 'otp-jwt' } }, error: null }; }
  } };
  const auth = createSupabaseAuth({ createClient: () => client, config: config.supabase });
  assert.equal((await auth.signInAnonymously()).session.access_token, 'anonymous-jwt');
  assert.equal((await auth.refreshSession()).session.access_token, 'otp-jwt');
  assert.deepEqual(calls, ['anonymous', 'refresh']);
});

test('B1 L1 runtime guest bootstrap and conversion use the enrolled device except for status', async () => {
  let session = { access_token: 'anonymous-jwt', user: { id: 'guest-id', is_anonymous: true } };
  const client = { auth: {
    signInAnonymously: async () => ({ data: { session }, error: null }),
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  } };
  const requests = [];
  let device = null;
  const runtime = createFlamQuizRuntime({
    config,
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => device, set: async value => { device = value ?? null; } },
    fetchImpl: async (url, init) => {
      const path = new URL(url).pathname;
      requests.push({ path, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
      if (path === '/devices/enroll') return new Response('{"ok":true,"deviceId":"device-1"}', { status: 201 });
      if (path === '/guest/bootstrap') return new Response('{"ok":true,"duplicate":false,"access":{"kind":"guest","state":"guest_active"},"snapshot":{"revision":0}}', { status: 201 });
      if (path === '/account/conversion/start') return new Response('{"ok":true,"state":"adult_conversion_pending_email_confirmation"}');
      if (path === '/account/conversion/status') return new Response('{"ok":true,"state":"adult_conversion_pending_email_confirmation","readyForFinalization":true}');
      if (path === '/account/complete-registration') return new Response('{"ok":true,"access":{"kind":"adult","state":"adult_finalized"},"snapshot":{"revision":0}}');
      throw new Error('unexpected path ' + path);
    }
  });
  await runtime.signInAnonymously();
  const bootstrapped = await runtime.bootstrapGuest({ displayName: 'Enfant', level: '6e' });
  assert.equal(bootstrapped.access.kind, 'guest');
  const started = await runtime.startGuestConversion('parent@example.test', intentId);
  assert.equal(started.state, 'adult_conversion_pending_email_confirmation');
  const status = await runtime.getConversionStatus(intentId);
  assert.equal(status.readyForFinalization, true);
  session = { access_token: 'otp-jwt', user: { id: 'guest-id', is_anonymous: false } };
  const completed = await runtime.completeRegistration(intentId);
  assert.equal(completed.access.kind, 'adult');
  assert.equal(device, 'device-1');
  assert.equal(requests.find(request => request.path === '/guest/bootstrap').headers.get('x-device-id'), 'device-1');
  assert.equal(requests.find(request => request.path === '/account/conversion/start').headers.get('x-device-id'), 'device-1');
  assert.equal(requests.find(request => request.path === '/account/conversion/status').headers.has('x-device-id'), false);
  assert.equal(requests.find(request => request.path === '/account/complete-registration').headers.get('x-device-id'), 'device-1');
  assert.equal(requests.find(request => request.path === '/account/complete-registration').headers.get('authorization'), 'Bearer otp-jwt');
});
