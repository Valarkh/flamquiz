import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');
const mode = process.env.B0_MODE || 'confirm-on';
const repeatCount = Number(process.env.B0_REPEAT || 5);
const replayDelayMs = Number(process.env.B0_REPLAY_DELAY_MS || 0);
if (!['confirm-on', 'confirm-off'].includes(mode)) throw new Error('B0_MODE must be confirm-on or confirm-off');
if (!Number.isInteger(repeatCount) || repeatCount < 1 || repeatCount > 100) throw new Error('B0_REPEAT is invalid');
if (!Number.isInteger(replayDelayMs) || replayDelayMs < 0 || replayDelayMs > 120000) throw new Error('B0_REPLAY_DELAY_MS is invalid');

const url = process.env.SUPABASE_URL;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const mailpit = process.env.MAILPIT_URL;
for (const [name, value] of [['SUPABASE_URL', url], ['MAILPIT_URL', mailpit]]) {
  if (!value || !['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname)) {
    throw new Error(`${name} must be a loopback URL`);
  }
}
if (!publishable || !service) throw new Error('Local Supabase keys are required');

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, service, options);
const newClient = () => createClient(url, publishable, options);
const hash = value => createHash('sha256').update(String(value)).digest('hex').slice(0, 16);
const uuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || '');
const redact = value => String(value || '')
  .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT]')
  .replace(/(token|password|secret|key)=([^&\s]+)/gi, '$1=[REDACTED]')
  .slice(0, 220);
const errorView = error => error ? { name: error.name, status: error.status || null, code: error.code || null, message: redact(error.message) } : null;
const jwtView = token => {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    return {
      subjectHash: hash(payload.sub),
      isAnonymous: payload.is_anonymous,
      sessionIdPresent: typeof payload.session_id === 'string',
      sessionIdUuid: uuid(payload.session_id),
      sessionIdHash: payload.session_id ? hash(payload.session_id) : null,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
      role: payload.role
    };
  } catch {
    return null;
  }
};
const userView = user => user ? {
  idHash: hash(user.id),
  isAnonymous: user.is_anonymous,
  email: user.email || null,
  emailConfirmedAt: user.email_confirmed_at || null,
  newEmail: user.new_email || null,
  emailChange: user.email_change || null,
  emailChangeConfirmStatus: user.email_change_confirm_status || null,
  metadata: {
    emailVerified: user.user_metadata?.email_verified ?? null,
    isAnonymous: user.user_metadata?.is_anonymous ?? null,
    role: user.user_metadata?.role ?? null
  },
  identityProviders: (user.identities || []).map(identity => identity.provider)
} : null;
const sessionView = session => session ? {
  accessJwt: jwtView(session.access_token),
  refreshTokenPresent: Boolean(session.refresh_token),
  expiresAt: session.expires_at
} : null;
const serverUser = async token => {
  const result = await admin.auth.getUser(token);
  return { error: errorView(result.error), user: userView(result.data?.user) };
};
const syntheticEmail = label => `b0-${label}-${randomUUID()}@example.test`;
const syntheticPassword = () => `B0-${randomUUID()}-Aa9!`;

async function mailLinkFor(address) {
  const base = mailpit.replace(/\/$/, '');
  const listResponse = await fetch(`${base}/api/v1/messages`);
  const list = await listResponse.json();
  const rows = list.messages || [];
  const row = rows.find(message => (message.To || []).some(recipient => (recipient.Address || '').toLowerCase() === address.toLowerCase()) && /confirm/i.test(message.Subject || ''));
  if (!row) return { found: false, count: rows.length };
  const detailResponse = await fetch(`${base}/api/v1/message/${encodeURIComponent(row.ID)}`);
  const detail = await detailResponse.json();
  const match = String(detail.HTML || detail.Text || '').match(/href="([^"]+)"/) || String(detail.Text || '').match(/https?:\/\/[^\s]+/);
  if (!match) return { found: true, linkFound: false };
  const link = match[1].replace(/&amp;/g, '&').replace(/[)\],.]+$/, '');
  const parsed = new URL(link);
  return {
    found: true,
    linkFound: true,
    link,
    meta: { origin: parsed.origin, pathname: parsed.pathname, queryKeys: [...parsed.searchParams.keys()] }
  };
}

