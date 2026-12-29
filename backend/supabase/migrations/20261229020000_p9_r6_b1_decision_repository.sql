create table flamquiz.p9_decision_rules (
  rule_id text not null check (rule_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  operation_type text not null check (operation_type ~ '^[A-Za-z0-9._:-]{1,128}$'),
  version bigint not null check (version between 1 and 9007199254740991),
  required boolean not null,
  status text not null check (status in ('current', 'retired')),
  created_at timestamptz not null default now(),
  primary key (rule_id, operation_type, version)
);

create unique index p9_decision_rules_one_current_idx
  on flamquiz.p9_decision_rules(rule_id, operation_type)
  where status = 'current';

create table flamquiz.p9_decision_proofs (
  proof_id text not null primary key check (proof_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  operation_type text not null check (operation_type ~ '^[A-Za-z0-9._:-]{1,128}$'),
  subject_canonical text not null check (jsonb_typeof(subject_canonical::jsonb) = 'object'),
  rule_id text not null check (rule_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  rule_version bigint not null check (rule_version between 1 and 9007199254740991),
  valid boolean not null,
  state text not null check (state in ('granted', 'denied', 'withdrawn')),
  created_at timestamptz not null default now(),
  constraint p9_decision_proofs_scope_version_unique
    unique (operation_type, rule_id, subject_canonical, rule_version)
);

create table flamquiz.p9_decision_operations (
  operation_id text not null primary key check (operation_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  operation_type text not null check (operation_type ~ '^[A-Za-z0-9._:-]{1,128}$'),
  subject_canonical text not null check (jsonb_typeof(subject_canonical::jsonb) = 'object'),
  rule_id text not null check (rule_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  rule_version bigint not null check (rule_version between 1 and 9007199254740991),
  required_rule_version bigint check (required_rule_version between 1 and 9007199254740991),
  content_hash text not null check (content_hash ~ '^[a-f0-9]{64}$'),
  initial_decision jsonb not null check (jsonb_typeof(initial_decision) = 'object'),
  created_at timestamptz not null default now()
);

create or replace function flamquiz.p9_reject_decision_operation_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'p9 decision operations are immutable'
    using errcode = '55000';
end;
$$;

create trigger p9_decision_operations_immutable
before update or delete on flamquiz.p9_decision_operations
for each row execute function flamquiz.p9_reject_decision_operation_mutation();

alter table flamquiz.p9_decision_rules enable row level security;
alter table flamquiz.p9_decision_proofs enable row level security;
alter table flamquiz.p9_decision_operations enable row level security;

revoke all on flamquiz.p9_decision_rules from public, anon, authenticated;
revoke all on flamquiz.p9_decision_proofs from public, anon, authenticated;
revoke all on flamquiz.p9_decision_operations from public, anon, authenticated;
revoke all on function flamquiz.p9_reject_decision_operation_mutation() from public, anon, authenticated;
