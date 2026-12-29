import { createClient } from '@supabase/supabase-js';
import { bearerToken, deviceId as readDeviceId, assert, HttpError } from './http.js';
import { assertNoActiveGuestGeneration, lockGuestAllocation, transferGuestAllocation } from './guest-quota.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readSessionClaims(token) {
  try {
    const payloadPart = token.split('.')[1];
    assert(typeof payloadPart === 'string', 401, 'SESSION_INVALID', 'invalid session token');
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    assert(typeof payload.session_id === 'string' && UUID.test(payload.session_id), 401, 'SESSION_INVALID', 'invalid session claim');
    return {
      sessionId: payload.session_id,
      tokenIsAnonymous: payload.is_anonymous === true,
      authMethods: Array.isArray(payload.amr)
        ? payload.amr.map(entry => entry?.method).filter(method => typeof method === 'string')
        : []
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, 'SESSION_INVALID', 'invalid session token');
  }
}

export function normalizeEmail(value) {
  assert(typeof value === 'string', 400, 'INVALID_OPERATION', 'email is invalid');
  const email = value.trim().toLowerCase();
  assert(email.length <= 254 && EMAIL.test(email), 400, 'INVALID_OPERATION', 'email is invalid');
  return email;
}

export function hasRealEmailConfirmationProof(identity, intent) {
  const currentEmail = typeof identity?.user?.email === 'string' && identity.user.email.length > 0 ? normalizeEmail(identity.user.email) : null;
  return identity?.user?.is_anonymous === false
    && typeof identity.user.email_confirmed_at === 'string'
    && currentEmail === intent.email
    && identity.tokenIsAnonymous === false
    && identity.authMethods.includes('otp')
    && identity.sessionId !== intent.original_session_id;
}

export function assertGuestPrincipal(principal) {
  assert(principal.kind === 'guest', 403, 'GUEST_REQUIRED', 'guest identity required');
  assert(principal.state !== 'adult_finalized', 403, 'ADULT_ALREADY_FINALIZED', 'adult account is already finalized');
}

export function assertAdultPrincipal(principal) {
  assert(principal.kind === 'adult' && principal.state === 'adult_finalized', 403, 'ADULT_REQUIRED', 'finalized adult account required');
  assert(!principal.tokenIsAnonymous, 401, 'ADULT_REAUTH_REQUIRED', 'adult reauthentication required');
}

export async function lockAccount(tx, accountId) {
  await tx`select pg_advisory_xact_lock(hashtextextended(${accountId}, 0))`;
}

export async function lockActiveSession(tx, principal) {
  const rows = await tx`
    select sd.status as session_status, d.status as device_status
    from flamquiz.session_devices sd
    join flamquiz.devices d on d.device_id = sd.device_id
    where sd.session_id = ${principal.sessionId}
      and sd.account_id = ${principal.accountId}
      and sd.device_id = ${principal.deviceId}
    for update of sd, d
  `;
  assert(rows[0], 401, 'SESSION_INVALID', 'session device is not enrolled');
  assert(rows[0].session_status === 'active' && rows[0].device_status === 'active', 401, 'DEVICE_REVOKED', 'session or device is revoked');
}