async function main() {
  const out = { mode, observations: {}, checks: {} };
  const client = newClient();
  const anonymous = await client.auth.signInAnonymously();
  const original = anonymous.data?.session;
  const originalUser = anonymous.data?.user;
  out.observations.anonymous = { error: errorView(anonymous.error), user: userView(originalUser), session: sessionView(original) };
  if (!original?.access_token || !original?.refresh_token || !originalUser?.id) throw new Error('Anonymous session was not created');
  out.observations.originalServer = await serverUser(original.access_token);

  const email = syntheticEmail(mode);
  const password = syntheticPassword();
  out.observations.syntheticEmail = email;
  const updated = await client.auth.updateUser({ email });
  out.observations.updateEmail = { error: errorView(updated.error), user: userView(updated.data?.user), session: sessionView(updated.data?.session) };
  out.observations.afterEmailOldToken = await serverUser(original.access_token);
  out.observations.afterEmailOldJwt = jwtView(original.access_token);

  if (mode === 'confirm-on') {
    const earlyPassword = await client.auth.updateUser({ password });
    out.observations.passwordBeforeConfirmation = { error: errorView(earlyPassword.error), user: userView(earlyPassword.data?.user) };
    const mail = await mailLinkFor(email);
    out.observations.mail = { found: mail.found, linkFound: mail.linkFound, meta: mail.meta };
    if (mail.link) {
      const verifyResponse = await fetch(mail.link, { redirect: 'manual' });
      const location = verifyResponse.headers.get('location');
      let locationMeta = null;
      if (location) {
        const parsed = new URL(location, url);
        locationMeta = {
          origin: parsed.origin,
          pathname: parsed.pathname,
          queryKeys: [...parsed.searchParams.keys()],
          fragmentKeys: [...new URLSearchParams(parsed.hash.slice(1)).keys()]
        };
      }
      out.observations.confirmLink = { http: verifyResponse.status, locationMeta };
    }
    out.observations.afterConfirmationOldToken = await serverUser(original.access_token);
    out.observations.afterConfirmationOldJwt = jwtView(original.access_token);
  } else {
    const mail = await mailLinkFor(email);
    out.observations.mail = { found: mail.found, linkFound: mail.linkFound, meta: mail.meta };
  }

  const passwordAfterEmail = await client.auth.updateUser({ password });
  out.observations.passwordAfterEmailOrConfirmation = { error: errorView(passwordAfterEmail.error), user: userView(passwordAfterEmail.data?.user), session: sessionView(passwordAfterEmail.data?.session) };
  const refreshed = await client.auth.refreshSession();
  const current = refreshed.data?.session;
  out.observations.refresh = { error: errorView(refreshed.error), user: userView(refreshed.data?.user), session: sessionView(current) };
  if (!current?.access_token || !current?.refresh_token) throw new Error('Refreshed session is unavailable');
  out.observations.comparisons = {
    userIdStable: hash(originalUser.id) === hash(refreshed.data.user.id),
    accessTokenChanged: current.access_token !== original.access_token,
    refreshTokenChanged: current.refresh_token !== original.refresh_token,
    sessionIdChanged: jwtView(current.access_token)?.sessionIdHash !== jwtView(original.access_token)?.sessionIdHash,
    oldJwtIsAnonymous: jwtView(original.access_token)?.isAnonymous,
    newJwtIsAnonymous: jwtView(current.access_token)?.isAnonymous
  };
  out.observations.newServer = await serverUser(current.access_token);
  out.observations.oldAccessAfterConversion = await serverUser(original.access_token);
  if (replayDelayMs > 0) await delay(replayDelayMs);
  const oldRefreshClient = newClient();
  const oldRefresh = await oldRefreshClient.auth.refreshSession({ refresh_token: original.refresh_token });
  out.observations.oldRefreshAfterConversion = {
    delayMs: replayDelayMs,
    error: errorView(oldRefresh.error),
    user: userView(oldRefresh.data?.user),
    session: sessionView(oldRefresh.data?.session),
    returnedCurrentRefreshToken: oldRefresh.data?.session?.refresh_token === current.refresh_token
  };

  const spoofClient = newClient();
  const spoofAnonymous = await spoofClient.auth.signInAnonymously();
  const spoofToken = spoofAnonymous.data?.session?.access_token;
  const spoofUpdate = await spoofClient.auth.updateUser({ data: { is_anonymous: false, role: 'parent' } });
  out.observations.clientMetadataSpoof = { updateError: errorView(spoofUpdate.error), server: spoofToken ? await serverUser(spoofToken) : null };

  const existingEmail = syntheticEmail('existing');
  const existingPassword = syntheticPassword();
  const existing = await admin.auth.admin.createUser({ email: existingEmail, password: existingPassword, email_confirm: true });
  out.observations.existingAccountCreate = { error: errorView(existing.error), user: userView(existing.data?.user) };
  const existingClient = newClient();
  const existingAnonymous = await existingClient.auth.signInAnonymously();
  const existingToken = existingAnonymous.data?.session?.access_token;
  const beforeExisting = existingToken ? await serverUser(existingToken) : null;
  const existingUpdate = await existingClient.auth.updateUser({ email: existingEmail });
  const afterExisting = existingToken ? await serverUser(existingToken) : null;
  out.observations.existingEmail = {
    before: beforeExisting,
    updateError: errorView(existingUpdate.error),
    updateUser: userView(existingUpdate.data?.user),
    after: afterExisting,
    sameId: beforeExisting?.user?.idHash === afterExisting?.user?.idHash,
    sameAnonymous: beforeExisting?.user?.isAnonymous === afterExisting?.user?.isAnonymous
  };

  const unconfirmedEmail = syntheticEmail('unconfirmed');
  const unconfirmedPassword = syntheticPassword();
  const unconfirmed = await admin.auth.admin.createUser({ email: unconfirmedEmail, password: unconfirmedPassword, email_confirm: false });
  const unconfirmedClient = newClient();
  const unconfirmedSignIn = await unconfirmedClient.auth.signInWithPassword({ email: unconfirmedEmail, password: unconfirmedPassword });
  out.observations.adminUnconfirmed = {
    createError: errorView(unconfirmed.error),
    user: userView(unconfirmed.data?.user),
    signInError: errorView(unconfirmedSignIn.error),
    sessionIssued: Boolean(unconfirmedSignIn.data?.session?.access_token)
  };

  for (const scope of ['local', 'global']) {
    const revokeClient = newClient();
    const revokeAnonymous = await revokeClient.auth.signInAnonymously();
    const revokeSession = revokeAnonymous.data?.session;
    const signOut = await admin.auth.admin.signOut(revokeSession.access_token, scope);
    const refreshClient = newClient();
    const refresh = await refreshClient.auth.refreshSession({ refresh_token: revokeSession.refresh_token });
    out.observations[`explicit_${scope}_SignOut`] = {
      signOutError: errorView(signOut.error),
      oldAccess: await serverUser(revokeSession.access_token),
      oldRefresh: { error: errorView(refresh.error), user: userView(refresh.data?.user), session: sessionView(refresh.data?.session) }
    };
  }

  const repeated = [];
  for (let attempt = 1; attempt <= repeatCount; attempt++) {
    const repeatedClient = newClient();
    const result = await repeatedClient.auth.signInAnonymously();
    repeated.push({ attempt, ok: !result.error && Boolean(result.data?.user?.id), status: result.error?.status || null, code: result.error?.code || null });
  }
  const groups = {};
  for (const result of repeated) {
    const key = result.ok ? 'success' : `${result.status || 'unknown'}/${result.code || 'error'}`;
    groups[key] = (groups[key] || 0) + 1;
  }
  out.observations.repeatedAnonymous = { requested: repeatCount, attempted: repeated.length, groups, firstError: repeated.find(result => !result.ok) || null };

  out.checks = {
    anonymousCreated: !anonymous.error && originalUser.is_anonymous === true,
    serverAnonymousProof: out.observations.originalServer.user?.isAnonymous === true,
    sessionIdPresentAndUuid: out.observations.anonymous.session?.accessJwt?.sessionIdPresent === true && out.observations.anonymous.session?.accessJwt?.sessionIdUuid === true,
    userIdStable: out.observations.comparisons.userIdStable === true,
    oldAccessStillAcceptedByAuth: out.observations.oldAccessAfterConversion.error === null,
    clientMetadataCannotChangeServerProof: out.observations.clientMetadataSpoof.server?.user?.isAnonymous === true,
    existingEmailRefusedWithoutIdentityChange: out.observations.existingEmail.updateError?.code === 'email_exists' && out.observations.existingEmail.sameId === true && out.observations.existingEmail.sameAnonymous === true
  };
  if (mode === 'confirm-on') {
    out.checks.pendingRemainedAnonymous = out.observations.afterEmailOldToken.user?.isAnonymous === true && out.observations.afterEmailOldToken.user?.emailConfirmedAt === null;
    out.checks.passwordBeforeConfirmationRefused = Boolean(out.observations.passwordBeforeConfirmation.error);
  }
  return out;
}

try {
  const result = await main();
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.log(JSON.stringify({ fatal: { name: error.name, message: redact(error.message) } }, null, 2));
  process.exitCode = 1;
}
