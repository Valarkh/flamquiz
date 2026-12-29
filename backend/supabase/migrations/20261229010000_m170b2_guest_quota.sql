create table flamquiz.guest_ai_allocations (
  account_id uuid primary key references flamquiz.account_identities(account_id) on delete cascade,
  family_id uuid not null,
  profile_id uuid not null,
  granted_units integer not null default 3 check (granted_units >= 3),
  debited_units integer not null default 0 check (debited_units >= 0),
  reserved_units integer not null default 0 check (reserved_units >= 0),
  state text not null default 'active' check (state in ('active', 'transferred')),
  transfer_intent_id uuid unique,
  transferred_at timestamptz,
  transfer_granted_units integer,
  transfer_debited_units integer,
  transfer_reserved_units integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, profile_id),
  check (debited_units + reserved_units <= granted_units),
  check (
    (state = 'active' and transfer_intent_id is null and transferred_at is null
      and transfer_granted_units is null and transfer_debited_units is null and transfer_reserved_units is null)
    or
    (state = 'transferred' and transfer_intent_id is not null and transferred_at is not null
      and transfer_granted_units is not null and transfer_debited_units is not null
      and transfer_reserved_units is not null and transfer_reserved_units = 0)
  ),
  check (
    transfer_granted_units is null or (
      transfer_granted_units >= 3
      and transfer_debited_units >= 0
      and transfer_reserved_units >= 0
      and transfer_debited_units + transfer_reserved_units <= transfer_granted_units
    )
  )
);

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
on conflict do nothing;

alter table flamquiz.guest_ai_allocations enable row level security;
