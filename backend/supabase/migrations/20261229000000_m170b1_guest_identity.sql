create table flamquiz.account_identities (
  account_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null check (kind in ('guest', 'adult')),
  state text not null check (state in (
    'guest_uninitialized',
    'guest_active',
    'adult_conversion_pending_email_confirmation',
    'adult_email_confirmed',
    'adult_finalized',
    'conversion_rejected_existing_email'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finalized_at timestamptz,
  check (
    (kind = 'guest' and state <> 'adult_finalized')
    or (kind = 'adult' and state = 'adult_finalized' and finalized_at is not null)
  )
);

create table flamquiz.guest_profiles (
  account_id uuid primary key references flamquiz.account_identities(account_id) on delete cascade,
  family_id uuid not null unique references flamquiz.families(family_id) on delete cascade,
  profile_id uuid not null unique,
  created_at timestamptz not null default now(),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

create table flamquiz.conversion_intents (
  intent_id uuid primary key,
  account_id uuid not null references flamquiz.account_identities(account_id) on delete cascade,
  email text not null check (length(email) between 3 and 254),
  original_session_id uuid not null,
  redirect_to text not null,
  state text not null check (state in (
    'conversion_intent_created',
    'adult_conversion_pending_email_confirmation',
    'adult_email_confirmed',
    'adult_finalized',
    'conversion_rejected_existing_email'
  )),
  proof_session_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  finalized_at timestamptz,
  unique (account_id, intent_id)
);

create unique index conversion_intents_one_active_per_account
  on flamquiz.conversion_intents(account_id)
  where state in (
    'conversion_intent_created',
    'adult_conversion_pending_email_confirmation',
    'adult_email_confirmed'
  );

alter table flamquiz.devices
  add column guest_account_id uuid references flamquiz.account_identities(account_id) on delete cascade;

create unique index devices_one_active_per_guest
  on flamquiz.devices(guest_account_id)
  where guest_account_id is not null and status = 'active';

create index conversion_intents_account_created_idx
  on flamquiz.conversion_intents(account_id, created_at desc);

alter table flamquiz.account_identities enable row level security;
alter table flamquiz.guest_profiles enable row level security;
alter table flamquiz.conversion_intents enable row level security;