export function createAuthenticator({
  sql,
  supabaseUrl,
  serviceRoleKey,
  fetchImpl = globalThis.fetch,
  allowedOrigins = [],
  profileLevels = new Set(['6e', 'Seconde'])
}) {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fetchImpl }
  });

  async function authenticate(req) {
    const token = bearerToken(req);
    const { data, error } = await admin.auth.getUser(token);
    assert(!error && data?.user?.id && UUID.test(data.user.id), 401, 'SESSION_INVALID', 'session rejected by Supabase Auth');
    const accountId = data.user.id;
    const claims = readSessionClaims(token);
    const identities = await sql`
      select account_id, kind, state, created_at, updated_at, finalized_at
      from flamquiz.account_identities where account_id = ${accountId}
    `;
    const parents = await sql`select account_id from flamquiz.parent_accounts where account_id = ${accountId}`;
    const families = await sql`
      select family_id, owner_account_id, name, created_at
      from flamquiz.families where owner_account_id = ${accountId}
    `;
    const stored = identities[0] || null;
    const kind = stored?.kind || (parents[0] ? 'adult' : data.user.is_anonymous === true ? 'guest' : 'adult_candidate');
    const state = stored?.state || (parents[0] ? 'adult_finalized' : data.user.is_anonymous === true ? 'guest_uninitialized' : 'adult_unprovisioned');
    return {
      token,
      accountId,
      ...claims,
      user: data.user,
      family: families[0] || null,
      kind,
      state
    };
  }

  function principalFrom(identity, deviceId) {
    return {
      accountId: identity.accountId,
      sessionId: identity.sessionId,
      deviceId,
      familyId: identity.family?.family_id || null,
      profileId: null,
      token: identity.token,
      user: identity.user,
      kind: identity.kind,
      state: identity.state,
      tokenIsAnonymous: identity.tokenIsAnonymous,
      authMethods: identity.authMethods
    };
  }

  async function authorize(req, profileId = undefined, { familyRequired = true } = {}) {
    const identity = await authenticate(req);
    assert(!familyRequired || identity.family, 403, 'FAMILY_NOT_FOUND', 'family not found for authenticated account');
    const currentDeviceId = readDeviceId(req);
    const rows = await sql`
      select sd.session_id, sd.account_id, sd.device_id, sd.status as session_status,
             d.status as device_status, d.name as device_name
      from flamquiz.session_devices sd
      join flamquiz.devices d on d.device_id = sd.device_id
      where sd.session_id = ${identity.sessionId}
        and sd.account_id = ${identity.accountId}
        and sd.device_id = ${currentDeviceId}
    `;
    const registration = rows[0];
    assert(registration, 401, 'SESSION_INVALID', 'session device is not enrolled');
    assert(registration.session_status === 'active' && registration.device_status === 'active', 401, 'DEVICE_REVOKED', 'session or device is revoked');
    const principal = principalFrom(identity, currentDeviceId);
    if (principal.kind === 'adult') assertAdultPrincipal(principal);
    if (familyRequired) assert(principal.kind !== 'adult_candidate', 403, 'ADULT_PROVISIONING_REQUIRED', 'explicit adult provisioning required');
    if (profileId !== undefined) {
      assert(typeof profileId === 'string' && UUID.test(profileId), 403, 'PROFILE_FORBIDDEN', 'profile is not authorized');
      const profiles = await sql`
        select profile_id, family_id, display_name, status
        from flamquiz.profiles
        where family_id = ${principal.familyId} and profile_id = ${profileId}
      `;
      assert(profiles[0]?.status === 'active', 403, 'PROFILE_FORBIDDEN', 'profile is not authorized');
      principal.profileId = profileId;
    }
    return principal;
  }

  async function authorizeAdult(req, profileId = undefined, options = {}) {
    const principal = await authorize(req, profileId, options);
    assertAdultPrincipal(principal);
    return principal;
  }

  async function authorizeGuest(req, profileId = undefined, options = {}) {
    const principal = await authorize(req, profileId, options);
    assertGuestPrincipal(principal);
    return principal;
  }

  async function enrollInTransaction(tx, identity, body) {
    assert(typeof body.name === 'string' && body.name.trim().length >= 1 && body.name.length <= 100, 400, 'INVALID_OPERATION', 'device name is invalid');
    await lockAccount(tx, identity.accountId);
    if (identity.kind === 'guest') {
      await tx`
        insert into flamquiz.account_identities(account_id, kind, state)
        values (${identity.accountId}, 'guest', 'guest_uninitialized')
        on conflict (account_id) do nothing
      `;
    }
    const stored = await tx`select kind, state from flamquiz.account_identities where account_id = ${identity.accountId} for update`;
    const effectiveKind = stored[0]?.kind || identity.kind;
    if (effectiveKind === 'adult') assert(!identity.tokenIsAnonymous, 401, 'ADULT_REAUTH_REQUIRED', 'adult reauthentication required');
    const existing = await tx`
      select sd.device_id, d.name, d.status, sd.status as session_status
      from flamquiz.session_devices sd
      join flamquiz.devices d on d.device_id = sd.device_id
      where sd.session_id = ${identity.sessionId} and sd.account_id = ${identity.accountId}
      for update of sd
    `;
    if (existing[0]) {
      assert(existing[0].status === 'active' && existing[0].session_status === 'active', 409, 'DEVICE_REVOKED', 'session device is revoked');
      return { deviceId: existing[0].device_id, name: existing[0].name, duplicate: true };
    }
    if (effectiveKind === 'guest') {
      const activeGuestDevices = await tx`
        select device_id from flamquiz.devices
        where guest_account_id = ${identity.accountId} and status = 'active'
        for update
      `;
      assert(!activeGuestDevices[0], 409, 'GUEST_DEVICE_LIMIT', 'guest identity already has an active device');
    }
    const devices = await tx`
      insert into flamquiz.devices(account_id, name, guest_account_id)
      values (
        ${identity.accountId},
        ${body.name.trim()},
        ${effectiveKind === 'guest' ? identity.accountId : null}
      )
      returning device_id, name
    `;
    const device = devices[0];
    await tx`
      insert into flamquiz.session_devices(session_id, account_id, device_id)
      values (${identity.sessionId}, ${identity.accountId}, ${device.device_id})
    `;
    return { deviceId: device.device_id, name: device.name, duplicate: false };
  }

  async function enroll(req, body) {
    const identity = await authenticate(req);
    return await sql.begin(async tx => enrollInTransaction(tx, identity, body));
  }

  async function provisionAdultInTransaction(tx, principal) {
    assert(principal.kind !== 'guest', 403, 'GUEST_CONVERSION_REQUIRED', 'guest conversion requires verified email proof');
    assert(principal.user?.is_anonymous === false, 403, 'ADULT_IDENTITY_REQUIRED', 'non-anonymous server identity required');
    assert(typeof principal.user?.email === 'string' && typeof principal.user?.email_confirmed_at === 'string', 403, 'EMAIL_CONFIRMATION_REQUIRED', 'confirmed email required');
    assert(!principal.tokenIsAnonymous && principal.authMethods.some(method => method === 'password' || method === 'otp'), 401, 'ADULT_REAUTH_REQUIRED', 'adult reauthentication required');
    await tx`insert into flamquiz.parent_accounts(account_id) values (${principal.accountId}) on conflict (account_id) do nothing`;
    await tx`
      insert into flamquiz.account_identities(account_id, kind, state, finalized_at)
      values (${principal.accountId}, 'adult', 'adult_finalized', now())
      on conflict (account_id) do nothing
    `;
    const rows = await tx`select kind, state from flamquiz.account_identities where account_id = ${principal.accountId} for update`;
    assert(rows[0]?.kind === 'adult' && rows[0]?.state === 'adult_finalized', 403, 'GUEST_CONVERSION_REQUIRED', 'guest conversion requires verified email proof');
    return { kind: 'adult', state: 'adult_finalized' };
  }

  async function provisionAdult(req) {
    const principal = await authorize(req, undefined, { familyRequired: false });
    return await sql.begin(async (tx) => {
      await lockAccount(tx, principal.accountId);
      await lockActiveSession(tx, principal);
      return { access: await provisionAdultInTransaction(tx, principal) };
    });
  }

  async function bootstrapInTransaction(tx, principal, body) {
    const displayName = body.displayName === undefined ? 'Mon profil' : body.displayName;
    const familyName = body.familyName === undefined ? 'Espace découverte' : body.familyName;
    const level = body.level === undefined ? '6e' : body.level;
    assert(typeof displayName === 'string' && displayName.trim().length >= 1 && displayName.trim().length <= 80, 400, 'INVALID_OPERATION', 'profile displayName is invalid');
    assert(typeof familyName === 'string' && familyName.trim().length >= 1 && familyName.trim().length <= 100, 400, 'INVALID_OPERATION', 'family name is invalid');
    assert(profileLevels.has(level), 400, 'INVALID_OPERATION', 'profile level is invalid');
    await lockAccount(tx, principal.accountId);
    await lockActiveSession(tx, principal);
    const identities = await tx`select kind, state from flamquiz.account_identities where account_id = ${principal.accountId} for update`;
    assert(identities[0]?.kind === 'guest', 403, 'GUEST_REQUIRED', 'guest identity required');
    const existing = await tx`
      select f.family_id, f.name, f.created_at as family_created_at,
             p.profile_id, p.display_name, p.status, p.level, p.created_at
      from flamquiz.guest_profiles gp
      join flamquiz.families f on f.family_id = gp.family_id
      join flamquiz.profiles p on p.family_id = gp.family_id and p.profile_id = gp.profile_id
      where gp.account_id = ${principal.accountId}
    `;
    if (existing[0]) {
      const row = existing[0];
      await lockGuestAllocation(tx, { accountId: principal.accountId, familyId: row.family_id, profileId: row.profile_id });
      return {
        duplicate: true,
        family: { family_id: row.family_id, name: row.name, created_at: row.family_created_at },
        profile: { profile_id: row.profile_id, display_name: row.display_name, status: row.status, level: row.level, created_at: row.created_at },
        access: { kind: 'guest', state: identities[0].state }
      };
    }
    const families = await tx`select family_id from flamquiz.families where owner_account_id = ${principal.accountId} for update`;
    assert(!families[0], 409, 'FAMILY_ALREADY_EXISTS', 'authenticated account already owns a family');
    const createdFamilies = await tx`
      insert into flamquiz.families(owner_account_id, name)
      values (${principal.accountId}, ${familyName.trim()})
      returning family_id, name, created_at
    `;
    const family = createdFamilies[0];
    await tx`insert into flamquiz.family_aggregates(family_id, revision) values (${family.family_id}, 0)`;
    const createdProfiles = await tx`
      insert into flamquiz.profiles(family_id, display_name, level)
      values (${family.family_id}, ${displayName.trim()}, ${level})
      returning profile_id, family_id, display_name, status, level, created_at
    `;
    const profile = createdProfiles[0];
    await tx`insert into flamquiz.profile_aggregates(family_id, profile_id, revision) values (${family.family_id}, ${profile.profile_id}, 0)`;
    await tx`
      insert into flamquiz.guest_profiles(account_id, family_id, profile_id)
      values (${principal.accountId}, ${family.family_id}, ${profile.profile_id})
    `;
    await lockGuestAllocation(tx, { accountId: principal.accountId, familyId: family.family_id, profileId: profile.profile_id });
    await tx`
      update flamquiz.account_identities
      set state = 'guest_active', updated_at = now()
      where account_id = ${principal.accountId} and kind = 'guest'
    `;
    return { duplicate: false, family, profile, access: { kind: 'guest', state: 'guest_active' } };
  }

  async function bootstrap(req, body) {
    const principal = await authorizeGuest(req, undefined, { familyRequired: false });
    return await sql.begin(async tx => bootstrapInTransaction(tx, principal, body));
  }

  async function requestEmailUpdate(token, email, redirectTo) {
    let response;
    try {
      response = await fetchImpl(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user?redirect_to=${encodeURIComponent(redirectTo)}`, {
        method: 'PUT',
        headers: {
          apikey: serviceRoleKey,
          authorization: `Bearer ${token}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({ email }),
        redirect: 'error'
      });
    } catch {
      throw new HttpError(502, 'AUTH_CONVERSION_FAILED', 'Supabase Auth conversion request failed', { retryable: true });
    }
    const payload = await response.json().catch(() => ({}));
    return { response, payload };
  }

  async function requestOtpLink(email, redirectTo) {
    let response;
    try {
      response = await fetchImpl(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
        method: 'POST',
        headers: { apikey: serviceRoleKey, 'content-type': 'application/json' },
        body: JSON.stringify({ email, create_user: false }),
        redirect: 'error'
      });
    } catch {
      throw new HttpError(502, 'AUTH_CONVERSION_FAILED', 'Supabase Auth recovery request failed', { retryable: true });
    }
    const payload = await response.json().catch(() => ({}));
    return { response, payload };
  }

  function conversionExternalState(intent) {
    if (intent.state === 'adult_finalized') return 'accepted';
    if (intent.external_call_state && intent.external_call_state !== 'not_started') return intent.external_call_state;
    if (['adult_conversion_pending_email_confirmation', 'adult_email_confirmed'].includes(intent.state)) return 'accepted';
    if (intent.state === 'conversion_rejected_existing_email') return 'rejected';
    return 'not_started';
  }

  function conversionResult(intent, extra = {}) {
    const externalCallState = conversionExternalState(intent);
    return {
      intentId: intent.intent_id,
      state: intent.state,
      emailConfirmationRequired: intent.state !== 'adult_finalized',
      externalCallState,
      reconciliationRequired: externalCallState === 'in_flight' || externalCallState === 'unknown',
      ...extra
    };
  }

  async function prepareConversionStartInTransaction(tx, principal, input) {
    await lockAccount(tx, principal.accountId);
    await lockActiveSession(tx, principal);
    const identities = await tx`select kind, state from flamquiz.account_identities where account_id = ${principal.accountId} for update`;
    assert(identities[0]?.kind === 'guest', 403, 'GUEST_REQUIRED', 'guest identity required');
    const existing = await tx`select * from flamquiz.conversion_intents where intent_id = ${input.intentId} for update`;
    if (existing[0]) {
      const intent = existing[0];
      assert(intent.account_id === principal.accountId && intent.email === input.email && intent.redirect_to === input.redirectTo,
        409, 'CONVERSION_INTENT_CONFLICT', 'conversion intent does not match its original request');
      assert(intent.state !== 'conversion_rejected_existing_email', 409, 'EMAIL_EXISTS', 'email address already exists');
      if (intent.state === 'adult_finalized') {
        return { action: 'duplicate', result: conversionResult(intent, { duplicate: true }) };
      }
      const externalState = conversionExternalState(intent);
      if (externalState === 'in_flight') return { action: 'reconcile_in_flight', intent };
      if (externalState === 'unknown' && !input.resend) return { action: 'reconcile', intent };
      if (!input.resend && (externalState === 'accepted' || intent.state !== 'conversion_intent_created')) {
        return { action: 'duplicate', result: conversionResult(intent, { duplicate: true }) };
      }
    } else {
      const active = await tx`
        select intent_id from flamquiz.conversion_intents
        where account_id = ${principal.accountId}
          and state in ('conversion_intent_created', 'adult_conversion_pending_email_confirmation', 'adult_email_confirmed')
        for update
      `;
      assert(!active[0], 409, 'CONVERSION_ALREADY_PENDING', 'another conversion is already pending');
      await tx`
        insert into flamquiz.conversion_intents(
          intent_id, account_id, email, original_session_id, redirect_to, state
        ) values (
          ${input.intentId}, ${principal.accountId}, ${input.email}, ${principal.sessionId}, ${input.redirectTo}, 'conversion_intent_created'
        )
      `;
    }
    const updated = await tx`
      update flamquiz.conversion_intents
      set external_call_state = 'in_flight', external_call_started_at = now(), external_call_settled_at = null, updated_at = now()
      where intent_id = ${input.intentId} and account_id = ${principal.accountId}
      returning *
    `;
    assert(updated[0], 409, 'CONVERSION_STATE_CONFLICT', 'conversion intent state changed');
    return { action: 'external', intent: updated[0] };
  }

  async function finalizeConversionExternalInTransaction(tx, principal, input, outcome) {
    await lockAccount(tx, principal.accountId);
    const intents = await tx`select * from flamquiz.conversion_intents where intent_id = ${input.intentId} and account_id = ${principal.accountId} for update`;
    const intent = intents[0];
    assert(intent, 404, 'CONVERSION_INTENT_NOT_FOUND', 'conversion intent not found');
    assert(intent.email === input.email && intent.redirect_to === input.redirectTo,
      409, 'CONVERSION_INTENT_CONFLICT', 'conversion intent does not match its original request');
    const expectedState = input.phase === 'reconcile' ? 'unknown' : 'in_flight';
    if (outcome.kind === 'accepted' && intent.external_call_state === 'accepted') {
      return { result: conversionResult(intent, { duplicate: true }) };
    }
    assert(intent.external_call_state === expectedState, 409, 'CONVERSION_STATE_CONFLICT', 'conversion external call state changed');
    if (outcome.kind === 'accepted') {
      const updated = await tx`
        update flamquiz.conversion_intents
        set state = 'adult_conversion_pending_email_confirmation', external_call_state = 'accepted',
          external_call_settled_at = now(), updated_at = now()
        where intent_id = ${input.intentId} and account_id = ${principal.accountId} and external_call_state = ${expectedState}
        returning *
      `;
      assert(updated[0], 409, 'CONVERSION_STATE_CONFLICT', 'conversion external call state changed');
      await tx`
        update flamquiz.account_identities
        set state = 'adult_conversion_pending_email_confirmation', updated_at = now()
        where account_id = ${principal.accountId} and kind = 'guest'
      `;
      return {
        result: conversionResult(updated[0], {
          duplicate: outcome.duplicate === true,
          ...(outcome.recoveryLinkSent ? { recoveryLinkSent: true } : {})
        })
      };
    }
    if (outcome.kind === 'rejected_email') {
      await tx`
        update flamquiz.conversion_intents
        set state = 'conversion_rejected_existing_email', external_call_state = 'rejected',
          external_call_settled_at = now(), updated_at = now()
        where intent_id = ${input.intentId} and account_id = ${principal.accountId} and external_call_state = ${expectedState}
      `;
      await tx`
        update flamquiz.account_identities
        set state = 'conversion_rejected_existing_email', updated_at = now()
        where account_id = ${principal.accountId} and kind = 'guest'
      `;
      return { error: outcome.error };
    }
    const externalState = outcome.kind === 'rejected' ? 'rejected' : 'unknown';
    await tx`
      update flamquiz.conversion_intents
      set external_call_state = ${externalState}, external_call_settled_at = now(), updated_at = now()
      where intent_id = ${input.intentId} and account_id = ${principal.accountId} and external_call_state = ${expectedState}
    `;
    return { error: outcome.error };
  }

  function uncertainConversionOutcome(input, status = 502, code = 'AUTH_CONVERSION_OUTCOME_UNKNOWN', message = 'Supabase Auth conversion outcome is uncertain') {
    return {
      kind: 'unknown',
      error: new HttpError(status, code, message, {
        retryable: status >= 500,
        details: { intentId: input.intentId, externalCallState: 'unknown', reconciliationRequired: true }
      })
    };
  }

  async function performConversionExternal(principal, input, { reconcileOnly = false } = {}) {
    let current;
    try {
      current = await admin.auth.getUser(principal.token);
    } catch {
      return uncertainConversionOutcome(input);
    }
    if (current.error || current.data?.user?.id !== principal.accountId) {
      const status = Number(current.error?.status);
      if (Number.isSafeInteger(status) && status > 0 && status < 500) {
        return uncertainConversionOutcome(input, 401, 'SESSION_INVALID', 'session rejected by Supabase Auth');
      }
      return uncertainConversionOutcome(input);
    }
    let currentEmail;
    let pendingEmail;
    try {
      currentEmail = typeof current.data.user.email === 'string' && current.data.user.email.length > 0 ? normalizeEmail(current.data.user.email) : null;
      pendingEmail = typeof current.data.user.new_email === 'string' && current.data.user.new_email.length > 0 ? normalizeEmail(current.data.user.new_email) : null;
    } catch {
      return uncertainConversionOutcome(input);
    }
    if ((currentEmail === input.email || pendingEmail === input.email) && !input.resend) {
      return { kind: 'accepted', duplicate: true };
    }
    if (reconcileOnly) return uncertainConversionOutcome(input);
    if (currentEmail === input.email && current.data.user.is_anonymous === false
      && typeof current.data.user.email_confirmed_at === 'string' && input.resend) {
      let response;
      try {
        ({ response } = await requestOtpLink(input.email, input.redirectTo));
      } catch {
        return uncertainConversionOutcome(input);
      }
      if (!response.ok) {
        return { kind: 'rejected', error: new HttpError(502, 'AUTH_CONVERSION_FAILED', 'Supabase Auth rejected the recovery request', { retryable: true }) };
      }
      return { kind: 'accepted', duplicate: true, recoveryLinkSent: true };
    }
    let response;
    let payload;
    try {
      ({ response, payload } = await requestEmailUpdate(principal.token, input.email, input.redirectTo));
    } catch {
      return uncertainConversionOutcome(input);
    }
    if (!response.ok) {
      const code = payload.error_code || (typeof payload.code === 'string' ? payload.code : '');
      if (response.status === 422 && code === 'email_exists') {
        return { kind: 'rejected_email', error: new HttpError(409, 'EMAIL_EXISTS', 'email address already exists') };
      }
      return { kind: 'rejected', error: new HttpError(502, 'AUTH_CONVERSION_FAILED', 'Supabase Auth rejected the conversion request', { retryable: true }) };
    }
    if (payload.id !== principal.accountId) {
      return { kind: 'rejected', error: new HttpError(502, 'CONVERSION_IDENTITY_CHANGED', 'Supabase Auth returned a different identity') };
    }
    return { kind: 'accepted', duplicate: false };
  }

  async function startConversion(req, body, { runTransaction = null } = {}) {
    const principal = await authorizeGuest(req, undefined, { familyRequired: true });
    assert(UUID.test(body.intentId || ''), 400, 'INVALID_OPERATION', 'conversion intentId is invalid');
    const email = normalizeEmail(body.email);
    const origin = allowedOrigins[0];
    assert(typeof origin === 'string' && origin.length > 0, 503, 'CONVERSION_REDIRECT_NOT_CONFIGURED', 'conversion redirect origin is not configured');
    const redirectTo = new URL(`/?intent=${encodeURIComponent(body.intentId)}`, origin.endsWith('/') ? origin : origin + '/').toString();
    const input = { intentId: body.intentId, email, redirectTo, resend: body.resend === true };
    const content = { intentId: input.intentId, email: input.email, resend: input.resend };
    const runTx = business => runTransaction
      ? runTransaction(principal, 'account.conversion.start', content, business)
      : sql.begin(business);
    const prepared = await runTx(tx => prepareConversionStartInTransaction(tx, principal, input));
    if (prepared.result) return prepared.result;
    const outcome = await performConversionExternal(principal, input, {
      reconcileOnly: prepared.action === 'reconcile' || prepared.action === 'reconcile_in_flight'
    });
    if (prepared.action === 'reconcile_in_flight' && outcome.kind !== 'accepted') {
      return conversionResult(prepared.intent, { duplicate: true });
    }
    const finalized = await runTx(tx => finalizeConversionExternalInTransaction(tx, principal, {
      ...input,
      phase: prepared.action
    }, outcome));
    if (finalized.error) throw finalized.error;
    return finalized.result;
  }

  async function conversionStatusInTransaction(tx, identity, intentId) {
    assert(UUID.test(intentId || ''), 400, 'INVALID_OPERATION', 'conversion intentId is invalid');
    const intents = await tx`
      select * from flamquiz.conversion_intents
      where intent_id = ${intentId} and account_id = ${identity.accountId}
    `;
    assert(intents[0], 404, 'CONVERSION_INTENT_NOT_FOUND', 'conversion intent not found');
    return {
      ...conversionResult(intents[0]),
      readyForFinalization: hasRealEmailConfirmationProof(identity, intents[0]),
      access: { kind: identity.kind, state: identity.state }
    };
  }

  async function conversionStatus(req, intentId) {
    const identity = await authenticate(req);
    return await conversionStatusInTransaction(sql, identity, intentId);
  }

  async function completeConversionInTransaction(tx, identity, deviceId, intentId) {
    assert(UUID.test(intentId || ''), 400, 'INVALID_OPERATION', 'conversion intentId is invalid');
    await lockAccount(tx, identity.accountId);
    const intents = await tx`select * from flamquiz.conversion_intents where intent_id = ${intentId} and account_id = ${identity.accountId} for update`;
    const intent = intents[0];
    assert(intent, 404, 'CONVERSION_INTENT_NOT_FOUND', 'conversion intent not found');
    const identities = await tx`select * from flamquiz.account_identities where account_id = ${identity.accountId} for update`;
    const stored = identities[0];
    assert(stored, 403, 'GUEST_REQUIRED', 'guest identity required');
    const currentEmail = typeof identity.user.email === 'string' && identity.user.email.length > 0 ? normalizeEmail(identity.user.email) : null;
    if (intent.state === 'adult_finalized' || stored.kind === 'adult') {
      assert(intent.state === 'adult_finalized' && stored.kind === 'adult' && stored.state === 'adult_finalized', 409, 'CONVERSION_STATE_CONFLICT', 'conversion state is inconsistent');
      assert(!identity.tokenIsAnonymous && identity.user.is_anonymous === false && currentEmail === intent.email && typeof identity.user.email_confirmed_at === 'string', 401, 'ADULT_REAUTH_REQUIRED', 'adult reauthentication required');
      const principal = principalFrom({ ...identity, kind: 'adult', state: 'adult_finalized' }, deviceId);
      await lockActiveSession(tx, principal);
      const transfer = await transferGuestAllocation(tx, { accountId: identity.accountId, intentId });
      return { duplicate: true, familyId: identity.family?.family_id || null, access: { kind: 'adult', state: 'adult_finalized' }, aiCredit: transfer.credit };
    }
    assert(stored.kind === 'guest', 403, 'GUEST_REQUIRED', 'guest identity required');
    assert(intent.state === 'adult_conversion_pending_email_confirmation' || intent.state === 'adult_email_confirmed', 409, 'EMAIL_CONFIRMATION_PROOF_REQUIRED', 'real email confirmation proof is required');
    assert(hasRealEmailConfirmationProof(identity, intent), 403, 'EMAIL_CONFIRMATION_PROOF_REQUIRED', 'real email confirmation proof is required');
    await assertNoActiveGuestGeneration(tx, identity.accountId);
    const devices = await tx`
      select device_id, status, guest_account_id from flamquiz.devices
      where device_id = ${deviceId} and account_id = ${identity.accountId}
      for update
    `;
    assert(devices[0]?.status === 'active', 401, 'DEVICE_REVOKED', 'session or device is revoked');
    const originalRegistration = await tx`
      select device_id from flamquiz.session_devices
      where session_id = ${intent.original_session_id} and account_id = ${identity.accountId} and device_id = ${deviceId}
    `;
    assert(devices[0].guest_account_id === identity.accountId || originalRegistration[0], 401, 'SESSION_INVALID', 'session device is not enrolled');
    const callbackRegistration = await tx`select status, device_id from flamquiz.session_devices where session_id = ${identity.sessionId} for update`;
    assert(!callbackRegistration[0] || (callbackRegistration[0].status === 'active' && callbackRegistration[0].device_id === deviceId), 401, 'DEVICE_REVOKED', 'session or device is revoked');
    await tx`
      update flamquiz.session_devices
      set status = 'revoked', revoked_at = now()
      where account_id = ${identity.accountId} and session_id <> ${identity.sessionId} and status = 'active'
    `;
    await tx`update flamquiz.devices set guest_account_id = null where account_id = ${identity.accountId}`;
    if (!callbackRegistration[0]) {
      await tx`
        insert into flamquiz.session_devices(session_id, account_id, device_id)
        values (${identity.sessionId}, ${identity.accountId}, ${deviceId})
      `;
    }
    await tx`insert into flamquiz.parent_accounts(account_id) values (${identity.accountId}) on conflict (account_id) do nothing`;
    await tx`
      update flamquiz.account_identities
      set kind = 'adult', state = 'adult_finalized', finalized_at = now(), updated_at = now()
      where account_id = ${identity.accountId}
    `;
    await tx`
      update flamquiz.conversion_intents
      set state = 'adult_finalized', proof_session_id = ${identity.sessionId}, confirmed_at = now(), finalized_at = now(), updated_at = now()
      where intent_id = ${intent.intent_id}
    `;
    const transfer = await transferGuestAllocation(tx, { accountId: identity.accountId, intentId });
    return { duplicate: false, familyId: identity.family?.family_id || null, access: { kind: 'adult', state: 'adult_finalized' }, aiCredit: transfer.credit };
  }

  async function completeConversion(req, intentId) {
    const identity = await authenticate(req);
    const deviceId = readDeviceId(req);
    return await sql.begin(tx => completeConversionInTransaction(tx, identity, deviceId, intentId));
  }

  async function revokeDevice(req, targetDeviceId) {
    const principal = await authorize(req, undefined, { familyRequired: false });
    assert(UUID.test(targetDeviceId), 404, 'DEVICE_NOT_FOUND', 'device not found');
    return await sql.begin(async (tx) => {
      await lockActiveSession(tx, principal);
      const devices = await tx`
        select device_id from flamquiz.devices
        where device_id = ${targetDeviceId} and account_id = ${principal.accountId}
        for update
      `;
      assert(devices[0], 404, 'DEVICE_NOT_FOUND', 'device not found');
      await tx`update flamquiz.devices set status = 'revoked', revoked_at = now() where device_id = ${targetDeviceId}`;
      await tx`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where device_id = ${targetDeviceId} and account_id = ${principal.accountId}`;
      return { deviceId: targetDeviceId, revoked: true };
    });
  }

  async function revokeSessions(req, global) {
    const principal = await authorize(req, undefined, { familyRequired: false });
    await sql.begin(async (tx) => {
      await lockActiveSession(tx, principal);
      if (global) {
        await tx`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where account_id = ${principal.accountId} and status = 'active'`;
        await tx`update flamquiz.devices set status = 'revoked', revoked_at = now() where account_id = ${principal.accountId} and status = 'active'`;
      } else {
        await tx`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where session_id = ${principal.sessionId} and account_id = ${principal.accountId}`;
      }
    });
    const { error } = await admin.auth.admin.signOut(principal.token, global ? 'global' : 'local');
    assert(!error, 502, 'AUTH_REVOCATION_FAILED', 'application registry revoked but Supabase Auth revocation failed', { retryable: true });
    return { revoked: true, scope: global ? 'global' : 'local' };
  }

  return {
    admin,
    authenticate,
    authorize,
    authorizeAdult,
    authorizeGuest,
    enroll,
    enrollInTransaction,
    provisionAdult,
    provisionAdultInTransaction,
    bootstrap,
    bootstrapInTransaction,
    startConversion,
    conversionStatus,
    conversionStatusInTransaction,
    completeConversion,
    completeConversionInTransaction,
    revokeDevice,
    revokeSessions
  };
}
