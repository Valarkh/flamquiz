const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUEST_STATES = new Set(['guest_uninitialized', 'guest_active']);
const ACTIVE_GENERATIONS = ['accepted', 'running', 'outcome_unknown'];
const CONVERSION_STATES = new Set([
  'conversion_intent_created',
  'adult_conversion_pending_email_confirmation',
  'adult_email_confirmed',
  'adult_finalized'
]);

export class GuestErasureError extends Error {
  constructor(code, message, options = undefined) {
    super(message, options);
    this.name = 'GuestErasureError';
    this.code = code;
  }
}

function refusal(status, code) {
  return { ok: false, status, code };
}

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

export function createGuestErasureService({ sql, beforeStage = async () => {} }) {
  assert(sql && typeof sql.begin === 'function', 'sql transaction port is required');
  assert(typeof beforeStage === 'function', 'beforeStage must be a function');

  async function purgeGuestAccount(accountId) {
    if (typeof accountId !== 'string' || !UUID.test(accountId)) {
      return refusal('invalid_target', 'GUEST_IDENTITY_INVALID');
    }
    try {
      return await sql.begin(async tx => {
        const counts = {};
        await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
        await tx`select pg_advisory_xact_lock(hashtextextended(${accountId}, 0))`;
        await beforeStage('identity_lock', tx);

        const identities = await tx`
          select kind, state from flamquiz.account_identities
          where account_id = ${accountId} for update
        `;
        const users = await tx`
          select id, is_anonymous from auth.users where id = ${accountId} for update
        `;
        if (!identities[0] && !users[0]) {
          return refusal('already_absent', 'GUEST_IDENTITY_NOT_FOUND');
        }
        if (!identities[0] || !users[0]) {
          return refusal('identity_inconsistent', 'GUEST_IDENTITY_INCONSISTENT');
        }
        if (identities[0].kind !== 'guest') {
          return refusal('adult_forbidden', 'ADULT_ERASURE_FORBIDDEN');
        }
        if (!GUEST_STATES.has(identities[0].state) || users[0].is_anonymous !== true) {
          return refusal('conversion_forbidden', 'CONVERTED_GUEST_ERASURE_FORBIDDEN');
        }
        const parents = await tx`
          select account_id from flamquiz.parent_accounts where account_id = ${accountId} for update
        `;
        if (parents[0]) {
          return refusal('adult_forbidden', 'ADULT_ERASURE_FORBIDDEN');
        }

        const families = await tx`
          select family_id from flamquiz.families
          where owner_account_id = ${accountId} order by family_id for update
        `;
        if (families.length > 1) {
          return refusal('ambiguous_scope', 'GUEST_SCOPE_AMBIGUOUS');
        }
        const familyId = families[0]?.family_id || null;
        const profiles = familyId ? await tx`
          select profile_id from flamquiz.profiles
          where family_id = ${familyId} order by profile_id for update
        ` : [];
        if (profiles.length > 1) {
          return refusal('ambiguous_scope', 'GUEST_SCOPE_AMBIGUOUS');
        }
        const profileId = profiles[0]?.profile_id || null;
        const links = await tx`
          select family_id, profile_id from flamquiz.guest_profiles
          where account_id = ${accountId} order by family_id, profile_id for update
        `;
        if (links.length > 1 || Boolean(familyId) !== Boolean(links[0]) || Boolean(profileId) !== Boolean(links[0])) {
          return refusal('ambiguous_scope', 'GUEST_SCOPE_AMBIGUOUS');
        }
        if (links[0] && (links[0].family_id !== familyId || links[0].profile_id !== profileId)) {
          return refusal('ambiguous_scope', 'GUEST_SCOPE_AMBIGUOUS');
        }
        if (links[0]) {
          const shared = await tx`
            select account_id from flamquiz.guest_profiles
            where family_id = ${familyId} and profile_id = ${profileId}
              and account_id <> ${accountId} for update
          `;
          if (shared[0]) {
            return refusal('ambiguous_scope', 'GUEST_SCOPE_SHARED');
          }
        }

        await beforeStage('scope_lock', tx);
        await tx`
          select sd.session_id from flamquiz.session_devices sd
          join flamquiz.devices d on d.device_id = sd.device_id
          where sd.account_id = ${accountId}
          for update of sd, d
        `;
        if (familyId && profileId) {
          await tx`
            select profile_id from flamquiz.profile_aggregates
            where family_id = ${familyId} and profile_id = ${profileId} for update
          `;
        }
        const conversions = await tx`
          select state from flamquiz.conversion_intents
          where account_id = ${accountId} for update
        `;
        if (conversions.some(row => CONVERSION_STATES.has(row.state))) {
          return refusal('conversion_forbidden', 'CONVERTED_GUEST_ERASURE_FORBIDDEN');
        }

        let active = [];
        let allocation = null;
        let usageReserved = 0;
        if (familyId && profileId) {
          active = await tx`
            select generation_id from flamquiz.ai_generations
            where family_id = ${familyId} and profile_id = ${profileId}
              and status in (${ACTIVE_GENERATIONS[0]}, ${ACTIVE_GENERATIONS[1]}, ${ACTIVE_GENERATIONS[2]})
            for update
          `;
          const allocations = await tx`
            select reserved_units, transfer_reserved_units from flamquiz.guest_ai_allocations
            where account_id = ${accountId} and family_id = ${familyId} and profile_id = ${profileId}
            for update
          `;
          allocation = allocations[0] || null;
          const usage = await tx`
            select reserved_units from flamquiz.profile_ai_usage
            where family_id = ${familyId} and profile_id = ${profileId}
            for update
          `;
          usageReserved = usage.reduce((total, row) => total + Number(row.reserved_units || 0), 0);
        }
        if (active.length > 0 || usageReserved > 0 || Number(allocation?.reserved_units || 0) > 0 || Number(allocation?.transfer_reserved_units || 0) > 0) {
          return refusal('operation_in_progress', 'GUEST_OPERATION_IN_PROGRESS');
        }

        async function remove(stage, query) {
          await beforeStage(stage, tx);
          const rows = await query();
          counts[stage] = rows.length;
        }

        if (familyId && profileId) {
          await remove('reward_events', () => tx`
            delete from flamquiz.reward_events where family_id = ${familyId} and profile_id = ${profileId}
            returning reward_event_id
          `);
          await remove('receipts', () => tx`
            delete from flamquiz.receipts where family_id = ${familyId} and profile_id = ${profileId}
            returning receipt_id
          `);
          await remove('conflicts', () => tx`
            delete from flamquiz.conflicts where family_id = ${familyId} and profile_id = ${profileId}
            returning conflict_id
          `);
          await remove('profile_badges', () => tx`
            delete from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}
            returning badge_id
          `);
          await remove('attempts', () => tx`
            delete from flamquiz.attempts where family_id = ${familyId} and profile_id = ${profileId}
            returning attempt_id
          `);
          await remove('operations', () => tx`
            delete from flamquiz.operations where family_id = ${familyId} and profile_id = ${profileId}
            returning operation_id
          `);
          await remove('ai_generations', () => tx`
            delete from flamquiz.ai_generations where family_id = ${familyId} and profile_id = ${profileId}
            returning generation_id
          `);
          await remove('profile_ai_usage', () => tx`
            delete from flamquiz.profile_ai_usage where family_id = ${familyId} and profile_id = ${profileId}
            returning family_id
          `);
          await remove('profile_pin_devices', () => tx`
            delete from flamquiz.profile_pin_devices where family_id = ${familyId} and profile_id = ${profileId}
            returning family_id
          `);
          await remove('profile_pin_credentials', () => tx`
            delete from flamquiz.profile_pin_credentials where family_id = ${familyId} and profile_id = ${profileId}
            returning family_id
          `);
          await remove('profile_documents', () => tx`
            delete from flamquiz.profile_documents where family_id = ${familyId} and profile_id = ${profileId}
            returning document_id
          `);
          await remove('quiz_versions', () => tx`
            delete from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId}
            returning quiz_id
          `);
          await remove('profile_aggregates', () => tx`
            delete from flamquiz.profile_aggregates where family_id = ${familyId} and profile_id = ${profileId}
            returning profile_id
          `);
        }

        await remove('guest_ai_allocations', () => tx`
          delete from flamquiz.guest_ai_allocations where account_id = ${accountId}
          returning account_id
        `);
        await remove('guest_profiles', () => tx`
          delete from flamquiz.guest_profiles where account_id = ${accountId}
          returning account_id
        `);
        if (familyId && profileId) {
          await remove('profiles', () => tx`
            delete from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}
            returning profile_id
          `);
        }
        await remove('conversion_intents', () => tx`
          delete from flamquiz.conversion_intents where account_id = ${accountId}
          returning intent_id
        `);
        if (familyId) {
          await remove('family_aggregates', () => tx`
            delete from flamquiz.family_aggregates where family_id = ${familyId}
            returning family_id
          `);
          await remove('families', () => tx`
            delete from flamquiz.families where family_id = ${familyId} and owner_account_id = ${accountId}
            returning family_id
          `);
        }
        await remove('session_devices', () => tx`
          delete from flamquiz.session_devices where account_id = ${accountId}
          returning session_id
        `);
        await remove('devices', () => tx`
          delete from flamquiz.devices where account_id = ${accountId}
          returning device_id
        `);
        await remove('account_identities', () => tx`
          delete from flamquiz.account_identities where account_id = ${accountId}
          returning account_id
        `);
        await remove('auth_user', () => tx`
          delete from auth.users where id = ${accountId} returning id
        `);
        if (counts.auth_user !== 1) {
          throw new GuestErasureError('PURGE_FAILED', 'guest erasure did not delete exactly one Auth identity');
        }
        await beforeStage('before_commit', tx);
        return { ok: true, status: 'purged', counts };
      });
    } catch (error) {
      if (error instanceof GuestErasureError) throw error;
      throw new GuestErasureError('PURGE_FAILED', 'guest erasure failed');
    }
  }

  return Object.freeze({ purgeGuestAccount });
}
