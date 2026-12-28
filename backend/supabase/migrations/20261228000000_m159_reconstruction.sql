-- M159 independent reconstruction (not the original Vibe migration).
-- Local test schema only. No production data migration.

create extension if not exists pgcrypto;

create schema if not exists flamquiz;
revoke all on schema flamquiz from public, anon, authenticated;
grant usage on schema flamquiz to service_role;

create table if not exists flamquiz.parent_accounts (
  account_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists flamquiz.families (
  family_id uuid primary key default gen_random_uuid(),
  owner_account_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table if not exists flamquiz.family_aggregates (
  family_id uuid primary key references flamquiz.families(family_id) on delete cascade,
  revision bigint not null default 0
    check (revision between 0 and 9007199254740991),
  updated_at timestamptz not null default now()
);

create table if not exists flamquiz.profiles (
  profile_id uuid primary key default gen_random_uuid(),
  family_id uuid not null references flamquiz.families(family_id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  unique (family_id, profile_id)
);

create table if not exists flamquiz.profile_aggregates (
  family_id uuid not null,
  profile_id uuid not null,
  revision bigint not null default 0
    check (revision between 0 and 9007199254740991),
  projection jsonb not null default
    '{"completedQuizIds":[],"bestPercentByQuiz":{},"chapterAverages":{},"starsTotal":0}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (family_id, profile_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

create table if not exists flamquiz.devices (
  device_id uuid primary key default gen_random_uuid(),
  account_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (device_id, account_id)
);

create table if not exists flamquiz.session_devices (
  session_id uuid primary key,
  account_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (session_id, account_id, device_id),
  foreign key (device_id, account_id)
    references flamquiz.devices(device_id, account_id) on delete cascade
);

create index if not exists session_devices_account_status_idx
  on flamquiz.session_devices(account_id, status);

create table if not exists flamquiz.quiz_versions (
  family_id uuid not null,
  profile_id uuid not null,
  quiz_id text not null check (length(quiz_id) between 1 and 128),
  quiz_version text not null check (length(quiz_version) between 1 and 128),
  chapter_id text not null check (length(chapter_id) between 1 and 128),
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),
  reward jsonb not null default '{"thresholds":[]}'::jsonb
    check (jsonb_typeof(reward) = 'object'),
  created_at timestamptz not null default now(),
  primary key (family_id, profile_id, quiz_id, quiz_version),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

create table if not exists flamquiz.operations (
  family_id uuid not null,
  profile_id uuid not null,
  operation_id text not null check (length(operation_id) between 1 and 128),
  attempt_id text not null check (length(attempt_id) between 1 and 128),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  operation_fingerprint text not null check (operation_fingerprint ~ '^[a-f0-9]{64}$'),
  status text not null check (status in ('applied', 'conflict')),
  conflict_code text check (conflict_code is null or conflict_code in ('REVISION_CONFLICT', 'ATTEMPT_ID_CONFLICT')),
  revision bigint not null check (revision between 0 and 9007199254740991),
  check ((status = 'applied' and conflict_code is null) or (status = 'conflict' and conflict_code is not null)),
  created_at timestamptz not null default now(),
  primary key (family_id, profile_id, operation_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

create table if not exists flamquiz.attempts (
  family_id uuid not null,
  profile_id uuid not null,
  attempt_id text not null,
  operation_id text not null,
  quiz_id text not null,
  quiz_version text not null,
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  outcome jsonb not null check (jsonb_typeof(outcome) = 'object'),
  status text not null check (status = 'completed'),
  created_at timestamptz not null default now(),
  primary key (family_id, profile_id, attempt_id),
  unique (family_id, profile_id, operation_id),
  foreign key (family_id, profile_id, operation_id)
    references flamquiz.operations(family_id, profile_id, operation_id),
  foreign key (family_id, profile_id, quiz_id, quiz_version)
    references flamquiz.quiz_versions(family_id, profile_id, quiz_id, quiz_version)
);

create table if not exists flamquiz.reward_events (
  reward_event_id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  profile_id uuid not null,
  attempt_id text not null,
  stars integer not null check (stars between 0 and 100),
  created_at timestamptz not null default now(),
  unique (family_id, profile_id, attempt_id),
  foreign key (family_id, profile_id, attempt_id)
    references flamquiz.attempts(family_id, profile_id, attempt_id)
);

create table if not exists flamquiz.receipts (
  receipt_id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  profile_id uuid not null,
  operation_id text not null,
  attempt_id text not null,
  status text not null check (status = 'applied'),
  revision bigint not null check (revision between 1 and 9007199254740991),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  operation_fingerprint text not null check (operation_fingerprint ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  unique (family_id, profile_id, operation_id),
  unique (family_id, profile_id, attempt_id),
  foreign key (family_id, profile_id, operation_id)
    references flamquiz.operations(family_id, profile_id, operation_id)
);

create table if not exists flamquiz.conflicts (
  conflict_id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  profile_id uuid not null,
  operation_id text not null,
  attempt_id text not null,
  reason text not null check (reason in ('STALE_REVISION', 'ATTEMPT_COLLISION')),
  base_revision bigint not null check (base_revision between 0 and 9007199254740991),
  server_revision bigint not null check (server_revision between 0 and 9007199254740991),
  revision bigint not null check (revision between 1 and 9007199254740991),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  operation_fingerprint text not null check (operation_fingerprint ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  foreign key (family_id, profile_id, operation_id)
    references flamquiz.operations(family_id, profile_id, operation_id)
);

create index if not exists conflicts_scope_revision_idx
  on flamquiz.conflicts(family_id, profile_id, revision desc);

create or replace function flamquiz.reject_immutable_mutation()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and current_setting('flamquiz.allow_purge', true) = 'on' then
    return old;
  end if;
  if tg_op = 'UPDATE' and tg_table_name = 'operations'
     and old.status = 'conflict'
     and old.conflict_code = 'REVISION_CONFLICT'
     and new.status in ('applied', 'conflict')
     and (new.conflict_code is null or new.conflict_code = 'ATTEMPT_ID_CONFLICT')
     and new.family_id = old.family_id
     and new.profile_id = old.profile_id
     and new.operation_id = old.operation_id
     and new.attempt_id = old.attempt_id
     and new.payload_hash = old.payload_hash
     and new.operation_fingerprint = old.operation_fingerprint
     and new.created_at = old.created_at
     and new.revision > old.revision then
    return new;
  end if;
  raise exception 'immutable table % does not allow %', tg_table_name, tg_op
    using errcode = '55000';
end;
$$;

create or replace function flamquiz.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger family_aggregates_touch_updated_at
before update on flamquiz.family_aggregates
for each row execute function flamquiz.touch_updated_at();

create trigger profile_aggregates_touch_updated_at
before update on flamquiz.profile_aggregates
for each row execute function flamquiz.touch_updated_at();

create trigger quiz_versions_immutable
before update or delete on flamquiz.quiz_versions
for each row execute function flamquiz.reject_immutable_mutation();

create trigger operations_immutable
before update or delete on flamquiz.operations
for each row execute function flamquiz.reject_immutable_mutation();

create trigger attempts_immutable
before update or delete on flamquiz.attempts
for each row execute function flamquiz.reject_immutable_mutation();

create trigger reward_events_immutable
before update or delete on flamquiz.reward_events
for each row execute function flamquiz.reject_immutable_mutation();

create trigger receipts_immutable
before update or delete on flamquiz.receipts
for each row execute function flamquiz.reject_immutable_mutation();

create trigger conflicts_immutable
before update or delete on flamquiz.conflicts
for each row execute function flamquiz.reject_immutable_mutation();

alter table flamquiz.parent_accounts enable row level security;
alter table flamquiz.families enable row level security;
alter table flamquiz.family_aggregates enable row level security;
alter table flamquiz.profiles enable row level security;
alter table flamquiz.profile_aggregates enable row level security;
alter table flamquiz.devices enable row level security;
alter table flamquiz.session_devices enable row level security;
alter table flamquiz.quiz_versions enable row level security;
alter table flamquiz.operations enable row level security;
alter table flamquiz.attempts enable row level security;
alter table flamquiz.reward_events enable row level security;
alter table flamquiz.receipts enable row level security;
alter table flamquiz.conflicts enable row level security;

revoke all on all tables in schema flamquiz from public, anon, authenticated;
revoke all on all sequences in schema flamquiz from public, anon, authenticated;
revoke all on all functions in schema flamquiz from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on tables from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on sequences from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on functions from public, anon, authenticated;
),
  operation_fingerprint text not null check (operation_fingerprint ~ '^[a-f0-9]{64}
  foreign key (family_id, profile_id, operation_id)
    references flamquiz.operations(family_id, profile_id, operation_id)
);

create or replace function flamquiz.reject_immutable_mutation()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and current_setting('flamquiz.allow_purge', true) = 'on' then
    return old;
  end if;
  raise exception 'immutable table % does not allow %', tg_table_name, tg_op
    using errcode = '55000';
end;
$$;

create or replace function flamquiz.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger family_aggregates_touch_updated_at
before update on flamquiz.family_aggregates
for each row execute function flamquiz.touch_updated_at();

create trigger profile_aggregates_touch_updated_at
before update on flamquiz.profile_aggregates
for each row execute function flamquiz.touch_updated_at();

create trigger quiz_versions_immutable
before update or delete on flamquiz.quiz_versions
for each row execute function flamquiz.reject_immutable_mutation();

create trigger operations_immutable
before update or delete on flamquiz.operations
for each row execute function flamquiz.reject_immutable_mutation();

create trigger attempts_immutable
before update or delete on flamquiz.attempts
for each row execute function flamquiz.reject_immutable_mutation();

create trigger reward_events_immutable
before update or delete on flamquiz.reward_events
for each row execute function flamquiz.reject_immutable_mutation();

create trigger receipts_immutable
before update or delete on flamquiz.receipts
for each row execute function flamquiz.reject_immutable_mutation();

create trigger conflicts_immutable
before update or delete on flamquiz.conflicts
for each row execute function flamquiz.reject_immutable_mutation();

alter table flamquiz.parent_accounts enable row level security;
alter table flamquiz.families enable row level security;
alter table flamquiz.family_aggregates enable row level security;
alter table flamquiz.profiles enable row level security;
alter table flamquiz.profile_aggregates enable row level security;
alter table flamquiz.devices enable row level security;
alter table flamquiz.session_devices enable row level security;
alter table flamquiz.quiz_versions enable row level security;
alter table flamquiz.operations enable row level security;
alter table flamquiz.attempts enable row level security;
alter table flamquiz.reward_events enable row level security;
alter table flamquiz.receipts enable row level security;
alter table flamquiz.conflicts enable row level security;

revoke all on all tables in schema flamquiz from public, anon, authenticated;
revoke all on all sequences in schema flamquiz from public, anon, authenticated;
revoke all on all functions in schema flamquiz from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on tables from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on sequences from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on functions from public, anon, authenticated;
),
  created_at timestamptz not null default now(),
  foreign key (family_id, profile_id, operation_id)
    references flamquiz.operations(family_id, profile_id, operation_id)
);

create or replace function flamquiz.reject_immutable_mutation()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and current_setting('flamquiz.allow_purge', true) = 'on' then
    return old;
  end if;
  raise exception 'immutable table % does not allow %', tg_table_name, tg_op
    using errcode = '55000';
end;
$$;

create or replace function flamquiz.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger family_aggregates_touch_updated_at
before update on flamquiz.family_aggregates
for each row execute function flamquiz.touch_updated_at();

create trigger profile_aggregates_touch_updated_at
before update on flamquiz.profile_aggregates
for each row execute function flamquiz.touch_updated_at();

create trigger quiz_versions_immutable
before update or delete on flamquiz.quiz_versions
for each row execute function flamquiz.reject_immutable_mutation();

create trigger operations_immutable
before update or delete on flamquiz.operations
for each row execute function flamquiz.reject_immutable_mutation();

create trigger attempts_immutable
before update or delete on flamquiz.attempts
for each row execute function flamquiz.reject_immutable_mutation();

create trigger reward_events_immutable
before update or delete on flamquiz.reward_events
for each row execute function flamquiz.reject_immutable_mutation();

create trigger receipts_immutable
before update or delete on flamquiz.receipts
for each row execute function flamquiz.reject_immutable_mutation();

create trigger conflicts_immutable
before update or delete on flamquiz.conflicts
for each row execute function flamquiz.reject_immutable_mutation();

alter table flamquiz.parent_accounts enable row level security;
alter table flamquiz.families enable row level security;
alter table flamquiz.family_aggregates enable row level security;
alter table flamquiz.profiles enable row level security;
alter table flamquiz.profile_aggregates enable row level security;
alter table flamquiz.devices enable row level security;
alter table flamquiz.session_devices enable row level security;
alter table flamquiz.quiz_versions enable row level security;
alter table flamquiz.operations enable row level security;
alter table flamquiz.attempts enable row level security;
alter table flamquiz.reward_events enable row level security;
alter table flamquiz.receipts enable row level security;
alter table flamquiz.conflicts enable row level security;

revoke all on all tables in schema flamquiz from public, anon, authenticated;
revoke all on all sequences in schema flamquiz from public, anon, authenticated;
revoke all on all functions in schema flamquiz from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on tables from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on sequences from public, anon, authenticated;
alter default privileges in schema flamquiz
  revoke all on functions from public, anon, authenticated;
