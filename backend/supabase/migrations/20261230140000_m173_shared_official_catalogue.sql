do $$
begin
  if exists(select 1 from flamquiz.catalogue_quiz_authorizations)
    or exists(select 1 from flamquiz.catalogue_question_validations) then
    raise exception 'M173 requires empty M172 authorization tables; no automatic promotion is allowed';
  end if;
end;
$$;

create table flamquiz.catalogue_registrars (
  registrar_id text primary key check (length(registrar_id) between 1 and 128),
  account_id uuid not null unique references auth.users(id),
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_by text not null check (length(created_by) between 1 and 128),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by text check (revoked_by is null or length(revoked_by) between 1 and 128),
  revocation_reason text,
  check (
    (status = 'active' and revoked_at is null and revoked_by is null and revocation_reason is null)
    or (status = 'revoked' and revoked_at is not null and revoked_by is not null)
  )
);

create table flamquiz.catalogue_registrar_permissions (
  registrar_id text not null references flamquiz.catalogue_registrars(registrar_id) on delete cascade,
  permission text not null check (permission in ('contribute', 'validate_human', 'validate_automated', 'revoke', 'administer')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  granted_by text not null check (length(granted_by) between 1 and 128),
  granted_at timestamptz not null default now(),
  revoked_by text check (revoked_by is null or length(revoked_by) between 1 and 128),
  revoked_at timestamptz,
  reason text,
  primary key (registrar_id, permission),
  check (
    (status = 'active' and revoked_at is null and revoked_by is null)
    or (status = 'revoked' and revoked_at is not null and revoked_by is not null)
  )
);

create table flamquiz.catalogue_contributions (
  contribution_id uuid primary key default gen_random_uuid(),
  registrar_id text not null references flamquiz.catalogue_registrars(registrar_id),
  contributor_account_id uuid not null references auth.users(id),
  source_quiz_id text not null check (length(source_quiz_id) between 1 and 128),
  source_quiz_version text not null check (length(source_quiz_version) between 1 and 128),
  source_payload_hash text not null check (source_payload_hash ~ '^[a-f0-9]{64}$'),
  rights_basis text not null check (rights_basis in ('original', 'commissioned', 'licensed', 'public-domain')),
  rights_note text not null check (length(btrim(rights_note)) between 1 and 2000),
  rights_confirmed boolean not null check (rights_confirmed = true),
  created_at timestamptz not null default now()
);

create table flamquiz.catalogue_audit_events (
  audit_id bigint generated always as identity primary key,
  event_type text not null check (length(event_type) between 1 and 128),
  registrar_id text check (registrar_id is null or length(registrar_id) between 1 and 128),
  account_id uuid not null references auth.users(id),
  quiz_id text check (quiz_id is null or length(quiz_id) between 1 and 128),
  quiz_version text check (quiz_version is null or length(quiz_version) between 1 and 128),
  contribution_id uuid,
  validation_id bigint,
  detail jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object'),
  created_at timestamptz not null default now()
);

drop trigger if exists catalogue_quiz_authorizations_content_immutable on flamquiz.catalogue_quiz_authorizations;
drop trigger if exists catalogue_question_validations_immutable on flamquiz.catalogue_question_validations;
drop index if exists flamquiz.catalogue_quiz_authorizations_scope_status;
drop index if exists flamquiz.catalogue_question_validations_latest;

do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname, conrelid::regclass as table_name
    from pg_constraint
    where contype = 'f'
      and conrelid in (
        'flamquiz.catalogue_quiz_authorizations'::regclass,
        'flamquiz.catalogue_question_validations'::regclass
      )
  loop
    execute format('alter table %s drop constraint %I', constraint_row.table_name, constraint_row.conname);
  end loop;
  for constraint_row in
    select conname from pg_constraint
    where contype = 'f' and conrelid = 'flamquiz.attempts'::regclass
      and confrelid = 'flamquiz.quiz_versions'::regclass
  loop
    execute format('alter table flamquiz.attempts drop constraint %I', constraint_row.conname);
  end loop;
end;
$$;

alter table flamquiz.catalogue_quiz_authorizations
  drop constraint if exists catalogue_quiz_authorizations_pkey;
alter table flamquiz.catalogue_question_validations
  drop column family_id,
  drop column profile_id;
alter table flamquiz.catalogue_quiz_authorizations
  drop column family_id,
  drop column profile_id,
  drop column source_quiz_id,
  drop column source_quiz_version;

alter table flamquiz.catalogue_quiz_authorizations
  add column contribution_id uuid,
  add column editorial_key text,
  add column content_hash text,
  add column title text,
  add column subject text,
  add column level text,
  add column quiz_type text,
  add column chapter_id text,
  add column technical_questions jsonb,
  add column reward jsonb;

alter table flamquiz.catalogue_quiz_authorizations
  alter column contribution_id set not null,
  alter column editorial_key set not null,
  alter column content_hash set not null,
  alter column title set not null,
  alter column subject set not null,
  alter column level set not null,
  alter column quiz_type set not null,
  alter column chapter_id set not null,
  alter column technical_questions set not null,
  alter column reward set not null,
  add constraint catalogue_quiz_authorizations_pkey primary key (quiz_id, quiz_version),
  add constraint catalogue_authorization_contribution_fk foreign key (contribution_id)
    references flamquiz.catalogue_contributions(contribution_id),
  add constraint catalogue_authorization_registrar_fk foreign key (registrar_id)
    references flamquiz.catalogue_registrars(registrar_id),
  add constraint catalogue_authorization_revoker_fk foreign key (revoked_by)
    references flamquiz.catalogue_registrars(registrar_id),
  add constraint catalogue_authorization_editorial_key_check check (length(editorial_key) between 1 and 128),
  add constraint catalogue_authorization_content_hash_check check (content_hash ~ '^[a-f0-9]{64}$'),
  add constraint catalogue_authorization_title_check check (length(title) between 1 and 200),
  add constraint catalogue_authorization_subject_check check (length(subject) between 1 and 128),
  add constraint catalogue_authorization_level_check check (length(level) between 1 and 40),
  add constraint catalogue_authorization_quiz_type_check check (quiz_type = 'training'),
  add constraint catalogue_authorization_chapter_check check (length(chapter_id) between 1 and 128),
  add constraint catalogue_authorization_technical_questions_check check (jsonb_typeof(technical_questions) = 'array'),
  add constraint catalogue_authorization_reward_check check (jsonb_typeof(reward) = 'object');

alter table flamquiz.catalogue_question_validations
  add constraint catalogue_validation_authorization_fk foreign key (quiz_id, quiz_version)
    references flamquiz.catalogue_quiz_authorizations(quiz_id, quiz_version) on delete cascade,
  add constraint catalogue_validation_validator_fk foreign key (validator_id)
    references flamquiz.catalogue_registrars(registrar_id);

create index catalogue_quiz_authorizations_global_status
  on flamquiz.catalogue_quiz_authorizations(status, level, quiz_id, quiz_version);
create index catalogue_quiz_authorizations_editorial
  on flamquiz.catalogue_quiz_authorizations(editorial_key, lesson_id, quiz_version);
create index catalogue_question_validations_latest
  on flamquiz.catalogue_question_validations(
    quiz_id, quiz_version, question_id, source_question_id, validation_id desc
  );
create index catalogue_question_validations_validator
  on flamquiz.catalogue_question_validations(validator_id, validation_id desc);
create index catalogue_audit_events_created
  on flamquiz.catalogue_audit_events(created_at, audit_id);

create or replace function flamquiz.reject_catalogue_history_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'catalogue history is append-only';
end;
$$;

create or replace function flamquiz.reject_catalogue_authorization_content_mutation()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'catalogue authorization content is immutable';
  end if;
  if old.status = 'revoked' or new.status not in ('active', 'revoked') then
    raise exception 'catalogue revocation is immutable';
  end if;
  if new.quiz_id is distinct from old.quiz_id
    or new.quiz_version is distinct from old.quiz_version
    or new.contribution_id is distinct from old.contribution_id
    or new.editorial_key is distinct from old.editorial_key
    or new.lesson_id is distinct from old.lesson_id
    or new.payload is distinct from old.payload
    or new.payload_hash is distinct from old.payload_hash
    or new.content_hash is distinct from old.content_hash
    or new.question_map is distinct from old.question_map
    or new.registrar_id is distinct from old.registrar_id
    or new.title is distinct from old.title
    or new.subject is distinct from old.subject
    or new.level is distinct from old.level
    or new.quiz_type is distinct from old.quiz_type
    or new.chapter_id is distinct from old.chapter_id
    or new.technical_questions is distinct from old.technical_questions
    or new.reward is distinct from old.reward
    or new.created_at is distinct from old.created_at then
    raise exception 'catalogue authorization content is immutable';
  end if;
  if new.status = 'revoked' and (old.status <> 'active' or new.revoked_at is null or new.revoked_by is null) then
    raise exception 'invalid catalogue revocation';
  end if;
  return new;
end;
$$;

create trigger catalogue_quiz_authorizations_content_immutable
before update or delete on flamquiz.catalogue_quiz_authorizations
for each row execute function flamquiz.reject_catalogue_authorization_content_mutation();

create trigger catalogue_question_validations_immutable
before update or delete on flamquiz.catalogue_question_validations
for each row execute function flamquiz.reject_catalogue_history_mutation();

create trigger catalogue_contributions_immutable
before update or delete on flamquiz.catalogue_contributions
for each row execute function flamquiz.reject_catalogue_history_mutation();

create trigger catalogue_audit_events_immutable
before update or delete on flamquiz.catalogue_audit_events
for each row execute function flamquiz.reject_catalogue_history_mutation();

create or replace function flamquiz.catalogue_registrar_revocation_only()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'catalogue registrar history is immutable';
  end if;
  if old.status = 'revoked'
    or new.registrar_id is distinct from old.registrar_id
    or new.account_id is distinct from old.account_id
    or new.display_name is distinct from old.display_name
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at then
    raise exception 'catalogue registrar identity is immutable';
  end if;
  if new.status = 'revoked' and (old.status <> 'active' or new.revoked_at is null or new.revoked_by is null) then
    raise exception 'invalid catalogue registrar revocation';
  end if;
  return new;
end;
$$;

create trigger catalogue_registrars_revocation_only
before update or delete on flamquiz.catalogue_registrars
for each row execute function flamquiz.catalogue_registrar_revocation_only();

create or replace function flamquiz.catalogue_permission_identity_immutable()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'catalogue permission history is immutable';
  end if;
  if new.registrar_id is distinct from old.registrar_id or new.permission is distinct from old.permission then
    raise exception 'catalogue permission identity is immutable';
  end if;
  return new;
end;
$$;

create trigger catalogue_registrar_permissions_identity_immutable
before update or delete on flamquiz.catalogue_registrar_permissions
for each row execute function flamquiz.catalogue_permission_identity_immutable();

create or replace function flamquiz.validate_attempt_quiz_reference()
returns trigger
language plpgsql
as $$
begin
  if new.quiz_id like 'catalogue-%' then
    if not exists(
      select 1 from flamquiz.catalogue_quiz_authorizations a
      where a.quiz_id = new.quiz_id and a.quiz_version = new.quiz_version
    ) then
      raise exception 'official catalogue quiz version not found';
    end if;
  elsif not exists(
    select 1 from flamquiz.quiz_versions q
    where q.family_id = new.family_id and q.profile_id = new.profile_id
      and q.quiz_id = new.quiz_id and q.quiz_version = new.quiz_version
  ) then
    raise exception 'personal quiz version not found';
  end if;
  return new;
end;
$$;

create trigger attempts_quiz_reference
before insert on flamquiz.attempts
for each row execute function flamquiz.validate_attempt_quiz_reference();

alter table flamquiz.catalogue_registrars enable row level security;
alter table flamquiz.catalogue_registrar_permissions enable row level security;
alter table flamquiz.catalogue_contributions enable row level security;
alter table flamquiz.catalogue_audit_events enable row level security;
alter table flamquiz.catalogue_quiz_authorizations enable row level security;
alter table flamquiz.catalogue_question_validations enable row level security;

revoke all on flamquiz.catalogue_registrars from public, anon, authenticated;
revoke all on flamquiz.catalogue_registrar_permissions from public, anon, authenticated;
revoke all on flamquiz.catalogue_contributions from public, anon, authenticated;
revoke all on flamquiz.catalogue_audit_events from public, anon, authenticated;
revoke all on flamquiz.catalogue_quiz_authorizations from public, anon, authenticated;
revoke all on flamquiz.catalogue_question_validations from public, anon, authenticated;
