import { assert } from './http.js';

function integer(value) {
  return Number(value || 0);
}

function iso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function guestCreditView(row, generationInProgress = false) {
  const grantedUnits = integer(row.granted_units);
  const debitedUnits = integer(row.debited_units);
  const reservedUnits = integer(row.reserved_units);
  return {
    kind: 'guest_total',
    periodKey: 'total',
    grantedUnits,
    debitedUnits,
    reservedUnits,
    availableUnits: Math.max(grantedUnits - debitedUnits - reservedUnits, 0),
    generationInProgress: generationInProgress === true,
    transfer: {
      state: row.state,
      intentId: row.transfer_intent_id ?? null,
      transferredAt: iso(row.transferred_at)
    }
  };
}

export async function readGuestAllocation(tx, { accountId, familyId, profileId }) {
  const rows = await tx`
    select
      coalesce(a.account_id, gp.account_id) as account_id,
      coalesce(a.granted_units, greatest(3, usage.debited_units + usage.reserved_units)) as granted_units,
      coalesce(a.debited_units, usage.debited_units) as debited_units,
      coalesce(a.reserved_units, usage.reserved_units) as reserved_units,
      coalesce(a.state, 'active') as state,
      a.transfer_intent_id,
      a.transferred_at
    from flamquiz.guest_profiles gp
    left join flamquiz.guest_ai_allocations a
      on a.family_id = gp.family_id and a.profile_id = gp.profile_id
    cross join lateral (
      select
        (count(*) filter (where ag.quota_debited = true))::int as debited_units,
        (count(*) filter (where ag.status in ('accepted', 'running', 'outcome_unknown')))::int as reserved_units
      from flamquiz.ai_generations ag
      where ag.family_id = gp.family_id and ag.profile_id = gp.profile_id
    ) usage
    where gp.account_id = ${accountId} and gp.family_id = ${familyId} and gp.profile_id = ${profileId}
  `;
  if (rows[0]) assert(rows[0].account_id === accountId, 403, 'PROFILE_FORBIDDEN', 'guest credit belongs to another account');
  return rows[0] || null;
}

export async function lockGuestAllocation(tx, { accountId, familyId, profileId }) {
  const existing = await tx`
    select * from flamquiz.guest_ai_allocations
    where family_id = ${familyId} and profile_id = ${profileId}
    for update
  `;
  if (existing[0]) {
    assert(existing[0].account_id === accountId, 403, 'PROFILE_FORBIDDEN', 'guest credit belongs to another account');
    return existing[0];
  }
  await tx`
    insert into flamquiz.guest_ai_allocations(
      account_id, family_id, profile_id, granted_units, debited_units, reserved_units
    )
    select
      gp.account_id,
      gp.family_id,
      gp.profile_id,
      greatest(3, usage.debited_units + usage.reserved_units),
      usage.debited_units,
      usage.reserved_units
    from flamquiz.guest_profiles gp
    cross join lateral (
      select
        (count(*) filter (where ag.quota_debited = true))::int as debited_units,
        (count(*) filter (where ag.status in ('accepted', 'running', 'outcome_unknown')))::int as reserved_units
      from flamquiz.ai_generations ag
      where ag.family_id = gp.family_id and ag.profile_id = gp.profile_id
    ) usage
    where gp.account_id = ${accountId} and gp.family_id = ${familyId} and gp.profile_id = ${profileId}
    on conflict do nothing
  `;
  const rows = await tx`
    select * from flamquiz.guest_ai_allocations
    where family_id = ${familyId} and profile_id = ${profileId}
    for update
  `;
  if (rows[0]) assert(rows[0].account_id === accountId, 403, 'PROFILE_FORBIDDEN', 'guest credit belongs to another account');
  return rows[0] || null;
}

export async function reserveGuestAllocation(tx, allocation, generationId) {
  const updated = await tx`
    update flamquiz.guest_ai_allocations
    set reserved_units = reserved_units + 1, updated_at = now()
    where account_id = ${allocation.account_id}
      and debited_units + reserved_units < granted_units
    returning *
  `;
  assert(updated[0], 429, 'AI_QUOTA_EXCEEDED', 'guest total generation quota reached', {
    retryable: false,
    details: { generationId, quotaType: 'guest_total', availableUnits: 0 }
  });
  return updated[0];
}

export async function releaseGuestReservation(tx, allocation) {
  const updated = await tx`
    update flamquiz.guest_ai_allocations
    set reserved_units = reserved_units - 1, updated_at = now()
    where account_id = ${allocation.account_id} and reserved_units > 0
    returning *
  `;
  assert(updated[0], 409, 'AI_QUOTA_STATE_CONFLICT', 'guest reservation is not present');
  return updated[0];
}

export async function debitGuestReservation(tx, allocation) {
  const updated = await tx`
    update flamquiz.guest_ai_allocations
    set reserved_units = reserved_units - 1, debited_units = debited_units + 1, updated_at = now()
    where account_id = ${allocation.account_id}
      and reserved_units > 0 and debited_units < granted_units
    returning *
  `;
  assert(updated[0], 409, 'AI_QUOTA_STATE_CONFLICT', 'guest reservation cannot be debited');
  return updated[0];
}

export async function assertNoActiveGuestGeneration(tx, accountId) {
  const rows = await tx`
    select ag.generation_id
    from flamquiz.ai_generations ag
    join flamquiz.guest_profiles gp
      on gp.family_id = ag.family_id and gp.profile_id = ag.profile_id
    where gp.account_id = ${accountId}
      and ag.status in ('accepted', 'running', 'outcome_unknown')
    limit 1
    for update of ag
  `;
  assert(!rows[0], 409, 'AI_GENERATION_IN_PROGRESS', 'guest generation must be resolved before conversion', {
    retryable: true,
    details: { generationId: rows[0]?.generation_id }
  });
}

export async function transferGuestAllocation(tx, { accountId, intentId }) {
  const rows = await tx`
    select * from flamquiz.guest_ai_allocations where account_id = ${accountId} for update
  `;
  const allocation = rows[0];
  assert(allocation, 409, 'GUEST_QUOTA_NOT_FOUND', 'guest credit allocation not found');
  if (allocation.state === 'transferred') {
    assert(allocation.transfer_intent_id === intentId, 409, 'CONVERSION_STATE_CONFLICT', 'guest credit was transferred by another conversion');
    const snapshot = {
      ...allocation,
      granted_units: allocation.transfer_granted_units,
      debited_units: allocation.transfer_debited_units,
      reserved_units: allocation.transfer_reserved_units
    };
    return { duplicate: true, credit: guestCreditView(snapshot) };
  }
  assert(integer(allocation.reserved_units) === 0, 409, 'AI_GENERATION_IN_PROGRESS', 'guest reservation must be resolved before transfer', { retryable: true });
  const updated = await tx`
    update flamquiz.guest_ai_allocations
    set state = 'transferred', transfer_intent_id = ${intentId}, transferred_at = now(), updated_at = now(),
      transfer_granted_units = granted_units,
      transfer_debited_units = debited_units,
      transfer_reserved_units = reserved_units
    where account_id = ${accountId} and state = 'active'
    returning *
  `;
  assert(updated[0], 409, 'CONVERSION_STATE_CONFLICT', 'guest credit transfer state changed');
  return { duplicate: false, credit: guestCreditView(updated[0]) };
}
